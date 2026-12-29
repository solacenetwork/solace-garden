import { afterEach, expect, it, vi } from 'vitest';
import { GalleryGrid } from './PhotoCollection.jsx';
import { PhotoDetails } from './PhotoDetails.jsx';
import { AppDrawer } from './AppDrawer.jsx';

vi.mock('./AppDrawer.jsx', () => ({ AppDrawer: () => null }));
vi.mock('./CardCarousel.jsx', () => ({ CardCarousel: () => null }));
const hooks = vi.hoisted(() => ({ slots: [], index: 0 }));
vi.mock('preact/hooks', () => ({
	useMemo: fn => fn(),
	useEffect: () => {},
	useRef: () => ({}),
	useContext: () => ({}),
	useState(initial) {
		const i = hooks.index++;
		if (!(i in hooks.slots)) hooks.slots[i] = typeof initial === 'function' ? initial() : initial;
		return [hooks.slots[i], value => {
			hooks.slots[i] = typeof value === 'function' ? value(hooks.slots[i]) : value;
		}];
	},
}));

function nodes(node) {
	if (Array.isArray(node)) return node.flatMap(nodes);
	if (!node?.props) return [];
	return [node, ...nodes(node.props.children)];
}

function render(...ids) {
	hooks.index = 0;
	const items = ids.map(id => ({ record: { id }, year: '2026' }));
	const tree = nodes(GalleryGrid({ items }));
	return {
		controls: tree.filter(n => n.type === 'button' || n.props.role === 'status')
			.map(n => [n.props.children].flat().join('')),
		button: label => tree.find(n => n.type === 'button' && n.props.children === label)?.props,
		tile: id => tree.find(n => n.props.record?.id === id).props,
		details: tree.find(n => n.type === PhotoDetails)?.props,
		panel: tree.find(n => n.props['aria-controls'] === 'photo-details')?.props,
		drawer: tree.find(n => n.type === AppDrawer)?.props,
	};
}

afterEach(() => {
	hooks.slots = [];
	vi.unstubAllGlobals();
});

it('keeps checked IDs through imports and distinguishes clearing from leaving selection', () => {
	vi.stubGlobal('matchMedia', () => ({ matches: true }));
	const first = render('a').tile('a');
	first.toggle('a');
	const imported = render('b', 'a');
	expect(imported.tile('a').checked).toBe(true);
	expect(imported.tile('b').checked).toBe(false);
	expect(imported.details.selected).toHaveLength(1);
	imported.tile('b').toggle('b');
	expect(render('b', 'a').details.selected).toHaveLength(2);
	const multiple = render('b', 'a');
	expect(multiple.controls).toEqual(['Done', 'Clear Selection', '2 selected', 'Hide Details']);
	expect(multiple.button('Clear Selection').class).toBe(multiple.button('Done').class);
	multiple.button('Clear Selection').onClick();
	expect(render('b', 'a').controls).toEqual(['Done', '0 selected', 'Hide Details']);
	expect(render('b', 'a').button('Done')).toBeDefined();
	expect(render('b', 'a').details.selected).toEqual([]);
	render('a').tile('a').toggle('a');
	render('a').button('Done').onClick();
	expect(render('a').tile('a').checked).toBe(false);
	render('a').button('Select').onClick();
	expect(render('a').button('Done')).toBeDefined();
});

it('only mounts narrow Details while open and uses the current selection', () => {
	render('a').tile('a').toggle('a');
	const { drawer } = render('a');
	expect(drawer.showFooterClose).toBe(false);
	expect(drawer.children({ isOpen: false })).toBe(false);
	expect(drawer.children({ isOpen: true }).props.selected).toHaveLength(1);
});

it('restores desktop collapse independently of mobile drawer visits', () => {
	const values = new Map();
	vi.stubGlobal('localStorage', { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) });
	vi.stubGlobal('matchMedia', () => ({ matches: true }));
	render('a').button('Hide Details').onClick();
	expect(render('a').button('Show Details')).toBeDefined();
	expect(render('a').details).toBeUndefined();
	hooks.slots = [];
	vi.stubGlobal('matchMedia', () => ({ matches: false }));
	expect(render('a').drawer).toBeDefined();
	hooks.slots = [];
	vi.stubGlobal('matchMedia', () => ({ matches: true }));
	expect(render('a').panel['aria-expanded']).toBe(false);
});
