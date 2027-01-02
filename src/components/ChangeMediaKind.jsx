import { useState } from 'preact/hooks';
import { useStorage } from '../context/StorageContext.jsx';

const remedies = {
	'replace-cover': 'Replace or remove the Cover Photo in Edit Garden.',
	'replace-primary-map': 'Change or clear the primary map in Garden Maps.',
	unlock: 'Unlock this Garden.',
	unarchive: 'Unarchive this Garden.',
};

export function ChangeMediaKind({ id, maps, name }) {
	const { media } = useStorage();
	const [result, setResult] = useState(null);
	const [busy, setBusy] = useState(false);
	const target = maps ? 'photo' : 'map';
	const label = maps ? 'Change to Photo' : 'Change to Garden Map';

	async function change(commit) {
		if (busy) return;
		setBusy(true);
		try {
			const check = commit ? await media.reclassify(id, target) : await media.checkReclassification(id, target);
			setResult({ ...check, done: commit && check.allowed });
		} catch {
			setResult({ failed: true });
		} finally {
			setBusy(false);
		}
	}

	if (result?.done) return <span role="status">Changed to {maps ? 'Photo' : 'Garden Map'}.</span>;
	return <div>
		{!result?.allowed && <button type="button" class="btn-outline theme-primary" disabled={busy}
			onClick={() => change(false)}>{result ? 'Check again' : label}</button>}
		{result?.failed && <p role="alert">Could not change the category. Refresh the library and try again.</p>}
		{result?.blockers?.length > 0 && <div role="alert">
			<p>Before you can change this image, update these Gardens.</p>
			<ul>{result.blockers.map(garden => <li key={garden.id}>
				<a href={`/gardens/${garden.id}`}>{garden.name}{garden.subtitle && ` — ${garden.subtitle}`}</a>
				{' '}{garden.reasons.map(reason => remedies[reason]).join(' ')}
			</li>)}</ul>
		</div>}
		{result?.allowed && <>
			<p>{name && <><bdi>{name}</bdi> — </>}This change applies everywhere. The image, details and Garden links stay intact.
				{' '}{maps ? 'Templates using this primary map' : 'Drafts using this Cover Photo'} will keep the previous selection for manual recovery.</p>
			<button type="button" class="btn-solid theme-primary" disabled={busy} onClick={() => change(true)}>Confirm {label}</button>
		</>}
		{result && <button type="button" class="btn-outline" disabled={busy} onClick={() => setResult(null)}>Cancel</button>}
	</div>;
}
