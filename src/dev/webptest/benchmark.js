import encode, { init } from '@jsquash/webp/encode.js';
import { defaultOptions } from '@jsquash/webp/meta.js';
import { version } from '@jsquash/webp/package.json';
import scalar from '@jsquash/webp/codec/enc/webp_enc.wasm?url';
import simd from '@jsquash/webp/codec/enc/webp_enc_simd.wasm?url';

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
	return context;
}

async function compare(bitmap, file, variant, settings, wasm, urls, index) {
	const { width, height } = dimensions(bitmap, settings[variant]);
	const result = { variant, width, height, outputs: [] };
	const canvas = document.createElement('canvas');
	try {
		const pixels = await timed(result, 'resizeAndReadMs', () => {
			const context = draw(canvas, bitmap, width, height);
			return context.getImageData(0, 0, width, height);
		});

		for (const encoder of ['Canvas', 'jsquash']) {
			const native = encoder === 'Canvas';
			const quality = native ? settings.quality / 100 : settings.quality;
			const output = { encoder, quality, width, height };
			result.outputs.push(output);
			if (!native && wasm.error) {
				output.error = 'WASM initialization failed.';
				continue;
			}
			try {
				const data = await timed(output, 'encodeMs', () => native
					? nativeEncode(canvas, quality)
					: encode(pixels, { quality }));
				const blob = native ? data : new Blob([data], { type: 'image/webp' });
				output.mime = blob.type;
				output.bytes = blob.size;
				output.reductionPercent = 100 * (1 - blob.size / file.size);
				output.webp = await isWebp(blob);
				const extension = output.webp ? 'webp' : blob.type === 'image/png' ? 'png' : 'bin';
				output.download = `${index}-${file.name}-${variant}-${encoder}-q${settings.quality}.${extension}`;
				urls.set(output.download, URL.createObjectURL(blob));
			} catch (error) {
				output.error = String(error);
			}
		}
	} catch (error) {
		result.error = String(error);
	} finally {
		canvas.width = canvas.height = 0;
	}
	return result;
}

export function environment() {
	return {
		userAgent: navigator.userAgent, platform: navigator.platform,
		logicalProcessors: navigator.hardwareConcurrency, deviceMemoryGiB: navigator.deviceMemory ?? null,
		secureContext: globalThis.isSecureContext, online: navigator.onLine,
		execution: 'main thread', measuredPeakMemoryBytes: null,
	};
}

export async function benchmark(files, settings, urls, progress) {
	const wasm = { package: '@jsquash/webp', version, options: { ...defaultOptions, quality: settings.quality } };
	const report = {
		started: new Date().toISOString(), settings, wasm,
		native: 'HTMLCanvasElement.toBlob(image/webp)',
		environment: environment(),
		images: [],
	};
	try {
		await timed(wasm, 'initMs', () => init({
			locateFile(name) {
				wasm.binary = name;
				return name === 'webp_enc_simd.wasm' ? simd : scalar;
			},
		}));
	} catch (error) {
		wasm.error = String(error);
	}

	for (const [index, file] of files.entries()) {
		progress(`Processing ${index + 1} of ${files.length} · ${file.name}`);
		const image = { name: file.name, declaredMime: file.type, bytes: file.size, lastModified: file.lastModified, variants: [] };
		report.images.push(image);
		let bitmap;
		try {
			image.mime = await inputType(file);
			bitmap = await timed(image, 'decodeMs', () => createImageBitmap(file));
			image.width = bitmap.width;
			image.height = bitmap.height;
			for (const variant of ['display', 'thumbnail']) {
				image.variants.push(await compare(bitmap, file, variant, settings, wasm, urls, index + 1));
			}
		} catch (error) {
			image.error = String(error);
		} finally {
			bitmap?.close();
		}
	}
	return report;
}
