import { CaptureDialog } from './CaptureDialog.jsx';
import { traceCamera } from '../dev/camera/recorder.js';
import { useEffect, useRef, useState } from 'preact/hooks';
import { useStorage } from '../context/StorageContext.jsx';

export function PhotoThumbnail({ mediaId, alt, fallback, className, diagnose }) {
	const { media } = useStorage();
	const [preview, setPreview] = useState(null);
	useEffect(() => {
		let active = true;
		let url;
		if (diagnose) traceCamera('preview-start');
		async function load() {
			try {
				const result = await media.getThumbnail(mediaId);
				if (!active) return;
				if (result.status === 'available') url = URL.createObjectURL(result.blob);
				if (diagnose) traceCamera(url ? 'preview-ready' : 'preview-unavailable');
				setPreview({ mediaId, url, status: result.status });
			} catch {
				if (active && diagnose) traceCamera('preview-failed');
				if (active) setPreview({ mediaId, status: 'unavailable' });
			}
		}
		void load();
		return () => {
			active = false;
			if (diagnose) traceCamera('preview-release');
			if (url) URL.revokeObjectURL(url);
		};
	}, [media, mediaId]);

	if (preview?.mediaId !== mediaId) return fallback ?? <span role="status">Loading photo…</span>;
	if (!preview.url) return fallback ?? <span role="status">
		{preview.status === 'deleted' ? 'Photo deleted' : 'Photo unavailable'}
	</span>;
	return <img class={className} src={preview.url} alt={alt} decoding="async"
		onLoad={() => { if (diagnose) traceCamera('preview-loaded'); }}
		onError={() => {
			if (diagnose) traceCamera('preview-failed');
			setPreview({ mediaId, status: 'unavailable' });
		}} />;
}

const importErrors = {
	'unsupported-format': 'Choose a JPEG, PNG or WebP photo.',
	'animated-image': 'Choose a still photo instead of an animation.',
	'source-too-large': 'Choose a smaller photo.',
	'decode-failed': 'This photo could not be opened. Choose another photo.',
	'photo-limit': 'Photo storage limit reached. Check Data Storage.',
	'protected-space': 'There is not enough space for this photo.',
	quota: 'Device storage is full.',
	busy: 'Photo storage is busy. Please try again.',
	cancelled: 'Photo import cancelled.',
};

export function PhotoSelection({ id, mediaId, disabled, onSelect, onProcessing, onBeforeOpen }) {
	const { media } = useStorage();
	const [processing, setProcessing] = useState(false);
	const [error, setError] = useState('');
	const pending = useRef(false);
	const picker = useRef(null);
	const camera = useRef(null);
	const chooseButton = useRef(null);
	const inApp = typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function';
	const supportsCapture = typeof HTMLInputElement !== 'undefined' && 'capture' in HTMLInputElement.prototype;
	const blocked = disabled || processing;

	useEffect(() => () => {
		traceCamera('selection-unmount', { pending: pending.current });
		if (pending.current) onProcessing?.(false);
		pending.current = false;
	}, []);

	function open(input) {
		if (disabled || pending.current) return;
		// Repeated captures can use the same filename. Reset only the native control.
		input.value = '';
		// Keep the native click in the activation handler.
		onBeforeOpen?.();
		traceCamera(input === camera.current ? 'camera-open' : 'picker-open', { hasPhoto: Boolean(mediaId) });
		input.click();
	}

	function remove() {
		if (disabled || pending.current) return;
		setError('');
		onSelect(null);
		chooseButton.current?.focus();
	}

	function select(event) {
		const input = event.currentTarget;
		const fromCamera = input === camera.current;
		traceCamera(fromCamera ? 'camera-change' : 'picker-change', { hasPhoto: Boolean(mediaId) });
		const file = input.files?.[0];
		if (file) traceCamera('file-received', { camera: fromCamera });
		input.value = '';
		return importPhoto(file, fromCamera ? 'native' : 'file');
	}

	async function importPhoto(file, source) {
		const fromCamera = source !== 'file';
		if (!file || disabled || pending.current) return traceCamera('selection-ignored');
		pending.current = true;
		setError('');
		setProcessing(true);
		onProcessing?.(true);
		try {
			traceCamera('import-start', { camera: fromCamera });
			const result = source === 'capture' ? await media.importCapture(file) : await media.importPhotos([file]);
			const item = result.items[0];
			traceCamera(item?.status === 'imported' ? 'import-success'
				: item?.status === 'duplicate' ? 'import-duplicate' : 'import-failed',
				{ reason: item?.reason ?? result.stopReason, camera: fromCamera });
			if (!pending.current) return traceCamera('result-abandoned');
			if (item?.status === 'imported' || item?.status === 'duplicate') {
				onSelect(item.id);
				traceCamera('reference-assigned', { samePhoto: mediaId === item.id, replacing: Boolean(mediaId) });
			} else {
				setError(importErrors[item?.reason ?? result.stopReason] ?? 'Could not import this photo. Try another photo.');
			}
		} catch {
			traceCamera(pending.current ? 'import-failed' : 'result-abandoned');
			if (pending.current) setError('Could not import this photo. Please try again.');
		} finally {
			if (pending.current) {
				pending.current = false;
				setProcessing(false);
				onProcessing?.(false);
			}
		}
	}

	return (
		<div class="form-field">
			<input ref={picker} id={id} hidden type="file" accept="image/*" disabled={blocked} onChange={select}
				onCancel={() => traceCamera('picker-cancel')} />
			{supportsCapture && (
				<input ref={camera} id={`${id}-camera`} hidden type="file" accept="image/*" capture="environment"
					disabled={blocked} onChange={select} onCancel={() => traceCamera('camera-cancel')} />
			)}
			<div class="d-grid sm:d-flex flex-wrap gap-2">
				<button ref={chooseButton} class="btn-outline" type="button" disabled={blocked} onClick={() => open(picker.current)}>
					<i class={mediaId ? 'bi bi-arrow-repeat' : 'bi bi-image'} aria-hidden="true"></i>
					{mediaId ? 'Replace Photo' : 'Choose Photo'}
				</button>
				{inApp ? <CaptureDialog disabled={blocked} onBeforeOpen={onBeforeOpen}
					onUse={photo => importPhoto(photo, 'capture')}
					onNative={supportsCapture ? () => open(camera.current) : undefined}
					onFile={() => open(picker.current)} /> : supportsCapture && (
					<button class="btn-outline" type="button" disabled={blocked} onClick={() => open(camera.current)}>
						<i class="bi bi-camera" aria-hidden="true"></i> Take Photo
					</button>
				)}
				{mediaId && (
					<button class="btn-text theme-danger" type="button" disabled={blocked} onClick={remove}>
						<i class="bi bi-x-circle" aria-hidden="true"></i> Remove Photo
					</button>
				)}
			</div>
			<p class="form-text">Imported photos stay in the Media Library even if you remove the image or cancel.</p>
			{processing && <p role="status">Processing photo…</p>}
			{error && <p role="alert" class="form-text">{error}</p>}
		</div>
	);
}
