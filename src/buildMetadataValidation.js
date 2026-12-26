export const REQUIRED_PROPERTIES = Object.freeze([
	'version',
	'configuration',
	'buildId',
	'builtAt',
	'gitCommit',
	'gitDirty',
]);
const BUILD_ID_PATTERN = /^\d{8}-\d{6}-[0-9a-f]{8}$/;
const UTC_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const GIT_COMMIT_PATTERN = /^[0-9a-f]{40}$/;

export class BuildFreshnessError extends Error {
	constructor(code, message = 'The deployed build could not be verified.', options) {
		super(message, options);
		this.name = 'BuildFreshnessError';
		this.code = code;
	}
}

function failValidation(code) {
	throw new BuildFreshnessError(code, 'The deployed build metadata is invalid.');
}

function buildIdTimestamp(builtAt) {
	return builtAt.slice(0, 19)
		.replaceAll('-', '')
		.replaceAll(':', '')
		.replace('T', '-');
}

export function validateProductionBuildInfo(value) {
	if (value === null || typeof value !== 'object' || Array.isArray(value)) {
		failValidation('invalid-metadata-object');
	}

	for (const property of REQUIRED_PROPERTIES) {
		if (!Object.hasOwn(value, property)) failValidation('missing-metadata-property');
	}

	if (typeof value.version !== 'string' || value.version.trim().length === 0) {
		failValidation('invalid-version');
	}
	if (typeof value.buildId !== 'string' || !BUILD_ID_PATTERN.test(value.buildId)) {
		failValidation(value.buildId === 'development' ? 'development-metadata' : 'invalid-build-id');
	}
	if (!['production', 'diagnostic'].includes(value.configuration)) failValidation('invalid-configuration');
	if (typeof value.builtAt !== 'string' || !UTC_TIMESTAMP_PATTERN.test(value.builtAt)) {
		failValidation('invalid-built-at');
	}

	const builtAtMilliseconds = Date.parse(value.builtAt);
	if (!Number.isFinite(builtAtMilliseconds)
		|| new Date(builtAtMilliseconds).toISOString() !== value.builtAt) {
		failValidation('invalid-built-at');
	}
	if (value.buildId.slice(0, 15) !== buildIdTimestamp(value.builtAt)) {
		failValidation('inconsistent-build-timestamp');
	}
	if (value.gitCommit !== null
		&& (typeof value.gitCommit !== 'string' || !GIT_COMMIT_PATTERN.test(value.gitCommit))) {
		failValidation('invalid-git-commit');
	}
	if (value.gitDirty !== null && typeof value.gitDirty !== 'boolean') {
		failValidation('invalid-git-dirty');
	}

	return Object.freeze(Object.fromEntries(
		REQUIRED_PROPERTIES.map((property) => [property, value[property]]),
	));
}

