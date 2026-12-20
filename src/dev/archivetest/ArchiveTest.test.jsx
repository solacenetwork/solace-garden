import { beforeEach, describe, expect, it, vi } from 'vitest';

const harness = vi.hoisted(() => ({ states: [], refs: [], effects: [], cursor: 0, refCursor: 0, storage: null }));
vi.mock('preact/hooks', () => ({
	useState: (initial) => {
		const index = harness.cursor++;
		harness.states[index] ??= initial;
		return [harness.states[index], (next) => { harness.states[index] = typeof next === 'function' ? next(harness.states[index]) : next; }];
	},
	useRef: (initial) => harness.refs[harness.refCursor++] ??= { current: initial },
	useEffect: (effect) => { if (!harness.effects.length) harness.effects.push(effect()); },
}));
vi.mock('../../context/StorageContext.jsx', () => ({ useStorage: () => harness.storage }));
import { SandboxPanel } from './SandboxPanel.jsx';
import { ArchiveReport } from './ArchiveReport.jsx';
import { ArchiveTest } from './ArchiveTest.jsx';
import { BACKUP_DEFINITION } from '../../services/backup/definition.js';

const snapshot = () => ({ source: { databaseName: 'owned-source', schemaVersion: 1 },
	dataset: Object.fromEntries(BACKUP_DEFINITION.payloads.filter(({ store }) => store).map(({ store }) => [store, []])) });
const archive = () => ({ blob: new Blob(['zip']), filename: 'solace_garden_backup_2026-12-03_120000.sga',
	manifest: { appVersion: 'test-version', formatVersion: 1, exportedAt: '2026-12-03T17:00:00.000Z', storage: { mediaBytes: 0 },
		files: BACKUP_DEFINITION.payloads.map(({ path, store }) => ({ path, bytes: 2, ...(store ? { recordCount: 0 } : {}) })) },
	statistics: { totalRecords: 0, payloadBytes: 22, zipBytes: 3 },
	warnings: [{ code: 'STALE_TEMPLATE_LOCATION', message: 'Missing Location', store: 'gardenTemplates', recordId: 'template', field: 'locationId', referenceId: 'deleted' }] });
let validate, inspect, generate, initiate, dispose, downloadFactory, sandbox;
function render() {
	harness.cursor = 0; harness.refCursor = 0;
	return ArchiveTest({ createSession: () => sandbox, generate, downloadFactory, validate, inspect });
}
function nodes(node) {
	if (!node || typeof node !== 'object') return [];
	if (Array.isArray(node)) return node.flatMap(nodes);
	return [node, ...nodes(node.props?.children)];
}
function text(node) {
	if (node == null || typeof node === 'boolean') return '';
	if (typeof node !== 'object') return String(node);
	if (Array.isArray(node)) return node.map(text).join(' ');
	return text(node.props?.children);
}
function button(label, tree = render()) { return nodes(tree).find(({ type, props }) => type === 'button' && props.children === label).props; }
async function capture() { await button('Capture Snapshot').onClick(); }
async function exportArchive() { await capture(); await button('Generate SGA').onClick(); }
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };

beforeEach(() => {
	harness.states = []; harness.refs = []; harness.effects = [];
	sandbox = { restore: vi.fn(), compare: vi.fn(), inspect: vi.fn(), remove: vi.fn(), dispose: vi.fn(async () => {}) };
	harness.storage = { status: 'ready', databaseName: 'owned-source', backupSnapshotSource: { capture: vi.fn(async () => snapshot()) } };
	validate = vi.fn(async () => ({ valid: true, errors: [], warnings: [], inventory: [], statistics: {} }));
	inspect = vi.fn(async () => ({ errors: [], warnings: [], inventory: [], statistics: {} }));
	generate = vi.fn(async () => archive()); initiate = vi.fn(); dispose = vi.fn();
	downloadFactory = vi.fn(() => ({ initiate, dispose }));
});

