import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('./MediaLibraryPicker.jsx', () => ({ MediaLibraryPicker: () => null }));
vi.mock('bootstrap/js/dist/dialog.js', () => ({ default: class Dialog {} }));

const harness = vi.hoisted(() => ({ slots: [], index: 0, pending: [] }));
vi.mock('preact/hooks', () => ({
	useMemo(factory) { return harness.slots[harness.index++] ??= factory(); },
	useRef(initial) { return harness.slots[harness.index++] ??= { current: initial }; },
	useState(initial) {
		const index = harness.index++;
		if (!(index in harness.slots)) harness.slots[index] = typeof initial === 'function' ? initial() : initial;
		return [harness.slots[index], (value) => {
			harness.slots[index] = typeof value === 'function' ? value(harness.slots[index]) : value;
		}];
	},
	useEffect(effect, dependencies) {
		const index = harness.index++;
		const previous = harness.slots[index];
		if (!previous || dependencies.some((value, dependency) => !Object.is(value, previous.dependencies[dependency]))) {
			harness.slots[index] = { dependencies, cleanup: previous?.cleanup };
			harness.pending.push(() => {
				harness.slots[index].cleanup?.();
				harness.slots[index].cleanup = effect();
			});
		}
	},
}));

import { cameraRecorder } from '../dev/camera/recorder.js';
import { MediaLibraryPicker } from './MediaLibraryPicker.jsx';
import { CaptureDialog } from './CaptureDialog.jsx';
import { PhotoSelection, PhotoThumbnail } from './PhotoSelection.jsx';
import { GardenIdentityBadge } from './GardenIdentity.jsx';
import { GardenVisualIdentity } from './GardenVisualIdentity.jsx';
import { EditGarden } from '../pages/Gardens/EditGarden.jsx';

const repositories = vi.hoisted(() => ({
	gardens: { getEditSnapshot: vi.fn(), update: vi.fn(), writeEdit: vi.fn() },
	locations: { list: () => [{ id: 'system-default-location', name: 'Default' }] },
	gardenTypes: { list: () => [] },
}));
const media = vi.hoisted(() => ({ importCapture: vi.fn(), importPhotos: vi.fn(), getThumbnail: vi.fn() }));
vi.mock('../context/StorageContext.jsx', () => ({ useStorage: () => ({ repositories, media }) }));
vi.mock('../services/locations.js', () => ({ createLocationsService: (repository) => repository }));
vi.mock('../services/gardenTypes.js', () => ({ createGardenTypesService: (repository) => repository }));
vi.mock('preact-iso', () => ({ useLocation: () => ({ route: vi.fn() }) }));

function nodes(node) {
	if (node === null || node === undefined || typeof node === 'boolean') return [];
	if (Array.isArray(node)) return node.flatMap(nodes);
	if (typeof node !== 'object') return [node];
	if (node.type === CaptureDialog || node.type === MediaLibraryPicker) return [node];
	if (typeof node.type === 'function') return nodes(node.type(node.props));
	return [node, ...nodes(node.props.children)];
}

beforeEach(() => {
	harness.index = 0;
	harness.slots = [];
	harness.pending = [];
	vi.clearAllMocks();
});

