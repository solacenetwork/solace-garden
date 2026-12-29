import { formatTimestamp } from '../../utils/formatDateTime.js';
import { BACKUP_DEFINITION } from '../../services/backup/definition.js';

const stores = BACKUP_DEFINITION.payloads.filter(member => member.kind === 'records');
const labels = {
	gardens: 'Gardens', gardenTemplates: 'Garden Templates', locations: 'Locations',
	gardenTypes: 'Garden Types', notes: 'Notes', listItems: 'List Items', drafts: 'Drafts',
	media: 'Photo metadata', gardenMedia: 'Garden photo links', tags: 'Tags',
};

export function invalidReason(issue) {
	if (issue.code === 'UNSUPPORTED_BACKUP_VERSION') return 'This version of Garden cannot read that backup format. Try the version that created it.';
	if (['ARCHIVE_TOO_LARGE', 'EXTRACTED_TOO_LARGE'].includes(issue.code)) return 'This backup exceeds the 100 MiB limit. Choose a smaller backup.';
	if (issue.category === 'dataset') return 'Some saved records or their links are incomplete. Choose another backup or make a new one on the original device.';
	return 'This file is damaged or is not a supported Garden backup. Please choose a different .sga file.';
}

export function Warnings({ warnings }) {
	if (!warnings.length) return null;
	const counts = new Map();
	for (const { message } of warnings) counts.set(message, (counts.get(message) ?? 0) + 1);
	return <div class="backup-notice">
		<strong>Review these warnings</strong>
		<ul>{[...counts].map(([message, count]) => <li key={message}>{message} ({count})</li>)}</ul>
		The affected records are kept. Review their links before relying on this backup.
	</div>;
}

export function Preview({ report }) {
	const date = report.manifest.exportedAt;
	return <>
		<p>Created <time dateTime={date}>{formatTimestamp(date)}</time></p>
		<dl class="backup-inventory">
			{stores.map(({ store, path }) => <div key={store}>
				<dt>{labels[store]}</dt>
				<dd>{report.inventory.find(entry => entry.path === path).recordCount}</dd>
			</div>)}
		</dl>
		<p>Includes your Welcome screen preference. Validation alone does not check available device space.</p>
		<Warnings warnings={report.warnings} />
	</>;
}
