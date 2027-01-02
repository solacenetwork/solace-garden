import { expect, it, vi } from 'vitest';
import { Gallery } from './Gallery.jsx';
import { PhotoCollection } from '../components/PhotoCollection.jsx';
import { PageHeader } from '../components/PageHeader.jsx';

const hooks = vi.hoisted(() => ({ query: {}, batch: { canStart: { value: true }, start: vi.fn() } }));
vi.mock('preact-iso', () => ({ useLocation: () => hooks, lazy: () => null }));
vi.mock('../components/PhotoCollection.jsx', () => ({ PhotoCollection: () => null }));
vi.mock('../context/StorageContext.jsx', () => ({ useStorage: () => ({ repositories: hooks.repositories }) }));
vi.mock('preact/hooks', () => ({
	useContext: () => hooks.batch, useRef: () => ({}),
	useEffect: fn => fn(), useState: () => [hooks.scope, value => { hooks.scope = value; }],
}));

function nodes(node) {
	if (Array.isArray(node)) return node.flatMap(nodes);
	return node?.props ? [node, ...nodes(node.props.children)] : [];
}

async function filtered(id, garden, maps = false) {
	hooks.query = { garden: id, type: maps ? 'map' : undefined };
	hooks.scope = null;
	const gardens = {
		getById: vi.fn(async () => garden),
		listMapAssociations: vi.fn(async () => [{ mediaId: 'plan' }]),
		listPhotoAssociations: vi.fn(async () => [{ mediaId: 'linked' }]),
	};
	hooks.repositories = { gardens };
	const route = Gallery();
	expect(JSON.parse(route.key)).toEqual([id, maps]);
	const render = () => {
		const page = route.type(route.props);
		return nodes(page.type(page.props));
	};
	expect(render().some(n => n.type === PhotoCollection)).toBe(false);
	await vi.waitFor(() => expect(hooks.scope).toBeTruthy());
	expect(gardens.getById).toHaveBeenCalledWith(id);
	return render();
}

it('uses explicit links, contextual navigation and the ordinary import handler', async () => {
	const tree = await filtered('g', { id: 'g', name: 'Herbs', thumbnailMediaId: 'cover' });
	expect(tree.find(n => n.type === PhotoCollection).props.ids).toEqual(['linked']);
	const header = tree.find(n => n.type === PageHeader).props;
	const crumbs = nodes(header.breadcrumbs);
	expect(crumbs.filter(n => n.type === 'a').map(n => [n.props.href, n.props.children]))
		.toEqual([['/gardens', 'Gardens'], ['/gardens/g', 'Herbs']]);
	expect(crumbs.find(n => n.props['aria-current']).props.children).toBe('Photos');
	expect(tree.find(n => n.type === 'a').props.href).toBe('/photos');
	nodes(header.actions).find(n => n.type === 'input').props.onChange({ currentTarget: { files: ['file'] } });
	expect(hooks.batch.start).toHaveBeenCalledWith(['file']);
	hooks.query = {};
	const ordinary = Gallery();
	expect(nodes(ordinary.type(ordinary.props)).find(n => n.type === PhotoCollection).props.ids).toBeUndefined();
});

it.each(['', 'missing'])('keeps unavailable Garden %s out of the ordinary library', async id => {
	const tree = await filtered(id, null);
	expect(tree.some(n => n.type === PhotoCollection)).toBe(false);
	expect(tree.some(n => n.props.role === 'alert')).toBe(true);
	expect(tree.find(n => n.type === 'a').props.href).toBe('/photos');
});

it('retains category and Garden independently across navigation and map imports', async () => {
	const tree = await filtered('g', { id: 'g', name: 'Herbs' }, true);
	expect(tree.find(n => n.type === PhotoCollection).props).toMatchObject({ maps: true, ids: ['plan'] });
	expect(hooks.repositories.gardens.listPhotoAssociations).not.toHaveBeenCalled();
	expect(tree.filter(n => n.type === 'a').map(n => n.props.href))
		.toEqual(['/photos?type=map', '/photos?garden=g', '/photos?garden=g&type=map']);
	const header = tree.find(n => n.type === PageHeader).props;
	nodes(header.actions).find(n => n.type === 'input').props.onChange({ currentTarget: { files: ['plan'] } });
	expect(hooks.batch.start).toHaveBeenCalledWith(['plan'], { maps: true });
	hooks.query = { type: 'map' };
	const route = Gallery();
	expect(nodes(route.type(route.props)).find(n => n.type === PhotoCollection).props)
		.toMatchObject({ maps: true, ids: undefined });
	expect((await filtered('', null, true)).some(n => n.type === PhotoCollection)).toBe(false);
});
