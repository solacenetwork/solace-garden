import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createOperationGuard } from '../../services/operationGuard.js';
import fixture from '../../../tests/fixtures/sample-data.json';
import { Backup } from './index.jsx';
import { Alert } from '../../components/Alert.jsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { Preview, Warnings } from './Preview.jsx';

const hooks = vi.hoisted(() => ({}));
vi.mock('../../services/operationGuard.js', async importOriginal => ({
	...await importOriginal(),
	get operationGuard() { return hooks.guard; },
}));
vi.mock('preact/hooks', () => ({
	useState(initial) {
		const index = hooks.index++;
		hooks.slots[index] ??= initial;
		return [hooks.slots[index], next => {
			hooks.slots[index] = typeof next === 'function' ? next(hooks.slots[index]) : next;
		}];
	},
	useRef: current => hooks.slots[hooks.index++] ??= { current },
	useEffect: effect => { hooks.cleanup ??= effect(); },
}));
vi.mock('preact-iso', () => ({ useLocation: () => ({ query: { ref: 'settings', settingsRef: 'notes' } }) }));
vi.mock('../../components/ConfirmDialog.jsx', () => ({ ConfirmDialog: () => null }));
vi.mock('../../context/StorageContext.jsx', () => ({ useStorage: () => hooks.storage }));
vi.mock('../../storage/backupStaging.js', () => ({ createBackupStaging: () => hooks.session }));
vi.mock('../../utils/archiveDownload.js', () => ({ createArchiveDownload: (...args) => hooks.download(...args) }));

function render() {
	hooks.index = 0;
	return Backup();
}

function nodes(node) {
	if (node == null || typeof node === 'boolean') return [];
	if (Array.isArray(node)) return node.flatMap(nodes);
	if (typeof node !== 'object') return [node];
	if ([Preview, Warnings].includes(node.type)) return nodes(node.type(node.props));
	return [node, ...nodes(node.props.children)];
}
const text = node => nodes(node).filter(value => typeof value === 'string').join(' ');
const button = label => nodes(render()).find(node => node.type === 'button' && text(node).includes(label))?.props;
const progress = () => nodes(render()).filter(node => node.type === 'progress');
const dialog = () => nodes(render()).find(node => node.type === ConfirmDialog).props;
const select = (section, file) => nodes(render()).find(node => node.props?.id === 'backup-' + section)
	.props.onChange({ currentTarget: { files: [file] } });

const stores = fixture.origins[0].indexedDB.find(db => db.stores.some(store => store.name === 'gardens')).stores;
const dataset = Object.fromEntries(stores.map(({ name, records }) => [name, records.map(record => record.value)]));
let download;
afterEach(() => vi.unstubAllGlobals());
beforeEach(() => {
	hooks.guard = createOperationGuard();
	hooks.slots = [];
	hooks.cleanup = null;
	hooks.storage = { status: 'ready', backupSnapshotSource: { capture: vi.fn(async () => ({ dataset })) } };
	download = { initiate: vi.fn(), dispose: vi.fn() };
	hooks.download = vi.fn(() => download);
	hooks.marker = { databaseName: 'owned-test' };
	hooks.prepared = { status: 'verified', marker: hooks.marker, storage: { status: 'unavailable' } };
	hooks.session = {
		prepare: vi.fn().mockResolvedValue(hooks.prepared),
		discard: vi.fn().mockResolvedValue({ status: 'discarded' }),
		release: vi.fn(),
	};
	hooks.storage.activateRestore = vi.fn().mockResolvedValue({ status: 'restart-required' });
	vi.stubGlobal('location', { reload: vi.fn() });
	vi.stubGlobal('history', { replaceState: vi.fn() });
});

async function create() {
	await button('Download Backup').onClick();
	const [blob, filename] = hooks.download.mock.calls[0];
	return new File([blob], filename);
}

async function prepare() {
	await select('restore', await create());
	const done = button('Restore Backup').onClick();
	await vi.waitFor(() => expect(dialog().open).toBe(true));
	return { done };
}

