import { useContext, useEffect, useRef, useState } from 'preact/hooks';
import { GalleryImportContext } from '../context/GalleryImportContext.js';
import { useStorage } from '../context/StorageContext.jsx';
import { groupGardenRecords, sortGardens } from '../pages/Gardens/viewModel.js';
import { createGardensService } from '../services/gardens.js';
import { Dialog } from './Dialog.jsx';
import './AddToGardensDialog.css';

const headings = { current: 'Current Gardens', planned: 'Planned Gardens', previous: 'Previous Gardens' };

export function AddToGardensDialog({ open, maps = false, selected, onDismiss, onSaved }) {
	const { repositories } = useStorage();
	const feedback = useContext(GalleryImportContext);
	const filter = useRef(null);
	const pending = useRef(false);
	const [gardens, setGardens] = useState(null);
	const [query, setQuery] = useState('');
	const [ids, setIds] = useState([]);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState('');

	useEffect(() => {
		if (!open) return;
		let active = true;
		setIds([]);
		setQuery('');
		setError('');
		setGardens(null);
		createGardensService(repositories.gardens).list().then(records => {
			if (active) setGardens(sortGardens(records.filter(g => !g.isClosed && g.status !== 'archived')));
		}).catch(() => {
			if (active) setError('Could not load Gardens. Close this dialog and try again.');
		});
		return () => { active = false; };
	}, [open, repositories]);

	function cancel() {
		if (!pending.current) onDismiss();
	}

	async function save() {
		if (pending.current || !ids.length || !selected.length) return;
		pending.current = true;
		setSaving(true);
		setError('');
		const photos = selected.map(item => item.record.id);
		let added;
		try {
			const service = createGardensService(repositories.gardens);
			added = await (maps ? service.associateMaps(ids, photos) : service.associatePhotos(ids, photos));
		} catch {
			setError(`Could not add ${maps ? 'maps' : 'photos'}. Try again, or reopen this dialog to refresh available Gardens.`);
			return;
		} finally {
			pending.current = false;
			setSaving(false);
		}
		if (maps) feedback.reportAssociation(photos.length, ids.length, added, true);
		else feedback.reportAssociation(photos.length, ids.length, added);
		onSaved();
	}

	const term = query.trim().toLocaleLowerCase();
	const matches = gardens?.filter(({ name, subtitle }) =>
		name.toLocaleLowerCase().includes(term) || subtitle?.toLocaleLowerCase().includes(term)
	) ?? [];
	const groups = groupGardenRecords(matches);
	return <Dialog open={open} title="Add to Gardens" className="md-down:dialog-fullscreen"
		initialFocusRef={filter} onDismiss={cancel} footer={<>
			{error && <p role="alert">{error}</p>}
			<button type="button" class="btn-outline" disabled={saving} onClick={cancel}>Cancel</button>
			<button type="button" class="btn-solid theme-primary" disabled={saving || !ids.length || !selected.length}
				onClick={save}>{saving ? 'Adding…' : 'Add to Gardens'}</button>
		</>}>
		<p>Each selected {maps ? 'map' : 'photo'} will be added to every checked Garden. Existing associations will be skipped.</p>
		<label>Find a Garden
			<input ref={filter} autofocus type="search" class="form-control" value={query} disabled={saving}
				onInput={event => setQuery(event.currentTarget.value)} />
		</label>
		<p role="status">{selected.length} {maps ? 'maps' : 'photos'} selected · {ids.length} Gardens selected</p>
		{!gardens && !error && <p role="status">Loading Gardens…</p>}
		{gardens && !matches.length && <p role="status">{gardens.length ? 'No matching Gardens.' : 'No editable Gardens available.'}</p>}
		{Object.entries(groups).map(([group, records]) => records.length > 0 && (
			<fieldset key={group} disabled={saving}>
				<legend>{headings[group]}</legend>
				{records.map(({ id, name, subtitle }) => (
					<label key={id} class="garden-choice d-flex align-items-center gap-2 py-2">
						<input class="check" type="checkbox" checked={ids.includes(id)} onChange={event => {
							const checked = event.currentTarget.checked;
							setIds(current => checked ? [...current, id] : current.filter(value => value !== id));
						}} />
						<span>
							<strong>{name}</strong>
							{subtitle && <small>{subtitle}</small>}
						</span>
					</label>
				))}
			</fieldset>
		))}
	</Dialog>;
}
