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
import { ZipTest } from './ZipTest.jsx';
import { BACKUP_DEFINITION } from '../../services/backup/definition.js';

const snapshot = () => ({ source: { databaseName: 'owned-source', schemaVersion: 1 },
	dataset: Object.fromEntries(BACKUP_DEFINITION.payloads.filter(({ store }) => store).map(({ store }) => [store, []])) });
const archive = () => ({ blob: new Blob(['zip']), filename: 'solace_garden_backup_2026-12-03_120000.sga',
	manifest: { appVersion: 'test-version', formatVersion: 1, exportedAt: '2026-12-03T17:00:00.000Z', storage: { mediaBytes: 0 },
		files: BACKUP_DEFINITION.payloads.map(({ path, store }) => ({ path, bytes: 2, ...(store ? { recordCount: 0 } : {}) })) },
	statistics: { totalRecords: 0, payloadBytes: 16, zipBytes: 3 },
	warnings: [{ code: 'STALE_TEMPLATE_LOCATION', message: 'Missing Location', store: 'gardenTemplates', recordId: 'template', field: 'locationId', referenceId: 'deleted' }] });
let generate, initiate, dispose, downloadFactory;
function render() {
	harness.cursor = 0; harness.refCursor = 0;
	return ZipTest({ generate, downloadFactory });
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
async function exportZip() { await capture(); await button('Generate ZIP').onClick(); }
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };

beforeEach(() => {
	harness.states = []; harness.refs = []; harness.effects = [];
	harness.storage = { status: 'ready', databaseName: 'owned-source', backupSnapshotSource: { capture: vi.fn(async () => snapshot()) } };
	generate = vi.fn(async () => archive()); initiate = vi.fn(); dispose = vi.fn();
	downloadFactory = vi.fn(() => ({ initiate, dispose }));
});

describe('ZIP Test Bench', () => {
	it('starts with only capture enabled and all seven unmeasured store rows', () => {
		const tree = render();
		expect(button('Capture Snapshot', tree).disabled).toBe(false);
		expect(button('Generate ZIP', tree).disabled).toBe(true);
		expect(button('Download ZIP', tree).disabled).toBe(true);
		expect(nodes(tree).filter(({ type }) => type === 'tbody')[0].props.children).toHaveLength(7);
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
		expect(button('Generate ZIP').disabled).toBe(false);
	});
	it('exports the retained snapshot with manifest, exact bytes, nine members and warning details', async () => {
		await exportZip();
		expect(generate).toHaveBeenCalledExactlyOnceWith({ snapshot: harness.states[0].snapshot.value, signal: expect.any(AbortSignal) });
		expect(harness.storage.backupSnapshotSource.capture).toHaveBeenCalledOnce();
		const output = text(render());
		for (const value of ['test-version', '16 bytes', '3 bytes', 'STALE_TEMPLATE_LOCATION', 'deleted', 'Manifest preview', 'solace.config.json', 'manifest.json']) expect(output).toContain(value);
		expect(nodes(render()).filter(({ type }) => type === 'li')).toHaveLength(9);
	});
	it('downloads the same Blob repeatedly without capture or regeneration', async () => {
		await exportZip();
		button('Download ZIP').onClick(); button('Download ZIP').onClick();
		expect(initiate).toHaveBeenCalledTimes(2);
		expect(downloadFactory).toHaveBeenCalledWith(harness.states[0].archive.blob, harness.states[0].archive.filename);
		expect(generate).toHaveBeenCalledOnce();
	});
	it('reports download initiation failure and allows retry', async () => {
		await exportZip(); initiate.mockImplementationOnce(() => { throw new Error('blocked'); });
		button('Download ZIP').onClick();
		expect(text(render())).toContain('Download initiation failure');
		expect(button('Download ZIP').disabled).toBe(false);
	});
	it('invalidates and releases obsolete output on successful recapture', async () => {
		await exportZip(); await capture();
		expect(dispose).toHaveBeenCalledOnce();
		expect(harness.states[0].archive).toBeNull();
		expect(button('Download ZIP').disabled).toBe(true);
	});
	it('retains clearly historical results after capture failure', async () => {
		await exportZip(); const previous = harness.states[0].snapshot;
		harness.storage.backupSnapshotSource.capture.mockRejectedValueOnce(new Error('read failed'));
		await capture();
		expect(harness.states[0].snapshot).toBe(previous);
		expect(text(render())).toContain('Snapshot capture failure');
		expect(text(render())).toContain('retained earlier successful result');
	});
	it.each([['INVALID_BACKUP_DATASET', 'Invalid dataset'], ['NON_JSON_BACKUP_VALUE', 'Serialization failure'], ['WRITER_FAILED', 'ZIP generation failure']])('reports %s and discards old ZIP on retry', async (code, label) => {
		await exportZip(); generate.mockRejectedValueOnce(Object.assign(new Error('failure'), { code, errors: [{ code: 'BAD_RECORD', store: 'notes', recordId: 'note' }] }));
		await button('Generate ZIP').onClick();
		expect(text(render())).toContain(label);
		expect(text(render())).toContain('BAD_RECORD');
		expect(button('Download ZIP').disabled).toBe(true);
		expect(dispose).toHaveBeenCalledOnce();
	});
	it.each(['Capture Snapshot', 'Generate ZIP'])('cancels %s and prevents overlapping operations even before rerender', async (operation) => {
		if (operation === 'Generate ZIP') await capture();
		const wait = deferred();
		const service = operation === 'Generate ZIP' ? generate : harness.storage.backupSnapshotSource.capture;
		service.mockReturnValueOnce(wait.promise);
		const action = button(operation).onClick;
		const pending = action(); await action();
		expect(button('Capture Snapshot').disabled).toBe(true);
		button('Cancel').onClick();
		expect(service.mock.calls.at(-1)[0].signal.aborted).toBe(true);
		wait.resolve(operation === 'Generate ZIP' ? archive() : snapshot()); await pending;
		expect(harness.states[0].status).toBe('Cancelled');
		expect(harness.states[0].archive).toBeNull();
		expect(service).toHaveBeenCalledOnce();
	});
	it.each(['Capture Snapshot', 'Generate ZIP'])('aborts %s on unmount and ignores late results', async (operation) => {
		if (operation === 'Generate ZIP') await capture();
		const wait = deferred();
		const service = operation === 'Generate ZIP' ? generate : harness.storage.backupSnapshotSource.capture;
		service.mockReturnValueOnce(wait.promise);
		const pending = button(operation).onClick(); const previous = harness.states[0];
		harness.effects[0]();
		wait.resolve(operation === 'Generate ZIP' ? archive() : snapshot()); await pending;
		expect(harness.states[0]).toBe(previous);
		expect(service.mock.calls.at(-1)[0].signal.aborted).toBe(true);
		expect(downloadFactory).not.toHaveBeenCalled();
	});
	it('releases a retained generated result on unmount without closing application storage', async () => {
		harness.storage.close = vi.fn(); await exportZip(); harness.effects[0]();
		expect(dispose).toHaveBeenCalledOnce(); expect(harness.storage.close).not.toHaveBeenCalled();
	});
});
