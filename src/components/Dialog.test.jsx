import { beforeEach, expect, it, vi } from 'vitest';
import { Dialog } from './Dialog.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';

// Keep hook slots across renders and drive Bootstrap transition events explicitly.
const hooks = vi.hoisted(() => ({ slots: [], effects: [], instances: [] }));
vi.mock('preact/hooks', () => ({
	useId: () => 'test-title',
	useRef: (current) => hooks.slots[hooks.index++] ??= { current },
	useLayoutEffect(effect, deps) {
		const index = hooks.index++;
		const previous = hooks.slots[index];
		if (previous && deps.every((value, i) => value === previous.deps[i])) return;
		hooks.effects.push(() => {
			previous?.cleanup?.();
			hooks.slots[index] = { deps, cleanup: effect() };
		});
	},
}));
vi.mock('bootstrap/js/dist/dialog.js', () => ({
	default: class Controller {
		constructor(element, config) {
			this.config = config;
			this.show = vi.fn(() => { element.open = true; });
			this.hide = vi.fn(() => element.dispatchEvent(new Event('hide.bs.dialog', { cancelable: true })));
			this.dispose = vi.fn(() => { element.open = false; });
			hooks.instances.push(this);
		}
	},
}));

beforeEach(() => {
	hooks.slots = [];
	hooks.instances = [];
});

function mount(Component, props = {}) {
	const element = Object.assign(new EventTarget(), {
		open: false, ownerDocument: {}, contains: vi.fn(() => false),
	});
	const close = { focus: vi.fn() };
	const cancel = { focus: vi.fn() };
	const view = {
		element, close, cancel,
		emit: name => element.dispatchEvent(new Event(name + '.bs.dialog')),
		unmount: () => hooks.slots.forEach(slot => slot.cleanup?.()),
		render(changes) {
			hooks.index = 0;
			props = { ...props, ...changes };
			const node = Component(props);
			const dialog = Component === Dialog ? node : node.type(node.props);
			dialog.ref.current = element;
			const [header, body, footer] = dialog.props.children;
			const [heading, button] = header.props.children;
			button.ref.current = close;
			Object.assign(view, { dialog, heading, button, body, footer });
			if (Component === ConfirmDialog) {
				[view.cancelButton, view.confirmButton] = footer.props.children.props.children;
				view.cancelButton.ref.current = cancel;
			}
			hooks.effects.splice(0).forEach(run => run());
			view.instance = hooks.instances.at(-1);
		},
	};
	view.render();
	return view;
}

it('labels the closed dialog and renders custom content and actions', () => {
	const view = mount(Dialog, { title: 'Details', children: 'Body', footer: 'Actions' });
	expect(view.instance.config).toEqual({ backdrop: true, keyboard: true });
	expect(view.instance.show).not.toHaveBeenCalled();
	expect(view.dialog.props['aria-labelledby']).toBe(view.heading.props.id);
	expect(view.heading.props.children).toBe('Details');
	expect(view.body.props.children).toBe('Body');
	expect(view.footer.props.children).toBe('Actions');
	expect(view.button.props['aria-label']).toBe('Close');
});

it('handles quick close and reopen without reporting owner changes as dismissals', () => {
	const onDismiss = vi.fn();
	const view = mount(Dialog, { onDismiss });
	view.render({ open: true });
	view.render({ open: false });
	expect(view.instance.hide).toHaveReturnedWith(true);
	view.render({ open: true });
	view.element.open = false;
	view.emit('hidden');
	expect(view.element.open).toBe(true);
	expect(onDismiss).not.toHaveBeenCalled();
});

it('uses current dismissal callbacks and leaves focus inside the dialog alone', () => {
	const view = mount(Dialog, { open: true });
	view.emit('shown');
	expect(view.close.focus).toHaveBeenCalledOnce();
	view.element.contains.mockReturnValue(true);
	view.emit('shown');
	expect(view.close.focus).toHaveBeenCalledOnce();
	const onDismiss = vi.fn();
	view.render({ onDismiss });
	expect(view.instance.hide()).toBe(false);
	view.button.props.onClick();
	expect(onDismiss).toHaveBeenCalledTimes(2);
	expect(hooks.instances).toHaveLength(1);
});

