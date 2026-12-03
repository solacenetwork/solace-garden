import { useEffect, useRef, useState } from 'preact/hooks';
import { PageHeader } from '../../components/PageHeader.jsx';
import { useStorage } from '../../context/StorageContext.jsx';
import { BACKUP_DEFINITION } from '../../services/backup/definition.js';
import { exportBackup } from '../../services/backup/export.js';
import { getUtf8ByteLength } from '../../services/backup/manifest.js';
import { createArchiveDownload } from './download.js';
import './style.css';

const stores = BACKUP_DEFINITION.payloads.filter(({ kind }) => kind === 'records');
const labels = { gardens: 'Gardens', gardenTemplates: 'Garden Templates', locations: 'Locations',
	gardenTypes: 'Garden Types', notes: 'Notes', listItems: 'List Items', drafts: 'Drafts' };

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
	return 'ZIP generation failure';
}

export function ZipTest({ generate = exportBackup, downloadFactory = createArchiveDownload } = {}) {
	const storage = useStorage();
	const ready = storage.status === 'ready' && typeof storage.backupSnapshotSource?.capture === 'function';
	const [state, setState] = useState({ snapshot: null, archive: null, status: 'Ready', result: 'No operation yet.' });
	const active = useRef(null);
	const mounted = useRef(true);
	const download = useRef(null);

	function discardArchive() {
		download.current?.dispose();
		download.current = null;
	}

	useEffect(() => {
		mounted.current = true;
		return () => {
			mounted.current = false;
			active.current?.abort();
			discardArchive();
		};
	}, []);

	async function run(operation) {
		if (active.current || !ready || (operation === 'Generate ZIP' && !state.snapshot)) return;
		const controller = new AbortController();
		active.current = controller;
		const start = performance.now();
		// A generation retry discards earlier output; a failed recapture retains
		// the last successful snapshot/archive with their original timestamps.
		if (operation === 'Generate ZIP') discardArchive();
		setState((previous) => ({ ...previous, ...(operation === 'Generate ZIP' ? { archive: null } : {}),
			status: operation === 'Capture Snapshot' ? 'Capturing snapshot' : 'Generating ZIP',
			result: `${operation} in progress.`, diagnostics: null }));
		try {
			const value = operation === 'Capture Snapshot'
				? await storage.backupSnapshotSource.capture({ signal: controller.signal })
				: await generate({ snapshot: state.snapshot.value, signal: controller.signal });
			controller.signal.throwIfAborted();
			if (!mounted.current) return;
			const elapsed = performance.now() - start;
			if (operation === 'Capture Snapshot') {
				discardArchive();
				setState((previous) => ({ ...previous, snapshot: { value, capturedAt: new Date().toISOString(), elapsed },
					archive: null, status: 'Completed', result: 'Snapshot captured. Earlier ZIP output discarded.' }));
			} else {
				download.current = downloadFactory(value.blob, value.filename);
				setState((previous) => ({ ...previous, archive: { ...value, elapsed, capturedAt: state.snapshot.capturedAt },
					status: 'Completed', result: 'ZIP generated from the retained snapshot.' }));
			}
		} catch (error) {
			if (!mounted.current) return;
			const cancelled = controller.signal.aborted || error.name === 'AbortError';
			setState((previous) => ({ ...previous, status: cancelled ? 'Cancelled' : 'Failed',
				result: `${operation}: ${cancelled ? 'Cancelled; no new result.' : failureLabel(error, operation)} (${(performance.now() - start).toFixed(1)} ms). Any displayed snapshot/ZIP is the retained earlier successful result.`,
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
	const busy = state.status === 'Capturing snapshot' || state.status === 'Generating ZIP';
	const counts = snapshot && Object.fromEntries(stores.map(({ store }) => [store, snapshot.value.dataset[store].length]));
	return (
		<div class="ziptest container py-4">
			<PageHeader title="ZIP Test Bench" eyebrow="Development only" description="Read-only snapshot and ZIP export diagnostics." />
			<div class="page-content">
				<p><a href="/">Return to Garden</a></p>
				<section aria-labelledby="ziptest-source">
					<h2 id="ziptest-source">Source database and snapshot/export</h2>
					<dl>
						<dt>Source availability</dt><dd>{ready ? 'Available' : 'Source unavailable'}</dd>
						<dt>Current source status</dt><dd>{storage.status}</dd>
						<dt>Physical database name</dt><dd>{storage.databaseName ?? snapshot?.value.source?.databaseName ?? 'Unavailable'}</dd>
						<dt>Dexie schema version (last capture)</dt><dd>{snapshot?.value.source?.schemaVersion ?? 'Available after capture'}</dd>
					</dl>
					{!ready && <p role="alert">Open Garden to finish storage initialization or follow its storage recovery instructions, then reload this page. {storage.error?.message} {storage.error?.action}</p>}
					<p>A snapshot contains committed persistent records, including saved drafts. It excludes uncommitted editor state and pending autosaves. The portable Welcome preference is captured separately when generating the ZIP.</p>
					<div class="d-flex flex-wrap gap-2 mb-3">
						<button class="btn-solid theme-primary" disabled={!ready || busy} onClick={() => run('Capture Snapshot')}>Capture Snapshot</button>
						<button class="btn-outline" disabled={!ready || !snapshot || busy} onClick={() => run('Generate ZIP')}>Generate ZIP</button>
						<button class="btn-outline" disabled={!archive || busy} onClick={initiateDownload}>Download ZIP</button>
						{busy && <button class="btn-outline" onClick={() => active.current?.abort()}>Cancel</button>}
					</div>
					{busy && <p>Cancellation is checked between stages. An in-flight read, synchronous serialization or ZIP finalization may finish before output can be discarded.</p>}
					<h3>Last successful captured snapshot</h3>
					<p>Captured counts are historical snapshot inventory, not live database state. No automatic recapture occurs.</p>
					<p>Last captured snapshot time: {snapshot?.capturedAt ?? 'Not captured'}</p>
					{snapshot && <p>Capture elapsed time: {snapshot.elapsed.toFixed(1)} ms</p>}
					<table class="table"><caption>Captured snapshot inventory</caption><thead><tr><th scope="col">Store</th><th scope="col">Records</th></tr></thead>
						<tbody>{stores.map(({ store }) => <tr key={store}><th scope="row">{labels[store]}</th><td>{counts?.[store] ?? 'Not captured'}</td></tr>)}</tbody>
						<tfoot><tr><th scope="row">Total records</th><td data-testid="snapshot-total">{counts ? Object.values(counts).reduce((a, b) => a + b, 0) : 'Not captured'}</td></tr></tfoot>
					</table>
				</section>
				{archive && <section aria-labelledby="ziptest-archive">
					<h2 id="ziptest-archive">Generated archive</h2>
					<p>Generated from snapshot captured at {archive.capturedAt}. These are export-service results, not independent validation of an arbitrary ZIP file.</p>
					<dl>
						<dt>Suggested filename</dt><dd>{archive.filename}</dd>
						<dt>Application version</dt><dd>{archive.manifest.appVersion}</dd>
						<dt>Backup format version</dt><dd>{archive.manifest.formatVersion}</dd>
						<dt>UTC export timestamp</dt><dd>{archive.manifest.exportedAt}</dd>
						<dt>Total record count</dt><dd>{archive.statistics.totalRecords}</dd>
						<dt>Total uncompressed payload bytes</dt><dd>{bytes(archive.statistics.payloadBytes)}</dd>
						<dt>Media bytes</dt><dd>{bytes(archive.manifest.storage.mediaBytes)}</dd>
						<dt>Final ZIP size</dt><dd>{bytes(archive.statistics.zipBytes)}</dd>
						<dt>Generation elapsed time</dt><dd>{archive.elapsed.toFixed(1)} ms</dd>
						<dt>Validation warning count</dt><dd>{archive.warnings.length}</dd>
					</dl>
					<h3>Validation warnings</h3>
					<p>Warnings preserve affected records unchanged and do not prevent download.</p>
					{archive.warnings.length ? <pre>{JSON.stringify(archive.warnings.map((warning) => issues(warning)[0]), null, 2)}</pre> : <p>No validation warnings.</p>}
					<h3>Archive member inventory</h3>
					<p>Nine members; eight manifest payload entries. Configuration and manifest have no record count. Manifest bytes are derived from its compact UTF-8 representation.</p>
					<ul>{[{ path: BACKUP_DEFINITION.manifestPath, bytes: getUtf8ByteLength(JSON.stringify(archive.manifest)) }, ...archive.manifest.files].map((file) =>
						<li key={file.path}><code>{file.path}</code>: {bytes(file.bytes)}{file.recordCount !== undefined && `; ${file.recordCount} records`}</li>)}</ul>
					<details><summary>Manifest preview (formatted JSON)</summary><pre>{JSON.stringify(archive.manifest, null, 2)}</pre></details>
				</section>}
				<section aria-labelledby="ziptest-diagnostics">
					<h2 id="ziptest-diagnostics">Diagnostics</h2>
					<div role="status" aria-live="polite"><p>Operation state: {state.status}</p><p>Most recent operation result: {state.result}</p></div>
					{state.diagnostics && <pre role="alert">{JSON.stringify(state.diagnostics, null, 2)}</pre>}
				</section>
			</div>
		</div>
	);
}
