import { traceCamera } from '../dev/camera/recorder.js';
import { createPhotoMetadata } from '../storage/mediaValidation.js';
import { operations } from './operations.js';
import { preparePhoto } from './photoProcessing.js';
import { pairBytes, photoUsage } from './photoStorage.js';

function stopReason(error) {
	if (error?.code === 'MEDIA_SAVE_INCOMPLETE') return 'partial-write';
	if (error?.code === 'PHOTO_LIMIT') return 'photo-limit';
	if (error?.code === 'GARDEN_SPACE') return 'protected-space';
	if (error?.code === 'MEDIA_BUSY') return 'busy';
	if (error?.name === 'QuotaExceededError' || error?.inner?.name === 'QuotaExceededError') return 'quota';
	return 'storage-unavailable';
}

export async function importPhotos(files, { run, collectionId, now, randomUUID, matches, save, onStart, kind }, prepare = preparePhoto) {
	files = files instanceof Blob ? [files] : Array.from(files);
	const selected = files.length;
	const summary = {
		selected, imported: 0, duplicate: 0, unsupported: 0, failed: 0, unprocessed: selected,
		bytesAdded: 0, warning: false, stopReason: null, items: [],
	};
	const operation = operations.start('media-import', { phase: 'importing', cancellable: true });
	operation.update({ completed: 0, total: selected });
	async function process(storage, batch, file) {
		const prepared = await prepare(file, new Date(now()));
		if (operation.cancellationRequested) return;
		if (prepared.status !== 'prepared') {
			return { status: prepared.status === 'skipped' ? 'unsupported' : 'failed', reason: prepared.reason };
		}
		if (!prepared.pair.originalFilename?.trim()) return { status: 'failed', reason: 'invalid-filename' };
		if (__DIAGNOSTICS__) traceCamera('duplicate-check');
		const duplicate = await storage.findDuplicate(prepared.metadata.contentHash, matches, kind);
		if (operation.cancellationRequested) return;
		if (duplicate && duplicate.kind !== kind) {
			return { status: 'failed', reason: 'cross-kind-duplicate', existingId: duplicate.id, existingKind: duplicate.kind };
		}
		if (duplicate) return { status: 'duplicate', id: duplicate.id, reason: 'duplicate' };

		const id = randomUUID();
		const timestamp = now();
		const metadata = createPhotoMetadata({ ...prepared.metadata, kind, id, createdAt: timestamp, updatedAt: timestamp });
		const pair = { ...prepared.pair, id, collectionId };
		if (__DIAGNOSTICS__) traceCamera('publish-start');
		await storage.publish(() => save(storage, { metadata, pair, associations: [] }, batch, operation));
		return { status: 'imported', id, bytesAdded: pairBytes(pair) };
	}

	async function importBatch(storage) {
		const batch = { usage: photoUsage(await storage.photoBytes()), free: null };
		for (let index = 0; index < selected && !operation.cancellationRequested; index++) {
			const file = files[index];
			let item;
			try {
				item = await process(storage, batch, file);
				if (!item) break;
			} catch (error) {
				if (error?.code === 'IMPORT_CANCELLED') break;
				summary.stopReason = stopReason(error);
				item = { status: 'failed', reason: summary.stopReason };
				if (summary.stopReason === 'partial-write') {
					item.id = error.id;
					item.bytesAdded = error.bytesAdded;
					item.cause = stopReason(error.cause);
				}
			}
			summary.items.push({ name: file.name, ...item });
			files[index] = null;
			summary[item.status]++;
			summary.bytesAdded += item.bytesAdded ?? 0;
			if (item.bytesAdded) summary.warning = batch.usage.warning;
			summary.unprocessed--;
			operation.update({ completed: index + 1 });
			if (summary.stopReason) break;
		}
	}

	try {
		onStart?.(operation.id);
		if (selected && !operation.cancellationRequested) await run('batch', importBatch);
	} catch (error) {
		// Admission or initial measurement failed before any file was attempted.
		summary.stopReason = stopReason(error);
	}
	if (summary.stopReason) {
		const category = summary.stopReason === 'busy' ? 'busy' : 'unavailable';
		operation.fail(summary.stopReason === 'partial-write' ? 'incomplete' : category);
	} else if (operation.cancellationRequested) {
		summary.stopReason = 'cancelled';
		operation.cancelled(summary.items.length);
	} else operation.complete();
	return summary;
}
