import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createPhotoMetadata, hashDisplayBlob, validateMediaDataRecord } from '../storage/mediaValidation.js';
import { preparePhoto } from './photoProcessing.js';

const file = new File([Uint8Array.of(255, 216, 255)], 'photo.jpg', { lastModified: 0 });
const now = new Date(2026, 5, 20, 12);
const webp = text => new Blob(['RIFF1234WEBP', text], { type: 'image/webp' });
let bitmap, canvases, outputs, events, failDraw;

beforeEach(() => {
	events = [];
	canvases = [];
	outputs = [webp('display'), webp('thumbnail')];
	failDraw = -1;
	bitmap = { width: 4000, height: 3000, close: vi.fn(() => events.push('close')) };
	vi.stubGlobal('createImageBitmap', vi.fn(async () => bitmap));
	vi.stubGlobal('document', { createElement() {
		const i = canvases.length;
		const context = {
			save: vi.fn(), restore: vi.fn(), transform: vi.fn(),
			drawImage: vi.fn(() => {
				events.push(['draw', canvas.width, canvas.height]);
				if (i === failDraw) throw Error('draw');
			}),
		};
		const canvas = {
			context, getContext: vi.fn(() => context),
			toBlob: vi.fn(callback => {
				events.push(['encode', canvas.width, canvas.height, canvases[0].width]);
				if (outputs[i] instanceof Error) throw outputs[i];
				queueMicrotask(() => {
					events.push('encoded');
					callback(outputs[i]);
				});
			}),
		};
		canvases.push(canvas);
		return canvas;
	} });
});

afterEach(() => {
	vi.unstubAllGlobals();
	for (const canvas of canvases) expect(canvas).toMatchObject({ width: 0, height: 0 });
	if (canvases.length) expect(bitmap.close).toHaveBeenCalledOnce();
});

it('re-encodes oriented WebP sequentially and prepares compatible Media fields', async () => {
	// WebP EXIF chunk containing TIFF orientation 6.
	const rotated = new File([Buffer.from(
		'524946462600000057454250455849461a00000049492a0008000000010012010300010000000600000000000000',
		'hex')], 'rotated.webp', { lastModified: 0 });
	const result = await preparePhoto(rotated, now);
	expect(result.status).toBe('prepared');
	expect(events).toEqual([
		['draw', 1440, 1920], 'close', ['encode', 1440, 1920, 1440], 'encoded',
		['draw', 192, 256], ['encode', 192, 256, 0], 'encoded',
	]);
	const [display, thumb] = canvases;
	expect(display.context.transform).toHaveBeenCalledWith(0, 1, -1, 0, 1440, 0);
	expect(display.context.drawImage).toHaveBeenCalledWith(bitmap, 0, 0, 1920, 1440);
	expect(thumb.context.drawImage).toHaveBeenCalledWith(display, 0, 0, 192, 256);
	for (const canvas of canvases) {
		expect(canvas.getContext).toHaveBeenCalledWith('2d', { alpha: true });
		expect(canvas.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/webp', 0.8);
	}
	const { metadata, pair } = result;
	expect(metadata).toMatchObject({
		originalWidth: 4000, originalHeight: 3000, originalFilename: rotated.name,
		photoDate: '2026-06-20', importedAt: now.toISOString(), contentHash: await hashDisplayBlob(outputs[0]),
	});
	expect(pair.displayBlob).toBe(outputs[0]);
	expect(pair.thumbBlob).toBe(outputs[1]);
	const id = crypto.randomUUID();
	createPhotoMetadata({ ...metadata, id, createdAt: metadata.importedAt, updatedAt: metadata.importedAt });
	validateMediaDataRecord({ ...pair, id, collectionId: crypto.randomUUID() });
});

it.each([
	[100, 50, 100, 50, 100, 50],
	[256, 256, 256, 256, 256, 256],
	[450, 900, 450, 900, 128, 256],
	[6000, 4000, 1920, 1280, 256, 171],
	[1, 9000, 1, 1920, 1, 256],
])('fits %i x %i without enlargement or cropping', async (width, height, dw, dh, tw, th) => {
	Object.assign(bitmap, { width, height });
	expect((await preparePhoto(file)).status).toBe('prepared');
	expect(canvases[0].context.drawImage).toHaveBeenCalledWith(bitmap, 0, 0, dw, dh);
	expect(canvases[1].context.drawImage).toHaveBeenCalledWith(canvases[0], 0, 0, tw, th);
});

for (const [index, variant] of ['display', 'thumbnail'].entries()) {
	it.each([
		['null', null], ['empty', new Blob([], { type: 'image/webp' })],
		['fallback', new Blob(['RIFF1234WEBP'], { type: 'image/png' })],
		['wrong signature', new Blob(['png'], { type: 'image/webp' })],
		['exception', Error('encoder unavailable')],
	])(`rejects ${variant} encoding failure (%s) without a partial pair`, async (_, output) => {
		outputs[index] = output;
		expect(await preparePhoto(file)).toEqual({ status: 'failed', reason: variant + '-encode-failed' });
		expect(canvases).toHaveLength(index + 1);
	});

	it(`cleans up after ${variant} drawing fails`, async () => {
		failDraw = index;
		expect(await preparePhoto(file)).toEqual({ status: 'failed', reason: variant + '-draw-failed' });
		expect(canvases[index].toBlob).not.toHaveBeenCalled();
	});
}

it('releases canvases before a failed display hash read', async () => {
	let sizes;
	outputs[0].arrayBuffer = async () => {
		sizes = canvases.map(canvas => canvas.width);
		throw Error('read');
	};
	expect(await preparePhoto(file)).toEqual({ status: 'failed', reason: 'hash-failed' });
	expect(sizes).toEqual([0, 0]);
});

it('propagates input outcomes before allocating canvases', async () => {
	expect(await preparePhoto(new File(['GIF89a'], 'a.gif'))).toEqual({ status: 'skipped', reason: 'unsupported-format' });
	createImageBitmap.mockRejectedValueOnce(Error());
	expect(await preparePhoto(file)).toEqual({ status: 'failed', reason: 'decode-failed' });
	expect(canvases).toHaveLength(0);
});
