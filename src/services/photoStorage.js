import { ValidationError } from '../storage/errors.js';

const key = 'solace-garden.photo-limit-mb';
const MB = 1_000_000;
const valid = value => Number.isSafeInteger(value * MB) && value >= 100 && value % 100 === 0;

function readLimit() {
	try {
		const value = Number(globalThis.localStorage?.getItem(key));
		if (valid(value)) return value;
	} catch {
		// Device preferences may be disabled.
	}
	return 300;
}

export function photoUsage(usedBytes, limitMB = readLimit()) {
	const limitBytes = limitMB * MB;
	return { usedBytes, limitMB, remainingBytes: Math.max(0, limitBytes - usedBytes), warning: usedBytes >= limitBytes * 0.8 };
}

export async function setPhotoLimit(storage, limitMB) {
	if (typeof limitMB !== 'number' || !valid(limitMB)) throw new ValidationError('INVALID_PHOTO_LIMIT', 'Expected 100 MB steps.');
	const used = await storage.photoBytes();
	if (used > limitMB * MB) throw new ValidationError('PHOTO_LIMIT', 'Limit is below stored photo usage.');
	globalThis.localStorage.setItem(key, String(limitMB));
	return photoUsage(used, limitMB);
}

export function pairBytes(pair) {
	return (pair.displayBlob instanceof Blob ? pair.displayBlob.size : 0) +
		(pair.thumbBlob instanceof Blob ? pair.thumbBlob.size : 0);
}

async function browserFree() {
	try {
		const { quota, usage } = await globalThis.navigator?.storage?.estimate();
		if ([quota, usage].every(n => Number.isFinite(n) && n >= 0)) return Math.max(0, quota - usage);
	} catch {
		// Actual writes can still fail with QuotaExceededError.
	}
	return null;
}

export async function checkCapacity(storage, bytes, batch) {
	const used = await storage.photoBytes();
	const usage = photoUsage(used);
	if (bytes > usage.remainingBytes) throw new ValidationError('PHOTO_LIMIT', 'Photo storage limit reached.');
	let free = await browserFree();
	if (free !== null) {
		// Estimates can lag writes. Charge growth since the previous observation
		// only when it isn't already reflected in the new free space.
		if (batch.previous) free = Math.min(free, batch.previous.free - (used - batch.previous.used));
		batch.previous = { free, used };
		const reserve = Math.max(50 * MB, 2 * await storage.gardenBytes());
		if (bytes > free - reserve) throw new ValidationError('GARDEN_SPACE', 'Insufficient space after Garden protection.');
	}
	return photoUsage(used + bytes, usage.limitMB);
}
