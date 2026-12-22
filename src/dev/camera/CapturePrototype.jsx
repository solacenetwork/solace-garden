import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Alert } from '../../components/Alert.jsx';
import { Dialog } from '../../components/Dialog.jsx';
import { PageHeader } from '../../components/PageHeader.jsx';
import { cameraAttempt } from './capture.js';
import { traceCamera } from './recorder.js';

function Photo({ blob, alt }) {
	const image = useRef(null);
	useLayoutEffect(() => {
		const url = URL.createObjectURL(blob);
		image.current.src = url;
		return () => URL.revokeObjectURL(url);
	}, [blob]);
	return <img ref={image} class="capture-image" alt={alt} />;
}

function size({ width, height }) {
	return width + ' × ' + height;
}

function Review({ photo, thumbnail = false }) {
	return <>
		<p>Frame {size(photo.source)} · Processing {photo.duration} ms</p>
		<p>Display {size(photo.display)} · {photo.displayBlob.size} bytes</p>
		<Photo blob={photo.displayBlob} alt="Captured photograph" />
		{thumbnail && <>
			<p>Thumbnail {size(photo.thumb)} · {photo.thumbBlob.size} bytes</p>
			<Photo blob={photo.thumbBlob} alt="Captured thumbnail" />
		</>}
	</>;
}

export function CaptureDialog({ onUse }) {
	const video = useRef(null);
	const attempt = useRef(null);
	const [state, setState] = useState(null);
	const [status, setStatus] = useState('');

	function start() {
		if (attempt.current) {
			traceCamera('capture-retake');
			attempt.current.cancel();
		}
		attempt.current = cameraAttempt(video.current, setState);
		void attempt.current.start();
	}

	function close(photo) {
		if (!attempt.current) return;
		const stopped = attempt.current.cancel();
		attempt.current = null;
		traceCamera(photo ? 'capture-use' : 'capture-cancel');
		setStatus((photo ? 'Photo selected. ' : 'Cancelled. ') + stopped);
		setState(null);
		if (photo) onUse(photo);
	}

	useLayoutEffect(() => {
		const cancel = () => close();
		window.addEventListener('pagehide', cancel);
		return () => {
			window.removeEventListener('pagehide', cancel);
			attempt.current?.cancel();
		};
	}, []);

	return <>
		<button class="btn-solid theme-primary" type="button" onClick={start}>Open Camera</button>
		<p role="status">{status}</p>
		<Dialog open={!!state} className="dialog-lg md-down:dialog-fullscreen" title="In-app camera"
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
			<p role="status">{state?.stopped} {state?.message}</p>
			{state?.error && <Alert type="danger" message={state.error} />}
			<video ref={video} hidden={!state?.live} muted playsInline aria-label="Camera preview" />
			{state?.photo && <Review photo={state.photo} />}
		</Dialog>
	</>;
}

export function CapturePrototype() {
	const [photo, setPhoto] = useState(null);
	return <section class="workspace-page capture-prototype">
		<PageHeader title="In-app capture prototype" description="Rear camera preferred · 1920 × 1080 requested · Video only. Photos stay in memory until replaced or you leave." />
		<CaptureDialog onUse={setPhoto} />
		<a href="/dev/camera">Camera diagnostics</a>
		{photo && <Review photo={photo} thumbnail />}
	</section>;
}
