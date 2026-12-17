import { dimensions, draw, environment, inputType, isWebp, nativeEncode, timed } from './benchmark.js';
import { databaseName } from './mediaStore.js';

export function newSession() {
	return {
		database: databaseName, started: new Date().toISOString(), environment: environment(),
		encoder: 'HTMLCanvasElement.toBlob(image/webp)', batches: [], operations: [],
	};
}

async function encodePair(file, result, settings, signal) {
	result.mime = await inputType(file);
	signal.throwIfAborted();
	const bitmap = await timed(result, 'decodeMs', () => createImageBitmap(file));
	try {
		result.width = bitmap.width;
		result.height = bitmap.height;
		const pair = {};
		for (const variant of ['display', 'thumbnail']) {
			signal.throwIfAborted();
			const output = dimensions(bitmap, settings[variant]);
			result[variant] = output;
			const canvas = document.createElement('canvas');
			try {
				await timed(output, 'resizeMs', () => draw(canvas, bitmap, output.width, output.height));
				const blob = await timed(output, 'encodeMs', () => nativeEncode(canvas, settings.quality / 100));
				output.bytes = blob.size;
				output.mime = blob.type;
				if (!await isWebp(blob)) throw new Error(`${variant} returned invalid WebP (${blob.type}).`);
				pair[variant] = blob;
			} finally {
				canvas.width = canvas.height = 0;
			}
		}
		return pair;
	} finally {
		bitmap.close();
	}
}

export async function importBatch(store, session, files, settings, signal, progress) {
	const batch = {
		started: new Date().toISOString(), settings, selected: files.length,
		saved: 0, failed: 0, files: [],
	};
	session.batches.push(batch);
	for (const file of files) {
		if (signal.aborted) break;
		progress(batch.files.length, file.name);
		const result = { name: file.name, bytes: file.size, declaredMime: file.type, lastModified: file.lastModified };
		batch.files.push(result);
		try {
			const pair = await encodePair(file, result, settings, signal);
			signal.throwIfAborted();
			// Once started, let the transaction settle even if cancellation arrives.
			result.id = await timed(result, 'writeMs', () => store.save({
				...result, settings, imported: batch.started,
			}, pair));
			batch.saved++;
		} catch (error) {
			if (signal.aborted && error === signal.reason) {
				result.cancelled = true;
				break;
			}
			result.error = String(error);
			batch.failed++;
		}
	}
	batch.cancelled = signal.aborted;
	batch.unprocessed = batch.selected - batch.saved - batch.failed;
	batch.finished = new Date().toISOString();
	return batch;
}

export async function measure(session, action, photo, task) {
	const event = { action, id: photo?.id, name: photo?.name };
	if (photo) {
		event.displayBytes = photo.display.bytes;
		event.thumbnailBytes = photo.thumbnail.bytes;
	}
	session.operations.push(event);
	try {
		return await timed(event, 'durationMs', task);
	} catch (error) {
		event.error = String(error);
		throw error;
	}
}

export function statistics(photos) {
	const sum = key => photos.reduce((total, photo) => total + photo[key].bytes, 0);
	const displayBytes = sum('display');
	const thumbnailBytes = sum('thumbnail');
	return { count: photos.length, displayBytes, thumbnailBytes, totalBytes: displayBytes + thumbnailBytes };
}

export function summarize(session) {
	const timings = {};
	function add(key, ms) {
		if (ms == null) return;
		const entry = timings[key] ??= { samples: 0, totalMs: 0 };
		entry.samples++;
		entry.totalMs += ms;
		entry.meanMs = entry.totalMs / entry.samples;
	}
	let saved = 0;
	let failed = 0;
	let unprocessed = 0;
	for (const batch of session.batches) {
		saved += batch.saved;
		failed += batch.failed;
		unprocessed += batch.unprocessed;
		for (const file of batch.files) {
			add('decode', file.decodeMs);
			add('write', file.writeMs);
			for (const variant of ['display', 'thumbnail']) {
				add(variant + 'Resize', file[variant]?.resizeMs);
				add(variant + 'Encode', file[variant]?.encodeMs);
			}
		}
	}
	for (const event of session.operations) add(event.action, event.durationMs);
	return { saved, failed, unprocessed, timings };
}
