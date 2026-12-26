import { traceCamera } from '../dev/camera/recorder.js';
import { hashDisplayBlob } from '../storage/mediaValidation.js';
import { photoDates, withPhotoInput } from './photoInput.js';
import { dimensions, draw, isWebp, nativeEncode, prepareCanvas } from './photoCanvas.js';

async function encode(canvas) {
	const blob = await nativeEncode(canvas, 0.8);
	if (!(blob instanceof Blob) || !blob.size || !await isWebp(blob)) {
		throw new Error('Canvas returned invalid WebP output.');
	}
	return blob;
}

function release(canvas) {
	if (canvas) canvas.width = canvas.height = 0;
}

// Ownership stays with this call until both variants are ready. IDs and
// collection membership are assigned only after duplicate handling.
export async function preparePhoto(file, now = new Date()) {
	let display;

	try {
		const input = await withPhotoInput(file, (image, metadata) => {
			if (__DIAGNOSTICS__) traceCamera('draw-start');
			display = document.createElement('canvas');
			const size = dimensions(image, 1920);
			image.draw(prepareCanvas(display, size), size.width, size.height);
			return metadata;
		}, now);
		if (input.status !== 'accepted') return input;

		const variants = await encodePhotoVariants(display);
		display = null;
		if (variants.status === 'failed') return variants;
		return await prepareVariants(variants, input.value);
	} catch {
		return { status: 'failed', reason: 'display-draw-failed' };
	} finally {
		release(display);
	}
}

// Takes ownership of the oriented, display-sized canvas, including on failure.
export async function encodePhotoVariants(display) {
	let thumbnail;
	let reason = 'display-encode-failed';
	try {
		if (__DIAGNOSTICS__) traceCamera('encode-display');
		const displayBlob = await encode(display);

		reason = 'thumbnail-draw-failed';
		thumbnail = document.createElement('canvas');
		const { width, height } = dimensions(display, 256);
		draw(thumbnail, display, width, height);
		release(display);
		display = null;

		reason = 'thumbnail-encode-failed';
		if (__DIAGNOSTICS__) traceCamera('encode-thumbnail');
		const thumbBlob = await encode(thumbnail);
		release(thumbnail);
		thumbnail = null;

		return { status: 'encoded', displayBlob, thumbBlob };
	} catch {
		return { status: 'failed', reason };
	} finally {
		release(display);
		release(thumbnail);
	}
}

export function prepareCapture(photo, now) {
	return prepareVariants(photo, {
		...photoDates(null, photo.capturedAt, now),
		originalFilename: photo.name, originalSize: photo.displayBlob.size,
		originalWidth: photo.display.width, originalHeight: photo.display.height,
	});
}

async function prepareVariants({ displayBlob, thumbBlob }, metadata) {
	try {
		if (__DIAGNOSTICS__) traceCamera('hash-start');
		const contentHash = await hashDisplayBlob(displayBlob);
		const { originalFilename, photoDate, importedAt } = metadata;
		return {
			status: 'prepared',
			metadata: { ...metadata, contentHash },
			pair: { originalFilename, photoDate, importedAt, displayBlob, thumbBlob },
		};
	} catch {
		return { status: 'failed', reason: 'hash-failed' };
	}
}
