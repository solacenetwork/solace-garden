import { useEffect, useState } from 'preact/hooks';
import { useStorage } from '../context/StorageContext.jsx';
import { MediaLibraryPicker } from './MediaLibraryPicker.jsx';

export function MediaReferenceRecovery({ type, id, previous, onSaved }) {
	const { media } = useStorage();
	const maps = type === 'template';
	const label = maps ? 'primary map' : 'Cover Photo';
	const [state, setState] = useState(null);
	const [picking, setPicking] = useState(false);
	const [busy, setBusy] = useState(false);
	const [attempt, retry] = useState(0);

	useEffect(() => {
		let active = true;
		setState(null);
		async function check() {
			try {
				const result = await media.checkReferenceRecovery(type, id);
				if (!active) return;
				if (result.mediaId !== previous) {
					setState({ failed: true });
					return;
				}
				const isMap = result.reason === 'wrong-kind' ? !maps : maps;
				const list = isMap ? media.listMapEntries : media.listPhotoEntries;
				const [entry] = await list([previous]).catch(() => []);
				if (active) setState({ ...result, name: entry?.record.originalFilename });
			} catch {
				if (active) setState({ failed: true });
			}
		}
		void check();
		return () => { active = false; };
	}, [media, type, id, previous, attempt]);

	async function save(action, replacement) {
		if (busy) return;
		setPicking(false);
		setBusy(true);
		try {
			if (action === 'replace') await media.replaceReference(type, id, previous, replacement);
			else if (action === 'restore') await media.restoreReference(type, id, previous);
			else await media.dismissReference(type, id, previous);
			onSaved();
		} catch {
			setState({ failed: true });
		} finally {
			setBusy(false);
		}
	}

	if (!state) return <p role="status">Checking previous {label}…</p>;
	if (state.failed) return <p role="alert">Could not verify the previous {label}. The selection may have changed.
		<button type="button" class="btn-outline" onClick={onSaved}>Refresh</button></p>;
	return <div>
		<p>The previous {label}{state.name && <> (<bdi>{state.name}</bdi>)</>} changed category.
			{state.reason === 'read-only' && ' This Garden is read-only.'}
			{state.reason === 'wrong-kind' && ` Change it back to a ${maps ? 'Garden Map' : 'Photo'} in Gallery to restore it.`}
			{['missing', 'deleted'].includes(state.reason) && ' The image is unavailable.'}</p>
		{state.canDismiss && <div class="d-flex flex-wrap gap-2">
			{state.canRestore && <button type="button" class="btn-solid theme-primary" disabled={busy}
				onClick={() => save('restore')}>Restore previous {label}</button>}
			<button type="button" class="btn-outline theme-primary" disabled={busy} onClick={() => setPicking(true)}>Choose replacement</button>
			<button type="button" class="btn-outline" disabled={busy} onClick={() => save('dismiss')}>Dismiss</button>
			<MediaLibraryPicker open={picking} maps={maps} title={maps ? 'Choose primary map' : 'Choose Cover Photo'}
				onCancel={() => { setPicking(false); retry(value => value + 1); }} onConfirm={ids => save('replace', ids[0])} />
		</div>}
	</div>;
}
