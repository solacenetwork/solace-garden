import { BACKUP_DEFINITION } from '../../services/backup/definition.js';

function measurement(entry) {
	if (!entry) return '—';
	return `${entry.bytes} bytes` + (entry.recordCount === undefined ? '' : `, ${entry.recordCount} record${entry.recordCount === 1 ? '' : 's'}`);
}

function clipped(value) {
	return typeof value === 'string' && value.length > 1024 ? value.slice(0, 1024) + '… [truncated]' : value;
}

function preview(value) {
	const text = JSON.stringify(value, (_, field) => clipped(field), 2);
	return text.length > 8192 ? text.slice(0, 8192) + '\n… Preview truncated.' : text;
}

export function ArchiveReport({ report }) {
	const { manifest, configuration, formatVersion, inventory, statistics, errors, warnings, valid } = report;
	return <>
		<p>Format version: {formatVersion ?? 'Unavailable'} (supported: {BACKUP_DEFINITION.formatVersion})</p>
		<p><i aria-hidden="true" class={errors.length || warnings.length ? 'bi bi-exclamation-triangle' :
			valid ? 'bi bi-check-circle' : 'bi bi-info-circle'} /> {valid === undefined ? (errors.length ? 'Inspection failed.' : 'Inspection only. Run Validate Backup to check records and relationships.') :
			valid ? 'Valid backup. Device storage and restore feasibility have not been checked.' : 'Invalid backup.'}</p>
		{inventory.length > 0 && <>
			<p>Extracted: {statistics.extractedBytes} bytes including the manifest. Payloads: {statistics.payloadBytes} bytes.
				{statistics.totalRecords !== undefined && ` Observed records: ${statistics.totalRecords}.`}</p>
			<table class="table">
				<caption>Selected archive inventory. A dash means no declaration is available. Counts appear after parsing record arrays.</caption>
				<thead><tr><th scope="col">Member</th><th scope="col">Declared</th><th scope="col">Observed</th></tr></thead>
				<tbody>{inventory.map(entry => <tr key={entry.path}>
					<th scope="row">{entry.path}</th>
					<td>{measurement(manifest?.files.find(file => file.path === entry.path))}</td>
					<td>{measurement(entry)}</td>
				</tr>)}</tbody>
			</table>
		</>}
		{manifest && <details><summary>Selected manifest</summary><pre>{preview(manifest)}</pre></details>}
		{configuration && <details><summary>Portable configuration</summary><pre>{preview(configuration)}</pre></details>}
		<p>{errors.length} errors, {warnings.length} warnings</p>
		{[...errors.slice(0, 1), ...warnings.slice(0, 1)].map(issue =>
			<p key={issue.code}><strong>{issue.code}</strong> <bdi>{clipped(issue.path)}</bdi> {clipped(issue.message)}</p>)}
		{(errors.length > 0 || warnings.length > 0) && <details>
			<summary>Issue details (first 50 of each kind)</summary>
			<pre>{preview({ errors: errors.slice(0, 50), warnings: warnings.slice(0, 50) })}</pre>
		</details>}
	</>;
}
