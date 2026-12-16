import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createOperationGuard } from '../services/operationGuard.js';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { StorageRecoveryScreen } from './StorageRecoveryScreen.jsx';
import { Preview } from '../pages/Backup/Preview.jsx';
import { RecoveryDiagnostics } from './RecoveryDiagnostics.jsx';

const hooks = vi.hoisted(() => ({}));
vi.mock('../services/operationGuard.js', async original => ({
	...await original(), get operationGuard() { return hooks.guard; },
}));
vi.mock('preact/hooks', () => ({
	useState(initial) {
		const index = hooks.index++;
		hooks.slots[index] ??= initial;
		return [hooks.slots[index], value => { hooks.slots[index] = value; }];
	},
	useRef: current => hooks.slots[hooks.index++] ??= { current },
	useEffect: effect => { hooks.cleanup ??= effect(); },
}));
vi.mock('./ConfirmDialog.jsx', () => ({ ConfirmDialog: () => null }));

let recovery, onReady;
function render() {
	hooks.index = 0;
	return StorageRecoveryScreen({ recovery, onReady });
}
function nodes(node) {
	if (node == null || typeof node === 'boolean') return [];
	if (Array.isArray(node)) return node.flatMap(nodes);
	return typeof node === 'object' ? [node, ...nodes(node.props.children)] : [node];
}
const text = tree => nodes(tree).filter(item => typeof item === 'string').join(' ');
const find = type => nodes(render()).find(node => node.type === type)?.props;
const dialog = () => find(ConfirmDialog);
const button = label => nodes(render()).find(node => node.type === 'button' && text(node).trim() === label)?.props;
const select = () => find('input').onChange({ currentTarget: { files: [{ name: 'garden.sga' }] } });
const checkbox = () => nodes(dialog().children).find(node => node.props?.type === 'checkbox').props;
const check = () => checkbox().onChange({ currentTarget: { checked: true } });

beforeEach(() => {
	hooks.slots = [];
	hooks.cleanup = null;
	hooks.guard = createOperationGuard();
	vi.stubGlobal('addEventListener', vi.fn());
	vi.stubGlobal('removeEventListener', vi.fn());
	vi.stubGlobal('location', { reload: vi.fn() });
	onReady = vi.fn();
	recovery = {
		error: { title: 'Storage', message: 'Missing configuration', diagnostics: { code: 'CONFIGURATION_INVALID' } },
		factoryReset: vi.fn(async () => ({ status: 'ready' })),
		resetAndRestore: vi.fn(),
	};
});
afterEach(() => {
	hooks.cleanup?.();
	vi.unstubAllGlobals();
});

it('keeps Retry primary and protects both visible actions through a controlled reload', async () => {
	expect(text(render())).toMatch(/Retry.*Restore from a Backup.*Start Fresh/);
	expect(button('Factory Reset').class).toBe('btn-outline theme-danger');
	expect(button('Retry').class).toContain('btn-solid');
	expect(find(RecoveryDiagnostics).report).toEqual(recovery.error.diagnostics);
	const release = hooks.guard.beginUpdate();
	await button('Retry').onClick();
	await button('Factory Reset').onClick();
	expect(dialog().open).toBe(false);
	expect(location.reload).not.toHaveBeenCalled();
	release();
	await button('Retry').onClick();
	await button('Retry').onClick();
	expect(location.reload).toHaveBeenCalledOnce();
	expect(hooks.guard.beginUpdate()).toBeNull();
});

it('requires fresh acknowledgment and keeps the guard until the ready session is handed off', async () => {
	const first = button('Factory Reset').onClick();
	expect(hooks.guard.beginUpdate()).toBeNull();
	expect(dialog()).toMatchObject({ open: true, confirmTheme: 'danger', confirmDisabled: true });
	dialog().onConfirm();
	expect(recovery.factoryReset).not.toHaveBeenCalled();
	check();
	expect(dialog().confirmDisabled).toBe(false);
	dialog().onCancel();
	await first;
	expect(hooks.guard.backupActive).toBe(false);
	const second = button('Factory Reset').onClick();
	expect(checkbox().checked).toBe(false);
	check();
	onReady.mockImplementation(() => expect(hooks.guard.beginUpdate()).toBeNull());
	dialog().onConfirm();
	dialog().onConfirm();
	await second;
	expect(recovery.factoryReset).toHaveBeenCalledExactlyOnceWith({ authorized: true });
	expect(onReady).toHaveBeenCalledExactlyOnceWith({ status: 'ready' });
	expect(hooks.guard.backupActive).toBe(false);
});

