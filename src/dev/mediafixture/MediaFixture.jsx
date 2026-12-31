import { useState } from 'preact/hooks';
import { createArchiveDownload } from '../../utils/archiveDownload.js';
import { inspectFixture } from './export.js';

export function MediaFixture() {
	const [summary, setSummary] = useState(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');

	async function run(download) {
		setBusy(true);
		setError('');
		try {
			if (!download) {
				setSummary(null);
				setSummary(await inspectFixture());
				return;
			}
			const file = createArchiveDownload(await summary.zip(), 'sample-media.zip');
			try { file.initiate(); } finally { file.dispose(); }
		} catch (cause) {
			setError(cause.message);
		} finally {
			setBusy(false);
		}
	}

	return <main class="container py-4" style={{ overflowWrap: 'anywhere' }}>
		<h1>Sample media fixture</h1>
		<p>Check the current collection against SOURCES.md. The ZIP uses the checked snapshot.
			Check again after any changes. This tool only reads storage.</p>
		<button class="btn-outline" disabled={busy} onClick={() => run(false)}>Check collection</button>{' '}
		<button class="btn-solid theme-primary" disabled={busy || !summary?.zip} onClick={() => run(true)}>Download ZIP</button>
		{busy && <p role="status">Working…</p>}
		{error && <p role="alert">{error}</p>}
		{summary && <section>
			<h2>Export summary</h2>
			<p>{summary.collection.collectionName} · {summary.collection.collectionId}</p>
			<p role="status">{summary.zip ? 'Ready' : 'Export blocked'} · {summary.verified} of {summary.total} photo pairs verified
				{' '}· {summary.covers} covers · {summary.associations} associations</p>
			{[
				['Blocking issues', summary.issues],
				['Excluded photos', summary.excluded],
				['Unmatched binaries (excluded)', summary.unmatched],
			].map(([title, rows]) =>
				<div key={title}><h3>{title} ({rows.length})</h3>
					{!!rows.length && <ul>{rows.map(row => <li key={row}>{row}</li>)}</ul>}
				</div>)}
		</section>}
	</main>;
}
