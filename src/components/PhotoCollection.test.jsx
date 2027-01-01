import { afterEach, expect, it, vi } from 'vitest';
import { GalleryGrid } from './PhotoCollection.jsx';
import { PhotoDetails } from './PhotoDetails.jsx';
import { AppDrawer } from './AppDrawer.jsx';

vi.mock('./Dialog.jsx', () => ({ Dialog: () => null }));
vi.mock('./AppDrawer.jsx', () => ({ AppDrawer: () => null }));
vi.mock('./CardCarousel.jsx', () => ({ CardCarousel: () => null }));
const hooks = vi.hoisted(() => ({ slots: [], index: 0 }));
vi.mock('preact/hooks', () => ({
	useMemo: fn => fn(),
	useEffect: effect => { effect(); },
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
	const items = ids.map(id => typeof id === 'string' ? { record: { id }, year: '2026' } : id);
	const tree = nodes(GalleryGrid({ items }));
	return {
		selects: tree.filter(n => n.type === 'select').map(n => n.props),
		headings: tree.filter(n => n.type === 'h2').map(n => n.props.children),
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

it.each([false, true])('passes Garden and year scope to Details (Garden filter %s)', gardenFiltered => {
	const items = ['2026', '2025'].map(year => ({ year, record: { id: year } }));
	function grid() {
		hooks.index = 0;
		const tree = nodes(GalleryGrid({ items, gardenFiltered }));
		const drawer = tree.find(node => node.type === AppDrawer);
		return {
			details: drawer.props.children({ isOpen: true }).props,
			year: tree.filter(node => node.type === 'select')[1].props,
		};
	}
	expect(grid().details.filtered).toBe(gardenFiltered);
	grid().year.onChange({ currentTarget: { value: '2025' } });
	expect(grid().details).toMatchObject({ filtered: true, items: [items[1]] });
	grid().year.onChange({ currentTarget: { value: '' } });
	expect(grid().details.filtered).toBe(gardenFiltered);
});

it('keeps checked IDs through imports and distinguishes clearing from leaving selection', () => {
	vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {} }));
	const first = render('a').tile('a');
	first.toggle('a');
	const imported = render('b', 'a');
	expect(imported.tile('a').checked).toBe(true);
	expect(imported.tile('b').checked).toBe(false);
	expect(imported.details.selected).toHaveLength(1);
	imported.tile('b').toggle('b');
	expect(render('b', 'a').details.selected).toHaveLength(2);
	const multiple = render('b', 'a');
	expect(multiple.controls).toEqual(['Done', 'Clear Selection', 'Add to Gardens', '2 selected', 'Hide Details']);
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
	vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {} }));
	render('a').button('Hide Details').onClick();
	expect(render('a').button('Show Details')).toBeDefined();
	expect(render('a').details).toBeUndefined();
	hooks.slots = [];
	vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {} }));
	expect(render('a').drawer).toBeDefined();
	hooks.slots = [];
	vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {} }));
	expect(render('a').panel['aria-expanded']).toBe(false);
});

it('keeps visible selections, filters live imports and remembers only the date source', () => {
	const values = new Map();
	vi.stubGlobal('localStorage', { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) });
	vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {} }));
	const photo = (id, year, imported) => ({
		year, record: { id, importedAt: new Date(imported, 0, 1, 0, 10).toISOString() },
	});
	const entries = [photo('a', '2026', 2025), photo('b', '2025', 2027)];
	const view = () => render(...entries);
	const change = (index, value) => view().selects[index].onChange({ currentTarget: { value } });
	expect(view().selects.map(s => s.value)).toEqual(['capture', '']);
	expect(view().tile('a').open).toBeTypeOf('function');
	view().tile('a').toggle('a');
	expect(view().tile('b').open).toBeNull();
	change(0, 'import');
	expect(view().tile('a').checked).toBe(true);
	expect(view().headings).toEqual(['2027', '2025', 'Details']);
	expect(view().details.items.map(i => i.date)).toEqual(['2027-01-01', '2025-01-01']);
	change(1, '2025');
	expect(view().button('Select')).toBeDefined();
	expect(view().details.selected).toEqual([]);
	view().tile('a').toggle('a');
	entries.push(photo('c', '2024', 2028), photo('d', '2023', 2025));
	expect(view().details.items.map(i => i.record.id)).toEqual(['a', 'd']);
	expect(nodes(view().selects[1].children).map(n => n.props.value)).toEqual(['', '2028', '2027', '2025']);
	change(0, 'capture');
	view();
	expect(view().button('Select')).toBeDefined();
	expect(view().details.items.map(i => i.record.id)).toEqual(['b']);
	change(1, '2023');
	change(0, 'import');
	expect(view().selects[1].value).toBe('');
	change(1, '2027');
	hooks.slots = [];
	expect(view().selects.map(s => s.value)).toEqual(['import', '']);
});
