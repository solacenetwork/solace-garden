import { useState } from 'preact/hooks';
import { recordStores } from '../../services/backup/compare.js';

function Comparison({ title, result }) {
	return <>
		<p><strong>{title}</strong> {result.equal ? 'All records match.' : `${result.differenceCount} differences found.`}</p>
		{!result.equal && <details>
			<summary>Missing IDs, extra IDs and changed fields (first 100)</summary>
			<pre>{JSON.stringify(result.differences, null, 2)}</pre>
		</details>}
	</>;
}

function RecordBrowser({ item, busy, run }) {
	const [store, setStore] = useState(recordStores[0]);
	const page = item.page?.store === store ? item.page : null;
	const inspect = offset => run('Inspect Records', item, store, offset);
	return <>
		<label>Record store
			<select class="form-control mb-3" disabled={busy} value={store} onChange={event => setStore(event.currentTarget.value)}>
				{recordStores.map(name => <option key={name} value={name}>{name}</option>)}
			</select>
		</label>
		<div class="d-flex flex-wrap gap-2 mb-3">
			<button class="btn-outline" disabled={busy} onClick={() => inspect(0)}>Inspect Records</button>
			{page && <>
				<button class="btn-outline" disabled={busy || page.offset === 0} onClick={() => inspect(page.offset - 1)}>Previous record</button>
				<button class="btn-outline" disabled={busy || page.offset + 1 >= page.total} onClick={() => inspect(page.offset + 1)}>Next record</button>
			</>}
		</div>
		{page && (page.preview === undefined ? <p>No record at this position in {store}.</p> : <>
			<p>{store} record {page.offset + 1} of {page.total}{page.truncated ? ' (preview truncated)' : ''}</p>
			<pre>{page.preview}</pre>
		</>)}
	</>;
}

export function SandboxPanel({ item, busy, run }) {
	const { handle, name, elapsed, comparison, sourceComparison, warnings } = item;
	return <article aria-label={handle.databaseName}>
		<h3>{handle.databaseName}</h3>
		<p>Owned by this session · Schema version {handle.schemaVersion} · Restored from <bdi>{name}</bdi> in {elapsed.toFixed(1)} ms.</p>
		<p>Initial readback verified. {warnings.length} validation warnings.</p>
		{warnings.length > 0 && <details><summary>Restore warnings (first 50)</summary>
			<pre>{JSON.stringify(warnings.slice(0, 50), null, 2).slice(0, 8192)}</pre></details>}
		<table class="table">
			<caption>Sandbox inventory at last readback</caption>
			<thead><tr><th scope="col">Store</th><th scope="col">Records</th></tr></thead>
			<tbody>{recordStores.map(store => <tr key={store}><th scope="row">{store}</th><td>{comparison.counts[store]}</td></tr>)}</tbody>
			<tfoot><tr><th scope="row">Total records</th><td>{Object.values(comparison.counts).reduce((sum, count) => sum + count, 0)}</td></tr></tfoot>
		</table>
		<Comparison title="Latest comparison with the restored archive" result={comparison} />
		{sourceComparison && <Comparison title="Original snapshot at restore time" result={sourceComparison} />}
		<div class="d-flex flex-wrap gap-2 mb-3">
			<button class="btn-outline" disabled={busy} onClick={() => run('Compare Datasets', item)}>Compare Datasets</button>
			<button class="btn-outline theme-danger" disabled={busy} onClick={() => run('Delete Sandbox', item)}>Delete Sandbox</button>
		</div>
		<RecordBrowser item={item} busy={busy} run={run} />
	</article>;
}
