import { useState } from 'preact/hooks';
import { useStorage } from '../context/StorageContext.jsx';
import { createGardensService } from '../services/gardens.js';

export function GardenMapActions({ garden, id, reload }) {
	const { repositories } = useStorage();
	const [status, setStatus] = useState('');
	const primary = garden.primaryMapId === id;
	if (garden.isClosed || garden.status === 'archived') return null;

	async function update(unlink) {
		if (status === 'saving') return;
		if (unlink && !confirm(`Unlink this map from ${garden.name}?${primary ? ' This also clears its primary designation.' : ''} The library and other Gardens keep the map.`)) return;
		setStatus('saving');
		try {
			const gardens = createGardensService(repositories.gardens);
			if (unlink) await gardens.removeMapAssociation(garden.id, id);
			else await gardens.setPrimaryMap(garden.id, primary ? null : id);
			setStatus('');
			reload(unlink ? undefined : primary ? null : id);
		} catch {
			setStatus('failed');
		}
	}

	return <>
		<button type="button" class="btn-outline theme-primary" disabled={status === 'saving'}
			onClick={() => update(false)}>{primary ? 'Clear Primary Map' : 'Set as Primary Map'}</button>
		<button type="button" class="btn-outline" disabled={status === 'saving'} onClick={() => update(true)}>Unlink Map</button>
		{status === 'failed' && <p role="alert">Could not update this Garden. Refresh and check that it is editable.</p>}
	</>;
}
