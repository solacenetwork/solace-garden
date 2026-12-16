import { afterEach, expect, it, vi } from 'vitest';
import { readFile } from 'node:fs/promises';
import encode, { init } from '@jsquash/webp/encode.js';
import { benchmark, defaults, dimensions, inputType } from './benchmark.js';

vi.mock('@jsquash/webp/encode.js', () => ({ init: vi.fn(), default: vi.fn() }));
afterEach(() => {
	vi.unstubAllGlobals();
	vi.resetAllMocks();
});

const jpeg = new File([new Uint8Array([255, 216, 255])], 'photo.JPG');
const png = new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], 'alpha.png', { type: 'image/png' });

it('checks extensions and signatures even with missing or misleading MIME metadata', async () => {
	expect(await inputType(jpeg)).toBe('image/jpeg');
	expect(await inputType(png)).toBe('image/png');
	for (const name of ['photo.raw', 'photo.png']) {
		await expect(inputType(new File([jpeg], name, { type: 'image/jpeg' }))).rejects.toThrow();
	}
});

it('fits the longest edge without upscaling or rounding a thin edge to zero', () => {
	expect(dimensions({ width: 4000, height: 6000 }, 1920)).toEqual({ width: 1280, height: 1920 });
	expect(dimensions({ width: 90000, height: 1 }, 256)).toEqual({ width: 256, height: 1 });
	expect(dimensions({ width: 30, height: 20 }, 256)).toEqual({ width: 30, height: 20 });
});

function setup() {
	const pixels = { width: 2, height: 1, data: new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 0, 0]) };
	const close = vi.fn();
	const decode = vi.fn(async () => ({ width: 2, height: 1, close }));
	const context = { drawImage: vi.fn(), getImageData: () => pixels };
	const toBlob = vi.fn(callback => callback(png));
	vi.stubGlobal('createImageBitmap', decode);
	vi.stubGlobal('document', { createElement: () => ({ getContext: () => context, toBlob }) });
	vi.stubGlobal('navigator', { userAgent: 'Vitest' });
	vi.stubGlobal('URL', class extends URL { static createObjectURL() { return 'blob:test'; } });
	return { pixels, close, decode, context, toBlob };
}

it('encodes real pinned WASM, shares one draw per pair and flags native PNG fallback', async () => {
	const actual = await vi.importActual('@jsquash/webp/encode.js');
	const { pixels, context, toBlob } = setup();
	init.mockImplementation(async options => {
		const bytes = await readFile('node_modules/@jsquash/webp/codec/enc/webp_enc_simd.wasm');
		return actual.init({ ...options, wasmBinary: bytes });
	});
	encode.mockImplementation(actual.default);
	const report = await benchmark([jpeg], defaults, new Map(), vi.fn());
	expect(report.wasm.error).toBeUndefined();
	expect(report.wasm.initMs).toBeGreaterThanOrEqual(0);
	expect(init).toHaveBeenCalledTimes(1);
	expect(context.drawImage).toHaveBeenCalledTimes(2);
	expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/webp', 0.8);
	expect(encode).toHaveBeenCalledWith(pixels, { quality: 80 });
	for (const { outputs } of report.images[0].variants) {
		expect(outputs[0]).toMatchObject({ mime: 'image/png', webp: false, bytes: 8 });
		expect(outputs[0].reductionPercent).toBeCloseTo(-166.67);
		expect(outputs[1]).toMatchObject({ webp: true, mime: 'image/webp', encodeMs: expect.any(Number) });
	}
	expect(JSON.stringify(report)).not.toContain('blob:test');
});

it('continues past initialization, decode and native failures and closes each bitmap before the next decode', async () => {
	const { decode, close, toBlob } = setup();
	init.mockRejectedValue(new Error('offline'));
	decode.mockRejectedValueOnce(new Error('bad input'));
	toBlob.mockImplementationOnce(callback => callback(null));
	const report = await benchmark([jpeg, png, jpeg], defaults, new Map(), vi.fn());
	expect(report.wasm.error).toContain('offline');
	expect(report.images[0].error).toContain('bad input');
	expect(report.images[1].variants[0].outputs[0].error).toContain('no image');
	expect(report.images[2].variants[1].outputs[0].bytes).toBe(8);
	expect(encode).not.toHaveBeenCalled();
	expect(close).toHaveBeenCalledTimes(2);
	expect(close.mock.invocationCallOrder[0]).toBeLessThan(decode.mock.invocationCallOrder[2]);
});
