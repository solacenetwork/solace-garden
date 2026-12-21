export { dimensions, draw, isWebp, nativeEncode } from '../../services/photoCanvas.js';

export const defaults = { quality: 80, display: 1920, thumbnail: 256 };

export async function inputType(file) {
	const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
	if (/\.jpe?g$/i.test(file.name) && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
	if (/\.png$/i.test(file.name) && bytes.join() === '137,80,78,71,13,10,26,10') return 'image/png';
	throw new Error('Expected a JPEG or PNG with a matching .jpg, .jpeg or .png extension.');
}

export async function timed(record, key, action) {
	const start = performance.now();
	try {
		return await action();
	} finally {
		record[key] = performance.now() - start;
	}
}

export function environment() {
	return {
		userAgent: navigator.userAgent, platform: navigator.platform,
		logicalProcessors: navigator.hardwareConcurrency, deviceMemoryGiB: navigator.deviceMemory ?? null,
		secureContext: globalThis.isSecureContext, online: navigator.onLine,
		execution: 'main thread', measuredPeakMemoryBytes: null,
	};
}
