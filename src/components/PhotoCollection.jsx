import { AddToGardensDialog } from './AddToGardensDialog.jsx';
import { performanceEnabled, DevPerformanceFooter } from '../dev/DevPerformanceFooter.jsx';
import { openPhotoViewer } from './photoViewer.js';
import { ChangeMediaKind } from './ChangeMediaKind.jsx';
import { GardenMapActions } from './GardenMapActions.jsx';
import { galleryView, primaryFirst } from '../services/photoCollection.js';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useStorage } from '../context/StorageContext.jsx';
import { CardCarousel } from './CardCarousel.jsx';
import { thumbnailViewport } from './thumbnailViewport.js';
import { AppDrawer } from './AppDrawer.jsx';
import { PhotoDetails } from './PhotoDetails.jsx';
import './PhotoCollection.css';

export function Tile({ viewport, record, checked, toggle, open, pick }) {
	const element = useRef(null);
	const [url, show] = useState(null);
	const map = record.kind === 'map';
	const alt = record.title || record.originalFilename || (map ? 'Garden map' : 'Garden photo');
	useEffect(() => viewport.observe(element.current, record.id, show), [viewport, record.id]);
	return (
		<div data-kind={record.kind} class={checked ? 'photo-tile photo-tile--selected' : 'photo-tile'} ref={element}>
			{pick && <button type="button" class="photo-pick" aria-pressed={checked}
				aria-label={url === false ? `Unavailable — ${alt}` : alt}
				disabled={url === false && !checked} onClick={() => pick(record.id)}>
				{checked && <i class="bi bi-check-circle-fill" aria-hidden="true" />}
			</button>}
			{toggle && <label class="photo-check">
				<input type="checkbox" aria-label={`Select ${alt}`} checked={checked} onChange={() => toggle(record.id)} />
			</label>}
			{open && <button type="button" class="photo-open" aria-label={`View ${alt}`}
				onClick={event => open(record.id, event.currentTarget)} />}
			{import.meta.env.DEV && performanceEnabled && url === null && <span hidden data-dev-photo-pending />}
			{url ? <img src={url} alt={alt} decoding="async" onError={() => viewport.failed(element.current, url)} />
				: url === false && <span role="img" aria-label={`${map ? 'Map' : 'Photo'} unavailable — ${alt}`}>
					<i class="bi bi-image" aria-hidden="true" /> Unavailable
				</span>}
		</div>
	);
}

export function usePhotoLibrary(media, recent = false, enabled = true, ids, maps = false) {
	const viewport = useMemo(() => thumbnailViewport(media, { maps }), [media, maps]);
	const [state, setState] = useState({ status: 'loading' });
	const [attempt, retry] = useState(0);
	useEffect(() => {
		setState({ status: 'loading' });
		if (!enabled) return;
		const watch = maps ? media?.watchMaps : media?.watchPhotos;
		if (!watch || typeof IntersectionObserver === 'undefined') {
			setState({ status: 'unavailable' });
			return;
		}
		return watch(setState, recent ? { order: 'import', limit: 12 } : { ids });
	}, [media, recent, attempt, enabled, ids, maps]);

	return { state, viewport, retry: () => retry(attempt + 1) };
}

export function PhotoLoadStatus({ state, retry, maps }) {
	if (state.status === 'loading') return <p role="status">{maps ? 'Loading maps…' : 'Loading photos…'}</p>;
	if (state.status !== 'ready') return (
		<div role="alert">
			<p>{maps ? (state.status === 'unavailable' ? 'Map storage or previews are unavailable.' : 'Could not load maps.')
					: state.status === 'unavailable' ? 'Photo storage or previews are unavailable.' : 'Could not load photos.'}</p>
			<button type="button" class="btn-outline theme-primary" onClick={retry}>Retry</button>
		</div>
	);
	return null;
}

