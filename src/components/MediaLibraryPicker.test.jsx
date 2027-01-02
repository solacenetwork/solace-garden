import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createGalleryImport } from '../services/galleryImport.js';
import { operations } from '../services/operations.js';
import { PickerUpload } from './PickerUpload.jsx';
import { CaptureDialog } from './CaptureDialog.jsx';
import { MediaLibraryPicker } from './MediaLibraryPicker.jsx';
import { PhotoLoadStatus, Tile } from './PhotoCollection.jsx';

const hooks = vi.hoisted(() => ({ slots: [], media: {} }));
vi.mock('./Dialog.jsx', () => ({ Dialog: () => null }));
vi.mock('./AppDrawer.jsx', () => ({ AppDrawer: () => null }));
vi.mock('./CardCarousel.jsx', () => ({ CardCarousel: () => null }));
vi.mock('../context/StorageContext.jsx', () => ({ useStorage: () => ({ media: hooks.media }) }));
vi.mock('preact/hooks', () => {
	function effect(fn, deps) {
		const index = hooks.index++;
		const previous = hooks.slots[index];
		if (previous && deps && deps.every((value, i) => value === previous.deps[i])) return;
		previous?.cleanup?.();
		hooks.slots[index] = { deps, cleanup: fn() };
	}
	return {
		useContext: () => hooks.batch, useId: () => 'picker', useEffect: effect, useLayoutEffect: effect,
		useMemo: fn => fn(), useRef: current => hooks.slots[hooks.index++] ??= { current },
		useState(initial) {
			const index = hooks.index++;
			if (!(index in hooks.slots)) hooks.slots[index] = initial;
			return [hooks.slots[index], value => {
				hooks.slots[index] = typeof value === 'function' ? value(hooks.slots[index]) : value;
			}];
		},
	};
});

const items = ['2026', '2025'].map((year, i) => ({
	year, record: { id: i ? 'b' : 'a', importedAt: '2026-06-0' + (i + 1) + 'T12:00:00Z' },
}));
let notify, props, unsubscribe;

beforeEach(() => {
	vi.stubGlobal('IntersectionObserver', class {});
	vi.stubGlobal('document', new EventTarget());
	hooks.media.importPhotos = vi.fn();
	hooks.batch = createGalleryImport(hooks.media);
	unsubscribe = vi.fn();
	hooks.media.watchPhotos = vi.fn(callback => { notify = callback; return unsubscribe; });
	props = { open: true, title: 'Pick a cover', confirmLabel: 'Use photo', onCancel: vi.fn(), onConfirm: vi.fn() };
});
afterEach(() => {
	hooks.slots = [];
	vi.unstubAllGlobals();
});

function nodes(node) {
	if (Array.isArray(node)) return node.flatMap(nodes);
	if (!node?.props) return [];
	return [node, ...nodes(node.props.children)];
}

function render(changes) {
	Object.assign(props, changes);
	hooks.index = 0;
	const dialog = MediaLibraryPicker(props).props;
	const tree = nodes([dialog.children, dialog.footer]);
	return {
		dialog, tree,
		button: label => tree.find(n => n.type === 'button' && n.props.children === label).props,
		tile: id => tree.find(n => n.type === Tile && n.props.record.id === id)?.props,
		change: (index, value) => tree.filter(n => n.type === 'select')[index].props.onChange({ currentTarget: { value } }),
	};
}

it('snapshots single selection on open and discards changes on dismiss or Cancel', () => {
	const initialMediaIds = Object.freeze(['a']);
	render({ initialMediaIds });
	notify({ status: 'ready', items });
	const view = render();
	expect(view.dialog.title).toBe('Pick a cover');
	expect(view.dialog.className).toContain('md-down:dialog-fullscreen');
	expect(view.tile('a').checked).toBe(true);
	view.tile('b').pick('b');
	expect(render().tile('a').checked).toBe(false);
	render().dialog.onDismiss();
	expect(props.onCancel).toHaveBeenCalledOnce();
	render({ open: false });
	expect(unsubscribe).toHaveBeenCalledOnce();
	render({ open: true });
	notify({ status: 'ready', items });
	expect(render().tile('a').checked).toBe(true);
	render().button('Cancel').onClick();
	expect(props.onConfirm).not.toHaveBeenCalled();
	render().tile('b').pick('b');
	render().button('Use photo').onClick();
	expect(props.onConfirm).toHaveBeenCalledWith(['b']);
});