describe('Garden identity UI', () => {
	it('renders selected values and null or invalid values with safe badge fallbacks', () => {
		const selected = GardenIdentityBadge({ icon: 'tree-fill', color: '#287D46' });
		expect(nodes(selected).find((node) => node.type === 'i').props.class).toBe('bi bi-tree-fill');
		expect(selected.props.style['--garden-identity-color']).toBe('#287D46');

		const fallback = GardenIdentityBadge({ icon: 'removed-name', color: 'bad' });
		expect(nodes(fallback).find((node) => node.type === 'i').props.class).toBe('bi bi-leaf-fill');
		expect(fallback.props.style['--garden-identity-color']).toBe('#6B7280');
	});

	it.each([null, 'cover-id'])('keeps the cover summary textual and the preview after the controls for %s', thumbnailMediaId => {
		const tree = GardenVisualIdentity({ fields: { thumbnailMediaId }, idPrefix: 'test' });
		const cover = tree.props.children[1].props.children.at(-1);
		const [summary, body] = cover.props.children;
		expect(nodes(summary).filter(value => typeof value === 'string')).toEqual([
			'Cover Photo', thumbnailMediaId ? 'Photo selected' : 'Choose photo',
		]);
		const [controls, preview] = body.props.children.props.children;
		expect(controls.type).toBe(PhotoSelection);
		expect(controls.props.mediaId).toBe(thumbnailMediaId);
		if (thumbnailMediaId) {
			expect(preview.props.children.type).toBe(PhotoThumbnail);
			expect(preview.props.children.props).toMatchObject({ mediaId: thumbnailMediaId, alt: 'Selected photo' });
		} else {
			expect(preview).toBeFalsy();
		}
	});

	it('remembers independent disclosures without storing selections', () => {
		const storage = { getItem: () => null, setItem: vi.fn() };
		vi.stubGlobal('localStorage', storage);
		try {
			const onChange = vi.fn();
			const tree = GardenVisualIdentity({ fields: { icon: 'tree-fill', color: '#397CAD' }, onChange, idPrefix: 'test' });
			const all = nodes(tree);
			const panels = all.filter(node => node.type === 'details');
			for (const panel of panels) panel.props.onToggle({ currentTarget: { open: true } });
			expect(JSON.parse(storage.setItem.mock.lastCall[1])).toEqual({ icon: true, color: true, image: true });
			expect(onChange).not.toHaveBeenCalled();
			all.find(node => node.props?.id === 'test-color').props.onClick();
			expect(onChange).toHaveBeenCalledWith('color', null);
		} finally {
			vi.unstubAllGlobals();
		}
	});

	it('disables identity inputs and resets for read-only Gardens', () => {
		const tree = GardenVisualIdentity({
			fields: { icon: 'tree-fill', color: '#123456' },
			disabled: true, allowCustomIcon: true, idPrefix: 'locked',
		});
		const controls = nodes(tree).filter(node => ['button', 'input'].includes(node.type));
		expect(controls.some(node => node.props.children === 'Custom Icon')).toBe(true);
		expect(controls.every(node => node.props.disabled)).toBe(true);
	});

	it('imports only confirmed in-app photos and applies only successful results', async () => {
		vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: vi.fn() } });
		try {
			const onSelect = vi.fn();
			const onProcessing = vi.fn();
			const render = disabled => {
				harness.index = 0;
				return nodes(PhotoSelection({ mediaId: 'old', disabled, onSelect, onProcessing }))
					.find(node => node.type === CaptureDialog).props;
			};
			const photo = { displayBlob: new Blob(), thumbBlob: new Blob() };
			await render(true).onUse(photo);
			expect(media.importCapture).not.toHaveBeenCalled();
			media.importCapture.mockResolvedValueOnce({ items: [{ status: 'failed' }] });
			await render(false).onUse(photo);
			expect(onSelect).not.toHaveBeenCalled();
			media.importCapture.mockResolvedValueOnce({ items: [{ status: 'duplicate', id: 'existing' }] });
			const use = render(false).onUse;
			await Promise.all([use(photo), use(photo)]);
			expect(media.importCapture).toHaveBeenCalledTimes(2);
			expect(media.importPhotos).not.toHaveBeenCalled();
			expect(onSelect.mock.calls).toEqual([['existing']]);
			expect(onProcessing.mock.calls).toEqual([[true], [false], [true], [false]]);
		} finally {
			vi.unstubAllGlobals();
		}
	});

	it.each([null, 'old'])('stages only a confirmed library cover with initial ID %s', mediaId => {
		const onSelect = vi.fn();
		const onBeforeOpen = vi.fn();
		function render() {
			harness.index = 0;
			const all = nodes(PhotoSelection({ mediaId, onSelect, onBeforeOpen }));
			return {
				trigger: all.find(node => node.type === 'button' && nodes(node).includes(mediaId ? 'Replace Photo' : 'Choose Photo')),
				picker: all.find(node => node.type === MediaLibraryPicker).props,
			};
		}
		const { trigger, picker } = render();
		expect(picker.open).toBe(false);
		trigger.props.onClick();
		expect(onBeforeOpen).toHaveBeenCalledOnce();
		expect(render().picker).toMatchObject({
			open: true, multiple: false, title: 'Choose a cover', confirmLabel: 'Use photo',
			initialMediaIds: mediaId ? [mediaId] : [],
		});
		render().picker.onCancel();
		expect(render().picker.open).toBe(false);
		expect(onSelect).not.toHaveBeenCalled();
		render().trigger.props.onClick();
		render().picker.onConfirm(['existing']);
		expect(render().picker.open).toBe(false);
		expect(onSelect.mock.calls).toEqual([['existing']]);
		expect(media.importPhotos).not.toHaveBeenCalled();
	});

	it.each(['file', 'camera'])('replaces directly from the %s and keeps the selection on cancel or failure', async (source) => {
		vi.stubGlobal('navigator', source === 'file' ? { mediaDevices: { getUserMedia: vi.fn() } } : {});
		vi.stubGlobal('HTMLInputElement', class { get capture() { return ''; } });
		try {
			const onSelect = vi.fn();
			const onBeforeOpen = vi.fn(() => new Promise(() => {}));
			function render(mediaId, disabled = false) {
				harness.index = 0;
				return nodes(PhotoSelection({ id: 'photo', mediaId, onSelect, disabled, onBeforeOpen }));
			}
			const button = (all, name) => all.find(node => node.type === 'button' && nodes(node).some(value => typeof value === 'string' && value.trim() === name));
			const empty = render(null);
			expect(button(empty, 'Choose Photo')).toBeDefined();
			if (source === 'camera') expect(button(empty, 'Take Photo')).toBeDefined();
			expect(button(empty, 'Remove Photo')).toBeUndefined();
			const all = render('old');
			const inputs = all.filter(node => node.type === 'input');
			expect(inputs).toHaveLength(2);
			for (const input of inputs) {
				expect(input.props.hidden).toBe(true);
				input.ref.current = { click: vi.fn(), value: 'previous.jpg' };
			}
			const [picker, camera] = inputs;
			expect(camera.props.capture).toBe('environment');
			const target = source === 'camera' ? camera : picker;
			const launch = source === 'camera' ? button(all, 'Take Photo').props.onClick
				: all.find(node => node.type === CaptureDialog).props.onFile;
			launch();
			expect(target.ref.current.click).toHaveBeenCalledOnce();
			expect(onBeforeOpen).toHaveBeenCalledBefore(target.ref.current.click);
			expect(target.ref.current.value).toBe('');
			await target.props.onChange({ currentTarget: { files: [] } });
			expect(media.importPhotos).not.toHaveBeenCalled();
			const file = new File(['new'], 'previous.jpg');
			const select = () => target.props.onChange({ currentTarget: { files: [file] } });
			media.importPhotos.mockResolvedValueOnce({ items: [{ status: 'failed', reason: 'decode-failed' }] });
			await select();
			expect(onSelect).not.toHaveBeenCalled();
			media.importPhotos.mockResolvedValueOnce({ items: [{ status: 'imported', id: 'new' }] });
			launch();
			const pending = select();
			expect(render('old').filter(node => ['button', 'input'].includes(node.type)).every(node => node.props.disabled)).toBe(true);
			await pending;
			expect(onSelect.mock.calls).toEqual([['new']]);
			expect(render('new', true).filter(node => ['button', 'input'].includes(node.type)).every(node => node.props.disabled)).toBe(true);
			button(render('new'), 'Remove Photo').props.onClick();
			expect(onSelect.mock.calls).toEqual([['new'], [null]]);
			expect(media.importPhotos).toHaveBeenCalledTimes(2);
		} finally {
			vi.unstubAllGlobals();
		}
	});

	it('traces a camera result abandoned on unmount without storing photo details', async () => {
		vi.stubGlobal('HTMLInputElement', class { get capture() { return ''; } });
		const host = Object.assign(new EventTarget(), {
			document: new EventTarget(),
			localStorage: { getItem: () => null, setItem: vi.fn(), removeItem: vi.fn() },
		});
		cameraRecorder.initialize(host, { version: '1', buildId: 'test' });
		cameraRecorder.start();
		try {
			const onSelect = vi.fn();
			const all = nodes(PhotoSelection({ id: 'photo', mediaId: 'private-id', onSelect }));
			harness.pending.splice(0).forEach(run => run());
			const camera = all.find(node => node.props?.capture === 'environment');
			camera.ref.current = { click: vi.fn(), files: [new File(['private'], 'private.jpg')] };
			all.find(node => node.type === 'button' && nodes(node).includes(' Take Photo')).props.onClick();
			media.importPhotos.mockResolvedValueOnce({ items: [{ status: 'imported', id: 'private-result' }] });
			const pending = camera.props.onChange({ currentTarget: camera.ref.current });
			harness.slots.forEach(slot => slot?.cleanup?.());
			await pending;
			expect(onSelect).not.toHaveBeenCalled();
			expect(cameraRecorder.history.value.map(row => row.event)).toEqual([
				'recording-start', 'camera-open', 'camera-change', 'file-received', 'import-start',
				'selection-unmount', 'import-success', 'result-abandoned',
			]);
			expect(cameraRecorder.json()).not.toContain('private');
		} finally {
			cameraRecorder.stop();
			cameraRecorder.clear();
			vi.unstubAllGlobals();
		}
	});

	it('releases replaced thumbnails and ignores a read that finishes after unmount', async () => {
		const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
		const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
		try {
			function render(mediaId) {
				harness.index = 0;
				const preview = PhotoThumbnail({ mediaId, fallback: 'placeholder' });
				harness.pending.splice(0).forEach(run => run());
				return preview;
			}
			media.getThumbnail.mockResolvedValue({ status: 'available', blob: new Blob(['photo']) });
			expect(render('first')).toBe('placeholder');
			await Promise.resolve();
			expect(render('first').props.src).toBe('blob:preview');
			expect(render('second')).toBe('placeholder');
			expect(revoke).toHaveBeenCalledWith('blob:preview');
			harness.slots.forEach(slot => slot?.cleanup?.());
			await Promise.resolve();
			expect(create).toHaveBeenCalledTimes(1);
		} finally {
			create.mockRestore();
			revoke.mockRestore();
		}
	});

	it('validates and retries details and identity together after failed or missing updates', async () => {
		vi.stubGlobal('document', new EventTarget());
		vi.stubGlobal('window', new EventTarget());
		repositories.gardens.getEditSnapshot.mockResolvedValue({ draft: null, garden: {
			id: 'garden', updatedAt: '2026-12-01T00:00:00.000Z',
			name: 'Garden', thumbnailMediaId: '550e8400-e29b-41d4-a716-446655440011', locationId: 'system-default-location', typeIds: [], icon: 'flower1', color: '#BD4851',
		} });
		const record = EditGarden({ id: 'garden' });
		function render() {
			harness.index = 0;
			const view = record.type(record.props);
			const all = nodes(view);
			harness.pending.splice(0).forEach(run => run());
			return all;
		}
		const byId = id => render().find(node => node.props?.id === id).props;
		const button = label => render().find(node => node.type === 'button' && node.props.children === label).props;
		const badge = () => render().find(node => node.props?.class === 'garden-identity-badge').props;
		render();
		await vi.waitFor(() => expect(byId('edit-garden-name').value).toBe('Garden'));
		byId('edit-garden-name').onInput({ currentTarget: { value: 'Unsaved' } });
		const photoId = '550e8400-e29b-41d4-a716-446655440010';
		const file = new File(['jpg'], 'flower.jpg');
		media.importPhotos.mockResolvedValueOnce({ items: [{ status: 'duplicate', id: photoId }] });
		const selection = byId('edit-garden-image').onChange({ currentTarget: { files: [file] } });
		expect(render().find(node => node.props?.type === 'submit').props.disabled).toBe(true);
		expect(render()).toContain('Processing photo…');
		await selection;
		expect(media.importPhotos).toHaveBeenCalledWith([file]);
		await vi.waitFor(() => expect(repositories.gardens.writeEdit.mock.calls.at(-1)?.[2]).toEqual(
			expect.objectContaining({ fields: expect.objectContaining({ name: 'Unsaved', thumbnailMediaId: photoId }) })));
		expect(repositories.gardens.update).not.toHaveBeenCalled();
		media.importPhotos.mockResolvedValueOnce({ items: [{ status: 'failed', reason: 'partial-write', id: 'bad' }] });
		await byId('edit-garden-image').onChange({ currentTarget: { files: [file] } });
		expect(render()).toContain('Could not import this photo. Try another photo.');
		const submit = () => render().find(node => node.type === 'form').props.onSubmit();
		const save = () => render().find(node => node.props?.type === 'submit').props;
		expect(render().some(node => node.props?.id === 'edit-garden-custom-icon')).toBe(false);
		button('Custom Icon').onClick();
		byId('edit-garden-custom-icon').onInput({ currentTarget: { value: 'invalid icon' } });
		expect(save().disabled).toBe(true);
		await submit();
		expect(repositories.gardens.update).not.toHaveBeenCalled();
		byId('edit-garden-icon').onClick();
		render().find(node => node.props?.['aria-label'] === 'Blue, #397CAD').props.onClick();
		expect(save().disabled).toBe(false);
		expect(badge().style['--garden-identity-color']).toBe('#397CAD');
		repositories.gardens.update.mockRejectedValueOnce(new Error('failed')).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
		await submit();
		expect(render()).toContain('Something unexpected prevented these changes from being saved. Please try again.');
		expect(byId('edit-garden-name').value).toBe('Unsaved');
		expect(badge().style['--garden-identity-color']).toBe('#397CAD');
		await submit();
		expect(render()).toContain('This Garden is no longer available. Your entries have not been saved.');
		await submit();
		vi.unstubAllGlobals();
		expect(repositories.gardens.update).toHaveBeenCalledTimes(3);
		for (const [id, changes] of repositories.gardens.update.mock.calls) {
			expect(id).toBe('garden');
			expect(changes).toMatchObject({ name: 'Unsaved', thumbnailMediaId: photoId, icon: null, color: '#397CAD' });
		}
	});
});
