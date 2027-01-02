import { useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useStorage } from '../context/StorageContext.jsx';
import { galleryView } from '../services/photoCollection.js';
import { GalleryImportContext } from '../context/GalleryImportContext.js';
import { operations } from '../services/operations.js';
import { GalleryImportFeedback } from './OperationFeedback.jsx';
import { PickerUpload } from './PickerUpload.jsx';
import { Dialog } from './Dialog.jsx';
import { groupPhotos, photoFilters, PhotoLoadStatus, Tile, usePhotoLibrary } from './PhotoCollection.jsx';
import './MediaLibraryPicker.css';

const empty = [];

function libraryGroups(items, summary) {
	if (!summary) return groupPhotos(items);
	const remaining = new Map(items.map(item => [item.record.id, item]));
	const groups = new Map();
	for (const [status, heading] of [['imported', 'Just imported'], ['duplicate', 'Already in your library']]) {
		const matches = [];
		for (const item of summary.items) {
			if (item.status !== status || !remaining.has(item.id)) continue;
			matches.push(remaining.get(item.id));
			remaining.delete(item.id);
		}
		if (matches.length) groups.set(heading, matches);
	}
	return new Map([...groups, ...groupPhotos(remaining.values())]);
}

export function MediaLibraryPicker({
	maps = false, open = false, multiple = false, initialMediaIds = empty, title = 'Choose photos',
	confirmLabel = 'Choose', onConfirm, onCancel,
}) {
	const { media } = useStorage();
	const { state, viewport, retry } = usePhotoLibrary(media, false, open, undefined, maps);
	const [selection, setSelection] = useState(new Set());
	const [order, setOrder] = useState('capture');
	const [year, setYear] = useState('');
	const batch = useContext(GalleryImportContext);
	const [upload, setUpload] = useState(false);
	const [latest, setLatest] = useState(null);
	const [showResult, setShowResult] = useState(false);
	const pending = useRef(null);
	const tabs = useRef(null);
	const focusTab = useRef(false);
	const busy = open && batch && !batch.canStart.value && !!batch.current.peek();
	const grid = useRef(null);
	const prefix = useId();
	const entries = state.items ?? empty;
	const active = useMemo(() => new Set(entries.map(({ record }) => record.id)), [entries]);
	const selected = [...selection].filter(id => active.has(id));
	const { items, years, activeYear } = useMemo(() => galleryView(entries, order, year), [entries, order, year]);
	const groups = useMemo(() => libraryGroups(items, latest), [items, latest]);

	// Snapshot caller values only on entry. Parent renders must not overwrite pending choices.
	useLayoutEffect(() => {
		if (!open) return;
		setSelection(new Set(multiple ? initialMediaIds : initialMediaIds.slice(0, 1)));
		focusTab.current = false;
		setUpload(false);
		setLatest(null);
		setShowResult(false);
		setOrder('capture');
		setYear('');
		return () => {
			if (pending.current) operations.requestCancellation(pending.current.id);
			pending.current = null;
		};
	}, [open]);
	useEffect(() => {
		if (!open) return;
		// A file dropped outside the target must never navigate away from the picker.
		function preventNavigation(event) {
			if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
		}
		document.addEventListener('dragover', preventNavigation);
		document.addEventListener('drop', preventNavigation);
		return () => {
			document.removeEventListener('dragover', preventNavigation);
			document.removeEventListener('drop', preventNavigation);
		};
	}, [open]);
	useEffect(() => {
		if (year !== activeYear) setYear(activeYear);
		if (grid.current) {
			grid.current.scrollTop = 0;
			grid.current.closest('.dialog-body').scrollTop = 0;
		}
	}, [order, activeYear, latest]);

	useLayoutEffect(() => {
		if (focusTab.current) tabs.current?.children[upload ? 1 : 0].focus();
		focusTab.current = false;
	});

	function switchTab(next) {
		focusTab.current = true;
		setUpload(next);
	}

	async function importFiles(files, options) {
		if (!files.length || !batch?.canStart.peek() || pending.current) return;
		focusTab.current = true;
		const result = batch.start(files, maps ? { maps } : options);
		const request = { id: batch.current.peek()?.id };
		pending.current = request;
		setShowResult(true);
		const summary = await result;
		if (pending.current !== request) return;
		pending.current = null;
		if (!summary || !(summary.imported || summary.duplicate)) {
			switchTab(true);
			return;
		}
		const ids = summary.items.filter(item => item.status === 'imported').map(item => item.id);
		if (multiple) setSelection(current => new Set([...current, ...ids]));
		else if (ids.length === 1) setSelection(new Set(ids));
		setYear('');
		setLatest(summary);
		switchTab(false);
	}

	function pick(id) {
		setSelection(current => {
			const next = new Set(multiple ? current : []);
			if (current.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	}

	const footer = <>
		<div class="picker-count">
			<span role="status">{selected.length} selected</span>
			<button type="button" class="btn-outline theme-primary" disabled={!selected.length}
				onClick={() => setSelection(new Set())}>Clear Selection</button>
		</div>
		<button type="button" class="btn-outline theme-primary" onClick={onCancel}>Cancel</button>
		<button type="button" class="btn-solid theme-primary" disabled={busy || !selected.length}
			onClick={() => onConfirm(selected)}>{confirmLabel}</button>
	</>;

	return <Dialog open={open} title={title} className="media-picker dialog-xl md-down:dialog-fullscreen"
		onDismiss={onCancel} footer={footer}>
		{open && <>
			<div ref={tabs} class="nav nav-tabs" role="tablist" aria-label={maps ? 'Map source' : 'Photo source'}
				onKeyDown={event => {
					if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
					event.preventDefault();
					switchTab(event.key === 'Home' ? false : event.key === 'End' ? true : !upload);
				}}>
				<button type="button" role="tab" class={upload ? 'nav-link' : 'nav-link active'}
					aria-selected={String(!upload)} tabIndex={upload ? -1 : 0} onClick={() => switchTab(false)}
					id={prefix + '-tab'} aria-controls={prefix + '-library'}>Media Library</button>
				<button type="button" role="tab" class={upload ? 'nav-link active' : 'nav-link'}
					aria-selected={String(upload)} tabIndex={upload ? 0 : -1} onClick={() => switchTab(true)}
					id={prefix + '-upload-tab'} aria-controls={prefix + '-upload'}>Upload</button>
			</div>
			{(busy || showResult) && <GalleryImportFeedback batch={batch} inline />}
			<div hidden={!upload} role="tabpanel" id={prefix + '-upload'} aria-labelledby={prefix + '-upload-tab'}>
				{upload && <>
					{!busy && !batch?.canStart.value && <p role="alert">{maps ? 'Map' : 'Photo'} imports are unavailable.</p>}
					<PickerUpload maps={maps} disabled={!batch?.canStart.value} onImport={importFiles} />
				</>}
			</div>
			<div hidden={upload} class="picker-library" role="tabpanel" id={prefix + '-library'} aria-labelledby={prefix + '-tab'}>
				<div class="picker-tools">
					<label>Search {maps ? 'maps' : 'photos'} <small>Coming soon</small>
						<input type="search" class="form-control" disabled />
					</label>
					{photoFilters({ maps, order, activeYear, years,
						changeOrder: event => { setLatest(null); setOrder(event.currentTarget.value); },
						changeYear: event => { setLatest(null); setYear(event.currentTarget.value); },
					})}
				</div>
				<div class="picker-grid" ref={grid} tabIndex={0} role="region" aria-label={maps ? 'Library maps' : 'Library photos'}>
					<PhotoLoadStatus maps={maps} state={state} retry={retry} />
					{state.status === 'ready' && !entries.length && <p>{maps ? 'No maps in your library yet.' : 'No photos in your library yet.'}</p>}
					{latest?.imported > 1 && !multiple && <p role="status">Choose one of the imported {maps ? 'maps' : 'photos'}.</p>}
					{Array.from(groups, ([value, photos], index) => (
						<section key={value} aria-labelledby={prefix + index}>
							<h3 id={prefix + index}>{value}</h3>
							<div class="photo-grid">{photos.map(({ record }) =>
								<Tile key={record.id} record={record} viewport={viewport}
									checked={selection.has(record.id)} pick={pick} />)}</div>
						</section>
					))}
					<button type="button" class="btn-link theme-primary" onClick={() => switchTab(true)}>{maps ? 'Upload a new map' : 'Upload a new photo'}</button>
				</div>
			</div>
		</>}
	</Dialog>;
}