it('keeps hidden choices across year and sort changes, drops missing IDs and clears the entire set', () => {
	render({ multiple: true, initialMediaIds: ['a', 'a', 'missing'] });
	notify({ status: 'ready', items });
	render().change(1, '2025');
	expect(render().tile('a')).toBeUndefined();
	render().tile('b').pick('b');
	render().change(0, 'import');
	expect(render().tile('a').checked).toBe(true);
	render().button('Use photo').onClick();
	expect(props.onConfirm).toHaveBeenCalledWith(['a', 'b']);
	render().change(0, 'capture');
	render().change(1, '2025');
	render().button('Clear Selection').onClick();
	expect(render().button('Use photo').disabled).toBe(true);
});

it('offers Upload while keeping search and empty confirmation disabled, retries errors and shows an empty library', () => {
	const view = render();
	expect(view.button('Upload')['aria-selected']).toBe('false');
	expect(view.tree.find(n => n.props.role === 'tab').props['aria-selected']).toBe('true');
	expect(view.tree.find(n => n.props.type === 'search').props.disabled).toBe(true);
	const status = () => PhotoLoadStatus(render().tree.find(n => n.type === PhotoLoadStatus).props);
	expect(status().props.role).toBe('status');
	notify({ status: 'error' });
	expect(status().props.role).toBe('alert');
	nodes(status()).find(n => n.type === 'button').props.onClick();
	render();
	expect(hooks.media.watchPhotos).toHaveBeenCalledTimes(2);
	notify({ status: 'ready', items: [] });
	expect(render().tree.some(n => n.props.children === 'No photos in your library yet.')).toBe(true);
	expect(render().button('Use photo').disabled).toBe(true);
	render().button('Upload a new photo').onClick();
	expect(render().button('Upload')['aria-selected']).toBe('true');
});

it('uses a pressed thumbnail button without viewer actions and marks missing thumbnails unavailable', () => {
	const viewport = { observe: (_, id, show) => { show(false); } };
	const pick = vi.fn();
	function button(checked) {
		hooks.index = 0;
		return nodes(Tile({ viewport, record: items[0].record, checked, pick })).find(n => n.type === 'button').props;
	}
	const selected = button(true);
	expect(selected['aria-pressed']).toBe(true);
	selected.onClick();
	expect(pick).toHaveBeenCalledWith('a');
	expect(button(false).disabled).toBe(true);
});

function upload() {
	render().button('Upload').onClick();
	return render().tree.find(node => node.type === PickerUpload).props;
}

it('preserves hidden choices and puts imported photos ahead of duplicates and older groups', async () => {
	render({ multiple: true, initialMediaIds: ['a'] });
	notify({ status: 'ready', items });
	render().change(1, '2026');
	const source = upload();
	expect(render().button('Media Library').tabIndex).toBe(-1);
	hooks.media.importPhotos.mockResolvedValue({
		imported: 1, duplicate: 1, failed: 1,
		items: [{ status: 'duplicate', id: 'a' }, { status: 'failed', id: 'c' }, { status: 'imported', id: 'b' }],
	});
	await source.onImport(['duplicate', 'broken', 'old']);
	const view = render();
	expect(view.button('Media Library')['aria-selected']).toBe('true');
	expect(view.tree.filter(n => n.type === Tile).map(n => n.props.record.id)).toEqual(['b', 'a']);
	expect(view.tree.filter(n => n.type === 'h3').map(n => n.props.children))
		.toEqual(['Just imported', 'Already in your library']);
	expect(props.onConfirm).not.toHaveBeenCalled();
	view.button('Use photo').onClick();
	expect(props.onConfirm).toHaveBeenCalledWith(['a', 'b']);
});