it('shows the fresh preview, quota decision and only completed checks, then locks through restart', async () => {
	const report = { valid: true };
	let finish;
	recovery.resetAndRestore.mockImplementation(async (_, { ask, onProgress }) => {
		onProgress('estimate');
		expect(await ask('quota', { status: 'insufficient', requiredBytes: 50, availableBytes: 1 })).toBe(true);
		expect(await ask('reset-and-restore', { report, storage: { status: 'unavailable' } })).toBe(true);
		onProgress('reset');
		await new Promise(resolve => { finish = resolve; });
		return { status: 'restart-required' };
	});
	const done = select();
	expect(hooks.guard.beginUpdate()).toBeNull();
	expect(text(render())).toContain('50 bytes');
	button('Continue Anyway').onClick();
	await vi.waitFor(() => expect(dialog().open).toBe(true));
	expect(dialog().confirmLabel).toBe('Reset and Restore');
	expect(text(dialog().children)).toMatch(/permanently lost.*Backup verified/);
	expect(text(dialog().children)).not.toContain('Temporary copy');
	expect(find(Preview).report).toBe(report);
	dialog().onConfirm();
	await vi.waitFor(() => expect(finish).toBeTypeOf('function'));
	expect(button('Cancel')).toBeUndefined();
	expect(text(render())).toContain('Keep Garden open');
	expect(button('Retry').disabled).toBe(true);
	await select();
	expect(recovery.resetAndRestore).toHaveBeenCalledOnce();
	finish();
	await done;
	expect(location.reload).toHaveBeenCalledOnce();
	expect(hooks.guard.beginUpdate()).toBeNull();
});

it('keeps the guard during cancellation until the service has settled', async () => {
	let finish, signal;
	recovery.resetAndRestore.mockImplementation((_, options) => {
		signal = options.signal;
		options.onProgress('storage-check');
		return new Promise(resolve => { finish = resolve; });
	});
	const done = select();
	button('Cancel').onClick();
	expect(signal.aborted).toBe(true);
	expect(hooks.guard.beginUpdate()).toBeNull();
	finish({ status: 'cancelled' });
	await done;
	expect(hooks.guard.backupActive).toBe(false);
	expect(location.reload).not.toHaveBeenCalled();
});

it('settles a pending recovery dialog on teardown', async () => {
	const done = button('Factory Reset').onClick();
	hooks.cleanup();
	await done;
	expect(recovery.factoryReset).not.toHaveBeenCalled();
	expect(hooks.guard.backupActive).toBe(false);
});

it.each([
	['before-reset', 'EXCLUSIVE_ACCESS_REQUIRED', 'Close other Garden', true],
	['before-reset', 'STORAGE_ACCESS_FAILED', 'Allow site storage', false],
	['during-reset', 'STORAGE_ACCESS_FAILED', 'Retry to finish setup', false],
	['after-reset', 'STAGING_QUOTA', 'Settings → Backup & Restore', false],
])('handles %s failure %s without leaking exceptions', async (phase, code, message, actions) => {
	const diagnostics = { stage: phase === 'before-reset' && code === 'STORAGE_ACCESS_FAILED' ? 'storage-verification' : 'other' };
	recovery.resetAndRestore.mockRejectedValue(Object.assign(new Error('private database'), {
		code, phase, diagnostics, restartRequired: phase !== 'before-reset',
	}));
	await select();
	expect(text(render())).toContain(message);
	expect(text(render())).not.toContain('private database');
	expect(Boolean(button('Factory Reset'))).toBe(actions);
	expect(button('Retry').disabled).toBe(false);
	expect(find(RecoveryDiagnostics).report.recovery).toBe(diagnostics);
});

it('replaces destructive actions when startup confirms denied storage', () => {
	recovery.error.diagnostics.exceptions = [{ name: 'SecurityError' }];
	expect(text(render())).toContain('Allow site storage');
	expect(button('Factory Reset')).toBeUndefined();
	expect(find('input')).toBeUndefined();
	expect(button('Retry')).toBeTruthy();
});

it('cancels the combined decision without switching or restarting', async () => {
	recovery.resetAndRestore.mockImplementation(async (_, { ask }) => {
		const yes = await ask('reset-and-restore', { report: {}, storage: { status: 'sufficient' } });
		return { status: yes ? 'restart-required' : 'cancelled' };
	});
	const done = select();
	const prompt = dialog();
	prompt.onCancel();
	prompt.onConfirm();
	await done;
	expect(location.reload).not.toHaveBeenCalled();
	expect(button('Factory Reset').disabled).toBe(false);
});

it('keeps Retry as the only action after an interrupted standalone reset', async () => {
	recovery.factoryReset.mockResolvedValue({ status: 'recovery-required', error: { code: 'INITIALIZATION_INCOMPLETE' } });
	const done = button('Factory Reset').onClick();
	check();
	dialog().onConfirm();
	await done;
	expect(onReady).not.toHaveBeenCalled();
	expect(button('Factory Reset')).toBeUndefined();
	expect(button('Retry').disabled).toBe(false);
	expect(text(render())).toContain('Retry to finish setup');
});
