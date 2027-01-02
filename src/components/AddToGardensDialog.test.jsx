import { beforeEach, expect, it, vi } from 'vitest';
import { AddToGardensDialog } from './AddToGardensDialog.jsx';

const state = vi.hoisted(() => ({
	slots: [], index: 0, feedback: { reportAssociation: vi.fn() },
	gardens: { list: vi.fn(), associatePhotos: vi.fn() },
}));
vi.mock('./Dialog.jsx', () => ({ Dialog: () => null }));
vi.mock('../context/StorageContext.jsx', () => ({ useStorage: () => ({ repositories: state }) }));
vi.mock('preact/hooks', () => ({
	useContext: () => state.feedback,
	useEffect(effect) {
		const i = state.index++;
		if (!state.slots[i]) state.slots[i] = effect();
	},
	useRef(initial) { return state.slots[state.index++] ??= { current: initial }; },
	useState(initial) {
		const i = state.index++;
		if (!(i in state.slots)) state.slots[i] = initial;
		return [state.slots[i], next => {
			state.slots[i] = typeof next === 'function' ? next(state.slots[i]) : next;
		}];
	},
}));

function nodes(node) {
	if (Array.isArray(node)) return node.flatMap(nodes);
	return node?.props ? [node, ...nodes(node.props.children)] : [];
}

beforeEach(() => {
	state.slots = [];
	vi.clearAllMocks();
});

function createDialog() {
	const props = {
		open: true, selected: ['a', 'b'].map(id => ({ record: { id } })),
		onDismiss: vi.fn(), onSaved: vi.fn(),
	};
	const render = function () {
		state.index = 0;
		const dialog = AddToGardensDialog(props);
		const tree = nodes(dialog);
		const [cancel, save] = nodes(dialog.props.footer).filter(n => n.type === 'button');
		return {
			cancel: cancel.props.onClick, save: save.props,
			error: nodes(dialog.props.footer).find(n => n.props.role === 'alert'),
			labels: tree.filter(n => n.type === 'label'),
			groups: tree.filter(n => n.type === 'legend').map(n => n.props.children),
			boxes: tree.filter(n => n.props.type === 'checkbox').map(n => n.props),
			filter: value => tree.find(n => n.props.type === 'search').props.onInput({ currentTarget: { value } }),
		};
	};
	return { render, props };
}

it('distinguishes same-name Gardens by subtitle and preserves hidden choices', async () => {
	const { render } = createDialog();
	state.gardens.list.mockResolvedValue(['North Bed', 'South Bed', null, undefined].map((subtitle, i) =>
		({ id: String(i), status: 'active', name: 'Tomato', subtitle, updatedAt: '2026' })));
	render();
	await Promise.resolve();
	const [search, ...choices] = render().labels;
	expect(search.props.children[0]).toBe('Find a Garden');
	expect(choices.map(label => {
		const contents = nodes(label);
		expect(contents.some(n => n.props.type === 'checkbox')).toBe(true);
		expect(contents.find(n => n.type === 'strong').props.children).toBe('Tomato');
		return contents.find(n => n.type === 'small')?.props.children;
	})).toEqual(['North Bed', 'South Bed', undefined, undefined]);
	render().filter('  SoUtH  ');
	expect(render().boxes).toHaveLength(1);
	render().boxes[0].onChange({ currentTarget: { checked: true } });
	render().filter('north');
	expect(render().boxes[0].checked).toBe(false);
	render().filter('TOMATO');
	expect(render().boxes.map(box => box.checked)).toEqual([false, true, false, false]);
});

it('keeps hidden choices, retries the entire batch and guards pending writes', async () => {
	const { render, props } = createDialog();
	state.gardens.list.mockResolvedValue(['planned', 'active', 'completed', 'archived', 'active'].map((status, i) =>
		({ status, id: String(i), name: 'Garden ' + i, updatedAt: '2026', isClosed: i === 4 })));
	render();
	await Promise.resolve();
	expect(render().groups).toEqual(['Current Gardens', 'Planned Gardens', 'Previous Gardens']);
	expect(render().boxes).toHaveLength(3);
	expect(render().save.disabled).toBe(true);
	render().cancel();
	expect(props.onDismiss).toHaveBeenCalledOnce();
	expect(state.gardens.associatePhotos).not.toHaveBeenCalled();
	const check = box => box.onChange({ currentTarget: { checked: true } });
	check(render().boxes[0]);
	render().filter('GARDEN 2');
	expect(render().boxes).toHaveLength(1);
	check(render().boxes[0]);
	state.gardens.associatePhotos.mockRejectedValueOnce(new Error());
	await render().save.onClick();
	expect(render().error).toBeDefined();
	expect(render().boxes).toHaveLength(1);
	render().filter('');
	expect(render().boxes.map(box => box.checked)).toEqual([true, false, true]);
	const gate = Promise.withResolvers();
	state.gardens.associatePhotos.mockReturnValueOnce(gate.promise);
	const saving = render().save.onClick();
	await render().save.onClick();
	render().cancel();
	expect(props.onDismiss).toHaveBeenCalledOnce();
	expect(state.gardens.associatePhotos).toHaveBeenCalledTimes(2);
	expect(state.gardens.associatePhotos).toHaveBeenLastCalledWith(['1', '2'], ['a', 'b'], expect.any(String));
	gate.resolve(3);
	await saving;
	expect(state.feedback.reportAssociation).toHaveBeenCalledWith(2, 2, 3);
	expect(props.onSaved).toHaveBeenCalledOnce();
});