export function groupPhotos(items, primary) {
	const groups = new Map();
	for (const item of items) {
		const heading = primary && item.record.id === primary ? 'Primary Map' : item.year;
		if (!groups.has(heading)) groups.set(heading, []);
		groups.get(heading).push(item);
	}
	return groups;
}

export function photoFilters({ maps, order, activeYear, years, changeOrder, changeYear }) {
	return (
		<div class="photo-filters">
			<label>Sort by
				<select class="form-control" value={order} onChange={changeOrder}>
					<option value="capture">{maps ? 'Map date' : 'Photo date'}</option>
					<option value="import">Import date</option>
				</select>
			</label>
			<label>Year
				<select class="form-control" value={activeYear} onChange={changeYear}>
					<option value="">All years</option>
					{years.map(value => <option key={value} value={value}>{value}</option>)}
				</select>
			</label>
		</div>
	);
}

export function usePhotoViewer(media) {
	const viewer = useRef(null);
	useEffect(() => () => {
		viewer.current?.();
		viewer.current = null;
	}, [media]);
	return function view(items, id, trigger) {
		if (viewer.current) return;
		viewer.current = openPhotoViewer(media, items, id, trigger, () => { viewer.current = null; });
	};
}

export function PhotoCollection({ recent = false, ids, maps, garden, reload }) {
	const { media } = useStorage();
	const view = usePhotoViewer(media);
	const { state, viewport, retry } = usePhotoLibrary(media, recent, true, ids, maps);
	if (state.status !== 'ready') return <PhotoLoadStatus maps={maps} state={state} retry={retry} />;
	if (ids && !state.items.length) return <p role="status">{maps ? 'No maps have been added to this Garden.' : 'No photos have been added to this Garden.'}</p>;
	if (recent && !state.items.length) return <p>No photos yet. Import photos in Gallery to get started.</p>;
	if (recent) return <CardCarousel label="Recent photo imports">
		{state.items.map(({ record }) => <Tile key={record.id} record={record} viewport={viewport}
			open={(id, trigger) => view(state.items, id, trigger)} />)}
	</CardCarousel>;
	return <>
		<GalleryGrid maps={maps} garden={garden} reload={reload} gardenFiltered={ids !== undefined} view={view} items={state.items} viewport={viewport} />
		{import.meta.env.DEV && performanceEnabled &&
			<DevPerformanceFooter page="Gallery" selector=".photo-grid .photo-tile" />}
	</>;
}

const orderKey = 'solace-garden.gallery-order';
const panelKey = 'solace-garden.gallery-details';

function togglePhoto(selection, id) {
	const next = new Set(selection);
	if (next.has(id)) next.delete(id);
	else next.add(id);
	return next;
}

