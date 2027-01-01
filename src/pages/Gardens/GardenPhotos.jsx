import { useEffect, useMemo, useState } from 'preact/hooks';
import { CardCarousel } from '../../components/CardCarousel.jsx';
import { MediaLibraryPicker } from '../../components/MediaLibraryPicker.jsx';
import { PhotoLoadStatus, Tile, usePhotoViewer } from '../../components/PhotoCollection.jsx';
import { thumbnailViewport } from '../../components/thumbnailViewport.js';
import { useStorage } from '../../context/StorageContext.jsx';
import { createGardensService } from '../../services/gardens.js';

export function GardenPhotos({ garden }) {
	const { repositories, media } = useStorage();
	const gardens = useMemo(() => createGardensService(repositories.gardens), [repositories]);
	const viewport = useMemo(() => thumbnailViewport(media), [media]);
	const view = usePhotoViewer(media);
	const [state, setState] = useState({ status: 'loading' });
	const [attempt, refresh] = useState(0);
	const [action, setAction] = useState(null);
	const editable = !garden.isClosed && garden.status !== 'archived';

	useEffect(() => {
		let cancelled = false;
		async function load() {
			if (!media?.listPhotoEntries || typeof IntersectionObserver === 'undefined') {
				setState({ status: 'unavailable' });
				return;
			}
			setState({ status: 'loading' });
			try {
				const links = await gardens.listPhotoAssociations([garden.id]);
				const items = await media.listPhotoEntries(links.map(link => link.mediaId));
				if (!cancelled) setState({ status: 'ready', items });
			} catch (error) {
				if (!cancelled) setState({ status: error.code === 'MEDIA_UNAVAILABLE' ? 'unavailable' : 'error' });
			}
		}
		void load();
		return () => { cancelled = true; };
	}, [gardens, garden.id, media, attempt]);

	async function add(ids) {
		if (!editable || action !== 'picking') return;
		setAction('saving');
		try {
			await gardens.associatePhotos([garden.id], ids);
			setAction(null);
			refresh(value => value + 1);
		} catch {
			setAction('error');
		}
	}

	const { items } = state;
	return <section class="garden-associations garden-photos" aria-labelledby="garden-photos-title">
		<div class="garden-associations__header">
			<h2 id="garden-photos-title">Photos{items && ` (${items.length})`}</h2>
			<div class="d-flex flex-wrap align-items-center gap-2">
				{editable && <button class="btn-outline theme-primary" type="button"
					aria-disabled={!items || action === 'saving'}
					onClick={() => { if (items && action !== 'saving') setAction('picking'); }}>Add Photos</button>}
				{items?.length > 0 && <a href={`/photos?garden=${garden.id}`}>View All</a>}
			</div>
		</div>
		{action === 'saving' && <p role="status">Adding photos…</p>}
		{action === 'error' && <p role="alert">Could not add photos. Check that the Garden is still editable and try again.</p>}
		<PhotoLoadStatus state={state} retry={() => refresh(value => value + 1)} />
		{items?.length === 0 && <p>No photos have been added to this Garden.</p>}
		{items?.length > 0 && <CardCarousel label="Garden photos">
			{items.map(({ record }) => <Tile key={record.id} record={record} viewport={viewport}
				open={(id, trigger) => view(items, id, trigger)} />)}
		</CardCarousel>}
		{editable && <MediaLibraryPicker open={action === 'picking'} multiple title="Add Photos"
			confirmLabel="Add Photos" onCancel={() => setAction(null)} onConfirm={add} />}
	</section>;
}
