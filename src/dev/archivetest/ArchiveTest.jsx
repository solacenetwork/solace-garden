import { simulateFailure, simulations } from './failures.js';
import { useEffect, useRef, useState } from 'preact/hooks';
import { PageHeader } from '../../components/PageHeader.jsx';
import { useStorage } from '../../context/StorageContext.jsx';
import { BACKUP_DEFINITION } from '../../services/backup/definition.js';
import { exportBackup } from '../../services/backup/export.js';
import { getUtf8ByteLength } from '../../services/backup/manifest.js';
import { BackupValidator, inspectBackup } from '../../services/backup/validator.js';
import { createBackupSandboxSession } from '../../storage/backupSandbox.js';
import { SandboxPanel } from './SandboxPanel.jsx';
import { ArchiveReport } from './ArchiveReport.jsx';
import { createArchiveDownload } from '../../utils/archiveDownload.js';
import './style.css';

const stores = BACKUP_DEFINITION.payloads.filter(({ kind }) => kind === 'records');
const labels = { gardens: 'Gardens', gardenTemplates: 'Garden Templates', locations: 'Locations',
	gardenTypes: 'Garden Types', notes: 'Notes', listItems: 'List Items', drafts: 'Drafts',
	media: 'Photo metadata', gardenMedia: 'Garden photo links', tags: 'Tags' };

function bytes(value) {
	const units = ['B', 'KiB', 'MiB', 'GiB'];
	const index = value ? Math.min(Math.floor(Math.log(value) / Math.log(1024)), 3) : 0;
	return `${(value / 1024 ** index).toFixed(index ? 2 : 0)} ${units[index]} (${value} bytes)`;
}

function issues(error) {
	return [error, ...(error.errors ?? []), ...(error.warnings ?? [])].map((issue) =>
		Object.fromEntries(['code', 'message', 'store', 'recordId', 'field', 'referenceId', 'targetStore', 'relatedRecordId']
			.filter((key) => issue[key] !== undefined).map((key) => [key, issue[key]])));
}

function failureLabel(error, operation) {
	if (operation === 'Capture Snapshot') return 'Snapshot capture failure';
	if (error.code === 'INVALID_BACKUP_DATASET') return 'Invalid dataset';
	if (error.code === 'NON_JSON_BACKUP_VALUE') return 'Serialization failure';
	return 'SGA generation failure';
}