describe('SGA Test Bench', () => {
	it('starts with only capture enabled for export and all ten unmeasured store rows', () => {
		const tree = render();
		expect(button('Capture Snapshot', tree).disabled).toBe(false);
		expect(button('Generate SGA', tree).disabled).toBe(true);
		expect(button('Download SGA', tree).disabled).toBe(true);
		expect(nodes(tree).filter(({ type }) => type === 'tbody')[0].props.children).toHaveLength(10);
	});
	it.each(['initializing', 'recovery-required', 'ready'])('handles an unavailable source with status %s', (status) => {
		harness.storage = { status };
		expect(text(render())).toContain('Source unavailable');
		expect(text(render())).toContain('reload this page');
		expect(button('Capture Snapshot').disabled).toBe(true);
	});
	it('captures once, displays zero counts and detached source diagnostics', async () => {
		await capture();
		expect(harness.storage.backupSnapshotSource.capture).toHaveBeenCalledExactlyOnceWith({ signal: expect.any(AbortSignal) });
		const tree = render();
		expect(text(tree)).toContain('historical snapshot inventory');
		expect(nodes(tree).filter(({ type }) => type === 'tbody')[0].props.children.every((row) => row.props.children[1].props.children === 0)).toBe(true);
		expect(text(tree)).toContain('Capture elapsed time');
		expect(button('Generate SGA').disabled).toBe(false);
	});
	it('exports the retained snapshot with manifest, exact bytes, twelve members and warning details', async () => {
		await exportArchive();
		expect(generate).toHaveBeenCalledExactlyOnceWith({ snapshot: harness.states[0].snapshot.value, signal: expect.any(AbortSignal) });
		expect(harness.storage.backupSnapshotSource.capture).toHaveBeenCalledOnce();
		const output = text(render());
		for (const value of ['test-version', '22 bytes', '3 bytes', 'STALE_TEMPLATE_LOCATION', 'deleted', 'Manifest preview', 'solace.config.json', 'manifest.json']) expect(output).toContain(value);
		expect(nodes(render()).filter(({ type }) => type === 'li')).toHaveLength(12);
	});
	it('downloads the same Blob repeatedly without capture or regeneration', async () => {
		await exportArchive();
		button('Download SGA').onClick(); button('Download SGA').onClick();
		expect(initiate).toHaveBeenCalledTimes(2);
		expect(downloadFactory).toHaveBeenCalledWith(harness.states[0].archive.blob, harness.states[0].archive.filename);
		expect(generate).toHaveBeenCalledOnce();
	});
	it('reports download initiation failure and allows retry', async () => {
		await exportArchive(); initiate.mockImplementationOnce(() => { throw new Error('blocked'); });
		button('Download SGA').onClick();
		expect(text(render())).toContain('Download initiation failure');
		expect(button('Download SGA').disabled).toBe(false);
	});
	it('invalidates and releases obsolete output on successful recapture', async () => {
		await exportArchive(); await capture();
		expect(dispose).toHaveBeenCalledOnce();
		expect(harness.states[0].archive).toBeNull();
		expect(button('Download SGA').disabled).toBe(true);
	});
	it('retains clearly historical results after capture failure', async () => {
		await exportArchive(); const previous = harness.states[0].snapshot;
		harness.storage.backupSnapshotSource.capture.mockRejectedValueOnce(new Error('read failed'));
		await capture();
		expect(harness.states[0].snapshot).toBe(previous);
		expect(text(render())).toContain('Snapshot capture failure');
		expect(text(render())).toContain('from an earlier successful operation');
	});
	it.each([['INVALID_BACKUP_DATASET', 'Invalid dataset'], ['NON_JSON_BACKUP_VALUE', 'Serialization failure'], ['WRITER_FAILED', 'SGA generation failure']])('reports %s and discards old SGA on retry', async (code, label) => {
		await exportArchive(); generate.mockRejectedValueOnce(Object.assign(new Error('failure'), { code, errors: [{ code: 'BAD_RECORD', store: 'notes', recordId: 'note' }] }));
		await button('Generate SGA').onClick();
		expect(text(render())).toContain(label);
		expect(text(render())).toContain('BAD_RECORD');
		expect(button('Download SGA').disabled).toBe(true);
		expect(dispose).toHaveBeenCalledOnce();
	});
	it.each(['Capture Snapshot', 'Generate SGA'])('cancels %s and prevents overlapping operations even before rerender', async (operation) => {
		if (operation === 'Generate SGA') await capture();
		const wait = deferred();
		const service = operation === 'Generate SGA' ? generate : harness.storage.backupSnapshotSource.capture;
		service.mockReturnValueOnce(wait.promise);
		const action = button(operation).onClick;
		const pending = action(); await action();
		expect(button('Capture Snapshot').disabled).toBe(true);
		button('Cancel').onClick();
		expect(service.mock.calls.at(-1)[0].signal.aborted).toBe(true);
		wait.resolve(operation === 'Generate SGA' ? archive() : snapshot()); await pending;
		expect(harness.states[0].status).toBe('Cancelled');
		expect(harness.states[0].archive).toBeNull();
		expect(service).toHaveBeenCalledOnce();
	});
	it.each(['Capture Snapshot', 'Generate SGA'])('aborts %s on unmount and ignores late results', async (operation) => {
		if (operation === 'Generate SGA') await capture();
		const wait = deferred();
		const service = operation === 'Generate SGA' ? generate : harness.storage.backupSnapshotSource.capture;
		service.mockReturnValueOnce(wait.promise);
		const pending = button(operation).onClick(); const previous = harness.states[0];
		harness.effects[0]();
		wait.resolve(operation === 'Generate SGA' ? archive() : snapshot()); await pending;
		expect(harness.states[0]).toBe(previous);
		expect(service.mock.calls.at(-1)[0].signal.aborted).toBe(true);
		expect(downloadFactory).not.toHaveBeenCalled();
	});
	it('releases a retained generated result on unmount without closing application storage', async () => {
		harness.storage.close = vi.fn(); await exportArchive(); harness.effects[0]();
		expect(dispose).toHaveBeenCalledOnce(); expect(harness.storage.close).not.toHaveBeenCalled();
	});
});

