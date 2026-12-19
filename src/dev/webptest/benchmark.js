export const defaults = { quality: 80, display: 1920, thumbnail: 256 };

export async function inputType(file) {
	const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
	if (/\.jpe?g$/i.test(file.name) && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
	if (/\.png$/i.test(file.name) && bytes.join() === '137,80,78,71,13,10,26,10') return 'image/png';
	throw new Error('Expected a JPEG or PNG with a matching .jpg, .jpeg or .png extension.');
}

export function dimensions({ width, height }, limit) {
	const scale = Math.min(1, limit / Math.max(width, height));
	return {
		width: Math.max(1, Math.round(width * scale)),
		height: Math.max(1, Math.round(height * scale)),
	};
}

export async function timed(record, key, action) {
	const start = performance.now();
	try {
		return await action();
	} finally {
		record[key] = performance.now() - start;
	}
}

export function nativeEncode(canvas, quality) {
	return new Promise((resolve, reject) => canvas.toBlob(
		blob => blob ? resolve(blob) : reject(new Error('Canvas returned no image.')),
		'image/webp', quality
	));
}

export async function isWebp(blob) {
	const header = String.fromCharCode(...new Uint8Array(await blob.slice(0, 12).arrayBuffer()));
	return blob.type === 'image/webp' && /^RIFF[\s\S]{4}WEBP$/.test(header);
}

export function draw(canvas, bitmap, width, height) {
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext('2d');
	if (!context) throw new Error('Canvas unavailable at this size.');
	context.imageSmoothingQuality = 'high';
	context.drawImage(bitmap, 0, 0, width, height);
}

export function environment() {
	return {
		userAgent: navigator.userAgent, platform: navigator.platform,
		logicalProcessors: navigator.hardwareConcurrency, deviceMemoryGiB: navigator.deviceMemory ?? null,
		secureContext: globalThis.isSecureContext, online: navigator.onLine,
		execution: 'main thread', measuredPeakMemoryBytes: null,
	};
}
