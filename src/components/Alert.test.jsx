import { expect, it, vi } from 'vitest';
import { Alert } from './Alert.jsx';
import { FlashMessage } from './FlashMessage.jsx';
import { consumeFlashMessages } from '../services/flashMessages.js';

let slots, index, effects;
vi.mock('preact/hooks', () => ({
	useState(initial) {
		const i = index++;
		return [slots[i] ??= initial, value => { slots[i] = value; }];
	},
	useRef: current => slots[index++] ??= { current },
	useEffect(effect) {
		const i = index++;
		if (!slots[i]) effects.push(effect);
		slots[i] = true;
	},
}));
vi.mock('preact-iso', () => ({ useLocation: () => ({ path: '/settings' }) }));
vi.mock('../services/flashMessages.js', () => ({ consumeFlashMessages: vi.fn() }));

function mount(Component, props) {
	const state = [];
	function render() {
		slots = state;
		index = 0;
		effects = [];
		return Component(props);
	}
	const initial = render();
	for (const effect of effects) effect();
	return { initial, render };
}

it.each([
	[undefined, 'info-circle-fill'], ['success', 'check-circle-fill'],
	['warning', 'exclamation-triangle-fill'], ['danger', 'exclamation-octagon-fill'],
])('announces %s politely by default with a decorative icon', (type, icon) => {
	const alert = mount(Alert, { type, message: 'Result' });
	expect(alert.initial.props.children[1].props.children).toBe(false);
	const tree = alert.render();
	expect(tree.props.class).toContain('theme-' + (type ?? 'info'));
	const [symbol, content, button] = tree.props.children;
	expect(symbol.props).toMatchObject({ class: 'bi bi-' + icon, 'aria-hidden': 'true' });
	expect(content.props.role).toBe('status');
	expect(content.props.children.props.children[1]).toBe('Result');
	expect(button).toBe(false);
});

it('supports rich content, urgent announcements and icon overrides', () => {
	const children = <a href="/">Home</a>;
	const [icon, body] = mount(Alert, { children, title: 'Error', urgent: true, icon: false }).render().props.children;
	expect(icon).toBe(false);
	expect(body.props.role).toBe('alert');
	expect(body.props.children.props.children[0].props.children).toBe('Error');
	expect(body.props.children.props.children[1]).toBe(children);
	expect(mount(Alert, { icon: 'bi-house' }).render().props.children[0].props.class).toBe('bi bi-house');
});

it('consumes after mount and dismisses a single stacked result exactly once', () => {
	consumeFlashMessages.mockReturnValue([{ message: 'One', dismissible: true }, { message: 'Two' }]);
	const destination = FlashMessage();
	expect(destination.key).toBe('/settings');
	const batch = mount(destination.type, destination.props);
	expect(batch.initial).toEqual([]);
	const [first, second] = batch.render();
	expect(consumeFlashMessages).toHaveBeenCalledWith('/settings');
	const onDismiss = vi.fn();
	const one = mount(first.type, { ...first.props, onDismiss });
	const two = mount(second.type, second.props);
	const button = one.render().props.children[2];
	expect(button.type).toBe('button');
	expect(button.props).toMatchObject({ type: 'button', 'aria-label': 'Dismiss alert' });
	button.props.onClick();
	button.props.onClick();
	expect(onDismiss).toHaveBeenCalledTimes(1);
	expect(one.render()).toBeNull();
	expect(two.render().props.children[1].props.children.props.children[1]).toBe('Two');
});
