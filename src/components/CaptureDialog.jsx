import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Alert } from './Alert.jsx';
import { Dialog } from './Dialog.jsx';
import './CaptureDialog.css';
import { cameraAttempt } from '../services/capture.js';
import { traceCamera } from '../dev/camera/recorder.js';

export function CaptureImage({ blob, alt }) {
	const image = useRef(null);
	useLayoutEffect(() => {
		const url = URL.createObjectURL(blob);
		image.current.src = url;
		return () => URL.revokeObjectURL(url);
	}, [blob]);
	return <img ref={image} class="capture-image" alt={alt} />;
}

export function CaptureDialog(props) {
	const { onUse, disabled, onBeforeOpen, onNative, onFile } = props;
	const DiagnosticReview = __DIAGNOSTICS__ && props.DiagnosticReview;
	const video = useRef(null);
	const attempt = useRef(null);
	const [state, setState] = useState(null);
	const [status, setStatus] = __DIAGNOSTICS__ ? useState('') : [];

	function start() {
		if (disabled) return;
		if (!attempt.current) onBeforeOpen?.();
		if (attempt.current) {
			if (__DIAGNOSTICS__) traceCamera('capture-retake');
			attempt.current.cancel();
		}
		attempt.current = cameraAttempt(video.current, setState);
		void attempt.current.start();
	}

	function close(photo) {
		if (!attempt.current) return;
		const stopped = attempt.current.cancel();
		attempt.current = null;
		if (__DIAGNOSTICS__) traceCamera(photo ? 'capture-use' : 'capture-cancel');
		if (DiagnosticReview) setStatus((photo ? 'Photo selected. ' : 'Cancelled. ') + stopped);
		setState(null);
		if (photo) onUse(photo);
	}

	useLayoutEffect(() => {
		const cancel = () => close();
		const visibility = () => {
			if (document.hidden) cancel();
		};
		document.addEventListener('visibilitychange', visibility);
		window.addEventListener('pagehide', cancel);
		return () => {
			document.removeEventListener('visibilitychange', visibility);
			window.removeEventListener('pagehide', cancel);
			attempt.current?.cancel();
		};
	}, []);

	useLayoutEffect(() => {
		if (disabled) close();
	}, [disabled]);

	return <>
		<button class={DiagnosticReview ? 'btn-solid theme-primary' : 'btn-outline'} type="button" disabled={disabled} onClick={start}>
			<i class="bi bi-camera" aria-hidden="true"></i> {DiagnosticReview ? 'Open Camera' : 'Take Photo'}
		</button>
		{DiagnosticReview && <p role="status">{status}</p>}
		<Dialog open={!!state} className={DiagnosticReview ? 'dialog-lg md-down:dialog-fullscreen' : 'dialog-fullscreen garden-camera'} title="In-app camera"
			onDismiss={() => close()} footer={<>
				<button class="btn-outline" type="button" onClick={() => close()}>Cancel</button>
				{(state?.photo || state?.error) && <button class="btn-outline" type="button" onClick={start}>
					{state.error ? 'Retry' : 'Retake'}
				</button>}
				{state?.live && <button class="btn-solid theme-primary" type="button"
					onClick={() => attempt.current.capture()}>Capture Photo</button>}
				{state?.photo && <button class="btn-solid theme-primary" type="button"
					onClick={() => close(state.photo)}>Use Photo</button>}
			</>}>
			{(DiagnosticReview || state?.message && !state.live) &&
				<p role="status">{DiagnosticReview && state?.stopped} {state?.message}</p>}
			{state?.error && <Alert urgent type="danger" message={state.error} />}
			{state?.error && onFile && <div class="d-flex flex-wrap gap-2">
				{onNative && <button type="button" class="btn-outline" onClick={() => { close(); onNative(); }}>Use Device Camera</button>}
				<button type="button" class="btn-outline" onClick={() => { close(); onFile(); }}>Choose Photo</button>
			</div>}
			<video ref={video} hidden={!state?.live} muted playsInline aria-label="Camera preview" />
			{state?.photo && (DiagnosticReview ? <DiagnosticReview photo={state.photo} />
				: <CaptureImage blob={state.photo.displayBlob} alt="Captured photograph" />)}
		</Dialog>
	</>;
}
