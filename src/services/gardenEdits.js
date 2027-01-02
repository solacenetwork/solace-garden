import { createUUID } from '../utils/uuid.js';
import { createDraftAutosave } from './draftAutosave.js';

export function gardenEditRecovery(garden, draft) {
	if (!draft) return 'none';
	if (garden.isClosed || garden.status === 'archived') return 'locked';
	return draft.baseUpdatedAt === garden.updatedAt ? 'recovered' : 'conflict';
}

export function createGardenEditSession({ repository, garden, initialDraft, onStatus }) {
	const { id, updatedAt: baseUpdatedAt } = garden;
	let draft = initialDraft;
	let failure;
	const autosave = createDraftAutosave({
		async write(fields) {
			const timestamp = new Date(Math.max(Date.now(), draft ? Date.parse(draft.updatedAt) + 1 : 0)).toISOString();
			const next = fields && {
				id: draft?.id ?? createUUID(), kind: 'garden', subjectId: id, isNew: false,
				baseUpdatedAt, createdAt: draft?.createdAt ?? timestamp, updatedAt: timestamp, fields,
			};
			const saved = await repository.writeEdit(id, draft, next);
			draft = saved ?? next;
		},
		onStatus(status, error) {
			failure = error;
			onStatus(status, error);
		},
	});

	return {
		change(fields, dirty, photo) {
			autosave.schedule(dirty ? { ...fields, typeIds: [...fields.typeIds] } : null);
			if (!draft || !dirty || photo) void autosave.flush();
		},
		checkpoint: autosave.flush,
		async prepareSave() {
			await autosave.flush();
			if (failure) throw failure;
			return { baseUpdatedAt, draft };
		},
		async discard() {
			await autosave.stop();
			if (draft) await repository.writeEdit(id, draft, null);
			draft = null;
		},
	};
}
