import { afterEach, expect, it, vi } from 'vitest';
import { displayWindow } from './displayWindow.js';
import lightGallery from 'lightgallery';
import { caption, openPhotoViewer } from './photoViewer.js';
import { formatDateOnly } from '../utils/formatDateTime.js';

vi.mock('lightgallery', () => ({ default: vi.fn() }));

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

it('shows only safe title text and the localized photo day', () => {
	const photoDate = '2026-01-03';
	expect(caption({ title: 'Untitled', photoDate, description: 'private' }))
		.toBe(`<span>${formatDateOnly(photoDate)}</span>`);
	expect(caption({ title: 'x.jpg', originalFilename: 'x.jpg' })).toBe('');
	expect(caption({ title: '<img onerror=x> & flowers' })).toBe('<span>&lt;img onerror=x> &amp; flowers</span>');
});

const records = Array.from({ length: 20 }, (_, id) => ({ id }));

it('keeps the shared neighbors, never wraps, and revokes every URL', async () => {
	const getPhotoDisplay = vi.fn(async id => ({ id }));
	vi.spyOn(URL, 'createObjectURL').mockImplementation(blob => 'blob:' + blob.id);
	const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
	const update = vi.fn();
	const images = displayWindow({ getPhotoDisplay }, records, update);
	images.move(0);
	await Promise.resolve();
	expect(getPhotoDisplay.mock.calls.flat()).toEqual([0, 1]);
	images.move(1);
	await Promise.resolve();
	images.move(2);
	await Promise.resolve();
	expect(getPhotoDisplay.mock.calls.flat()).toEqual([0, 1, 2, 3]);
	expect(revoke.mock.calls.flat()).toEqual(['blob:0']);
	expect(update).toHaveBeenCalledWith(0, null);
	images.dispose();
	expect(revoke.mock.calls.flat()).toEqual(['blob:0', 'blob:1', 'blob:2', 'blob:3']);
});

it('caps outstanding reads, drops stale results and tolerates unavailable photos', async () => {
	const requests = new Map();
	const getPhotoDisplay = id => new Promise((resolve, reject) => requests.set(id, { resolve, reject }));
	const create = vi.spyOn(URL, 'createObjectURL');
	const update = vi.fn();
	const images = displayWindow({ getPhotoDisplay }, records, update);
	images.move(4);
	images.move(10);
	images.move(18);
	expect([...requests.keys()]).toEqual([4, 3, 5]);
	for (const request of requests.values()) request.resolve({});
	await Promise.resolve();
	expect([...requests.keys()]).toEqual([4, 3, 5, 18, 17, 19]);
	requests.get(18).reject(new Error());
	requests.get(17).resolve(null);
	await Promise.resolve();
	expect(update).toHaveBeenCalledWith(18, false);
	expect(update).toHaveBeenCalledWith(17, false);
	images.dispose();
	requests.get(19).resolve({});
	await Promise.resolve();
	expect(create).not.toHaveBeenCalled();
});

it('snapshots the supplied sequence and handles decode failure and close', async () => {
	const host = new EventTarget();
	const image = Object.assign(new EventTarget(), { removeAttribute: vi.fn() });
	const emit = (name, index) => host.dispatchEvent(new CustomEvent(name, { detail: { index } }));
	vi.stubGlobal('document', { createElement: () => host });
	const scrollTo = vi.fn();
	vi.stubGlobal('window', { scrollX: 0, scrollY: 320, scrollTo });
	const gallery = {
		openGallery: vi.fn(), destroy: vi.fn(),
		getSlideItem: index => ({ get: () => index === 1 ? { querySelector: () => image } : null }),
	};
	lightGallery.mockImplementationOnce((element, options) => {
		expect(element).toBe(host);
		expect(options).toMatchObject({ loop: false, download: false, preload: 1 });
		gallery.galleryItems = options.dynamicEl;
		return gallery;
	});
	const trigger = { isConnected: true, focus: vi.fn(), closest: () => null };
	const items = [6, 9, 2].map(id => ({ record: records[id] }));
	const getPhotoDisplay = vi.fn(async () => new Blob());
	const revoke = vi.spyOn(URL, 'revokeObjectURL');
	const closed = vi.fn();
	openPhotoViewer({ getPhotoDisplay }, items, 9, trigger, closed);
	expect(gallery.openGallery).toHaveBeenCalledWith(1);
	items.unshift({ record: records[0] });
	emit('lgBeforeSlide', 1);
	emit('lgAfterAppendSlide', 1);
	await Promise.resolve();
	expect(getPhotoDisplay.mock.calls.flat()).toEqual([9, 6, 2]);
	expect(image.src).toMatch(/^blob:/);
	image.dispatchEvent(new Event('error'));
	expect(image.src).toBe('/assets/img/garden/placeholders/no-image.svg');
	emit('lgAfterClose');
	await Promise.resolve();
	expect(revoke).toHaveBeenCalledTimes(3);
	expect(gallery.destroy).toHaveBeenCalledOnce();
	expect(closed).toHaveBeenCalledOnce();
	expect(trigger.focus).toHaveBeenCalledWith({ preventScroll: true });
	expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 320 }));
});
