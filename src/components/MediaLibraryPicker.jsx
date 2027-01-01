import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useStorage } from '../context/StorageContext.jsx';
import { galleryView } from '../services/photoCollection.js';
import { Dialog } from './Dialog.jsx';
import { groupPhotos, photoFilters, PhotoLoadStatus, Tile, usePhotoLibrary } from './PhotoCollection.jsx';
import './MediaLibraryPicker.css';

const empty = [];

export function MediaLibraryPicker({
	open = false, multiple = false, initialMediaIds = empty, title = 'Choose photos',
	confirmLabel = 'Choose', onConfirm, onCancel,
}) {
	const { media } = useStorage();
	const { state, viewport, retry } = usePhotoLibrary(media, false, open);
	const [selection, setSelection] = useState(new Set());
	const [order, setOrder] = useState('capture');
	const [year, setYear] = useState('');
	const grid = useRef(null);
	const prefix = useId();
	const entries = state.items ?? empty;
	const active = useMemo(() => new Set(entries.map(({ record }) => record.id)), [entries]);
	const selected = [...selection].filter(id => active.has(id));
	const { items, years, activeYear } = useMemo(() => galleryView(entries, order, year), [entries, order, year]);
	const groups = useMemo(() => groupPhotos(items), [items]);

	// Snapshot caller values only on entry. Parent renders must not overwrite pending choices.
	useLayoutEffect(() => {
		if (!open) return;
		setSelection(new Set(multiple ? initialMediaIds : initialMediaIds.slice(0, 1)));
		setOrder('capture');
		setYear('');
	}, [open]);
	useEffect(() => {
		if (year !== activeYear) setYear(activeYear);
		if (grid.current) grid.current.scrollTop = 0;
	}, [order, activeYear]);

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
		<button type="button" class="btn-solid theme-primary" disabled={!selected.length}
			onClick={() => onConfirm(selected)}>{confirmLabel}</button>
	</>;

	return <Dialog open={open} title={title} className="media-picker dialog-xl md-down:dialog-fullscreen"
		onDismiss={onCancel} footer={footer}>
		{open && <>
			<div class="nav nav-tabs" role="tablist" aria-label="Photo source">
				<button type="button" role="tab" class="nav-link active" aria-selected="true"
					id={prefix + '-tab'} aria-controls={prefix + '-library'}>Media Library</button>
				<button type="button" role="tab" class="nav-link" aria-selected="false" disabled>Upload</button>
			</div>
			<div class="picker-library" role="tabpanel" id={prefix + '-library'} aria-labelledby={prefix + '-tab'}>
				<div class="picker-tools">
					<label>Search photos <small>Coming soon</small>
						<input type="search" class="form-control" disabled />
					</label>
					{photoFilters({ order, activeYear, years,
						changeOrder: event => setOrder(event.currentTarget.value),
						changeYear: event => setYear(event.currentTarget.value),
					})}
				</div>
				<div class="picker-grid" ref={grid} tabIndex={0} role="region" aria-label="Library photos">
					<PhotoLoadStatus state={state} retry={retry} />
					{state.status === 'ready' && !entries.length && <p>No photos in your library yet.</p>}
					{Array.from(groups, ([value, photos]) => (
						<section key={value} aria-labelledby={prefix + value}>
							<h3 id={prefix + value}>{value}</h3>
							<div class="photo-grid">{photos.map(({ record }) =>
								<Tile key={record.id} record={record} viewport={viewport}
									checked={selection.has(record.id)} pick={pick} />)}</div>
						</section>
					))}
				</div>
			</div>
		</>}
	</Dialog>;
}