it('allows a single choice after batch upload and auto-selects one successful camera import', async () => {
	render();
	notify({ status: 'ready', items });
	hooks.media.importPhotos.mockResolvedValue({ imported: 2, items: items.map(({ record }) => ({ status: 'imported', id: record.id })) });
	await upload().onImport(['one', 'two']);
	expect(render().button('Use photo').disabled).toBe(true);
	render().tile('a').pick('a');
	hooks.media.importCapture = vi.fn().mockResolvedValue({ imported: 1, items: [{ status: 'imported', id: 'b' }] });
	const photo = { capturedAt: 'today' };
	await upload().onImport([photo], { capture: true });
	expect(hooks.media.importCapture).toHaveBeenCalledWith(photo, { onStart: expect.any(Function) });
	expect(render().tile('a').checked).toBe(false);
	expect(render().tile('b').checked).toBe(true);
	render().button('Cancel').onClick();
	expect(props.onConfirm).not.toHaveBeenCalled();
});

it('keeps unsuccessful uploads retryable and ignores cancelled results after reopening', async () => {
	render({ initialMediaIds: ['a'] });
	notify({ status: 'ready', items });
	hooks.media.importPhotos.mockRejectedValueOnce(new Error('failed'));
	await upload().onImport(['broken']);
	expect(render().button('Upload')['aria-selected']).toBe('true');
	const gate = Promise.withResolvers();
	const operation = operations.start('media-import', { cancellable: true });
	hooks.media.importPhotos.mockImplementation((files, { onStart }) => {
		onStart(operation.id);
		return gate.promise;
	});
	const running = upload().onImport(['one', 'two']);
	expect(render().button('Use photo').disabled).toBe(true);
	render({ open: false });
	expect(operation.cancellationRequested).toBe(true);
	render({ open: true });
	notify({ status: 'ready', items });
	operation.cancelled(1);
	gate.resolve({ stopReason: 'cancelled', imported: 1, items: [{ status: 'imported', id: 'b' }] });
	await running;
	expect(render().tile('a').checked).toBe(true);
	expect(render().tile('b').checked).toBe(false);
	hooks.batch.dismiss();
});

it('routes files, drops and reviewed camera photos through the upload handler', () => {
	vi.stubGlobal('navigator', { mediaDevices: { getUserMedia() {} } });
	vi.stubGlobal('HTMLInputElement', class { get capture() { return ''; } });
	const onImport = vi.fn();
	hooks.index = 0;
	const zone = PickerUpload({ onImport });
	const tree = nodes(zone);
	const files = ['one', 'two'];
	const input = { files, value: 'one' };
	tree.find(n => n.props.multiple).props.onChange({ currentTarget: input });
	expect(input.value).toBe('');
	const preventDefault = vi.fn();
	zone.props.onDrop({ preventDefault, dataTransfer: { files } });
	expect(preventDefault).toHaveBeenCalledOnce();
	expect(onImport.mock.calls).toEqual([[files], [files]]);
	const camera = tree.find(n => n.type === CaptureDialog);
	expect(camera.props.onNative).toBeTypeOf('function');
	camera.props.onUse('reviewed');
	expect(onImport).toHaveBeenLastCalledWith(['reviewed'], { capture: true });
});

it('imports maps without selecting a conflicting photograph', async () => {
	hooks.media.watchMaps = vi.fn(callback => { notify = callback; return unsubscribe; });
	hooks.media.importMaps = vi.fn(async () => ({
		imported: 0, duplicate: 0, failed: 1,
		items: [{ status: 'failed', reason: 'cross-kind-duplicate', existingKind: 'photo', existingId: 'a' }],
	}));
	render({ maps: true, multiple: true, confirmLabel: 'Add Maps' });
	notify({ status: 'ready', items: [] });
	await upload().onImport(['plan.png']);
	expect(hooks.media.watchPhotos).not.toHaveBeenCalled();
	expect(hooks.media.importMaps).toHaveBeenCalledOnce();
	expect(hooks.media.importPhotos).not.toHaveBeenCalled();
	expect(render().button('Add Maps').disabled).toBe(true);
});
