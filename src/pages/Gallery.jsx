import { lazy } from 'preact-iso';
import { PhotoCollection } from '../components/PhotoCollection.jsx';
import { useContext, useRef } from 'preact/hooks';
import { PageHeader } from '../components/PageHeader.jsx';
import { GalleryImportContext } from '../context/GalleryImportContext.js';

const MediaPickerPreview = import.meta.env.DEV && lazy(() => import('../dev/MediaPickerPreview.jsx'));

export function Gallery() {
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
			{import.meta.env.DEV && new URLSearchParams(location.search).get('picker') === '1' &&
				<MediaPickerPreview />}
			<PhotoCollection />
		</section>
	);
}
