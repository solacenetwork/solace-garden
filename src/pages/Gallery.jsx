import { lazy, useLocation } from 'preact-iso';
import { PhotoCollection } from '../components/PhotoCollection.jsx';
import { useContext, useEffect, useRef, useState } from 'preact/hooks';
import { PageHeader } from '../components/PageHeader.jsx';
import { GalleryImportContext } from '../context/GalleryImportContext.js';
import { useStorage } from '../context/StorageContext.jsx';
import { createGardensService } from '../services/gardens.js';

const MediaPickerPreview = __DIAGNOSTICS__ && lazy(() => import('../dev/MediaPickerPreview.jsx'));

export function Gallery() {
	const { query } = useLocation();
	return query.garden === undefined
		? <GalleryPage />
		: <GardenGallery key={query.garden} id={query.garden} />;
}

function GardenGallery({ id }) {
	const { repositories } = useStorage();
	const [scope, setScope] = useState(null);
	useEffect(() => {
		let cancelled = false;
		async function load() {
			const gardens = createGardensService(repositories.gardens);
			const garden = await gardens.getById(id);
			if (!garden) return { unavailable: true };
			const links = await gardens.listPhotoAssociations([id]);
			return { garden, ids: links.map(link => link.mediaId) };
		}
		load().catch(() => ({ unavailable: true })).then(result => {
			if (!cancelled) setScope(result);
		});
		return () => { cancelled = true; };
	}, [repositories, id]);
	return <GalleryPage scope={scope} />;
}

function GalleryPage({ scope }) {
	const { query } = useLocation();
	const garden = scope?.garden;
	const picker = useRef(null);
	const batch = useContext(GalleryImportContext);
	const blocked = !batch.canStart.value;

	function select(event) {
		const input = event.currentTarget;
		const files = Array.from(input.files);
		input.value = '';
		void batch.start(files);
	}

	return (
		<section class="workspace-page" aria-labelledby="page-title">
			<PageHeader
				breadcrumbs={garden && (
					<nav class="garden-creation-breadcrumb" aria-label="Garden photos breadcrumb">
						<ol class="breadcrumb">
							<li class="breadcrumb-item"><a class="breadcrumb-link" href="/gardens">Gardens</a></li>
							<li class="breadcrumb-divider" aria-hidden="true"></li>
							<li class="breadcrumb-item"><a class="breadcrumb-link" href={`/gardens/${garden.id}`}>{garden.name}</a></li>
							<li class="breadcrumb-divider" aria-hidden="true"></li>
							<li class="breadcrumb-item"><span class="breadcrumb-link active" aria-current="page">Photos</span></li>
						</ol>
					</nav>
				)}
				title="Gallery"
				titleId="page-title"
				leading={<i class="bi bi-camera" aria-hidden="true" />}
				description="Choose one or more JPEG, PNG or WebP photos. Verified duplicates are skipped."
				actions={<>
					<input hidden ref={picker} type="file" multiple accept="image/*" disabled={blocked}
						aria-label="Choose photos" onChange={select} />
					<button id="import-photos" type="button" class="btn-solid theme-primary" disabled={blocked} onClick={() => picker.current.click()}>
						<i class="bi bi-images" aria-hidden="true" /> Import Photos
					</button>
				</>}
			/>
			{__DIAGNOSTICS__ && query.picker === '1' &&
				<MediaPickerPreview />}
			{scope !== undefined && <p class="d-flex flex-wrap align-items-center gap-2">
				{garden && <strong style={{ overflowWrap: 'anywhere' }}>Garden: {garden.name}</strong>}
				<a href="/photos">Clear Garden filter</a>
			</p>}
			{scope === null ? <p role="status">Loading Garden…</p>
				: scope?.unavailable ? <p role="alert">This Garden is unavailable. Check the link or clear the Garden filter.</p>
				: <PhotoCollection ids={scope?.ids} />}
		</section>
	);
}
