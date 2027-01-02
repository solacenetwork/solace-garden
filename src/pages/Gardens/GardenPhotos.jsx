import { useEffect, useMemo, useState } from 'preact/hooks';
import { primaryFirst } from '../../services/photoCollection.js';
import { CardCarousel } from '../../components/CardCarousel.jsx';
import { MediaLibraryPicker } from '../../components/MediaLibraryPicker.jsx';
import { PhotoLoadStatus, Tile, usePhotoViewer } from '../../components/PhotoCollection.jsx';
import { thumbnailViewport } from '../../components/thumbnailViewport.js';
import { useStorage } from '../../context/StorageContext.jsx';
import { createGardensService } from '../../services/gardens.js';

export function GardenPhotos({ garden, maps = false }) {
	const title = maps ? 'Garden Maps' : 'Photos';
	const heading = maps ? 'garden-maps-title' : 'garden-photos-title';
	const addLabel = maps ? 'Add Maps' : 'Add Photos';
	const { repositories, media } = useStorage();
	const gardens = useMemo(() => createGardensService(repositories.gardens), [repositories]);
	const viewport = useMemo(() => thumbnailViewport(media, { maps }), [media, maps]);
	const view = usePhotoViewer(media);
	const [state, setState] = useState({ status: 'loading' });
	const [attempt, refresh] = useState(0);
	const [action, setAction] = useState(null);
	useEffect(() => media?.onReclassification?.(() => refresh(value => value + 1)), [media]);
	const editable = !garden.isClosed && garden.status !== 'archived';

	useEffect(() => {
		let cancelled = false;
		async function load() {
			const list = maps ? media?.listMapEntries : media?.listPhotoEntries;
			if (!list || typeof IntersectionObserver === 'undefined') {
				setState({ status: 'unavailable' });
				return;
			}
			setState({ status: 'loading' });
			try {
				const links = await (maps ? gardens.listMapAssociations([garden.id]) : gardens.listPhotoAssociations([garden.id]));
				const items = await list(links.map(link => link.mediaId));
				if (!cancelled) setState({ status: 'ready', items });
			} catch (error) {
				if (!cancelled) setState({ status: error.code === 'MEDIA_UNAVAILABLE' ? 'unavailable' : 'error' });
			}
		}
		void load();
		return () => { cancelled = true; };
	}, [gardens, garden.id, media, attempt, maps]);

	async function add(ids) {
		if (!editable || action !== 'picking') return;
		setAction('saving');
		try {
			if (maps) await gardens.associateMaps([garden.id], ids);
			else await gardens.associatePhotos([garden.id], ids);
			setAction(null);
			refresh(value => value + 1);
		} catch {
			setAction('error');
		}
	}

	const items = maps && state.items ? primaryFirst(state.items, garden.primaryMapId) : state.items;
	return <section class="garden-associations garden-photos" aria-labelledby={heading}>
		<div class="garden-associations__header">
			<h2 id={heading}>{title}{items && ` (${items.length})`}</h2>
			<div class="d-flex flex-wrap align-items-center gap-2">
				{editable && <button class="btn-outline theme-primary" type="button"
					aria-disabled={!items || action === 'saving'}
					onClick={() => { if (items && action !== 'saving') setAction('picking'); }}>{addLabel}</button>}
				{(maps || items?.length > 0) && <a href={`/photos?garden=${garden.id}${maps ? '&type=map' : ''}`}>{maps ? 'View All Garden Maps' : 'View All'}</a>}
			</div>
		</div>
		{action === 'saving' && <p role="status">{maps ? 'Adding maps…' : 'Adding photos…'}</p>}
		{action === 'error' && <p role="alert">Could not add {maps ? 'maps' : 'photos'}. Check that the Garden is still editable and try again.</p>}
		<PhotoLoadStatus maps={maps} state={state} retry={() => refresh(value => value + 1)} />
		{items?.length === 0 && <p>{maps ? 'No maps have been added to this Garden.' : 'No photos have been added to this Garden.'}</p>}
		{maps && garden.primaryMapId && items?.[0]?.record.id === garden.primaryMapId &&
			<p>Primary map — {items[0].record.title || items[0].record.originalFilename || 'First map'}</p>}
		{items?.length > 0 && <CardCarousel label={maps ? 'Garden maps' : 'Garden photos'}>
			{items.map(({ record }) => <Tile key={record.id} record={record} viewport={viewport}
				open={(id, trigger) => view(items, id, trigger)} />)}
		</CardCarousel>}
		{editable && <MediaLibraryPicker open={action === 'picking'} multiple maps={maps} title={addLabel}
			confirmLabel={addLabel} onCancel={() => setAction(null)} onConfirm={add} />}
	</section>;
}
