import { computed, signal } from '@preact/signals';
import { operations } from './operations.js';

// The shell owns one batch. Detailed results never enter shared operation records.
export function createGalleryImport(media) {
	const batch = signal(null);
	const association = signal(null);
	const importFirst = signal(false);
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

	async function start(files, { capture = false, maps = false } = {}) {
		if (!files.length || !canStart.peek()) return;
		dismiss();
		importFirst.value = true;
		const selected = files.length;
		batch.value = { maps, selected };
		let id;
		try {
			function onStart(operationId) {
				id = operationId;
				batch.value = { maps, selected, id };
			}
			const summary = capture
				? await media.importCapture(files[0], { onStart })
				: maps ? await media.importMaps(files, { onStart })
				: await media.importPhotos(files, { onStart });
			batch.value = { maps, id, summary };
			return summary;
		} catch {
			// Never infer counts or expose exception text after an unexpected interruption.
			batch.value = { maps, id, interrupted: true };
		}
	}

	function dismiss() {
		const entry = batch.peek();
		if (!entry?.summary && !entry?.interrupted) return;
		if (entry.id != null) operations.remove(entry.id);
		batch.value = null;
	}

	return {
		current, canStart, start, dismiss,
		association: computed(() => importFirst.value && batch.value ? null : association.value),
		reportAssociation(photos, gardens, added, maps = false) {
			importFirst.value = false;
			association.value = { maps, photos, gardens, added, skipped: photos * gardens - added };
		},
		dismissAssociation() { association.value = null; },
	};
}
