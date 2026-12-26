import { beforeEach, describe, expect, it, vi } from 'vitest';
const h = vi.hoisted(() => ({ slots: [], cursor: 0, effects: [] }));
vi.mock('preact/hooks', () => ({
	useState(initial) {
		const index = h.cursor++;
		if (!(index in h.slots)) h.slots[index] = typeof initial === 'function' ? initial() : initial;
		return [h.slots[index], (value) => { h.slots[index] = value; }];
	},
	useRef(initial) { const index = h.cursor++; return h.slots[index] ??= { current: initial }; },
	useEffect(effect) { h.effects.push(effect); },
}));
vi.mock('../../buildInfo.js', () => ({ getBuildInfo: vi.fn() }));
vi.mock('../../services/buildFreshness.js', () => ({
	createInitialBuildFreshness: (running) => ({ status: running.buildId === 'development' ? 'development' : 'unknown', checkedAt: null }),
	checkBuildFreshness: vi.fn(),
}));
vi.mock('../../services/serviceWorkerDiagnostics.js', () => ({ inspectServiceWorkerState: vi.fn() }));
import { getBuildInfo } from '../../buildInfo.js';
import { checkBuildFreshness } from '../../services/buildFreshness.js';
import { inspectServiceWorkerState } from '../../services/serviceWorkerDiagnostics.js';
import { BuildInformation, formatBuildDiagnostics } from './BuildInformation.jsx';
const running = { version: '0.0.3-alpha', configuration: 'production', buildId: '20261130-215050-8fe3d468', builtAt: '2026-11-30T21:50:50.290Z', gitCommit: 'a'.repeat(40), gitDirty: false };
const active = { supported: true, registrationStatus: 'present', active: true, controlling: true, waiting: false, installing: false };
function nodes(node) { return !node || typeof node !== 'object' ? [] : Array.isArray(node) ? node.flatMap(nodes) : [node, ...nodes(node.props?.children)]; }
function render() { h.cursor = 0; return nodes(BuildInformation()); }
function field() { return render().find(n => n.type === 'textarea').props; }
function refresh() { return render().find(n => n.props?.['aria-label'] === 'Refresh build information').props; }
const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
function deferred() { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; }
beforeEach(() => {
	h.slots = []; h.effects = []; vi.resetAllMocks();
	getBuildInfo.mockReturnValue(running);
	checkBuildFreshness.mockResolvedValue({ status: 'current', checkedAt: running.builtAt });
	inspectServiceWorkerState.mockResolvedValue(active);
});
describe('About build diagnostics', () => {
	it.each([[false, 'Clean'], [true, 'Uncommitted changes'], [null, 'Unknown']])('preserves complete running metadata and tree state %s', (gitDirty, label) => {
		const text = formatBuildDiagnostics({ ...running, gitDirty }, { status: 'unknown' }, active);
		for (const value of [running.buildId, running.gitCommit, 'UTC', `Working tree: ${label}`]) expect(text).toContain(value);
	});
	it('identifies development and unavailable metadata', () => {
		expect(formatBuildDiagnostics({ ...running, configuration: 'development', buildId: 'development', builtAt: null, gitCommit: null }, { status: 'development' }, active)).toContain('Build type: Development build');
		expect(formatBuildDiagnostics({ ...running, gitCommit: null }, { status: 'unknown' }, active)).toContain('Git commit: Unavailable');
	});
	it.each(['older-build-running', 'newer-build-running', 'different-build'])('shows verified deployed identity for %s', status => {
		expect(formatBuildDiagnostics(running, { status, deployedBuildInfo: { ...running, buildId: 'other-full-id' } }, active)).toContain('Build ID: other-full-id');
	});
	it.each([['offline', 'Offline'], ['unable-to-check', 'Unable to check'], ['current', 'Matches running build']])('labels %s', (status, label) => {
		expect(formatBuildDiagnostics(running, { status }, active)).toContain(label);
	});
	it.each([
		[{ ...active, waiting: true }, 'Waiting update: Yes'],
		[{ ...active, installing: true }, 'Installing update: Yes'],
		[{ ...active, registrationStatus: 'absent', active: false }, 'Service worker: Not registered'],
		[{ supported: false }, 'Service worker: Unsupported'],
		[{ supported: null }, 'Service worker: Unknown'],
		[{ ...active, active: false }, 'Service worker: No active worker'],
	])('distinguishes worker snapshots %#', (worker, expected) => {
		expect(formatBuildDiagnostics(running, { status: 'unknown' }, worker)).toContain(expected);
	});
	it('shows immediate metadata, checking, independent results and replaces success on failed refresh', async () => {
		const worker = deferred(); inspectServiceWorkerState.mockReturnValueOnce(worker.promise);
		expect(field().readOnly).toBe(true);
		expect(field().disabled).toBeUndefined();
		expect(field().value).toContain('Status: Unknown');
		h.effects[0]();
		expect(field().value).toContain('Status: Checking');
		refresh().onClick(); expect(checkBuildFreshness).toHaveBeenCalledTimes(1);
		await flush();
		expect(field().value).toContain('Matches running build');
		expect(field().value).toContain('Service worker: Checking');
		worker.resolve(active); await flush();
		checkBuildFreshness.mockResolvedValueOnce({ status: 'offline', checkedAt: running.builtAt });
		refresh().onClick(); await flush();
		expect(field().value).toContain('Status: Offline');
		expect(field().value).not.toContain('Matches running build');
		expect(field().value).toContain('Service worker: Active');
	});
	it('renders workers independently while freshness is delayed and ignores late results after unmount', async () => {
		const network = deferred(); checkBuildFreshness.mockReturnValue(network.promise);
		render(); const cleanup = h.effects[0](); await flush();
		expect(field().value).toContain('Service worker: Active');
		expect(field().value).toContain('Status: Checking');
		cleanup(); const snapshot = [...h.slots];
		network.resolve({ status: 'current' }); await flush();
		expect(h.slots).toEqual(snapshot);
		expect(checkBuildFreshness.mock.calls[0][0].signal.aborted).toBe(true);
	});
	it('ignores late worker responses after unmount', async () => {
		const worker = deferred(); inspectServiceWorkerState.mockReturnValue(worker.promise);
		render(); const cleanup = h.effects[0](); await flush(); cleanup();
		const snapshot = [...h.slots]; worker.resolve(active); await flush(); expect(h.slots).toEqual(snapshot);
	});
	it('refreshes development diagnostics with development identity', async () => {
		getBuildInfo.mockReturnValue({ ...running, configuration: 'development', buildId: 'development', builtAt: null });
		checkBuildFreshness.mockResolvedValue({ status: 'development', checkedAt: null });
		render(); h.effects[0](); await flush();
		expect(field().value).toContain('Status: Development');
		expect(checkBuildFreshness.mock.calls[0][0].runningBuildInfo.buildId).toBe('development');
		refresh().onClick(); await flush(); expect(checkBuildFreshness).toHaveBeenCalledTimes(2);
	});
	it.each([true, false, null])('copies displayed text and handles clipboard success=%s without focus changes', async success => {
		const writeText = success ? vi.fn().mockResolvedValue() : vi.fn().mockRejectedValue(new Error('denied'));
		vi.stubGlobal('navigator', { clipboard: success === null ? undefined : { writeText } });
		try {
			render(); h.effects[0](); await flush();
			const text = field().value;
			await render().find(n => n.type === 'button' && n.props.children === 'Copy build information').props.onClick();
			if (success !== null) expect(writeText).toHaveBeenCalledWith(text);
			expect(render().some(n => n.props?.role === 'status' && String(n.props.children).includes(success ? 'copied' : 'Unable to copy'))).toBe(true);
		} finally { vi.unstubAllGlobals(); }
	});
});
