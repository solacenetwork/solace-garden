import { ValidationError } from '../../storage/errors.js';
import { BackupArchiveError } from './archiveLimits.js';
import { validateBackupDataset } from './datasetValidation.js';
import { BACKUP_DEFINITION, recordDefinitions } from './definition.js';
import { extractBackupArchive } from './extract.js';
import { validateBackupManifest, verifyBackupPayloadMetadata } from './manifest.js';

const { manifestPath, payloads } = BACKUP_DEFINITION;
const paths = new Map(recordDefinitions.map(member => [member.store, member.path]));

function parseMember(bytes) {
	let text;
	try {
		text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
	} catch {
		throw new ValidationError('INVALID_UTF8', 'Member must contain valid UTF-8.');
	}
	try {
		return JSON.parse(text);
	} catch {
		// Engine syntax errors can quote private record text.
		throw new ValidationError('INVALID_JSON', 'Member must contain a complete JSON document.');
	}
}

function datasetIssue(issue) {
	return { category: 'dataset', path: paths.get(issue.store), ...issue };
}

// Give the page a chance to process Cancel between synchronous parsing stages.
async function checkpoint(signal) {
	if (!signal) return;
	signal.throwIfAborted();
	await new Promise(resolve => setTimeout(resolve, 0));
	signal.throwIfAborted();
}

async function scan(file, mode, { signal, limits } = {}) {
	const report = { formatVersion: null, errors: [], warnings: [], inventory: [], statistics: {} };
	let category = 'archive';
	let path;
	try {
		const { members, archiveBytes, extractedBytes } = await extractBackupArchive(file, { signal, limits });
		report.statistics = { archiveBytes, extractedBytes, payloadBytes: extractedBytes - members.get(manifestPath).byteLength };
		report.inventory = [...members].map(([path, bytes]) => ({ path, bytes: bytes.byteLength }));
		category = 'manifest';
		path = manifestPath;
		const manifest = parseMember(members.get(path));
		if (Number.isSafeInteger(manifest?.formatVersion)) report.formatVersion = manifest.formatVersion;
		validateBackupManifest(manifest);
		report.manifest = manifest;
		if (mode === 'manifest') return { report };

		const { collectionId, collectionName } = manifest;
		const dataset = { collection: [{ id: 'main', collectionId, collectionName }] };
		const actual = report.inventory.filter(member => member.path !== manifestPath);
		for (const member of payloads) {
			await checkpoint(signal);
			path = member.path;
			category = member.kind === 'records' ? 'payload' : 'configuration';
			const value = parseMember(members.get(path));
			if (member.kind === 'records') {
				if (!Array.isArray(value)) throw new ValidationError('REQUIRED_BACKUP_STORE', 'Expected a JSON array of records.');
				actual.find(entry => entry.path === path).recordCount = value.length;
				dataset[member.store] = value;
			} else {
				member.validate(value);
				report.configuration = value;
			}
		}
		report.statistics.totalRecords = actual.reduce((sum, entry) => sum + (entry.recordCount ?? 0), 0);
		category = 'metadata';
		path = manifestPath;
		verifyBackupPayloadMetadata(manifest, actual);
		if (mode === 'validate') {
			await checkpoint(signal);
			const result = validateBackupDataset(dataset);
			report.errors = result.errors.map(datasetIssue);
			report.warnings = result.warnings.map(datasetIssue);
			await checkpoint(signal);
			if (result.valid) return { report, dataset };
		}
	} catch (error) {
		signal?.throwIfAborted();
		if (!(error instanceof BackupArchiveError || error instanceof ValidationError)) throw error;
		if (category === 'metadata') {
			path = payloads.find(member => error.field?.startsWith(member.path + '.'))?.path ?? manifestPath;
		}
		report.errors.push({ category, code: error.code, message: error.message, path: error.path ?? path, field: error.field });
	}
	return { report };
}

// Restoration consumes the exact records checked by this invocation. Public
// diagnostic reports never carry a dataset or grant permission to restore.
export async function validateForRestore(file, options) {
	const { report, dataset } = await scan(file, 'validate', options);
	return { report: { ...report, valid: dataset !== undefined }, dataset };
}

async function validate(file, options) {
	return (await validateForRestore(file, options)).report;
}

export const BackupValidator = Object.freeze({
	validate,
	async isValid(file, options) {
		return (await validate(file, options)).valid;
	},
});

// Inspection intentionally has no validity flag. Never reuse its results to validate.
export async function inspectBackup(file, { manifestOnly = false, ...options } = {}) {
	return (await scan(file, manifestOnly ? 'manifest' : 'contents', options)).report;
}
