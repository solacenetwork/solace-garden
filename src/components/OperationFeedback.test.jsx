import { expect, it, vi } from 'vitest';
import { createGalleryImport } from '../services/galleryImport.js';
import { operations } from '../services/operations.js';
import { GalleryImportFeedback } from './OperationFeedback.jsx';

const close = vi.fn();
vi.mock('./AppDrawer.jsx', () => ({
	AppDrawer: ({ renderTrigger, children, renderFooterActions }) => [
		renderTrigger({}), children, <footer>{renderFooterActions?.({ close })}</footer>,
	],
}));

function nodes(node) {
	if (Array.isArray(node)) return node.flatMap(nodes);
	if (node == null || typeof node === 'boolean') return [];
	if (typeof node.type === 'function') return nodes(node.type(node.props));
	return typeof node === 'object' ? [node, ...nodes(node.props.children)] : [node];
}

const text = tree => tree.filter(value => typeof value !== 'object').join('');
const button = (tree, label) => tree.find(node => node.type === 'button' && node.props.children === label);

it('tracks only the Gallery operation across presentation changes and keeps private results until dismissal', async () => {
	const gate = Promise.withResolvers();
	const single = operations.start('media-import', { cancellable: true });
	let owner;
	const importPhotos = vi.fn((files, { onStart }) => {
		owner = operations.start('media-import', { cancellable: true });
		owner.update({ completed: 1, total: files.length });
		onStart(owner.id);
		return gate.promise;
	});
	const batch = createGalleryImport({ importPhotos });
	const view = compact => nodes(GalleryImportFeedback({ batch, compact }));
	expect(text(view(false))).toBe('SOLACEGarden');
	expect(view(true)).toEqual([]);
	const files = ['saved.jpg', 'private.jpg', 'remaining.jpg'];
	const running = batch.start(files);
	expect(batch.canStart.value).toBe(false);
	await batch.start(files);
	expect(importPhotos).toHaveBeenCalledTimes(1);
	expect(view(false).filter(node => node.type === 'progress')).toHaveLength(1);
	expect(text(view(true))).toContain('Importing 1 of 3');
	button(view(true), 'Cancel import').props.onClick();
	expect(single.cancellationRequested).toBe(false);
	expect(batch.canStart.value).toBe(false);
	expect(owner.cancellationRequested).toBe(true);
	batch.dismiss();
	expect(button(view(false), 'Cancel import').props.disabled).toBe(true);
	owner.cancelled(2);
	gate.resolve({
		selected: 3, imported: 1, duplicate: 1, unsupported: 0, failed: 0, unprocessed: 1,
		bytesAdded: 1500000, stopReason: 'cancelled', items: [
			{ name: files[0], status: 'imported' },
			{ name: files[1], status: 'duplicate', reason: 'duplicate' },
		],
	});
	await running;
	expect(text(view(false))).toContain('Import cancelled');
	expect(text(view(true))).toContain('private.jpg — Verified duplicate.');
	expect(text(view(true))).not.toContain('saved.jpg');
	expect(JSON.stringify(operations.state.value)).not.toContain('private.jpg');
	expect(batch.canStart.value).toBe(true);
	const previous = batch.current.value;
	await batch.start([]);
	expect(batch.current.value).toBe(previous);
	expect(text(view(true))).toContain(`${(1.5).toLocaleString()} MB`);
	importPhotos.mockImplementationOnce(async () => ({ ...previous.summary, stopReason: null }));
	const next = batch.start(files);
	expect(batch.current.value.summary).toBeUndefined();
	expect(operations.state.value.map(item => item.id)).toEqual([single.id]);
	await next;
	expect(batch.canStart.value).toBe(true);
	const footer = view(true).find(node => node.type === 'footer');
	button(nodes(footer), 'Dismiss').props.onClick();
	expect(text(view(true))).toContain('Import finished');
	vi.stubGlobal('requestAnimationFrame', vi.fn());
	try {
		close.mock.lastCall[0]();
	} finally {
		vi.unstubAllGlobals();
	}
	expect(view(true)).toEqual([]);
	expect(operations.state.value.map(item => item.id)).toEqual([single.id]);
	single.complete();
	operations.remove(single.id);
});

