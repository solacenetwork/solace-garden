import { afterEach, beforeEach, expect, it, vi } from 'vitest';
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
		if (previous && deps.every((value, i) => value === previous.deps[i])) return;
		previous?.cleanup?.();
		hooks.slots[index] = { deps, cleanup: fn() };
	}
	return {
		useId: () => 'picker', useEffect: effect, useLayoutEffect: effect,
		useMemo: fn => fn(), useRef: current => ({ current }),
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

it('keeps Upload, search and empty confirmation disabled, retries errors and shows an empty library', () => {
	const view = render();
	expect(view.button('Upload').disabled).toBe(true);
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
