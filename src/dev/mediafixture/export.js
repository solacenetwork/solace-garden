import { isWebp } from '../../services/photoCanvas.js';
import sources from '../../../tests/fixtures/sample-media/SOURCES.md?raw';
import { validatePrepared, verifyPair } from '../../services/media.js';
import { writeBackupZip } from '../../services/backup/zip.js';
import { readMediaFixture } from '../../storage/dexie/mediaFixture.js';
import { validateTagRecord } from '../../storage/mediaValidation.js';
import { validateRecordId } from '../../storage/validation.js';

export function parseSources(markdown = sources) {
	const lines = markdown.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
	const header = lines.findIndex(line => /^\|\s*Original filename\s*\|/.test(line));
	const cells = line => line.split('|').slice(1, -1).map(value => value.trim());
	if (header < 0 || cells(lines[header])[2] !== 'Garden' || !/^\|[-| ]+\|$/.test(lines[header + 1])) {
		throw new Error('Invalid SOURCES.md table.');
	}
	const allowed = new Map();
	for (const line of lines.slice(header + 2)) {
		const columns = cells(line);
		const [filename, , references] = columns;
		if (!line.startsWith('|') || !line.endsWith('|') || columns.length !== 5 || !filename || allowed.has(filename)) {
			throw new Error(`Invalid or duplicate source row — ${line}`);
		}
		const ids = references ? references.split(',').map(id => id.trim()) : [];
		for (const id of ids) validateRecordId(id);
		allowed.set(filename, ids);
	}
	if (!allowed.size) throw new Error('Empty SOURCES.md table.');
	return allowed;
}

async function checkWebP(blob) {
	if (!await isWebp(blob)) throw new Error('Invalid WebP header.');
	const bitmap = await createImageBitmap(blob);
	bitmap.close();
}

export async function inspectFixture(allowed = parseSources(), dependencies) {
	const { collection, media, gardens, drafts, gardenMedia, tags, pairs, unmatched } = await readMediaFixture(allowed, dependencies);
	const covers = [
		...gardens.map(row => ({ kind: 'garden', id: row.id, thumbnailMediaId: row.thumbnailMediaId })),
		...drafts.filter(row => row.kind === 'garden').map(row =>
			({ kind: 'draft', id: row.id, subjectId: row.subjectId, thumbnailMediaId: row.fields?.thumbnailMediaId })),
	];
	const manifest = { collection, media: [], gardenMedia: [], covers: [], tags: [], mediaData: [] };
	const issues = [];
	const excluded = media.filter(row => !allowed.has(row.originalFilename))
		.map(row => `${row.originalFilename || '(no filename)'} — ${row.id}`);
	const files = [];
	for (const [filename, ids] of allowed) {
		const matches = media.filter(row => row.originalFilename === filename);
		if (!matches.length) issues.push(`Missing metadata — ${filename}`);
		if (matches.length > 1) issues.push(`Ambiguous — ${filename} (${matches.map(row => row.id).join(', ')})`);
		if (matches.length !== 1) continue;
		const [metadata] = matches;
		const pair = pairs.get(metadata.id);
		for (const id of ids) {
			const refs = covers.filter(row => row.id === id);
			if (refs.length !== 1 || refs[0].thumbnailMediaId !== metadata.id) {
				issues.push(`Unmatched cover — ${filename} — ${id}`);
			}
		}
		try {
			if (!pair?.displayBlob || !pair.thumbBlob) throw new Error('Missing display image or thumbnail.');
			const references = covers.filter(row => row.thumbnailMediaId === metadata.id);
			for (const ref of references) {
				validateRecordId(ref.id);
				if (ref.kind === 'draft' && ref.subjectId !== null) validateRecordId(ref.subjectId);
			}
			const associations = gardenMedia.filter(row => row.mediaId === metadata.id);
			validatePrepared({ metadata, pair, associations }, collection.collectionId);
			for (const link of associations) {
				if (!gardens.some(row => row.id === link.gardenId)) throw new Error(`Missing Garden ${link.gardenId}`);
			}
			for (const id of metadata.tagIds) validateTagRecord(tags.find(tag => tag.id === id));
			await verifyPair(metadata, pair, collection.collectionId);
			const { displayBlob, thumbBlob, ...fields } = pair;
			await checkWebP(displayBlob);
			await checkWebP(thumbBlob);
			const display = `display/${metadata.id}.webp`;
			const thumbnail = `thumbnails/${metadata.id}.webp`;
			files.push([display, displayBlob], [thumbnail, thumbBlob]);
			manifest.mediaData.push({ ...fields, display, thumbnail });
			manifest.media.push(metadata);
			manifest.gardenMedia.push(...associations);
			manifest.covers.push(...references);
		} catch (error) {
			issues.push(`${filename} — ${error.message}`);
		}
	}
	manifest.tags = tags.filter(tag => manifest.media.some(row => row.tagIds.includes(tag.id)));
	const summary = {
		collection, total: allowed.size, verified: manifest.media.length, issues, excluded, unmatched,
		covers: manifest.covers.length, associations: manifest.gardenMedia.length,
	};
	if (issues.length) return summary;
	return {
		...summary,
		async zip() {
			const members = [{ path: 'sample-media.json', bytes: new TextEncoder().encode(JSON.stringify(manifest, null, 2)) }];
			for (const [path, blob] of files) members.push({ path, bytes: new Uint8Array(await blob.arrayBuffer()) });
			return writeBackupZip(members);
		},
	};
}
