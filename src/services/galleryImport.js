import { computed, signal } from '@preact/signals';
import { operations } from './operations.js';

// The shell owns one batch. Detailed results never enter shared operation records.
export function createGalleryImport(media) {
	const batch = signal(null);
	const canStart = computed(() => {
		const entry = batch.value;
		return typeof media?.importPhotos === 'function' && (!entry || Boolean(entry.summary || entry.interrupted));
	});
	const current = computed(() => {
		const entry = batch.value;
		if (!entry || entry.summary || entry.interrupted) return entry;
		const operation = operations.state.value.find(item => item.id === entry.id);
		return { ...entry, operation };
	});

	async function start(files) {
		if (!files.length || !canStart.peek()) return;
		dismiss();
		const selected = files.length;
		batch.value = { selected };
		let id;
		try {
			const summary = await media.importPhotos(files, {
				onStart(operationId) {
					id = operationId;
					batch.value = { selected, id };
				},
			});
			batch.value = { id, summary };
		} catch {
			// Never infer counts or expose exception text after an unexpected interruption.
			batch.value = { id, interrupted: true };
		}
	}

	function dismiss() {
		const entry = batch.peek();
		if (!entry?.summary && !entry?.interrupted) return;
		if (entry.id != null) operations.remove(entry.id);
		batch.value = null;
	}

	return { current, canStart, start, dismiss };
}