export function ArchiveTest({ createSession = createBackupSandboxSession, generate = exportBackup, validate = BackupValidator.validate, inspect = inspectBackup, downloadFactory = createArchiveDownload } = {}) {
	const storage = useStorage();
	const ready = storage.status === 'ready' && typeof storage.backupSnapshotSource?.capture === 'function';
	const [state, setState] = useState({ snapshot: null, archive: null, status: 'Ready', result: 'No operation yet.' });
	const [selection, setSelection] = useState(null);
	const [sandboxes, setSandboxes] = useState([]);
	const [cleanupFailures, setCleanupFailures] = useState([]);
	const session = useRef(null);
	if (!session.current) session.current = createSession();
	const sandboxHeading = useRef(null);
	const lastSandboxOperation = useRef(null);
	const resultHeading = useRef(null);
	const active = useRef(null);
	const mounted = useRef(true);
	const download = useRef(null);

	function discardArchive() {
		download.current?.dispose();
		download.current = null;
	}

	useEffect(() => {
		mounted.current = true;
		function release() {
			mounted.current = false;
			active.current?.abort();
			discardArchive();
			session.current.dispose().catch(error => console.error(error.code, error.databaseName));
		}
		function onPageHide(event) {
			if (!event.persisted) release();
		}
		globalThis.addEventListener?.('pagehide', onPageHide);
		return () => {
			globalThis.removeEventListener?.('pagehide', onPageHide);
			release();
		};
	}, []);

	function selectArchive(file, name, generated = false) {
		if (active.current || !file) return;
		setSelection({ file, name, generated });
		setState(previous => ({ ...previous, status: 'Ready', result: 'Archive selected. Awaiting inspection or validation.', diagnostics: null }));
	}

	function invalidateGenerated() {
		discardArchive();
		setSelection(previous => previous?.generated ? null : previous);
	}

	async function checkSelection(operation) {
		if (active.current || !selection) return;
		const controller = new AbortController();
		active.current = controller;
		const start = performance.now();
		const { file, name, generated } = selection;
		const selected = { file, name, generated };
		setSelection({ ...selected, running: true, operation });
		setState(previous => ({ ...previous, status: 'Running', result: `${operation} in progress.`, diagnostics: null }));
		try {
			const signal = controller.signal;
			const report = operation === 'Validate Backup' ? await validate(file, { signal }) :
				await inspect(file, { signal, manifestOnly: operation === 'Inspect Manifest' });
			signal.throwIfAborted();
			if (!mounted.current) return;
			const status = report.errors.length ? 'Invalid' : report.warnings.length ? 'Warning' : 'Completed';
			const result = `${operation} — ${status} (${(performance.now() - start).toFixed(1)} ms).`;
			setSelection({ ...selected, report, result });
			setState(previous => ({ ...previous, status, result }));
		} catch (error) {
			if (!mounted.current) return;
			const cancelled = controller.signal.aborted || error?.name === 'AbortError';
			const status = cancelled ? 'Cancelled' : 'Failed';
			const result = `${operation} — ${status} (${(performance.now() - start).toFixed(1)} ms). ${cancelled ? 'No result retained.' : 'Retry or choose another file.'}`;
			setSelection({ ...selected, result });
			setState(previous => ({ ...previous, status, result }));
		} finally {
			if (active.current === controller) active.current = null;
		}
	}

	useEffect(() => {
		if (selection?.result) resultHeading.current?.focus();
	}, [selection]);

	useEffect(() => {
		if (lastSandboxOperation.current === 'Restore to Sandbox' && !state.sandboxOperation) sandboxHeading.current?.focus();
		lastSandboxOperation.current = state.sandboxOperation;
	}, [state.sandboxOperation]);

	async function runSandbox(operation, item, store, offset) {
		if (active.current || !mounted.current) return;
		if (operation === 'Restore to Sandbox' && !selection?.report?.valid) return;
		const controller = new AbortController();
		const { signal } = controller;
		active.current = controller;
		const start = performance.now();
		const elapsed = () => performance.now() - start;
		setState(previous => ({ ...previous, sandboxOperation: operation, status: 'Running',
			result: `${operation} in progress.`, diagnostics: null }));
		function updateItem(changes) {
			setSandboxes(items => items.map(current => current.handle === item.handle ? { ...current, ...changes } : current));
		}
		function forgetItem() {
			setSandboxes(items => items.filter(current => current.handle !== item.handle));
		}
		try {
			let status = 'Completed';
			if (Object.hasOwn(simulations, operation)) {
				const diagnostics = await simulateFailure(operation, signal);
				signal.throwIfAborted();
				if (!mounted.current) return;
				status = diagnostics.passed ? 'Simulation passed' : 'Simulation failed';
				setState(previous => ({ ...previous, sandboxOperation: null, status, diagnostics,
					result: `${operation} — ${status}. Observed ${diagnostics.code ?? 'unexpected outcome'}.` }));
				return;
			}
			if (operation === 'Restore to Sandbox') {
				const restored = await session.current.restore(selection.file, {
					signal, snapshot: selection.generated ? state.snapshot.value : undefined,
				});
				if (!mounted.current) return;
				if (signal.aborted) {
					await session.current.remove(restored.handle);
					signal.throwIfAborted();
				}
				if (restored.warnings.length || restored.sourceComparison?.equal === false) status = 'Warning';
				setSandboxes(items => [{ ...restored, name: selection.name, elapsed: elapsed() }, ...items]);
			} else if (operation === 'Compare Datasets') {
				const comparison = await session.current.compare(item.handle, { signal });
				signal.throwIfAborted();
				if (!comparison.equal) status = 'Differences found';
				updateItem({ comparison, page: null });
			} else if (operation === 'Inspect Records') {
				const { record, ...page } = await session.current.inspect(item.handle, store, offset, { signal });
				signal.throwIfAborted();
				const text = JSON.stringify(record, null, 2);
				updateItem({ page: { ...page, preview: text?.slice(0, 8192), truncated: text?.length > 8192 } });
			} else if (operation === 'Delete Sandbox') {
				await session.current.remove(item.handle);
				if (!mounted.current) return;
				forgetItem();
			}
			setState(previous => ({ ...previous, sandboxOperation: null, status,
				result: `${operation} — ${status} (${elapsed().toFixed(1)} ms).` }));
		} catch (error) {
			const cleanupFailed = error?.code === 'SANDBOX_CLEANUP_FAILED';
			if (!mounted.current) {
				if (cleanupFailed) console.error(error.code, error.databaseName);
				return;
			}
			if (cleanupFailed) {
				setCleanupFailures(names => [...names, error.databaseName]);
				if (item) forgetItem();
			}
			if (error?.report) setSelection(current => ({ ...current, report: error.report, result: 'Fresh validation failed.' }));
			const cancelled = signal.aborted && !cleanupFailed;
			const status = cancelled ? 'Cancelled' : 'Failed';
			const outcome = operation === 'Restore to Sandbox' ? ' Earlier verified sandboxes are unchanged.' : '';
			const diagnostics = cancelled ? null : { code: error?.code ?? 'SANDBOX_OPERATION_FAILED',
				stage: error?.stage, comparison: error?.comparison, message: error?.code?.startsWith?.('SANDBOX_') ? error.message : 'Retry the sandbox operation.' };
			setState(previous => ({ ...previous, sandboxOperation: null, status, diagnostics,
				result: `${operation} — ${status} (${elapsed().toFixed(1)} ms).${outcome}` }));
		} finally {
			if (active.current === controller) active.current = null;
		}
	}

	async function run(operation) {
		if (active.current || !ready || (operation === 'Generate SGA' && !state.snapshot)) return;
		const controller = new AbortController();
		active.current = controller;
		const start = performance.now();
		// A generation retry discards earlier output; a failed recapture retains
		// the last successful snapshot/archive with their original timestamps.
		if (operation === 'Generate SGA') invalidateGenerated();
		setState((previous) => ({ ...previous, ...(operation === 'Generate SGA' ? { archive: null } : {}),
			status: operation === 'Capture Snapshot' ? 'Capturing snapshot' : 'Generating SGA',
			result: `${operation} in progress.`, diagnostics: null }));
		try {
			const value = operation === 'Capture Snapshot'
				? await storage.backupSnapshotSource.capture({ signal: controller.signal })
				: await generate({ snapshot: state.snapshot.value, signal: controller.signal });
			controller.signal.throwIfAborted();
			if (!mounted.current) return;
			const elapsed = performance.now() - start;
			if (operation === 'Capture Snapshot') {
				invalidateGenerated();
				setState((previous) => ({ ...previous, snapshot: { value, capturedAt: new Date().toISOString(), elapsed },
					archive: null, status: 'Completed', result: 'Snapshot captured. Earlier SGA output discarded.' }));
			} else {
				download.current = downloadFactory(value.blob, value.filename);
				setState((previous) => ({ ...previous, archive: { ...value, elapsed, capturedAt: state.snapshot.capturedAt },
					status: 'Completed', result: 'SGA generated from the retained snapshot.' }));
			}
		} catch (error) {
			if (!mounted.current) return;
			const cancelled = controller.signal.aborted || error.name === 'AbortError';
			setState((previous) => ({ ...previous, status: cancelled ? 'Cancelled' : 'Failed',
				result: `${operation}: ${cancelled ? 'Cancelled; no new result.' : failureLabel(error, operation)} (${(performance.now() - start).toFixed(1)} ms). Any snapshot or SGA shown is from an earlier successful operation.`,
				diagnostics: cancelled ? null : issues(error) }));
		} finally {
			if (active.current === controller) active.current = null;
		}
	}

	function initiateDownload() {
		if (active.current || !download.current) return;
		try {
			download.current.initiate();
			setState((previous) => ({ ...previous, result: 'Download requested. Check your browser downloads; the browser may require additional action.', diagnostics: null }));
		} catch (error) {
			setState((previous) => ({ ...previous, status: 'Failed', result: 'Download initiation failure. Retry or check browser download support.', diagnostics: issues(error) }));
		}
	}

	const { snapshot, archive } = state;
	const busy = !!state.sandboxOperation || !!selection?.running || state.status === 'Capturing snapshot' || state.status === 'Generating SGA';
	const counts = snapshot && Object.fromEntries(stores.map(({ store }) => [store, snapshot.value.dataset[store].length]));
	return (
		<div class="archivetest container py-4">
			<PageHeader title="SGA Test Bench" eyebrow="Development only" description="Snapshot, export, validation and disposable sandbox diagnostics." />
			<div class="page-content">
				<p><a href="/">Return to Garden</a></p>
				<p><i class="bi bi-info-circle" aria-hidden="true" /> <strong>Development only — source read-only; restore targets disposable sandbox only.</strong></p>
				<section aria-labelledby="archivetest-source">
					<h2 id="archivetest-source">Source database and snapshot/export</h2>
					<dl>
						<dt>Source availability</dt><dd>{ready ? 'Available' : 'Source unavailable'}</dd>
						<dt>Current source status</dt><dd>{storage.status}</dd>
						<dt>Physical database name</dt><dd>{storage.databaseName ?? snapshot?.value.source?.databaseName ?? 'Unavailable'}</dd>
						<dt>Dexie schema version (last capture)</dt><dd>{snapshot?.value.source?.schemaVersion ?? 'Available after capture'}</dd>
					</dl>
					{!ready && <p role="alert">Open Garden to finish storage initialization or follow its storage recovery instructions, then reload this page. {storage.error?.message} {storage.error?.action}</p>}
					<p>A snapshot contains committed persistent records, including saved drafts. It excludes uncommitted editor state and pending autosaves. The portable Welcome preference is captured separately when generating the SGA.</p>
					<div class="d-flex flex-wrap gap-2 mb-3">
						<button class="btn-solid theme-primary" disabled={!ready || busy} onClick={() => run('Capture Snapshot')}>Capture Snapshot</button>
						<button class="btn-outline" disabled={!ready || !snapshot || busy} onClick={() => run('Generate SGA')}>Generate SGA</button>
						<button class="btn-outline" disabled={!archive || busy} onClick={initiateDownload}>Download SGA</button>
						{busy && !state.sandboxOperation && !selection?.running && <button class="btn-outline" onClick={() => active.current?.abort()}>Cancel</button>}
					</div>
					{busy && !state.sandboxOperation && !selection?.running && <p>Cancellation is checked between stages. An in-flight read, synchronous serialization or ZIP container finalization may finish before output can be discarded.</p>}
					<h3>Last successful captured snapshot</h3>
					<p>Captured counts are historical snapshot inventory, not live database state. No automatic recapture occurs.</p>
					<p>Last captured snapshot time: {snapshot?.capturedAt ?? 'Not captured'}</p>
					{snapshot && <p>Capture elapsed time: {snapshot.elapsed.toFixed(1)} ms</p>}
					<table class="table"><caption>Captured snapshot inventory</caption><thead><tr><th scope="col">Store</th><th scope="col">Records</th></tr></thead>
						<tbody>{stores.map(({ store }) => <tr key={store}><th scope="row">{labels[store]}</th><td>{counts?.[store] ?? 'Not captured'}</td></tr>)}</tbody>
						<tfoot><tr><th scope="row">Total records</th><td data-testid="snapshot-total">{counts ? Object.values(counts).reduce((a, b) => a + b, 0) : 'Not captured'}</td></tr></tfoot>
					</table>
				</section>
				{archive && <section aria-labelledby="archivetest-archive">
					<h2 id="archivetest-archive">Generated archive</h2>
					<p>Generated from snapshot captured at {archive.capturedAt}. Use Validate Backup below to check this SGA independently.</p>
					<dl>
						<dt>Suggested filename</dt><dd>{archive.filename}</dd>
						<dt>Application version</dt><dd>{archive.manifest.appVersion}</dd>
						<dt>Backup format version</dt><dd>{archive.manifest.formatVersion}</dd>
						<dt>UTC export timestamp</dt><dd>{archive.manifest.exportedAt}</dd>
						<dt>Total record count</dt><dd>{archive.statistics.totalRecords}</dd>
						<dt>Total uncompressed payload bytes</dt><dd>{bytes(archive.statistics.payloadBytes)}</dd>
						<dt>Media bytes</dt><dd>{bytes(archive.manifest.storage.mediaBytes)}</dd>
						<dt>Final SGA size</dt><dd>{bytes(archive.statistics.zipBytes)}</dd>
						<dt>Generation elapsed time</dt><dd>{archive.elapsed.toFixed(1)} ms</dd>
						<dt>Validation warning count</dt><dd>{archive.warnings.length}</dd>
					</dl>
					<h3>Validation warnings</h3>
					<p>Warnings preserve affected records unchanged and do not prevent download.</p>
					{archive.warnings.length ? <pre>{JSON.stringify(archive.warnings.map((warning) => issues(warning)[0]), null, 2)}</pre> : <p>No validation warnings.</p>}
					<h3>Archive member inventory</h3>
					<p>This SGA has {archive.manifest.files.length + 1} members including {archive.manifest.files.length} payloads. Photo binaries are excluded. Configuration and manifest have no record count. Manifest bytes are derived from its compact UTF-8 representation.</p>
					<ul>{[{ path: BACKUP_DEFINITION.manifestPath, bytes: getUtf8ByteLength(JSON.stringify(archive.manifest)) }, ...archive.manifest.files].map((file) =>
						<li key={file.path}><code>{file.path}</code>: {bytes(file.bytes)}{file.recordCount !== undefined && `; ${file.recordCount} records`}</li>)}</ul>
					<details><summary>Manifest preview (formatted JSON)</summary><pre>{JSON.stringify(archive.manifest, null, 2)}</pre></details>
				</section>}
				<section aria-labelledby="archivetest-selection">
					<h2 id="archivetest-selection">Select an SGA</h2>
					<p>Choose a local SOLACE Garden Archive (SGA) or use the generated archive. Inspection and validation are read-only. Restore writes only to a new sandbox and leaves preferences unchanged.</p>
					<label for="archivetest-file">Local backup (.sga or .zip)</label>
					<input id="archivetest-file" class="form-control mb-3" type="file" accept=".sga,.zip" disabled={busy}
						onChange={({ currentTarget }) => {
							const file = currentTarget.files?.[0];
							if (file) selectArchive(file, file.name);
							currentTarget.value = '';
						}} />
					<button class="btn-outline" disabled={!archive || busy}
						onClick={() => selectArchive(archive?.blob, archive?.filename, true)}>Use Generated Archive</button>
					{selection ? <p>Selected {selection.generated ? 'generated archive' : 'local file'}: <bdi>{selection.name}</bdi> · {bytes(selection.file.size)}</p> :
						<p>No archive selected.</p>}
					<div class="d-flex flex-wrap gap-2 mb-3">
						{['Inspect Manifest', 'Inspect Contents', 'Validate Backup'].map(operation =>
							<button key={operation} class={operation === 'Validate Backup' ? 'btn-solid theme-primary' : 'btn-outline'}
								disabled={!selection || busy} onClick={() => checkSelection(operation)}>{operation}</button>)}
						<button class="btn-outline" disabled={busy || !selection?.report?.valid}
							onClick={() => runSandbox('Restore to Sandbox')}>Restore to Sandbox</button>
						{selection?.running && <button class="btn-outline" onClick={() => active.current?.abort()}>Cancel</button>}
					</div>
					{selection && <p tabIndex={-1} ref={resultHeading}>{selection.running ? `${selection.operation} in progress…` :
						selection.result ?? 'Not yet inspected or validated.'}</p>}
					{selection?.report && <ArchiveReport report={selection.report} />}
				</section>
				<section aria-labelledby="archivetest-sandbox">
					<h2 id="archivetest-sandbox" ref={sandboxHeading} tabIndex={-1}>Sandbox database</h2>
					<p>Validate a selected archive before restoring. Each restore checks the file again and creates a new sandbox. Delete Sandbox permanently removes only the named sandbox. Delete it before leaving the bench.</p>
					{state.sandboxOperation && <p>{state.sandboxOperation} in progress… {state.sandboxOperation !== 'Delete Sandbox' &&
						<button class="btn-outline" onClick={() => active.current?.abort()}>Cancel</button>}</p>}
					{cleanupFailures.map(name => <p key={name} role="alert">Cleanup failed for {name}. Residual sandbox data may remain.</p>)}
					{!sandboxes.length && <p>No verified sandbox in this session.</p>}
					{sandboxes.map(item => <SandboxPanel key={item.handle.databaseName} item={item} busy={busy} run={runSandbox} />)}
				</section>
				<section aria-labelledby="archivetest-diagnostics">
					<h2 id="archivetest-diagnostics">Diagnostics</h2>
					<details>
						<summary>Failure simulations</summary>
						<p>Each check uses synthetic data in isolation. Your selected archive stays in place. Cancellation runs automatically during a write.</p>
						<div class="d-flex flex-wrap gap-2 mb-3">
							{Object.keys(simulations).map(scenario =>
								<button key={scenario} class="btn-outline" disabled={busy}
									onClick={() => runSandbox(scenario)}>{scenario}</button>)}
						</div>
					</details>
					<div role="status" aria-live="polite"><p>Operation state: {state.status}</p><p>Most recent operation result: {state.result}</p></div>
					{state.diagnostics && <pre role={state.diagnostics.passed ? undefined : 'alert'}>{JSON.stringify(state.diagnostics, null, 2)}</pre>}
				</section>
			</div>
		</div>
	);
}
