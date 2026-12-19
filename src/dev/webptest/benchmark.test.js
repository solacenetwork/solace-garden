import { expect, it } from 'vitest';
import { dimensions, inputType } from './benchmark.js';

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
