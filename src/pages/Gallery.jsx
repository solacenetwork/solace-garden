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
	const maps = query.type === 'map';
	return query.garden === undefined
		? <GalleryPage key={maps} maps={maps} />
		: <GardenGallery maps={maps} key={JSON.stringify([query.garden, maps])} id={query.garden} />;
}

function GardenGallery({ id, maps }) {
	const { repositories, media } = useStorage();
	const [revision, refresh] = useState(0);
	const [scope, setScope] = useState(null);
	useEffect(() => media?.onReclassification?.(record => {
		if (record.kind === (maps ? 'map' : 'photo')) refresh(value => value + 1);
	}), [media, maps]);
	useEffect(() => {
		let cancelled = false;
		async function load() {
			const gardens = createGardensService(repositories.gardens);
			const garden = await gardens.getById(id);
			if (!garden) return { unavailable: true };
			const links = await (maps ? gardens.listMapAssociations([id]) : gardens.listPhotoAssociations([id]));
			return { garden, ids: links.map(link => link.mediaId) };
		}
		load().catch(() => ({ unavailable: true })).then(result => {
			if (!cancelled) setScope(result);
		});
		return () => { cancelled = true; };
	}, [repositories, id, maps, revision]);
	return <GalleryPage maps={maps} scope={scope} reload={primaryMapId => {
		if (primaryMapId === undefined) refresh(value => value + 1);
		else setScope({ ...scope, garden: { ...scope.garden, primaryMapId } });
	}} />;
}

function GalleryPage({ scope, maps, reload }) {
	const { query } = useLocation();
	const garden = scope?.garden;
	const picker = useRef(null);
	const batch = useContext(GalleryImportContext);
	const blocked = !batch.canStart.value;

	function select(event) {
		const input = event.currentTarget;
		const files = Array.from(input.files);
		input.value = '';
		if (maps) void batch.start(files, { maps });
		else void batch.start(files);
	}

	return (
		<section class="workspace-page" aria-labelledby="page-title">
			<PageHeader
				breadcrumbs={garden && (
					<nav class="garden-creation-breadcrumb" aria-label={maps ? 'Garden maps breadcrumb' : 'Garden photos breadcrumb'}>
						<ol class="breadcrumb">
							<li class="breadcrumb-item"><a class="breadcrumb-link" href="/gardens">Gardens</a></li>
							<li class="breadcrumb-divider" aria-hidden="true"></li>
							<li class="breadcrumb-item"><a class="breadcrumb-link" href={`/gardens/${garden.id}`}>{garden.name}</a></li>
							<li class="breadcrumb-divider" aria-hidden="true"></li>
							<li class="breadcrumb-item"><span class="breadcrumb-link active" aria-current="page">{maps ? 'Garden Maps' : 'Photos'}</span></li>
						</ol>
					</nav>
				)}
				title="Gallery"
				titleId="page-title"
				leading={<i class="bi bi-camera" aria-hidden="true" />}
				description={maps ? 'Import JPEG, PNG or WebP maps into the library. Select maps to add them to Gardens.' : 'Choose one or more JPEG, PNG or WebP photos. Verified duplicates are skipped.'}
				actions={<>
					<input hidden ref={picker} type="file" multiple accept="image/*" disabled={blocked}
						aria-label={maps ? 'Choose maps' : 'Choose photos'} onChange={select} />
					<button id="import-photos" type="button" class="btn-solid theme-primary" disabled={blocked} onClick={() => picker.current.click()}>
						<i class="bi bi-images" aria-hidden="true" /> {maps ? 'Import Garden Maps' : 'Import Photos'}
					</button>
				</>}
			/>
			{__DIAGNOSTICS__ && query.picker === '1' &&
				<MediaPickerPreview />}
			{scope !== undefined && <p class="d-flex flex-wrap align-items-center gap-2">
				{garden && <strong style={{ overflowWrap: 'anywhere' }}>Garden: {garden.name}</strong>}
				<a href={maps ? '/photos?type=map' : '/photos'}>Clear Garden filter</a>
			</p>}
			<nav aria-label="Gallery views" class="d-flex flex-wrap gap-2 mb-3">
				{[false, true].map(isMap => {
					const params = new URLSearchParams();
					if (query.garden !== undefined) params.set('garden', query.garden);
					if (isMap) params.set('type', 'map');
					return <a class={maps === isMap ? 'btn-solid theme-primary' : 'btn-outline theme-primary'}
						aria-current={maps === isMap ? 'page' : undefined} href={params.size ? '/photos?' + params : '/photos'}>
						{isMap ? 'Garden Maps' : 'Photos'}
					</a>;
				})}
			</nav>
			{scope === null ? <p role="status">Loading Garden…</p>
				: scope?.unavailable ? <p role="alert">This Garden is unavailable. Check the link or clear the Garden filter.</p>
				: <PhotoCollection maps={maps} garden={garden} reload={reload} ids={scope?.ids} />}
		</section>
	);
}
