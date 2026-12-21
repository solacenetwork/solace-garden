import { beforeEach, describe, expect, it, vi } from 'vitest';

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

import { GardenIdentityBadge } from './GardenIdentity.jsx';
import { GardenVisualIdentity } from './GardenVisualIdentity.jsx';
import { EditGarden } from '../pages/Gardens/EditGarden.jsx';

const repositories = vi.hoisted(() => ({
	gardens: { getById: vi.fn(), update: vi.fn() },
	locations: { list: () => [{ id: 'system-default-location', name: 'Default' }] },
	gardenTypes: { list: () => [] },
}));
vi.mock('../context/StorageContext.jsx', () => ({ useStorage: () => ({ repositories }) }));
vi.mock('../services/locations.js', () => ({ createLocationsService: (repository) => repository }));
vi.mock('../services/gardenTypes.js', () => ({ createGardenTypesService: (repository) => repository }));
vi.mock('preact-iso', () => ({ useLocation: () => ({ route: vi.fn() }) }));

function nodes(node) {
	if (node === null || node === undefined || typeof node === 'boolean') return [];
	if (Array.isArray(node)) return node.flatMap(nodes);
	if (typeof node !== 'object') return [node];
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

	it('remembers independent disclosures without storing selections', () => {
		const storage = { getItem: () => null, setItem: vi.fn() };
		vi.stubGlobal('localStorage', storage);
		try {
			const onChange = vi.fn();
			const tree = GardenVisualIdentity({ fields: { icon: 'tree-fill', color: '#397CAD' }, onChange, idPrefix: 'test' });
			const all = nodes(tree);
			const panels = all.filter(node => node.type === 'details');
			for (const panel of panels) panel.props.onToggle({ currentTarget: { open: true } });
			expect(JSON.parse(storage.setItem.mock.lastCall[1])).toEqual({ icon: true, color: true });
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

	it('validates and retries details and identity together after failed or missing updates', async () => {
		repositories.gardens.getById.mockResolvedValue({
			name: 'Garden', locationId: 'system-default-location', typeIds: [], icon: 'flower1', color: '#BD4851',
		});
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
		expect(repositories.gardens.update).toHaveBeenCalledTimes(3);
		for (const [id, changes] of repositories.gardens.update.mock.calls) {
			expect(id).toBe('garden');
			expect(changes).toMatchObject({ name: 'Unsaved', icon: null, color: '#397CAD' });
		}
	});
});
