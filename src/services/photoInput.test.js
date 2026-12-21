import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { withPhotoInput } from './photoInput.js';

// Pillow-generated 3x2 images with a TIFF subdirectory and private camera make.
const samples = {
	jpeg: '/9j/4AAQSkZJRgABAQAAAQABAAD/4QBuRXhpZgAATU0AKgAAAAgAAwEPAAIAAAAOAAAAMgESAAMAAAABAAYAAIdpAAQAAAABAAAAQAAAAABQcml2YXRlQ2FtZXJhAAABkAMAAgAAABQAAABSAAAAADIwMjQ6MDI6MjkgMjM6NTk6NTgA/9sAQwAIBgYHBgUIBwcHCQkICgwUDQwLCwwZEhMPFB0aHx4dGhwcICQuJyAiLCMcHCg3KSwwMTQ0NB8nOT04MjwuMzQy/9sAQwEJCQkMCwwYDQ0YMiEcITIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIy/8AAEQgAAgADAwEiAAIRAQMRAf/EABUAAQEAAAAAAAAAAAAAAAAAAAAI/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/EABQBAQAAAAAAAAAAAAAAAAAAAAD/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCfwAf/2Q==',
	png: 'iVBORw0KGgoAAAANSUhEUgAAAAMAAAACCAIAAAASFvFNAAAAZmVYSWZNTQAqAAAACAADAQ8AAgAAAA4AAAAyARIAAwAAAAEABgAAh2kABAAAAAEAAABAAAAAAFByaXZhdGVDYW1lcmEAAAGQAwACAAAAFAAAAFIAAAAAMjAyNDowMjoyOSAyMzo1OTo1OADfQQJYAAAAC0lEQVR42mNgwAQAABQAAe5aaQkAAAAASUVORK5CYII=',
	webp: 'UklGRqQAAABXRUJQVlA4WAoAAAAIAAAAAgAAAQAAVlA4IBgAAAAwAQCdASoDAAIAAUAmJaQAA3AA/v02aABFWElGZgAAAE1NACoAAAAIAAMBDwACAAAADgAAADIBEgADAAAAAQAGAACHaQAEAAAAAQAAAEAAAAAAUHJpdmF0ZUNhbWVyYQAAAZADAAIAAAAUAAAAUgAAAAAyMDI0OjAyOjI5IDIzOjU5OjU4AA==',
};

const now = new Date(2026, 0, 1, 0, 15);
const modified = new Date(2023, 11, 31, 23, 58).getTime();
const bytes = format => Buffer.from(samples[format], 'base64');
const file = (data, lastModified = modified) => new File([data], 'wrong.gif', { type: 'image/gif', lastModified });
const metadata = (_, fields) => fields;
let bitmap;

beforeEach(() => {
	bitmap = { width: 3, height: 2, close: vi.fn() };
	vi.stubGlobal('createImageBitmap', vi.fn(async () => bitmap));
});
afterEach(() => vi.unstubAllGlobals());

it.each(Object.keys(samples))('uses %s bytes and removes EXIF before decoding', async format => {
	const source = file(bytes(format));
	const result = await withPhotoInput(source, async (image, fields, type) => {
		expect(type).toBe('image/' + format);
		expect(image).toMatchObject({ width: 2, height: 3 });
		await Promise.resolve();
		expect(bitmap.close).not.toHaveBeenCalled();
		return fields;
	}, now);
	expect(result).toEqual({ status: 'accepted', value: {
		photoDate: '2024-02-29', photoTime: '23:59:58', photoDateSource: 'exif', year: 2024,
		importedAt: now.toISOString(), originalFilename: source.name, originalSize: source.size,
		originalWidth: 3, originalHeight: 2,
	} });
	const [blob] = createImageBitmap.mock.calls[0];
	const decoded = Buffer.from(await blob.arrayBuffer());
	expect(decoded.includes('PrivateCamera')).toBe(false);
	expect(decoded.includes('2024:')).toBe(false);
	if (format === 'webp') {
		expect(decoded.readUInt32LE(4)).toBe(decoded.length - 8);
		expect(decoded[20] & 8).toBe(0);
	}
	expect(Buffer.from(await source.arrayBuffer())).toEqual(bytes(format));
	expect(bitmap.close).toHaveBeenCalledTimes(1);
});

it.each([
	[1, 'ABCD'], [2, 'BADC'], [3, 'CDAB'], [4, 'DCBA'],
	[5, 'ADCB'], [6, 'DABC'], [7, 'CBAD'], [8, 'BCDA'], [9, 'ABCD'],
])('maps clockwise corners for orientation %i', async (orientation, expected) => {
	const data = bytes('jpeg');
	data.writeUInt16BE(orientation, data.indexOf(Buffer.from('0112000300000001', 'hex')) + 8);
	const ctx = { save: vi.fn(), restore: vi.fn(), transform: vi.fn(), drawImage: vi.fn() };
	await withPhotoInput(file(data), image => image.draw(ctx, 30, 20));
	const [a,b,c,d,e,f] = ctx.transform.mock.calls[0];
	const [, , , w, h] = ctx.drawImage.mock.calls[0];
	const corners = {};
	[[0,0], [w,0], [w,h], [0,h]].forEach(([x,y], i) => {
		corners[[a*x + c*y + e, b*x + d*y + f]] = 'ABCD'[i];
	});
	expect(['0,0','30,0','30,20','0,20'].map(key => corners[key]).join('')).toBe(expected);
	expect(ctx.restore).toHaveBeenCalledOnce();
	expect(ctx.drawImage).toHaveBeenCalledOnce();
});