function picker() {
	return nodes(render()).find(node => node.props?.type === 'file').props;
}
function select(file) {
	const currentTarget = { files: [file], value: file.name };
	picker().onChange({ currentTarget });
	expect(currentTarget.value).toBe('');
}
function reportNode() {
	return nodes(render()).find(node => node.type === ArchiveReport);
}

describe('SGA selection', () => {
	it('allows inspection without active storage and validates the exact same local File independently', async () => {
		harness.storage = { status: 'recovery-required' };
		expect(picker().accept).toBe('.sga,.zip');
		expect(picker().disabled).toBe(false);
		expect(button('Validate Backup').disabled).toBe(true);
		const file = new File(['abc'], 'local.zip');
		select(file);
		expect(text(render())).toContain('local.zip');
		await button('Inspect Manifest').onClick();
		expect(inspect.mock.calls[0][0]).toBe(file);
		expect(inspect.mock.calls[0][1].manifestOnly).toBe(true);
		await button('Inspect Contents').onClick();
		expect(inspect.mock.calls[1][1].manifestOnly).toBe(false);
		expect(validate).not.toHaveBeenCalled();
		await button('Validate Backup').onClick();
		expect(validate.mock.calls[0][0]).toBe(file);
		expect(reportNode().props.report.valid).toBe(true);
		expect(generate).not.toHaveBeenCalled();
	});

	it('discards a result when selecting another file of identical name and size', async () => {
		const first = new File(['abc'], 'same.sga');
		const second = new File(['def'], first.name);
		select(first);
		validate.mockResolvedValueOnce({ valid: false, errors: [{ code: 'INVALID_ARCHIVE' }], warnings: [] });
		await button('Validate Backup').onClick();
		expect(reportNode().props.report.valid).toBe(false);
		const status = () => text(nodes(render()).find(node => node.props?.role === 'status'));
		expect(status()).toContain('Invalid');
		select(second);
		expect(reportNode()).toBeUndefined();
		expect(status()).not.toContain('Invalid');
		await button('Validate Backup').onClick();
		expect(validate.mock.calls[1][0]).toBe(second);
	});

	it.each(['Generate SGA', 'Capture Snapshot'])('clears a generated selection on %s while preserving local selections', async operation => {
		await exportArchive();
		button('Use Generated Archive').onClick();
		validate.mockResolvedValueOnce({ valid: true, errors: [], warnings: [{ code: 'STALE_TEMPLATE_LOCATION' }] });
		await button('Validate Backup').onClick();
		expect(validate.mock.calls[0][0]).toBe(harness.states[0].archive.blob);
		expect(text(render())).toContain('Warning');
		await button(operation).onClick();
		expect(reportNode()).toBeUndefined();
		expect(button('Validate Backup').disabled).toBe(true);
		select(new File(['abc'], 'keep.sga'));
		await button('Validate Backup').onClick();
		await button(operation).onClick();
		expect(reportNode().props.report.valid).toBe(true);
		expect(text(render())).toContain('keep.sga');
	});

	it.each(['Inspect Contents', 'Validate Backup'])('guards %s against overlap, selection changes and late success after cancel', async operation => {
		await exportArchive();
		select(new File(['abc'], 'first.sga'));
		const wait = deferred();
		const service = operation === 'Validate Backup' ? validate : inspect;
		service.mockReturnValueOnce(wait.promise);
		const action = button(operation).onClick;
		const pending = action();
		await action();
		expect(picker().disabled).toBe(true);
		select(new File(['xyz'], 'second.zip'));
		await capture();
		button('Download SGA').onClick();
		expect(initiate).not.toHaveBeenCalled();
		expect(harness.storage.backupSnapshotSource.capture).toHaveBeenCalledOnce();
		expect(service).toHaveBeenCalledOnce();
		button('Cancel').onClick();
		expect(service.mock.calls[0][1].signal.aborted).toBe(true);
		wait.resolve({ valid: true, errors: [], warnings: [] });
		await pending;
		expect(reportNode()).toBeUndefined();
		expect(text(render())).toContain('Cancelled');
		expect(text(render())).toContain('first.sga');
		expect(button('Validate Backup').disabled).toBe(false);
	});

	it('drops late validation after unmount', async () => {
		select(new File(['abc'], 'test.zip'));
		const wait = deferred();
		validate.mockReturnValueOnce(wait.promise);
		const pending = button('Validate Backup').onClick();
		const previous = [...harness.states];
		harness.effects[0]();
		wait.resolve({ valid: true, errors: [], warnings: [] });
		await pending;
		expect(validate.mock.calls[0][1].signal.aborted).toBe(true);
		expect(harness.states).toEqual(previous);
	});

	it('renders declared and measured inventory, text-only previews and actionable errors', () => {
		const path = 'data/notes.json';
		const markup = '<img onerror="alert(1)">';
		const tree = ArchiveReport({ report: { valid: false, formatVersion: 1,
			manifest: { appVersion: markup, files: [{ path, bytes: 44, recordCount: 2 }] },
			configuration: { preferences: { showWelcomeAtStartup: false } },
			inventory: [{ path, bytes: 22, recordCount: 1 }], statistics: { extractedBytes: 500, payloadBytes: 300, totalRecords: 1 },
			errors: [{ code: 'BACKUP_PAYLOAD_MISMATCH', path, message: 'Check count.' }], warnings: [] } });
		for (const label of ['44 bytes, 2 records', '22 bytes, 1 record', 'showWelcomeAtStartup', 'Check count.', path]) {
			expect(text(tree)).toContain(label);
		}
		expect(nodes(tree).some(node => node.props?.dangerouslySetInnerHTML || node.type === 'img')).toBe(false);
		expect(nodes(tree).find(node => node.type === 'pre').props.children).toContain('<img');
	});
});

