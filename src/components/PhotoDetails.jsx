import { formatDateOnly, formatDateRange, formatTime, formatTimestamp } from '../utils/formatDateTime.js';
import { useContext, useEffect, useState } from 'preact/hooks';
import { GalleryImportContext } from '../context/GalleryImportContext.js';
import { useStorage } from '../context/StorageContext.jsx';
import { formatStorage } from '../utils/formatStorage.js';

function yearRange(first, last) {
	return first === last ? first : `${first} – ${last}`;
}

export function PhotoDetails({ maps, items, selected, filtered }) {
	const ids = selected.map(item => item.record.id);
	return <DetailsContent maps={maps} key={ids.join(',')} filtered={filtered} ids={ids} items={items} selected={selected} />;
}

async function collectionUsage(media, items, filtered, maps) {
	if (!filtered) return { bytes: (await media.photoUsage()).usedBytes };
	const ids = [...new Set(items.map(item => item.record.id))];
	const [visible, library] = await Promise.all([maps ? media.photoUsage(ids, 'map') : media.photoUsage(ids), media.photoUsage()]);
	return { bytes: visible.usedBytes, libraryBytes: library.usedBytes };
}

function DetailsContent({ maps, filtered, ids, items, selected }) {
	const { media } = useStorage();
	const [data, setData] = useState(null);
	const [failed, setFailed] = useState(false);
	// Selection changes remount this content. Only collection totals depend on new imports.
	const collection = ids.length ? null : items;
	const batch = useContext(GalleryImportContext);
	// Imports outside a Garden leave its grid unchanged but increase the library total.
	const importing = collection && filtered && batch?.canStart.value === false;
	useEffect(() => {
		let active = true;
		let url;
		async function load() {
			try {
				const result = collection ? await collectionUsage(media, collection, filtered, maps)
					: await (maps ? media.getPhotoDetails(ids, 'map') : media.getPhotoDetails(ids));
				if (!active) return;
				if (result.preview) url = URL.createObjectURL(result.preview);
				setData({ bytes: result.bytes, libraryBytes: result.libraryBytes, gardens: result.gardens, url });
			} catch {
				if (active) setData({ bytes: null });
			}
		}
		const timer = setTimeout(load, collection ? 200 : 0);
		return () => {
			active = false;
			clearTimeout(timer);
			if (url) URL.revokeObjectURL(url);
		};
	}, [media, collection, filtered, importing]);

	const size = !data ? 'Loading…' : data.bytes == null ? 'Unavailable' : formatStorage(data.bytes);
	if (!ids.length) return <dl>
		<dt>{maps ? 'Garden Maps' : 'Photos'}</dt><dd>{items.length}</dd>
		<dt>Storage used</dt><dd>{size}{data?.libraryBytes != null && ` of ${formatStorage(data.libraryBytes)} library total`}</dd>
		<dt>Years covered</dt><dd>{items.length ? yearRange(items.at(-1).year, items[0].year) : 'None'}</dd>
		<dt>Media backup status</dt><dd>Unavailable</dd>
	</dl>;

	if (ids.length > 1) return (
		<dl>
			<dt>{maps ? 'Maps selected' : 'Photos selected'}</dt><dd>{ids.length}</dd>
			<dt>Combined size</dt><dd>{size}</dd>
			<dt>Date range</dt><dd>{formatDateRange(selected.at(-1).date, selected[0].date)}</dd>
		</dl>
	);

	const { record } = selected[0];
	return <>
		{data?.url && !failed
			? <img class="photo-preview" src={data.url} alt={record.title || record.originalFilename || (maps ? 'Garden map' : 'Garden photo')}
				onError={() => setFailed(true)} />
			: <p>{data ? 'Preview unavailable' : 'Loading preview…'}</p>}
		<dl>
			<dt>Title</dt><dd>{record.title || 'Untitled'}</dd>
			<dt>Description</dt><dd>{record.description || 'None'}</dd>
			<dt>{maps ? 'Map date' : 'Photo date'} ({record.photoDateSource})</dt><dd>{formatDateOnly(record.photoDate)}{record.photoTime && ` ${formatTime(record.photoTime)}`}</dd>
			<dt>Gardens</dt><dd>{!data ? 'Loading…' : !data.gardens ? 'Unavailable' : data.gardens.length
				? data.gardens.map(garden => <div key={garden.id}><a href={`/gardens/${garden.id}`}>{garden.name}</a></div>)
				: 'None'}</dd>
			<dt>Original filename</dt><dd>{record.originalFilename || 'Unknown'}</dd>
			<dt>Original dimensions</dt><dd>{record.originalWidth && record.originalHeight
				? `${record.originalWidth} × ${record.originalHeight} px` : 'Unknown'}</dd>
			<dt>Stored size</dt><dd>{size}</dd>
			<dt>Imported</dt><dd>{formatTimestamp(record.importedAt)}</dd>
		</dl>
	</>;
}