it('ignores empty selection and recovers from an interrupted request without exposing the exception', async () => {
	const importPhotos = vi.fn().mockRejectedValue(new Error('private.jpg'));
	const batch = createGalleryImport({ importPhotos });
	await batch.start([]);
	expect(importPhotos).not.toHaveBeenCalled();
	await batch.start(['private.jpg']);
	const result = text(nodes(GalleryImportFeedback({ batch })));
	expect(result).toContain('Import interrupted');
	expect(result).not.toContain('private.jpg');
	await batch.start(['retry.jpg']);
	expect(importPhotos).toHaveBeenCalledTimes(2);
});

it('connects the actual media service operation to stopped import details', async () => {
	const { createMediaService } = await import('../services/media.js');
	const gate = Promise.withResolvers();
	const media = createMediaService(() => gate.promise, 'collection');
	const batch = createGalleryImport(media);
	const pending = batch.start([new File([], 'example.jpg')]);
	expect(batch.current.value.operation).toMatchObject({ type: 'media-import', completed: 0, total: 1 });
	gate.reject(Object.assign(new Error(), { code: 'MEDIA_BUSY' }));
	await pending;
	const result = text(nodes(GalleryImportFeedback({ batch })));
	expect(batch.canStart.value).toBe(true);
	expect(result).toContain('Import stopped');
	expect(result).toContain('Photo storage is busy');
	expect(result).toContain('Unprocessed1');
	batch.dismiss();
	expect(operations.state.value).toEqual([]);
});

it('blocks imports without photo storage', async () => {
	const batch = createGalleryImport(null);
	expect(batch.canStart.value).toBe(false);
	await batch.start(['photo.jpg']);
	expect(batch.current.value).toBeNull();
});

it('shows camera progress, cancellation and detailed failures inline without opening a drawer', async () => {
	const { createMediaService } = await import('../services/media.js');
	const gate = Promise.withResolvers();
	const batch = createGalleryImport(createMediaService(() => gate.promise, 'collection'));
	const running = batch.start([{ capturedAt: '2026-01-01' }], { capture: true });
	const inline = () => nodes(GalleryImportFeedback({ batch, inline: true }));
	expect(text(inline())).toContain('Importing 0 of 1');
	button(inline(), 'Cancel import').props.onClick();
	expect(text(inline())).toContain('Cancelling');
	gate.reject(Object.assign(new Error(), { code: 'MEDIA_BUSY' }));
	const result = await running;
	expect(result.stopReason).toBe('busy');
	expect(text(inline())).toContain('Photo storage is busy');
	expect(inline().find(node => node.type === 'details').props.open).toBe(true);
	batch.dismiss();
});

it('shares desktop and compact dismissal while keeping import results independent', async () => {
	vi.stubGlobal('requestAnimationFrame', vi.fn());
	const batch = createGalleryImport({ importPhotos: async () => ({ selected: 1, imported: 1, bytesAdded: 100, items: [] }) });
	await batch.start(['photo']);
	const view = compact => nodes(GalleryImportFeedback({ batch, compact }));
	batch.reportAssociation(2, 3, 4);
	expect(text(view(true))).toContain('Photos selected2Gardens selected3New associations4Existing associations skipped2');
	expect(text(view(false))).not.toContain('already associated');
	view(false).findLast(n => n.type === 'button' && n.props.children === 'Dismiss').props.onClick();
	expect(text(view(false))).toContain('Import finished');
	batch.reportAssociation(2, 3, 0);
	expect(text(view(true))).toContain('All selected photographs are already associated');
	button(view(true), 'Dismiss').props.onClick();
	close.mock.calls.at(-1)[0]();
	expect(batch.association.value).toBeNull();
	expect(batch.current.value.summary.imported).toBe(1);
	vi.unstubAllGlobals();
});
