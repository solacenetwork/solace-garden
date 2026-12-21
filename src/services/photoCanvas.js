export function dimensions({ width, height }, limit) {
	const scale = Math.min(1, limit / Math.max(width, height));
	return {
		width: Math.max(1, Math.round(width * scale)),
		height: Math.max(1, Math.round(height * scale)),
	};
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

export function prepareCanvas(canvas, { width, height }) {
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext('2d', { alpha: true });
	if (!context) throw new Error('Canvas unavailable at this size.');
	context.imageSmoothingQuality = 'high';
	return context;
}

export function draw(canvas, bitmap, width, height) {
	const context = prepareCanvas(canvas, { width, height });
	context.drawImage(bitmap, 0, 0, width, height);
}
