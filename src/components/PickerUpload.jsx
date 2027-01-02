import { useRef, useState } from 'preact/hooks';
import { CaptureDialog } from './CaptureDialog.jsx';

export function PickerUpload({ maps, disabled, onImport }) {
	const files = useRef(null);
	const camera = useRef(null);
	const [dragging, setDragging] = useState(false);
	const inApp = !maps && typeof globalThis.navigator?.mediaDevices?.getUserMedia === 'function';
	const native = typeof HTMLInputElement !== 'undefined' && 'capture' in HTMLInputElement.prototype;

	function choose(event) {
		const input = event.currentTarget;
		const chosen = Array.from(input.files);
		input.value = '';
		return onImport(chosen);
	}

	function drop(event) {
		event.preventDefault();
		setDragging(false);
		if (!disabled) return onImport(Array.from(event.dataTransfer.files));
	}

	const takePhoto = () => camera.current.click();
	const browse = () => files.current.click();
	return <div class={'picker-drop' + (dragging ? ' picker-drop--active' : '')}
		onDragOver={event => {
			event.preventDefault();
			if (!disabled) setDragging(true);
		}}
		onDragLeave={event => {
			if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false);
		}}
		onDrop={drop}>
		<i class="bi bi-cloud-arrow-up" aria-hidden="true" />
		<h3>Drop {maps ? 'maps' : 'photos'} here</h3>
		<p>Choose one or more JPEG, PNG or WebP {maps ? 'maps' : 'photos'}.</p>
		<input hidden ref={files} type="file" multiple accept="image/*" disabled={disabled} onChange={choose} />
		{native && <input hidden ref={camera} type="file" accept="image/*" capture="environment"
			disabled={disabled} onChange={choose} />}
		<div class="picker-upload-actions">
			<button type="button" class="btn-solid theme-primary" disabled={disabled} onClick={browse}>
				<i class="bi bi-images" aria-hidden="true" /> Choose {maps ? 'Maps' : 'Photos'}
			</button>
			{inApp ? <CaptureDialog disabled={disabled} onUse={photo => onImport([photo], { capture: true })}
				onNative={native ? takePhoto : undefined} onFile={browse} />
				: native && <button type="button" class="btn-outline" disabled={disabled} onClick={takePhoto}>
					<i class="bi bi-camera" aria-hidden="true" /> Take Photo
				</button>}
		</div>
		<p class="form-text">Verified duplicates are skipped. Imported {maps ? 'maps' : 'photos'} stay in the library even if you cancel.</p>
	</div>;
}
