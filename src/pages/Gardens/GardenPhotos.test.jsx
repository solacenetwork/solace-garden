import { afterEach, expect, it, vi } from 'vitest';
import { GardenPhotos } from './GardenPhotos.jsx';
import { MediaLibraryPicker } from '../../components/MediaLibraryPicker.jsx';
import { Tile } from '../../components/PhotoCollection.jsx';

const hooks = vi.hoisted(() => ({ slots: [], view: vi.fn() }));
vi.mock('../../components/CardCarousel.jsx', () => ({ CardCarousel: () => null }));
vi.mock('../../components/MediaLibraryPicker.jsx', () => ({ MediaLibraryPicker: () => null }));
vi.mock('../../components/PhotoCollection.jsx', () => ({
	Tile: () => null, PhotoLoadStatus: () => null, usePhotoViewer: () => hooks.view,
}));
vi.mock('../../context/StorageContext.jsx', () => ({ useStorage: () => hooks.storage }));
vi.mock('preact/hooks', () => ({
	useMemo: fn => hooks.slots[hooks.index++] ??= fn(),
	useEffect(fn, deps) {
		const i = hooks.index++;
		if (deps.every((value, j) => hooks.slots[i]?.[j] === value)) return;
		hooks.slots[i] = deps;
		fn();
	},
	useState(initial) {
		const i = hooks.index++;
		if (!(i in hooks.slots)) hooks.slots[i] = initial;
		return [hooks.slots[i], value => {
			hooks.slots[i] = typeof value === 'function' ? value(hooks.slots[i]) : value;
		}];
	},
}));

afterEach(() => {
	hooks.slots = [];
	vi.unstubAllGlobals();
});

function render(garden = {}) {
	hooks.index = 0;
	const tree = GardenPhotos({ garden: { id: 'g', ...garden } });
	const nodes = [];
	function visit(node) {
		if (Array.isArray(node)) return node.forEach(visit);
		if (!node?.props) return;
		nodes.push(node);
		visit(node.props.children);
	}
	visit(tree);
	return type => nodes.find(node => node.type === type)?.props;
}

function setup(ids) {
	vi.stubGlobal('IntersectionObserver', class {});
	const gardens = {
		listPhotoAssociations: vi.fn(async () => ids.map(mediaId => ({ mediaId }))),
		associatePhotos: vi.fn(async (_, selected) => ids.push(...selected)),
	};
	const media = { listPhotoEntries: async keys => keys.map(id => ({ record: { id } })) };
	hooks.storage = { repositories: { gardens }, media };
	return gardens;
}

it('adds only on confirmation and reloads the linked collection', async () => {
	const gardens = setup([]);
	render();
	await vi.waitFor(() => expect(render()('p')?.children).toContain('No photos'));
	expect(render()('a')).toBeUndefined();
	render()('button').onClick();
	expect(render()(MediaLibraryPicker)).toMatchObject({ open: true, multiple: true });
	render()(MediaLibraryPicker).onCancel();
	expect(gardens.associatePhotos).not.toHaveBeenCalled();
	render()('button').onClick();
	await render()(MediaLibraryPicker).onConfirm(['a', 'b']);
	expect(gardens.associatePhotos).toHaveBeenCalledWith(['g'], ['a', 'b'], expect.any(String));
	render();
	await vi.waitFor(() => expect(render()('h2').children.join('')).toBe('Photos (2)'));
	expect(render()('a').href).toBe('/photos?garden=g');
	expect(gardens.listPhotoAssociations).toHaveBeenLastCalledWith(['g']);
});

it.each([{ isClosed: true }, { status: 'archived' }])('allows scoped viewing only for %o', async garden => {
	setup(['a']);
	render(garden);
	await vi.waitFor(() => expect(render(garden)(Tile)).toBeDefined());
	const find = render(garden);
	expect(find('a')).toMatchObject({ href: '/photos?garden=g', children: 'View All' });
	expect(find('button')).toBeUndefined();
	expect(find(MediaLibraryPicker)).toBeUndefined();
	find(Tile).open('a', 'trigger');
	expect(hooks.view).toHaveBeenCalledWith([{ record: { id: 'a' } }], 'a', 'trigger');
});
