import { createGardensService } from '../../services/gardens.js';
import { createLocationsService } from '../../services/locations.js';
import { createGardenTypesService } from '../../services/gardenTypes.js';
import { createGardenDraftsService } from '../../services/gardenDrafts.js';
import { createNotesService } from '../../services/notes.js';
import { createListItemsService } from '../../services/listItems.js';
import { ValidationError } from '../../storage/errors.js';

const STATUS_LABELS = {
	planned: 'Planned', active: 'Active', completed: 'Completed', archived: 'Archived',
};

const DRAFT_EDITOR_LABELS = Object.freeze({
	quickstart: 'Quick Start',
	wizard: 'Wizard',
	advanced: 'Advanced',
});

export function createGardenReaders(repositories) {
	return {
		gardens: createGardensService(repositories.gardens),
		locations: createLocationsService(repositories.locations),
		types: createGardenTypesService(repositories.gardenTypes),
		drafts: createGardenDraftsService(repositories.drafts),
		notes: createNotesService(repositories.notes),
		lists: createListItemsService(repositories.listItems),
	};
}

function gardenView(record, locations, types = []) {
	return {
		...record,
		href: `/gardens/${record.id}`,
		statusLabel: STATUS_LABELS[record.status] ?? 'Unknown status',
		locationName: locations.find(({ id }) => id === record.locationId)?.name ?? 'Location unavailable',
		typeNames: record.typeIds.map((id) => types.find((type) => type.id === id)?.name ?? 'Type unavailable'),
	};
}

function gardenDraftView(draft) {
	return {
		...draft,
		label: draft.fields.name.trim() ? draft.fields.name : 'Untitled Garden',
		subtitle: draft.fields.subtitle,
		icon: draft.fields.icon,
		color: draft.fields.color,
		thumbnailMediaId: draft.fields.thumbnailMediaId,
		creationMethodLabel: DRAFT_EDITOR_LABELS[draft.preferredEditor],
		href: `/gardens/new/${draft.preferredEditor}/${draft.id}`,
	};
}

export function gardenGroup(garden) {
	if (garden.isClosed || garden.status === 'completed' || garden.status === 'archived') return 'previous';
	if (garden.status === 'active') return 'current';
	if (garden.status === 'planned') return 'planned';
}

export function sortGardens(items) {
	return [...items].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id));
}

export function groupGardenRecords(items) {
	const groups = { current: [], planned: [], previous: [] };
	for (const item of items) {
		const group = gardenGroup(item);
		if (group) groups[group].push(item);
	}
	return groups;
}

export async function loadGardenOverview({ gardens, locations, drafts }) {
	try {
		const [records, sites, unfinished] = await Promise.all([gardens.list(), locations.list(), drafts.list({ includeEditRecoveries: true })]);
		const items = sortGardens(records).map((record) => gardenView(record, sites));
		const groups = groupGardenRecords(items);
		return {
			status: 'ready',
			...groups,
			drafts: unfinished.filter(draft => draft.isNew).map(gardenDraftView),
			recoveries: unfinished.filter(draft => draft.previousThumbnailMediaId),
		};
	} catch {
		return { status: 'error' };
	}
}

export async function loadGardenDrafts({ drafts }) {
	try {
		return { status: 'ready', drafts: (await drafts.list()).map(gardenDraftView) };
	} catch {
		return { status: 'error' };
	}
}

export async function loadGardenDetail({ gardens, locations, types, notes, lists }, id) {
	try {
		let record;
		try {
			record = await gardens.getById(id);
		} catch (error) {
			if (error instanceof ValidationError && error.code === 'INVALID_RECORD_ID') {
				return { status: 'not-found' };
			}
			throw error;
		}
		if (!record) return { status: 'not-found' };
		const [site, definitions, noteRecords, tasks, wishlist] = await Promise.all([
			locations.getById(record.locationId), types.list(), notes.list(),
			lists.list('task'), lists.list('wishlist'),
		]);
		return {
			status: 'ready',
			garden: gardenView(record, site ? [site] : [], definitions),
			associations: {
				notes: noteRecords.filter(({ gardenId }) => gardenId === id),
				tasks: tasks.filter(({ gardenId }) => gardenId === id),
				wishlist: wishlist.filter(({ gardenId }) => gardenId === id),
			},
		};
	} catch {
		return { status: 'error' };
	}
}
