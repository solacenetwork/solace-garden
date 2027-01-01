import { afterEach, expect, it, vi } from 'vitest';
import { PhotoDetails } from './PhotoDetails.jsx';

const hooks = vi.hoisted(() => ({ media: {}, canStart: { value: true } }));
vi.mock('../context/StorageContext.jsx', () => ({ useStorage: () => hooks }));
vi.mock('preact/hooks', () => ({
	useContext: () => hooks,
	useState: initial => initial === null ? [hooks.data, data => { hooks.data = data; }] : [initial],
	useEffect: (effect, deps) => {
		if (deps.every((value, index) => hooks.deps?.[index] === value)) return;
		hooks.cleanup?.();
		hooks.deps = deps;
		hooks.cleanup = effect();
	},
}));

afterEach(() => {
	hooks.cleanup?.();
	hooks.deps = hooks.data = hooks.cleanup = undefined;
	vi.useRealTimers();
});

function text(node) {
	if (Array.isArray(node)) return node.map(text).join('');
	if (node?.props) return text(node.props.children);
	return typeof node === 'boolean' ? '' : node ?? '';
}

const items = ['a', 'b'].map(id => ({
	record: { id, photoDate: '2026-01-01', importedAt: '2026-01-01T00:00:00Z' },
	date: '2026-01-01', year: '2026',
}));

async function details(filtered, selected = [], collection = items) {
	vi.useFakeTimers();
	const content = PhotoDetails({ items: collection, selected, filtered });
	const render = () => content.type(content.props);
	render();
	await vi.advanceTimersByTimeAsync(200);
	return text(render());
}

it('measures distinct visible IDs and refreshes the library total after an unrelated import', async () => {
	let total = 14910000;
	const usage = hooks.media.photoUsage = vi.fn(async ids => ({ usedBytes: ids ? 1420000 : total }));
	const visible = [...items, items[0]];
	expect(await details(true, [], visible)).toContain('1.42 MB of 14.91 MB library total');
	expect(usage).toHaveBeenCalledWith(['a', 'b']);
	expect(usage).toHaveBeenCalledWith();
	hooks.canStart.value = false;
	await details(true, [], visible);
	total = 15910000;
	hooks.canStart.value = true;
	expect(await details(true, [], visible)).toContain('1.42 MB of 15.91 MB library total');
});

it('uses only the library measurement when unfiltered', async () => {
	const usage = hooks.media.photoUsage = vi.fn(async () => ({ usedBytes: 14910000 }));
	expect(await details(false)).toContain('Storage used14.91 MBYears covered');
	expect(usage.mock.calls).toEqual([[]]);
});

it.each([1, 2])('keeps selection storage independent of filters for %i selected', async count => {
	hooks.media.photoUsage = vi.fn();
	hooks.media.getPhotoDetails = vi.fn(async () => ({ bytes: 450000 }));
	const result = await details(true, items.slice(0, count));
	expect(result).toContain(count === 1 ? 'Stored size450 KB' : 'Combined size450 KB');
	expect(result).not.toContain('library total');
	expect(hooks.media.photoUsage).not.toHaveBeenCalled();
});
