import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useStorage } from '../context/StorageContext.jsx';
import { CardCarousel } from './CardCarousel.jsx';
import { thumbnailViewport } from './thumbnailViewport.js';
import './PhotoCollection.css';

function Tile({ viewport, record }) {
	const element = useRef(null);
	const [url, show] = useState(null);
	const alt = record.title || record.originalFilename || 'Garden photo';
	useEffect(() => viewport.observe(element.current, record.id, show), [viewport, record.id]);
	return (
		<div class="photo-tile" ref={element}>
			{url ? <img src={url} alt={alt} decoding="async" onError={() => viewport.failed(element.current, url)} />
				: url === false && <span role="img" aria-label={`Photo unavailable — ${alt}`}>
					<i class="bi bi-image" aria-hidden="true" /> Unavailable
				</span>}
		</div>
	);
}

export function PhotoCollection({ recent = false }) {
	const { media } = useStorage();
	const viewport = useMemo(() => thumbnailViewport(media), [media]);
	const [state, setState] = useState({ status: 'loading' });
	const [attempt, retry] = useState(0);
	useEffect(() => {
		setState({ status: 'loading' });
		if (!media?.watchPhotos || typeof IntersectionObserver === 'undefined') {
			setState({ status: 'unavailable' });
			return;
		}
		return media.watchPhotos(setState, recent ? { order: 'import', limit: 12 } : {});
	}, [media, recent, attempt]);

	if (state.status === 'loading') return <p role="status">Loading photos…</p>;
	if (state.status !== 'ready') return (
		<div role="alert">
			<p>{state.status === 'unavailable' ? 'Photo storage or previews are unavailable.' : 'Could not load photos.'}</p>
			<button type="button" class="btn-outline theme-primary" onClick={() => retry(attempt + 1)}>Retry</button>
		</div>
	);
	if (!state.items.length) return <p>No photos yet. Import photos in Gallery to get started.</p>;
	const tile = ({ record }) => <Tile key={record.id} record={record} viewport={viewport} />;
	if (recent) return <CardCarousel label="Recent photo imports">{state.items.map(tile)}</CardCarousel>;

	const groups = new Map();
	for (const item of state.items) {
		if (!groups.has(item.year)) groups.set(item.year, []);
		groups.get(item.year).push(item);
	}
	return Array.from(groups, ([year, items]) => (
		<section key={year} aria-labelledby={`photos-${year}`}>
			<h2 id={`photos-${year}`}>{year}</h2>
			<div class="photo-grid">{items.map(tile)}</div>
		</section>
	));
}
