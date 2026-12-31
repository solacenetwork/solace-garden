import { readFile, realpath } from 'node:fs/promises';
import { resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { validateBackupDataset } from '../../src/services/backup/datasetValidation.js';
import { CONTROL_DATABASE_NAME } from '../../src/storage/dexie/constants.js';
import { hashDisplayBlob, validateMediaDataRecord } from '../../src/storage/mediaValidation.js';
import { APP_ORIGIN } from './fixture-state.mjs';

const root = resolve('tests/fixtures/sample-media');

async function readBinary(path, read) {
	const file = resolve(root, path);
	if (await realpath(file) !== file) throw new Error(`Unexpected symbolic link: ${path}`);
	const bytes = await read(file);
	if (bytes.toString('latin1', 0, 4) !== 'RIFF' || bytes.toString('latin1', 8, 12) !== 'WEBP' ||
		bytes.readUInt32LE(4) !== bytes.length - 8) throw new Error(`Invalid WebP: ${path}`);
	return bytes;
}

function database(base, name, stores) {
	const db = base.fixture.origins[0].indexedDB.find(item => item.name === name);
	const rows = Object.fromEntries(db.stores.filter(store => !stores || stores.includes(store.name))
		.map(store => [store.name, store.records.map(row => row.value)]));
	return { name, version: db.version, rows };
}

export function planMedia(base, manifest) {
	const { collection, media, tags, gardenMedia, covers, mediaData } = manifest;
	if (![media, tags, gardenMedia, covers, mediaData].every(Array.isArray) || !media.length) {
		throw new Error('Expected a nonempty sample media manifest with all record arrays.');
	}
	const garden = database(base, base.activeDatabaseName, ['collection', 'gardens', 'drafts', 'media', 'tags', 'gardenMedia']);
	if (!isDeepStrictEqual(collection, garden.rows.collection[0])) throw new Error('Media fixture collection mismatch.');
	for (const name of ['media', 'tags', 'gardenMedia']) {
		if (garden.rows[name].length) throw new Error(`Expected an empty base ${name} store.`);
	}
	const next = structuredClone(garden.rows);
	Object.assign(next, { media, tags, gardenMedia });
	const ids = new Set(media.map(row => row.id));
	for (const cover of covers) {
		const { kind, id, thumbnailMediaId } = cover;
		const target = kind === 'garden' ? next.gardens.find(row => row.id === id)
			: next.drafts.find(row => row.id === id && row.kind === 'garden' && row.subjectId === cover.subjectId)?.fields;
		if (!['garden', 'draft'].includes(kind) || !target || target.thumbnailMediaId != null || !ids.has(thumbnailMediaId)) {
			throw new Error(`Invalid or duplicate ${kind} cover ${id} for photo ${thumbnailMediaId}.`);
		}
		target.thumbnailMediaId = thumbnailMediaId;
	}
	const dataset = database(base, garden.name).rows;
	const { errors } = validateBackupDataset({ ...dataset, ...next });
	if (errors.length) throw new Error(`Invalid media dataset: ${JSON.stringify(errors)}`);
	const pairs = new Map(mediaData.map(row => [row.id, row]));
	if (pairs.size !== mediaData.length || pairs.size !== media.length) throw new Error('Expected one binary pair per photo.');
	for (const photo of media) {
		const pair = pairs.get(photo.id);
		if (photo.status !== 'active' || !pair || pair.collectionId !== collection.collectionId ||
			['originalFilename', 'photoDate', 'importedAt'].some(key => pair[key] !== photo[key]) ||
			pair.display !== `display/${photo.id}.webp` || pair.thumbnail !== `thumbnails/${photo.id}.webp`) {
			throw new Error(`Invalid binary metadata or paths for photo ${photo.id}.`);
		}
	}
	return {
		origin: APP_ORIGIN, garden, next,
		control: database(base, CONTROL_DATABASE_NAME, ['configuration', 'collectionRegistry']),
		images: database(base, base.activeMediaDatabaseName, ['identity', 'mediaData']),
	};
}

export async function readMediaFixture(base, read = readFile) {
	const manifest = JSON.parse(await read(root + '.json', 'utf8'));
	const plan = planMedia(base, manifest);
	const binaries = [];
	for (const { display, thumbnail, ...fields } of manifest.mediaData) {
		const photo = manifest.media.find(row => row.id === fields.id);
		const displayBytes = await readBinary(display, read);
		const thumbBytes = await readBinary(thumbnail, read);
		const displayBlob = new Blob([displayBytes], { type: 'image/webp' });
		const thumbBlob = new Blob([thumbBytes], { type: 'image/webp' });
		validateMediaDataRecord({ ...fields, displayBlob, thumbBlob }, { collectionId: base.collectionId, mediaId: photo.id });
		if (await hashDisplayBlob(displayBlob) !== photo.contentHash) throw new Error(`Display hash mismatch: ${display}`);
		binaries.push({ fields, display: displayBytes.toString('base64'), thumbnail: thumbBytes.toString('base64') });
	}
	const drafts = manifest.covers.filter(row => row.kind === 'draft').length;
	const summary = `${binaries.length} photos and WebP pairs, ${manifest.covers.length - drafts} Garden covers, ${drafts} draft covers, ${manifest.tags.length} tags, ${manifest.gardenMedia.length} associations`;
	return { ...plan, binaries, summary };
}

export function missingSimulation(plan, missing) {
	const id = '8faddc14-44f6-4eb6-bae2-a8b684882e72';
	const garden = plan.next.gardens.find(row => row.name === 'Sunflowers' && row.thumbnailMediaId === id);
	const photo = plan.next.media.find(row => row.id === id);
	if (!garden || !photo || !plan.binaries.some(row => row.fields.id === id)) {
		throw new Error(`Expected the Sunflowers Garden cover photograph ${id}.`);
	}
	const fields = { thumbnail: ['thumbBlob'], display: ['displayBlob'], both: ['thumbBlob', 'displayBlob'] }[missing];
	if (!Array.isArray(fields)) throw new Error('Invalid missing media simulation.');
	return {
		id, fields,
		summary: `Missing ${missing} — ${garden.name} (${garden.id}), ${photo.originalFilename} (${id})`,
	};
}
