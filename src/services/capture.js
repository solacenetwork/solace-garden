import { dimensions, draw } from './photoCanvas.js';
import { encodePhotoVariants } from './photoProcessing.js';
import { traceCamera } from '../dev/camera/recorder.js';

export const constraints = {
	audio: false,
	video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
};

function acquisitionError(name) {
	switch (name) {
		case 'NotAllowedError':
		case 'SecurityError':
			return [__DIAGNOSTICS__ && 'capture-denied', 'Camera access blocked. Check site and browser permissions, then retry.'];
		case 'NotFoundError':
		case 'OverconstrainedError':
			return [__DIAGNOSTICS__ && 'capture-unavailable', 'No suitable camera found. Check that a camera is connected and enabled.'];
		default:
			return [__DIAGNOSTICS__ && 'capture-error', 'Camera could not start. Close other camera apps and retry.'];
	}
}

// One attempt owns its stream. A permission prompt can outlive the dialog.
export function cameraAttempt(video, update) {
	let stream;
	let cancelled = false;
	let stopped = false;
	let shutdownMessage = '';

	function stop() {
		if (!stream) return;
		video.removeEventListener('error', ended);
		const tracks = stream.getTracks();
		for (const track of tracks) {
			track.removeEventListener('ended', ended);
			track.stop();
		}
		if (video.srcObject === stream) video.srcObject = null;
		stream = null;
		stopped = true;
		if (__DIAGNOSTICS__) {
			const closed = tracks.every(track => track.readyState === 'ended');
			shutdownMessage = closed ? 'Camera tracks stopped.' : 'Track shutdown unconfirmed.';
			traceCamera('capture-stopped', { closed });
		}
	}

	function fail(event, error, reason) {
		stop();
		if (__DIAGNOSTICS__) traceCamera(event, { reason });
		update({ error, stopped: shutdownMessage });
	}

	function ended() {
		fail(__DIAGNOSTICS__ && 'capture-ended', 'Camera stream interrupted. Retry to reconnect.');
	}

	async function start() {
		if (__DIAGNOSTICS__) traceCamera('capture-request');
		update({ message: 'Waiting for camera access…' });
		if (!navigator.mediaDevices?.getUserMedia) {
			fail(__DIAGNOSTICS__ && 'capture-unsupported', 'Camera access requires HTTPS and a supported browser.');
			return;
		}
		try {
			stream = await navigator.mediaDevices.getUserMedia(constraints);
			if (cancelled) return stop();
			const track = stream.getVideoTracks()[0];
			if (!track || track.readyState === 'ended') return ended();
			track.addEventListener('ended', ended);
			video.addEventListener('error', ended);
			video.srcObject = stream;
			await video.play();
			if (!stream) return;
			if (__DIAGNOSTICS__) traceCamera('capture-live');
			update({ live: true, message: 'Camera active.' });
		} catch (error) {
			if (!cancelled && !stopped) fail(...acquisitionError(error.name));
		}
	}

	async function capture() {
		if (!stream || cancelled) return;
		const capturedAt = Date.now();
		const startTime = __DIAGNOSTICS__ && performance.now();
		const source = { width: video.videoWidth, height: video.videoHeight };
		const display = dimensions(source, 1920);
		let canvas;
		try {
			if (!source.width || !source.height || video.readyState < 2) throw new Error();
			canvas = document.createElement('canvas');
			draw(canvas, video, display.width, display.height);
		} catch {
			if (canvas) canvas.width = canvas.height = 0;
			fail(__DIAGNOSTICS__ && 'capture-failed', 'Could not copy the video frame. Retry when the preview is visible.', 'display-draw-failed');
			return;
		}
		stop();
		if (__DIAGNOSTICS__) traceCamera('capture-frame');
		update({ message: 'Processing photo…', stopped: shutdownMessage });
		const result = await encodePhotoVariants(canvas);
		if (cancelled) return;
		if (result.status === 'failed') {
			fail(__DIAGNOSTICS__ && 'capture-failed', 'Could not process this photo. Try another browser.', result.reason);
			return;
		}
		const review = __DIAGNOSTICS__ && { source, thumb: dimensions(display, 256), duration: Math.round(performance.now() - startTime) };
		if (__DIAGNOSTICS__) traceCamera('capture-ready');
		update({ stopped: shutdownMessage, photo: { ...result, capturedAt, display, ...review } });
	}

	return {
		start, capture,
		cancel() {
			cancelled = true;
			stop();
			return shutdownMessage;
		},
	};
}
