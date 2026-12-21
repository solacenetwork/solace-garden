import { useEffect, useRef, useState } from 'preact/hooks';
import { useStorage } from '../context/StorageContext.jsx';

export function PhotoThumbnail({ mediaId, alt, fallback, className }) {
	const { media } = useStorage();
	const [preview, setPreview] = useState(null);
	useEffect(() => {
		let active = true;
		let url;
		async function load() {
			try {
				const result = await media.getThumbnail(mediaId);
				if (!active) return;
				if (result.status === 'available') url = URL.createObjectURL(result.blob);
				setPreview({ mediaId, url, status: result.status });
			} catch {
				if (active) setPreview({ mediaId, status: 'unavailable' });
			}
		}
		void load();
		return () => {
			active = false;
			if (url) URL.revokeObjectURL(url);
		};
	}, [media, mediaId]);

	if (preview?.mediaId !== mediaId) return fallback ?? <span role="status">Loading photo…</span>;
	if (!preview.url) return fallback ?? <span role="status">
		{preview.status === 'deleted' ? 'Photo deleted' : 'Photo unavailable'}
	</span>;
	return <img class={className} src={preview.url} alt={alt} decoding="async"
		onError={() => setPreview({ mediaId, status: 'unavailable' })} />;
}

const supportsCapture = typeof HTMLInputElement !== 'undefined' && 'capture' in HTMLInputElement.prototype;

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

export function PhotoSelection({ id, mediaId, disabled, onSelect, onProcessing }) {
	const { media } = useStorage();
	const [processing, setProcessing] = useState(false);
	const [error, setError] = useState('');
	const pending = useRef(false);
	useEffect(() => () => {
		if (pending.current) onProcessing?.(false);
		pending.current = false;
	}, []);

	async function select(event) {
		const input = event.currentTarget;
		const file = input.files?.[0];
		input.value = '';
		if (!file || disabled || pending.current) return;
		pending.current = true;
		setError('');
		setProcessing(true);
		onProcessing?.(true);
		try {
			const result = await media.importPhotos([file]);
			if (!pending.current) return;
			const item = result.items[0];
			if (item?.status === 'imported' || item?.status === 'duplicate') {
				onSelect(item.id);
			} else {
				setError(importErrors[item?.reason ?? result.stopReason] ?? 'Could not import this photo. Try another photo.');
			}
		} catch {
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
			<label class="form-label" for={id}>{mediaId ? 'Replace photo' : 'Choose photo'}</label>
			<input id={id} class="form-control" type="file" accept="image/*" disabled={disabled || processing} onChange={select} />
			{supportsCapture && <>
				<label class="form-label" for={`${id}-camera`}>Take photo</label>
				<input id={`${id}-camera`} class="form-control" type="file" accept="image/*" capture="environment"
					disabled={disabled || processing} onChange={select} />
			</>}
			<p class="form-text">Imported photos stay in the Media Library even if you remove the image or cancel.</p>
			{processing && <p role="status">Processing photo…</p>}
			{error && <p role="alert" class="form-text">{error}</p>}
			{mediaId && <button class="btn-outline" type="button" disabled={disabled || processing}
				onClick={() => { setError(''); onSelect(null); }}>Remove photo</button>}
		</div>
	);
}
