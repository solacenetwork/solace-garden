import { beforeEach, expect, it, vi } from 'vitest';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import fixture from '../../../tests/fixtures/sample-data.json';
import { createSandboxSession } from '../../services/backup/sandbox.js';
import { createEmptySandbox } from '../../storage/dexie/backupSandbox.js';
import { Backup } from './index.jsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { Preview, Warnings } from './Preview.jsx';

const hooks = vi.hoisted(() => ({}));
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
vi.mock('../../storage/backupSandbox.js', () => ({ createBackupSandboxSession: () => hooks.session }));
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
const dialog = () => nodes(render()).find(node => node.type === ConfirmDialog).props;
const select = (section, file) => nodes(render()).find(node => node.props?.id === 'backup-' + section)
	.props.onChange({ currentTarget: { files: [file] } });

const stores = fixture.origins[0].indexedDB.find(db => db.stores.some(store => store.name === 'gardens')).stores;
const dataset = Object.fromEntries(stores.map(({ name, records }) => [name, records.map(record => record.value)]));
let indexedDB, download;
beforeEach(() => {
	hooks.slots = [];
	hooks.cleanup = null;
	hooks.storage = { status: 'ready', backupSnapshotSource: { capture: vi.fn(async () => ({ dataset })) } };
	download = { initiate: vi.fn(), dispose: vi.fn() };
	hooks.download = vi.fn(() => download);
	indexedDB = new IDBFactory();
	const session = createSandboxSession(options => createEmptySandbox({ ...options, dependencies: { indexedDB, IDBKeyRange } }));
	hooks.session = { restore: vi.fn(session.restore), dispose: vi.fn(session.dispose) };
});

async function create() {
	await button('Download Backup').onClick();
	const [blob, filename] = hooks.download.mock.calls[0];
	return new File([blob], filename);
}

async function confirm() {
	await select('restore', await create());
	button('Restore Backup').onClick();
	return dialog().onConfirm();
}

it('downloads, independently validates, previews and restores only after confirmation, then removes the copy', async () => {
	expect(render().props.children[0].props.actions.props.href).toBe('/settings?ref=notes');
	const file = await create();
	expect(file.name).toMatch(/\.sga$/);
	expect(download.initiate).toHaveBeenCalledOnce();
	expect(download.dispose).toHaveBeenCalledOnce();
	await select('validate', file);
	expect(button('Restore Backup')).toBeUndefined();
	expect(text(render())).toContain('Valid backup with warnings');
	expect(nodes(render()).filter(node => node.type === 'dd')).toHaveLength(7);
	expect(nodes(render()).find(node => node.type === 'time').props.dateTime).toBeTruthy();
	await select('restore', file);
	await select('validate', new Blob(['broken']));
	expect(text(render())).toContain('Please choose a different .sga');
	button('Restore Backup').onClick();
	expect(dialog()).toMatchObject({ open: true, title: 'Confirm Restore', confirmLabel: 'Replace My Data', confirmTheme: 'danger' });
	expect(text(render())).toContain('This action cannot be undone.');
	dialog().onCancel();
	expect(dialog().open).toBe(false);
	expect(hooks.session.restore).not.toHaveBeenCalled();
	button('Restore Backup').onClick();
	await dialog().onConfirm();
	expect(hooks.session.restore).toHaveBeenCalledWith(file, { signal: expect.any(AbortSignal) });
	expect(hooks.session.dispose).toHaveBeenCalledOnce();
	expect(await indexedDB.databases()).toEqual([]);
	expect(text(render())).toContain('verified and removed');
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

it('waits for disposal after cancellation during restore', async () => {
	hooks.session.restore.mockImplementationOnce(async () => button('Cancel').onClick());
	await confirm();
	expect(hooks.session.dispose).toHaveBeenCalledOnce();
	expect(text(render())).toContain('Cancelled');
	expect(text(render())).not.toContain('Test restore complete');
});

it('keeps cleanup failures visible and blocks another restore', async () => {
	hooks.session.restore.mockResolvedValueOnce({});
	hooks.session.dispose.mockRejectedValueOnce({ code: 'SANDBOX_CLEANUP_FAILED', databaseName: 'owned-test' });
	await confirm();
	await select('restore', await create());
	expect(text(render())).toContain('owned-test');
	expect(button('Restore Backup').disabled).toBe(true);
});

it('reports quota failure without exposing a successful restore', async () => {
	hooks.session.restore.mockRejectedValueOnce({ code: 'SANDBOX_QUOTA' });
	await confirm();
	expect(text(render())).toContain('Free some space');
	expect(hooks.session.dispose).toHaveBeenCalledOnce();
	expect(button('Restore Backup').disabled).toBe(false);
});