it('uses the latest focus target and ignores a late shown event after closing', () => {
	const target = { focus: vi.fn() };
	const view = mount(Dialog, { open: true });
	view.render({ initialFocusRef: { current: target } });
	view.emit('shown');
	view.render({ open: false });
	view.emit('shown');
	expect(target.focus).toHaveBeenCalledOnce();
	expect(view.close.focus).not.toHaveBeenCalled();
});

it('reconfigures and disposes controllers and detaches listeners', () => {
	const onDismiss = vi.fn();
	const view = mount(Dialog, { open: true, onDismiss });
	const first = view.instance;
	view.render({ keyboard: false, staticBackdrop: true });
	expect(first.dispose).toHaveBeenCalledOnce();
	expect(view.instance.config).toEqual({ backdrop: 'static', keyboard: false });
	expect(view.element.open).toBe(true);
	view.unmount();
	expect(view.instance.dispose).toHaveBeenCalledOnce();
	expect(view.element.open).toBe(false);
	for (const event of ['shown', 'hide', 'hidden']) view.emit(event);
	expect(onDismiss).not.toHaveBeenCalled();
	expect(view.close.focus).not.toHaveBeenCalled();
});

it.each(['Escape via Bootstrap hide', 'Close', 'Cancel', 'native close'])('treats %s as cancellation', action => {
	const onCancel = vi.fn();
	const onConfirm = vi.fn();
	const view = mount(ConfirmDialog, { onCancel, onConfirm });
	expect(view.instance.show).not.toHaveBeenCalled();
	view.render({ open: true });
	expect(view.instance.config).toEqual({ backdrop: 'static', keyboard: true });
	expect(view.cancelButton.props.children).toBe('Cancel');
	expect(view.confirmButton.props.children).toBe('Confirm');
	expect(view.cancelButton.props.autofocus).toBe(true);
	view.emit('shown');
	expect(view.cancel.focus).toHaveBeenCalledOnce();
	if (action === 'Close') view.button.props.onClick();
	else if (action === 'Cancel') view.cancelButton.props.onClick();
	else if (action === 'native close') {
		view.element.open = false;
		view.emit('hidden');
	} else view.instance.hide();
	view.confirmButton.props.onClick();
	expect(onCancel).toHaveBeenCalledOnce();
	expect(onConfirm).not.toHaveBeenCalled();
});

it('allows one decision per opening across rerenders and supports overrides', () => {
	const onConfirm = vi.fn();
	const onCancel = vi.fn();
	const view = mount(ConfirmDialog, {
		open: true, staticBackdrop: false, keyboard: false, confirmTheme: 'danger',
		confirmLabel: 'Remove', cancelLabel: 'Keep', onConfirm, onCancel,
	});
	expect(view.instance.config).toEqual({ backdrop: true, keyboard: false });
	expect(view.confirmButton.props.class).toBe('btn-solid theme-danger');
	expect(view.confirmButton.props.children).toBe('Remove');
	expect(view.cancelButton.props.children).toBe('Keep');
	view.confirmButton.props.onClick();
	view.render({ title: 'Updated' });
	view.confirmButton.props.onClick();
	view.instance.hide();
	expect(onConfirm).toHaveBeenCalledOnce();
	expect(onCancel).not.toHaveBeenCalled();
	view.render({ open: false });
	view.element.open = false;
	view.emit('hidden');
	view.render({ open: true });
	view.confirmButton.props.onClick();
	expect(onConfirm).toHaveBeenCalledTimes(2);
});

it('blocks disabled confirmation without consuming the decision', () => {
	const onConfirm = vi.fn();
	const view = mount(ConfirmDialog, { open: true, confirmDisabled: true, onConfirm });
	expect(view.confirmButton.props.disabled).toBe(true);
	view.confirmButton.props.onClick();
	expect(onConfirm).not.toHaveBeenCalled();
	view.render({ confirmDisabled: false });
	view.confirmButton.props.onClick();
	expect(onConfirm).toHaveBeenCalledOnce();
});