it.each(['2023:02:29 11:12:13', '2024:12:12 24:00:00', 'invalid date string'])('falls back to local file date for %s', async stamp => {
	const data = bytes('jpeg');
	data.write(stamp, data.indexOf('2024:'));
	expect((await withPhotoInput(file(data), metadata, now)).value).toMatchObject({
		photoDate: '2023-12-31', year: 2023, photoTime: null, photoDateSource: 'file',
	});
});

it.each([0, -1, NaN, 9e15])('uses local import date for damaged TIFF and unusable mtime %s', async time => {
	const data = bytes('jpeg');
	data.fill(0, data.indexOf('MM'), data.indexOf('MM') + 8);
	expect((await withPhotoInput(file(data, time), metadata, now)).value).toMatchObject({
		photoDate: '2026-01-01', year: 2026, photoTime: null, photoDateSource: 'import', importedAt: now.toISOString(),
	});
});

it('accepts absent EXIF and ignores animation marker text in unrelated chunks', async () => {
	const data = bytes('webp');
	data.write('XMP ', data.indexOf('EXIF'));
	data.write('ANIM', data.indexOf('PrivateCamera'));
	expect((await withPhotoInput(file(data), metadata)).value.photoDateSource).toBe('file');
});

it('skips unsupported and animated containers before native decode', async () => {
	const consume = vi.fn();
	expect(await withPhotoInput(new File(['GIF89a'], 'a.jpg', { type: 'image/jpeg' }), consume))
		.toEqual({ status: 'skipped', reason: 'unsupported-format' });
	const flagged = bytes('webp');
	flagged[20] |= 2;
	const png = bytes('png');
	png.write('acTL', png.indexOf('eXIf'));
	const odd = Buffer.from('RIFF....WEBPJUNK\x01\0\0\0x\0ANMF\0\0\0\0');
	for (const data of [flagged, png, odd]) {
		expect(await withPhotoInput(file(data), consume)).toEqual({ status: 'skipped', reason: 'animated-image' });
	}
	expect(createImageBitmap).not.toHaveBeenCalled();
	expect(consume).not.toHaveBeenCalled();
});

it('isolates read and decode failures and closes invalid bitmaps', async () => {
	const consume = vi.fn();
	const broken = { arrayBuffer: async () => { throw Error(); } };
	expect(await withPhotoInput(broken, consume)).toEqual({ status: 'failed', reason: 'read-failed' });
	createImageBitmap.mockRejectedValueOnce(Error());
	bitmap.width = 0;
	for (const data of [bytes('jpeg').subarray(0, 3), bytes('png')]) {
		expect(await withPhotoInput(file(data), consume)).toEqual({ status: 'failed', reason: 'decode-failed' });
	}
	expect(bitmap.close).toHaveBeenCalledOnce();
	expect(consume).not.toHaveBeenCalled();
});

it('restores the context and closes the bitmap on downstream errors', async () => {
	const restore = vi.fn();
	const ctx = { save() {}, restore, transform() {}, drawImage() { throw Error('draw'); } };
	await expect(withPhotoInput(file(bytes('jpeg')), image => image.draw(ctx, 2, 3))).rejects.toThrow('draw');
	expect(restore).toHaveBeenCalledOnce();
	expect(bitmap.close).toHaveBeenCalledOnce();
});

it.each(['jpeg', 'png', 'VP8X', 'VP8 ', 'VP8L'])('checks %s dimensions before native decode', async format => {
	function source(width) {
		const height = 8000;
		if (format === 'jpeg') {
			const jpeg = bytes('jpeg');
			const frame = jpeg.indexOf(Buffer.from([255, 192]));
			jpeg.writeUInt16BE(height, frame + 5);
			jpeg.writeUInt16BE(width, frame + 7);
			return jpeg;
		}
		if (format === 'png') {
			const png = bytes('png');
			png.writeUInt32BE(width, 16);
			png.writeUInt32BE(height, 20);
			return png;
		}
		const webp = Buffer.alloc(30);
		webp.write('RIFF');
		webp.writeUInt32LE(22, 4);
		webp.write('WEBP' + format, 8);
		webp.writeUInt32LE(10, 16);
		if (format === 'VP8L') {
			webp[20] = 47;
			webp.writeUInt32LE(width - 1 + (height - 1) * 16384, 21);
		} else if (format === 'VP8X') {
			webp.writeUIntLE(width - 1, 24, 3);
			webp.writeUIntLE(height - 1, 27, 3);
		} else {
			webp.writeUInt16LE(width, 26);
			webp.writeUInt16LE(height, 28);
		}
		return webp;
	}
	expect(await withPhotoInput(file(source(8001)), metadata)).toEqual({ status: 'skipped', reason: 'source-too-large' });
	expect(createImageBitmap).not.toHaveBeenCalled();
	bitmap.width = bitmap.height = 8000;
	expect((await withPhotoInput(file(source(8000)), metadata)).status).toBe('accepted');
});

it('closes unexpectedly oversized decoded rasters before drawing', async () => {
	bitmap.width = 8001;
	bitmap.height = 8000;
	const draw = vi.fn();
	expect((await withPhotoInput(file(bytes('png')), draw)).reason).toBe('source-too-large');
	expect(draw).not.toHaveBeenCalled();
	expect(bitmap.close).toHaveBeenCalledOnce();
});