it('downloads, independently validates, previews and activates only after verified confirmation', async () => {
	expect(render().props.children[0].props.actions.props.href).toBe('/settings?ref=notes');
	const file = await create();
	expect(file.name).toMatch(/\.sga$/);
	expect(download.initiate).toHaveBeenCalledOnce();
	expect(download.dispose).toHaveBeenCalledOnce();
	await select('validate', file);
	expect(button('Restore Backup')).toBeUndefined();
	expect(text(render())).toContain('Valid backup with warnings');
	expect(nodes(render()).filter(node => node.type === 'dd')).toHaveLength(10);
	expect(nodes(render()).find(node => node.type === 'time').props.dateTime).toBeTruthy();
	await select('restore', file);
	await select('validate', new Blob(['broken']));
	expect(text(render())).toContain('Please choose a different .sga');
	const first = button('Restore Backup').onClick();
	expect(dialog().open).toBe(false);
	await vi.waitFor(() => expect(dialog().open).toBe(true));
	const old = dialog();
	expect(old).toMatchObject({ title: 'Confirm Restore', confirmLabel: 'Replace My Data', confirmTheme: 'danger' });
	const checks = nodes(old.children).filter(node => node.type === 'li');
	expect(checks.map(item => text(item).trim())).toEqual(['Backup verified', 'Temporary copy prepared', 'Temporary copy checked']);
	for (const item of checks) {
		expect(nodes(item).find(node => node.type === 'i').props).toMatchObject({
			class: 'bi bi-check-circle-fill fg-success', 'aria-hidden': 'true',
		});
	}
	expect(text(old.children)).toMatch(/Temporary copy checked.*Are you sure you want to replace your current Garden data with the data from this backup\?/);
	expect(text(render())).toContain('This action cannot be undone.');
	expect(text(render())).toContain('could not estimate');
	old.onCancel();
	await first;
	expect(hooks.session.discard).toHaveBeenCalledWith(hooks.marker);
	const second = button('Restore Backup').onClick();
	await vi.waitFor(() => expect(dialog().open).toBe(true));
	old.onConfirm();
	expect(hooks.storage.activateRestore).not.toHaveBeenCalled();
	dialog().onConfirm();
	dialog().onConfirm();
	await second;
	expect(hooks.storage.activateRestore).toHaveBeenCalledExactlyOnceWith(hooks.marker, { authorized: true });
	expect(location.reload).toHaveBeenCalledOnce();
	expect(hooks.guard.beginUpdate()).toBeNull();
	expect(hooks.session.discard).toHaveBeenCalledOnce();
	expect(text(render())).not.toContain('was restored');
});

it('keeps creation and validation progress and shows one cancellable preparation alert through readback', async () => {
	const download = create();
	expect(progress()).toHaveLength(1);
	expect(hooks.guard.beginUpdate()).toBeNull();
	const file = await download;
	const validation = select('validate', file);
	expect(progress()).toHaveLength(1);
	expect(hooks.guard.beginUpdate()).toBeNull();
	await validation;
	await select('restore', file);
	let reportPhase;
	hooks.session.prepare.mockImplementationOnce(async (_, { onProgress }) => {
		reportPhase = onProgress;
		return hooks.prepared;
	});
	const done = button('Restore Backup').onClick();
	for (const phase of ['validate', 'estimate', 'write', 'verify']) {
		reportPhase(phase);
		const alerts = nodes(render()).filter(node => node.type === Alert && text(node).includes('Preparing your backup for restoration…'));
		expect(alerts).toHaveLength(1);
		expect(alerts[0].props.type).toBe('info');
		expect(text(alerts[0])).toContain('Your current Garden data will remain unchanged until you confirm replacement.');
		expect(progress()).toHaveLength(0);
		expect(text(dialog().children)).not.toContain('Temporary copy checked');
	}
	button('Cancel').onClick();
	await done;
	expect(text(render())).toContain('Cancelled');
	expect(text(render())).not.toContain('Preparing your backup for restoration…');
	expect(dialog().open).toBe(false);
});

