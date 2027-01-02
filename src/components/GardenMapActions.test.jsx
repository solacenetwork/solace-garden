import { beforeEach, expect, it, vi } from 'vitest';
import { ChangeMediaKind } from './ChangeMediaKind.jsx';
import { GardenMapActions } from './GardenMapActions.jsx';
import { MediaReferenceRecovery } from './MediaReferenceRecovery.jsx';
import { MediaLibraryPicker } from './MediaLibraryPicker.jsx';

const hooks = vi.hoisted(() => ({ media: {}, gardens: {} }));
vi.mock('../context/StorageContext.jsx', () => ({
	useStorage: () => ({ media: hooks.media, repositories: { gardens: hooks.gardens } }),
}));
vi.mock('./MediaLibraryPicker.jsx', () => ({ MediaLibraryPicker: () => null }));
vi.mock('preact/hooks', () => ({
	useState(initial) {
		const index = hooks.index++;
		if (!(index in hooks.slots)) hooks.slots[index] = initial;
		return [hooks.slots[index], value => { hooks.slots[index] = value; }];
	},
	useEffect(effect) {
		if (!hooks.loaded) {
			hooks.loaded = true;
			effect();
		}
	},
}));

beforeEach(() => {
	hooks.slots = [];
	hooks.loaded = false;
});

function nodes(node) {
	if (Array.isArray(node)) return node.flatMap(nodes);
	return node?.props ? [node, ...nodes(node.props.children)] : [node];
}

function render(Component, props) {
	hooks.index = 0;
	const tree = nodes(Component(props));
	return {
		text: tree.filter(n => typeof n === 'string').join(''),
		button: label => tree.find(n => n?.type === 'button' && [n.props.children].flat().join('') === label)?.props,
		picker: tree.find(n => n?.type === MediaLibraryPicker)?.props,
	};
}

it('replaces the confirmation with every current blocker if eligibility changes', async () => {
	const view = () => render(ChangeMediaKind, { id: 'map', maps: true });
	hooks.media.checkReclassification = vi.fn(async () => ({ allowed: true, blockers: [] }));
	hooks.media.reclassify = vi.fn(async () => ({ allowed: false, blockers: [
		{ id: 'a', name: 'Front', subtitle: 'Bed', reasons: ['unlock', 'replace-primary-map'] },
		{ id: 'b', name: 'Back', reasons: ['unarchive'] },
	] }));
	await view().button('Change to Photo').onClick();
	expect(hooks.media.reclassify).not.toHaveBeenCalled();
	await view().button('Confirm Change to Photo').onClick();
	expect(hooks.media.reclassify).toHaveBeenCalledWith('map', 'photo');
	expect(view().text).toMatch(/Front — Bed.*Unlock.*clear the primary map.*Back.*Unarchive/);
	expect(view().button('Confirm Change to Photo')).toBeUndefined();
});

it('sets, clears and removes only the selected Garden association', async () => {
	const garden = { id: 'g', primaryMapId: 'other' };
	const reload = vi.fn();
	const view = () => render(GardenMapActions, { id: 'm', garden, reload });
	hooks.gardens.setPrimaryMap = vi.fn();
	hooks.gardens.removeMapAssociation = vi.fn();
	await view().button('Set as Primary Map').onClick();
	expect(hooks.gardens.setPrimaryMap).toHaveBeenCalledWith('g', 'm', expect.any(String));
	garden.primaryMapId = 'm';
	await view().button('Clear Primary Map').onClick();
	expect(hooks.gardens.setPrimaryMap).toHaveBeenLastCalledWith('g', null, expect.any(String));
	vi.stubGlobal('confirm', () => true);
	try {
		await view().button('Unlink Map').onClick();
		expect(hooks.gardens.removeMapAssociation).toHaveBeenCalledWith('g', 'm', expect.any(String));
		expect(reload).toHaveBeenCalledTimes(3);
	} finally {
		vi.unstubAllGlobals();
	}
	garden.isClosed = true;
	expect(view().button('Unlink Map')).toBeUndefined();
});

it.each(['draft', 'template'])('requires explicit %s recovery with the original ID and correct picker kind', async type => {
	const onSaved = vi.fn();
	const view = () => render(MediaReferenceRecovery, { type, id: 'target', previous: 'old', onSaved });
	hooks.media.checkReferenceRecovery = vi.fn(async () => ({ mediaId: 'old', canDismiss: true, reason: 'wrong-kind' }));
	hooks.media.listMapEntries = hooks.media.listPhotoEntries = vi.fn(async () => []);
	hooks.media.replaceReference = vi.fn();
	view();
	await vi.waitFor(() => expect(view().button('Choose replacement')).toBeDefined());
	expect(view().text).not.toContain('Restore previous');
	view().button('Choose replacement').onClick();
	expect(view().picker).toMatchObject({ open: true, maps: type === 'template' });
	await view().picker.onConfirm(['new']);
	expect(hooks.media.replaceReference).toHaveBeenCalledWith(type, 'target', 'old', 'new');
	expect(onSaved).toHaveBeenCalledOnce();
});

it.each(['restore', 'dismiss'])('waits for explicit %s after the required category returns', async action => {
	const onSaved = vi.fn();
	const view = () => render(MediaReferenceRecovery, { type: 'template', id: 't', previous: 'm', onSaved });
	hooks.media.checkReferenceRecovery = vi.fn(async () => ({ mediaId: 'm', canRestore: true, canDismiss: true }));
	hooks.media.listMapEntries = vi.fn(async () => [{ record: { originalFilename: 'Beds.png' } }]);
	const write = hooks.media[action + 'Reference'] = vi.fn();
	view();
	await vi.waitFor(() => expect(view().text).toContain('Beds.png'));
	expect(write).not.toHaveBeenCalled();
	await view().button(action === 'restore' ? 'Restore previous primary map' : 'Dismiss').onClick();
	expect(write).toHaveBeenCalledWith('template', 't', 'm');
	expect(onSaved).toHaveBeenCalledOnce();
});