describe('sandbox operations', () => {
	const handle = Object.freeze({ databaseName: 'owned-sandbox', schemaVersion: 2 });
	const comparison = { equal: true, counts: { notes: 2 }, differences: [] };
	const restored = { handle, comparison, warnings: [] };
	const panel = () => nodes(render()).find(node => node.type === SandboxPanel)?.props;
	async function restore() {
		select(new File(['a'], 'original.sga'));
		await button('Validate Backup').onClick();
		sandbox.restore.mockResolvedValueOnce(restored);
		await button('Restore to Sandbox').onClick();
	}
	it('requires successful validation of the current selection and passes only the selected input and original snapshot', async () => {
		await exportArchive();
		button('Use Generated Archive').onClick();
		await button('Inspect Contents').onClick();
		expect(button('Restore to Sandbox').disabled).toBe(true);
		validate.mockResolvedValueOnce({ valid: true, errors: [], warnings: [{ code: 'STALE_TEMPLATE_LOCATION' }] });
		await button('Validate Backup').onClick();
		expect(button('Restore to Sandbox').disabled).toBe(false);
		sandbox.restore.mockResolvedValueOnce(restored);
		await button('Restore to Sandbox').onClick();
		expect(sandbox.restore).toHaveBeenCalledExactlyOnceWith(harness.states[0].archive.blob, {
			snapshot: harness.states[0].snapshot.value, signal: expect.any(AbortSignal),
		});
		select(new File(['a'], 'another.sga'));
		expect(button('Restore to Sandbox').disabled).toBe(true);
		expect(panel().item.handle).toBe(handle);
	});
	it('compares and deletes only the owned handle and keeps previews bounded', async () => {
		await restore();
		expect(sandbox.restore.mock.calls[0][1].snapshot).toBeUndefined();
		const tree = SandboxPanel(panel());
		expect(text(tree)).toContain('original.sga');
		expect(text(tree)).toContain('owned-sandbox');
		sandbox.inspect.mockResolvedValueOnce({ record: { text: '<img>'.repeat(4000) }, offset: 0, total: 2, store: 'notes' });
		await panel().run('Inspect Records', panel().item, 'notes', 0);
		expect(panel().item.page.preview).toHaveLength(8192);
		expect(panel().item.page.truncated).toBe(true);
		expect(panel().item.page.record).toBeUndefined();
		sandbox.compare.mockResolvedValueOnce({ ...comparison, equal: false });
		await button('Compare Datasets', tree).onClick();
		expect(sandbox.compare.mock.calls[0][0]).toBe(handle);
		expect(panel().item.comparison.equal).toBe(false);
		expect(panel().item.page).toBeNull();
		await button('Delete Sandbox', tree).onClick();
		expect(sandbox.remove).toHaveBeenCalledExactlyOnceWith(handle);
		expect(panel()).toBeUndefined();
	});
	it('keeps a successful sandbox distinct after failure and reports failed cleanup across selections', async () => {
		await restore();
		sandbox.restore.mockRejectedValueOnce({ code: 'SANDBOX_CLEANUP_FAILED', databaseName: 'failed-attempt' });
		await button('Restore to Sandbox').onClick();
		select(new File(['b'], 'another.sga'));
		expect(panel().item.handle).toBe(handle);
		expect(text(render())).toMatch(/Cleanup failed for\s+failed-attempt/);
	});
	it('invalidates the diagnostic success if fresh validation fails', async () => {
		await restore();
		sandbox.restore.mockRejectedValueOnce({ code: 'INVALID_SANDBOX_BACKUP', report: { valid: false, errors: [] } });
		await button('Restore to Sandbox').onClick();
		expect(button('Restore to Sandbox').disabled).toBe(true);
		expect(panel().item.handle).toBe(handle);
	});
	it('guards selection and other operations during restore and discards a late result on cancellation', async () => {
		select(new File(['a'], 'original.sga'));
		await button('Validate Backup').onClick();
		const wait = deferred();
		sandbox.restore.mockReturnValueOnce(wait.promise);
		const run = button('Restore to Sandbox').onClick;
		const pending = run();
		await run();
		expect(picker().disabled).toBe(true);
		expect(button('Capture Snapshot').disabled).toBe(true);
		button('Cancel').onClick();
		expect(sandbox.restore.mock.calls[0][1].signal.aborted).toBe(true);
		wait.resolve(restored);
		await pending;
		expect(sandbox.restore).toHaveBeenCalledOnce();
		expect(sandbox.remove).toHaveBeenCalledWith(handle);
		expect(panel()).toBeUndefined();
		expect(text(render())).toContain('Cancelled');
	});
	it('aborts outstanding work and disposes session ownership on unmount', async () => {
		await restore();
		const wait = deferred();
		sandbox.restore.mockReturnValueOnce(wait.promise);
		const pending = button('Restore to Sandbox').onClick();
		harness.effects[0]();
		expect(sandbox.dispose).toHaveBeenCalledOnce();
		expect(sandbox.restore.mock.calls[1][1].signal.aborted).toBe(true);
		wait.resolve(restored);
		await pending;
	});
});

it('keeps simulations collapsed and shares the operation guard without touching the normal session', async () => {
	const disclosure = nodes(render()).find(node => node.type === 'details' && text(node).includes('Failure simulations'));
	expect(disclosure.props.open).toBeFalsy();
	const running = button('Malformed ZIP').onClick();
	expect(button('Capture Snapshot').disabled).toBe(true);
	expect(button('Write failure').disabled).toBe(true);
	await running;
	expect(text(render())).toContain('Simulation passed');
	expect(text(render())).toContain('INVALID_ARCHIVE');
	expect(button('Capture Snapshot').disabled).toBe(false);
	expect(sandbox.restore).not.toHaveBeenCalled();
});