it('invalidates the old preview immediately and rejects competing operations', async () => {
	const file = await create();
	await select('restore', file);
	const pending = select('restore', new Blob(['invalid']));
	expect(button('Restore Backup')).toBeUndefined();
	expect(button('Download Backup').disabled).toBe(true);
	await button('Download Backup').onClick();
	expect(hooks.download).toHaveBeenCalledOnce();
	await pending;
	expect(button('Restore Backup')).toBeUndefined();
	expect(text(render())).toContain('damaged');
});

it.each(['cancel', 'unmount'])('aborts capture without initiating a late download on %s', async action => {
	const pending = button('Download Backup').onClick();
	if (action === 'cancel') button('Cancel').onClick();
	else hooks.cleanup();
	await pending;
	expect(hooks.download).not.toHaveBeenCalled();
	if (action === 'cancel') expect(text(render())).toContain('Cancelled');
});

it.each(['cancel', 'unmount'])('discards even when verification races %s', async action => {
	await select('restore', await create());
	const done = button('Restore Backup').onClick();
	if (action === 'cancel') button('Cancel').onClick();
	else hooks.cleanup();
	await done;
	expect(hooks.session.discard).toHaveBeenCalledWith(hooks.marker);
	expect(hooks.storage.activateRestore).not.toHaveBeenCalled();
});

it('blocks another restore when cleanup fails', async () => {
	hooks.session.discard.mockRejectedValueOnce(new Error());
	const { done } = await prepare();
	dialog().onCancel();
	await done;
	expect(hooks.guard.backupActive).toBe(false);
	expect(text(render())).toContain('owned-test');
	expect(button('Restore Backup').disabled).toBe(true);
});

it('requires explicit continuation and reports runtime quota failure', async () => {
	await select('restore', await create());
	hooks.session.prepare.mockResolvedValueOnce({ status: 'confirmation-required', storage: { requiredBytes: 99, availableBytes: 5 } })
		.mockRejectedValueOnce({ code: 'STAGING_QUOTA' });
	const done = button('Restore Backup').onClick();
	await vi.waitFor(() => expect(button('Continue Anyway')).toBeTruthy());
	expect(dialog().open).toBe(false);
	expect(text(dialog().children)).not.toContain('Backup verified');
	button('Continue Anyway').onClick();
	await done;
	expect(hooks.session.prepare.mock.calls[1][1].continueIfInsufficient).toBe(true);
	expect(text(render())).toContain('Free some space');
	expect(button('Restore Backup').disabled).toBe(false);
});

it.each([true, false])('honors activation failure restartRequired=%s', async restartRequired => {
	hooks.storage.activateRestore.mockRejectedValueOnce({ restartRequired });
	const { done } = await prepare();
	dialog().onConfirm();
	await done;
	expect(hooks.guard.backupActive).toBe(restartRequired);
	expect(location.reload).toHaveBeenCalledTimes(Number(restartRequired));
	expect(hooks.session.discard).toHaveBeenCalledTimes(Number(!restartRequired));
	if (!restartRequired) expect(text(render())).toContain('Close other Garden');
});

it('cancels during save settlement and never authorizes a stale file', async () => {
	const { createDraftAutosave } = await import('../../services/draftAutosave.js');
	const { done } = await prepare();
	let finish;
	const write = vi.fn(() => new Promise(resolve => { finish = resolve; }));
	const autosave = createDraftAutosave({ write, onStatus() {} });
	autosave.schedule('pending');
	dialog().onConfirm();
	await vi.waitFor(() => expect(write).toHaveBeenCalledOnce());
	expect(hooks.storage.activateRestore).not.toHaveBeenCalled();
	button('Cancel').onClick();
	finish();
	await done;
	expect(hooks.storage.activateRestore).not.toHaveBeenCalled();
	expect(hooks.session.discard).toHaveBeenCalledOnce();
	const stale = button('Restore Backup');
	await select('restore', new Blob(['broken']));
	await stale.onClick();
	expect(hooks.session.prepare).toHaveBeenCalledOnce();
});

