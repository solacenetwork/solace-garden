import { traceCamera } from '../dev/camera/recorder.js';
import { createReader } from 'exifreader/core';
import { tiff } from 'exifreader/formats';
import { DateTimeOriginal, Orientation } from 'exifreader/tags/exif';
import { photoYear } from '../storage/mediaValidation.js';

const reader = createReader({ formats: [tiff], tags: [Orientation, DateTimeOriginal] });

const tooLarge = (width, height) => width * height > 64_000_000;
const oversized = () => ({ status: 'skipped', reason: 'source-too-large' });

function matches(bytes, offset, text) {
	for (let i = 0; i < text.length; i++) {
		if (bytes[offset + i] !== text.charCodeAt(i)) return false;
	}
	return true;
}

// Walk container boundaries only. Remove EXIF before native decoding, including
// duplicate blocks, so reflected and rotated pixels have a single owner.
function inspect(bytes) {
	const view = new DataView(bytes.buffer);
	const blocks = [];
	function exif(start, payload, end, next) {
		if (matches(bytes, payload, 'Exif\0\0')) payload += 6;
		blocks.push({ start, data: bytes.subarray(payload, end), next });
	}

	if (matches(bytes, 0, '\xff\xd8\xff')) {
		let p = 2;
		while (bytes[p] === 0xff) {
			while (bytes[p] === 0xff) p++;
			const marker = bytes[p++];
			if (marker === 0xda || marker === 0xd9) break;
			if (marker === 1 || (marker >= 0xd0 && marker <= 0xd7)) continue;
			if (p + 2 > bytes.length) break;
			const size = view.getUint16(p);
			if (size < 2 || p + size > bytes.length) break;
			// SOF markers carry precision, height and width before the scan.
			if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker) &&
				size >= 7 && tooLarge(view.getUint16(p + 5), view.getUint16(p + 3))) return oversized();
			if (marker === 0xe1 && matches(bytes, p + 2, 'Exif\0\0')) {
				exif(p - 2, p + 2, p + size, p + size);
			}
			p += size;
		}
		return { type: 'image/jpeg', blocks };
	}

	const png = matches(bytes, 0, '\x89PNG\r\n\x1a\n');
	const webp = matches(bytes, 0, 'RIFF') && matches(bytes, 8, 'WEBP');
	if (!png && !webp) return { status: 'skipped', reason: 'unsupported-format' };

	let flags;
	for (let p = png ? 8 : 12; p + 8 <= bytes.length;) {
		const size = view.getUint32(p + (png ? 0 : 4), webp);
		const name = String.fromCharCode(...bytes.subarray(p + (png ? 4 : 0), p + (png ? 8 : 4)));
		const end = p + 8 + size;
		const next = end + (png ? 4 : size % 2);
		if (webp && name === 'VP8X' && size) flags = p + 8;
		if (png ? ['acTL', 'fcTL', 'fdAT'].includes(name) :
			name === 'ANIM' || name === 'ANMF' || (bytes[flags] & 2)) {
			return { status: 'skipped', reason: 'animated-image' };
		}
		if (next > bytes.length || (png && name === 'IEND')) break;
		const data = p + 8;
		if (png && name === 'IHDR' && size >= 8 &&
			tooLarge(view.getUint32(data), view.getUint32(data + 4))) return oversized();
		if (webp && name === 'VP8X' && size >= 10) {
			const edge = offset => 1 + view.getUint16(offset, true) + bytes[offset + 2] * 65536;
			if (tooLarge(edge(data + 4), edge(data + 7))) return oversized();
		}
		if (webp && name === 'VP8 ' && size >= 10 &&
			tooLarge(view.getUint16(data + 6, true) & 0x3fff, view.getUint16(data + 8, true) & 0x3fff)) return oversized();
		if (webp && name === 'VP8L' && size >= 5) {
			const packed = view.getUint32(data + 1, true);
			if (tooLarge(1 + (packed & 0x3fff), 1 + ((packed >>> 14) & 0x3fff))) return oversized();
		}
		if (name === (png ? 'eXIf' : 'EXIF')) exif(p, p + 8, end, next);
		p = next;
	}
	if (webp && blocks.length) {
		const removed = blocks.reduce((sum, block) => sum + block.next - block.start, 0);
		view.setUint32(4, bytes.length - 8 - removed, true);
		if (flags !== undefined) bytes[flags] &= ~0x08;
	}
	return { type: png ? 'image/png' : 'image/webp', blocks };
}