export function GalleryGrid({ items: entries, maps, garden, reload, viewport, view, gardenFiltered = false }) {
	const [order, setOrder] = useState(() => {
		try { return localStorage.getItem(orderKey) === 'import' ? 'import' : 'capture'; }
		catch { return 'capture'; }
	});
	const [year, setYear] = useState('');
	const { items: ordered, years, activeYear } = useMemo(() => galleryView(entries, order, year), [entries, order, year]);
	const primary = maps && garden?.primaryMapId;
	const items = useMemo(() => primaryFirst(ordered, primary), [ordered, primary]);
	const [adding, setAdding] = useState(false);
	const [revision, setRevision] = useState(0);
	const [selection, setSelection] = useState(null);
	const [expanded, setExpanded] = useState(() => {
		try { return localStorage.getItem(panelKey) !== 'false'; }
		catch { return true; }
	});
	const query = useMemo(() => globalThis.matchMedia?.('(min-width: 64rem)'), []);
	const [desktop, setDesktop] = useState(query?.matches);
	useEffect(() => {
		const resize = () => setDesktop(query.matches);
		query?.addEventListener('change', resize);
		return () => query?.removeEventListener('change', resize);
	}, [query]);

	function togglePanel() {
		setExpanded(!expanded);
		try { localStorage.setItem(panelKey, String(!expanded)); }
		catch { /* Keep the preference for this visit. */ }
	}

	const selected = ordered.filter(({ record }) => selection?.has(record.id));
	useEffect(() => {
		if (year !== activeYear) setYear(activeYear);
		if (selection && selected.length !== selection.size) setSelection(null);
	}, [year, activeYear, selection, selected.length]);

	function changeOrder(event) {
		const next = event.currentTarget.value;
		setOrder(next);
		try { localStorage.setItem(orderKey, next); }
		catch { /* Keep the preference for this visit. */ }
	}

	function changeYear(event) {
		setYear(event.currentTarget.value);
		setSelection(null);
	}

	const toggle = id => setSelection(current => togglePhoto(current, id));
	const clear = () => setSelection(new Set());
	const details = <PhotoDetails maps={maps} key={`${activeYear}:${revision}`} filtered={!!maps || gardenFiltered || !!activeYear} items={ordered} selected={selected} />;
	return <>
		<AddToGardensDialog maps={maps} open={adding} selected={selected} onDismiss={() => setAdding(false)}
			onSaved={() => {
				setRevision(value => value + 1);
				setAdding(false);
			}} />
		<div class="photo-tools">
			<div class="photo-selection">
				<button type="button" class="btn-outline theme-primary" onClick={() => setSelection(selection ? null : new Set())}>
					{selection ? 'Done' : 'Select'}
				</button>
				{selection && <>
					{selected.length > 0 && <button type="button" class="btn-outline theme-primary" onClick={clear}>Clear Selection</button>}
					{selected.length > 0 && <button id="add-to-gardens" type="button" class="btn-solid theme-primary"
						aria-haspopup="dialog" onClick={() => setAdding(true)}>Add to Gardens</button>}
					{selected.length === 1 && maps && garden && <GardenMapActions key={'link-' + selected[0].record.id}
						garden={garden} id={selected[0].record.id} reload={reload} />}
					{selected.length === 1 && <ChangeMediaKind key={selected[0].record.id} id={selected[0].record.id} name={selected[0].record.originalFilename} maps={maps} />}
					<span role="status">{selected.length} selected</span>
				</>}
			</div>
			{photoFilters({ maps, order, activeYear, years, changeOrder, changeYear })}
			{desktop ? <button type="button" class="btn-outline theme-primary" aria-expanded={expanded}
				aria-controls="photo-details" onClick={togglePanel}>
				{expanded ? 'Hide Details' : 'Show Details'}
			</button> : <AppDrawer id="photo-details" title="Details" showFooterClose={false}
				renderTrigger={props => <button class="btn-outline theme-primary" {...props}>Details</button>}>
				{({ isOpen }) => isOpen && details}
			</AppDrawer>}
		</div>
		<div class={desktop && expanded ? 'photo-layout' : ''}>
			<div class={selection ? 'photo-selecting' : ''}>
				{!items.length && <p>{maps ? 'No maps yet. Import Garden Maps to get started.' : 'No photos yet. Import photos in Gallery to get started.'}</p>}
				{Array.from(groupPhotos(items, primary), ([year, photos]) => (
					<section key={year} aria-labelledby={`photos-${year === 'Primary Map' ? 'primary' : year}`}>
						<h2 id={`photos-${year === 'Primary Map' ? 'primary' : year}`}>{year}</h2>
						<div class="photo-grid">{photos.map(({ record }) =>
							<Tile key={record.id} record={record} viewport={viewport}
								open={selection ? null : (id, trigger) => view(items, id, trigger)}
								checked={selection?.has(record.id) ?? false} toggle={toggle} />)}</div>
					</section>
				))}
			</div>
			{desktop && <aside id="photo-details" aria-label="Details" hidden={!expanded}>
				<h2>Details</h2>
				{expanded && details}
			</aside>}
		</div>
	</>;
}