it.each(['scheduled', 'previously failed', 'in flight'])('blocks activation for a failed %s draft until a fresh restore succeeds', async state => {
	const { createDraftAutosave } = await import('../../services/draftAutosave.js');
	const { done } = await prepare();
	const error = new Error('storage unavailable');
	const write = vi.fn().mockRejectedValue(error);
	const autosave = createDraftAutosave({ write, onStatus() {} });
	const snapshot = { name: 'Unsaved changes' };
	let rejectWrite;
	if (state === 'in flight') {
		write.mockImplementationOnce(() => new Promise((_, reject) => { rejectWrite = reject; }));
	}
	autosave.schedule(snapshot);
	if (state === 'previously failed') await autosave.flush();
	if (state === 'in flight') {
		void autosave.flush();
		await vi.waitFor(() => expect(rejectWrite).toBeDefined());
	}
	dialog().onConfirm();
	if (state === 'in flight') {
		await vi.waitFor(() => expect(text(render())).toContain('Finishing pending saves'));
		rejectWrite(error);
	}
	await done;
	expect(write).toHaveBeenCalledTimes(state === 'previously failed' ? 2 : 1);
	expect(hooks.storage.activateRestore).not.toHaveBeenCalled();
	expect(location.reload).not.toHaveBeenCalled();
	expect(hooks.session.discard).toHaveBeenCalledExactlyOnceWith(hooks.marker);
	expect(text(render())).toContain('could not save a draft');
	expect(button('Restore Backup').disabled).toBe(false);
	expect(button('Download Backup').disabled).toBe(false);

	write.mockResolvedValue(undefined);
	const nextMarker = { databaseName: 'fresh' };
	hooks.session.prepare.mockResolvedValueOnce({ ...hooks.prepared, marker: nextMarker });
	const retry = button('Restore Backup').onClick();
	await vi.waitFor(() => expect(dialog().open).toBe(true));
	dialog().onConfirm();
	await retry;
	expect(write.mock.calls.at(-1)[0]).toBe(snapshot);
	expect(write).toHaveBeenCalledTimes(state === 'previously failed' ? 3 : 2);
	expect(hooks.storage.activateRestore).toHaveBeenCalledExactlyOnceWith(nextMarker, { authorized: true });
	expect(location.reload).toHaveBeenCalledOnce();
});

it('holds off updates through confirmation and asynchronous cancellation cleanup', async () => {
	const cleanup = Promise.withResolvers();
	hooks.session.discard.mockReturnValueOnce(cleanup.promise);
	const { done } = await prepare();
	expect(hooks.guard.beginUpdate()).toBeNull();
	dialog().onCancel();
	await vi.waitFor(() => expect(hooks.session.discard).toHaveBeenCalledOnce());
	expect(hooks.guard.beginUpdate()).toBeNull();
	cleanup.resolve({ status: 'discarded' });
	await done;
	expect(hooks.guard.beginUpdate()).toBeTypeOf('function');
});

it('rejects stale backup actions and file selections after update consent', async () => {
	await select('restore', await create());
	const download = button('Download Backup');
	const restore = button('Restore Backup');
	const release = hooks.guard.beginUpdate();
	for (const action of nodes(render()).filter(node => ['button', 'input'].includes(node.type))) {
		expect(action.props.disabled).toBe(true);
	}
	await download.onClick();
	await select('validate', new Blob(['invalid']));
	await select('restore', new Blob(['invalid']));
	expect(text(render())).not.toContain('damaged');
	expect(button('Restore Backup')).toBeDefined();
	await restore.onClick();
	expect(hooks.download).toHaveBeenCalledOnce();
	expect(hooks.session.prepare).not.toHaveBeenCalled();
	release();
	expect(button('Restore Backup').disabled).toBe(false);
});