async function prepare(file) {
	const bytes = new Uint8Array(await file.arrayBuffer());
	const input = inspect(bytes);
	if (input.status) return input;
	const parts = [];
	let offset = 0;
	for (const { start, next } of input.blocks) {
		parts.push(bytes.subarray(offset, start));
		offset = next;
	}
	parts.push(bytes.subarray(offset));
	const blob = new Blob(parts, { type: input.type });
	try {
		if (input.blocks.length) {
			const { exif } = await reader.load(input.blocks[0].data.slice().buffer);
			return { blob, orientation: exif?.Orientation?.value, timestamp: exif?.DateTimeOriginal?.description };
		}
	} catch {
		// A damaged TIFF directory does not determine whether the pixels decode.
	}
	return { blob };
}

export function photoDates(timestamp, modified, now) {
	const importedAt = now.toISOString();
	const match = /^(\d{4}):(\d{2}):(\d{2}) ((?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d)$/.exec(timestamp);
	if (match && match[1] !== '0000') {
		const photoDate = match.slice(1, 4).join('-');
		try {
			return { importedAt, photoDate, year: photoYear(photoDate), photoTime: match[4], photoDateSource: 'exif' };
		} catch {
			// Impossible calendar date. Use the same fallback as absent EXIF.
		}
	}
	const fileDate = new Date(Number.isFinite(modified) && modified > 0 ? modified : NaN);
	const usable = fileDate.getFullYear() >= 1 && fileDate.getFullYear() <= 9999;
	const date = usable ? fileDate : now;
	const photoDate = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
		.map((value, i) => String(value).padStart(i ? 2 : 4, '0')).join('-');
	return { importedAt, photoDate, year: photoYear(photoDate), photoTime: null, photoDateSource: usable ? 'file' : 'import' };
}

// Canvas affine matrices in destination coordinates, indexed by TIFF orientation.
function drawable(bitmap, orientation) {
	const swapped = orientation >= 5;
	return {
		width: swapped ? bitmap.height : bitmap.width,
		height: swapped ? bitmap.width : bitmap.height,
		draw(context, width, height) {
			const transforms = [
				null, [1, 0, 0, 1, 0, 0], [-1, 0, 0, 1, width, 0],
				[-1, 0, 0, -1, width, height], [1, 0, 0, -1, 0, height],
				[0, 1, 1, 0, 0, 0], [0, 1, -1, 0, width, 0],
				[0, -1, -1, 0, width, height], [0, -1, 1, 0, 0, height],
			];
			context.save();
			try {
				context.transform(...transforms[orientation]);
				context.drawImage(bitmap, 0, 0, swapped ? height : width, swapped ? width : height);
			} finally {
				context.restore();
			}
		},
	};
}

// Await one consumer while the bitmap is live. Consumer errors belong to
// the next stage and must not be reported as input failures.
export async function withPhotoInput(file, consume, now = new Date()) {
	let input;
	try {
		if (__DIAGNOSTICS__) traceCamera('read-start');
		input = await prepare(file);
	} catch {
		return { status: 'failed', reason: 'read-failed' };
	}
	if (input.status) return input;
	let bitmap;
	try {
		if (__DIAGNOSTICS__) traceCamera('decode-start');
		bitmap = await createImageBitmap(input.blob);
	} catch {
		return { status: 'failed', reason: 'decode-failed' };
	}
	try {
		if (!bitmap.width || !bitmap.height) return { status: 'failed', reason: 'decode-failed' };
		if (tooLarge(bitmap.width, bitmap.height)) return oversized();
		const { orientation } = input;
		const image = drawable(bitmap, Number.isInteger(orientation) && orientation >= 1 && orientation <= 8 ? orientation : 1);
		const metadata = {
			...photoDates(input.timestamp, file.lastModified, now),
			originalFilename: file.name, originalSize: file.size,
			originalWidth: bitmap.width, originalHeight: bitmap.height,
		};
		const value = await consume(image, metadata, input.blob.type);
		return { status: 'accepted', value };
	} finally {
		bitmap.close();
	}
}
