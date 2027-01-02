import { ChangeMediaKind } from './ChangeMediaKind.jsx';
import { formatStorage } from '../utils/formatStorage.js';
import { operations } from '../services/operations.js';
import { AppDrawer } from './AppDrawer.jsx';
import './OperationFeedback.css';

const reasons = {
	duplicate: 'Verified duplicate.',
	'unsupported-format': 'Unsupported file format.',
	'animated-image': 'Animated images are unsupported.',
	'source-too-large': 'Image exceeds the size limit.',
	'invalid-filename': 'Missing filename.',
	'read-failed': 'Could not read the file.',
	'decode-failed': 'Could not open the image.',
	'display-draw-failed': 'Could not draw the photo.',
	'display-encode-failed': 'Could not encode the photo.',
	'thumbnail-draw-failed': 'Could not draw the thumbnail.',
	'thumbnail-encode-failed': 'Could not encode the thumbnail.',
	'hash-failed': 'Could not calculate the photo fingerprint.',
	'photo-limit': 'Photo storage limit reached.',
	'protected-space': 'Too little space remains to protect Garden data.',
	quota: 'Device storage is full.',
	busy: 'Photo storage is busy. Try again later.',
	'partial-write': 'Photo files were retained, but the Garden record could not be saved.',
	'storage-unavailable': 'Photo storage could not be read or written.',
};

function ImportSummary({ summary, maps }) {
	const { selected, imported, duplicate, unsupported, failed, unprocessed, bytesAdded, stopReason, warning, items } = summary;
	return (
		<div class="operation-summary">
			{reasons[stopReason] && <p>{reasons[stopReason]}</p>}
			<dl>
				<dt>Selected</dt><dd>{selected}</dd>
				<dt>Imported</dt><dd>{imported}</dd>
				<dt>Duplicates skipped</dt><dd>{duplicate}</dd>
				<dt>Unsupported</dt><dd>{unsupported}</dd>
				<dt>Failed</dt><dd>{failed}</dd>
				<dt>Unprocessed</dt><dd>{unprocessed}</dd>
				<dt>Storage added</dt><dd>{formatStorage(bytesAdded)}</dd>
			</dl>
			{warning && <p>At least 80% of the photo storage limit is in use.</p>}
			{stopReason && <p>Completed imports remain saved. You can reselect the files. Verified duplicates will be skipped.</p>}
			{duplicate + unsupported + failed > 0 && <>
				<h3>{maps ? 'Skipped or failed maps' : 'Skipped or failed photos'}</h3>
				<ul>{items.map((item, index) => item.status !== 'imported' && (
					<li key={index}><bdi>{item.name || 'Unnamed photo'}</bdi> — {item.reason === 'cross-kind-duplicate'
						? <>Already in your library as a {item.existingKind === 'map' ? 'Garden Map' : 'Photo'}. Nothing was imported.
							<ChangeMediaKind key={item.existingId} id={item.existingId} maps={item.existingKind === 'map'} /></>
						: <>{reasons[item.reason] ?? 'Photo processing failed.'} {reasons[item.cause]}</>}</li>
				))}</ul>
			</>}
		</div>
	);
}

function Progress({ maps, label, operation, selected }) {
	return (
		<div class="operation-progress">
			<strong role="status">{label}</strong>
			<progress aria-label={maps ? 'Maps processed' : 'Photos processed'} max={selected} value={operation?.completed ?? 0} />
			<button type="button" class="btn-outline" disabled={!operation?.cancellable}
				onClick={() => operations.requestCancellation(operation.id)}>Cancel import</button>
		</div>
	);
}

function dismissAndFocus(dismiss, target) {
	dismiss();
	requestAnimationFrame(() => (document.getElementById(target) ?? document.querySelector('.garden-brand'))?.focus({ preventScroll: true }));
}

export function GalleryImportFeedback({ batch, compact = false, inline = false }) {
	const entry = batch.current.value;
	// Keep import progress visible and preserve either result until separately dismissed.
	const result = !inline && batch.association?.value;
	if (result && (!entry || entry.summary || entry.interrupted)) {
		const { photos, gardens, added, skipped } = result;
		return <OperationFeedback compact={compact} title="Add to Gardens" label="Add to Gardens finished"
			counts={`${added} new associations`} dismiss={() => dismissAndFocus(batch.dismissAssociation, 'add-to-gardens')}>
			<div class="operation-summary">
				{!added && <p>All selected {result.maps ? 'maps' : 'photographs'} are already associated with every selected Garden.</p>}
				<dl>
					<dt>{result.maps ? 'Maps selected' : 'Photos selected'}</dt><dd>{photos}</dd>
					<dt>Gardens selected</dt><dd>{gardens}</dd>
					<dt>New associations</dt><dd>{added}</dd>
					<dt>Existing associations skipped</dt><dd>{skipped}</dd>
				</dl>
			</div>
		</OperationFeedback>;
	}
	if (!entry) return compact || inline ? null : <div class="info-box-idle">SOLACE<br />Garden</div>;

	const { summary, interrupted, operation, selected } = entry;
	const finished = summary || interrupted;
	const outcome = interrupted ? 'Import interrupted' : summary?.stopReason === 'cancelled' ? 'Import cancelled'
		: summary?.stopReason ? 'Import stopped' : 'Import finished';
	const phase = operation?.status === 'cancelling' ? 'Cancelling' : 'Importing';
	const label = finished ? outcome : `${phase} ${operation?.completed ?? 0} of ${selected}`;
	const progress = <Progress maps={entry.maps} label={label} operation={operation} selected={selected} />;
	if (inline) {
		if (!finished) return progress;
		if (interrupted) return <p role="alert">Import interrupted. Completed imports remain saved.</p>;
		return <details class="picker-results" open={!summary.imported && !summary.duplicate}>
			<summary><span role="status">{outcome} · {summary.imported} of {summary.selected} imported</span> · Details</summary>
			<ImportSummary maps={entry.maps} summary={summary} />
		</details>;
	}
	const dismiss = () => dismissAndFocus(batch.dismiss, 'import-photos');

	return (
		<OperationFeedback compact={compact} title={entry.maps ? 'Garden Map import' : 'Photo import'} label={label} progress={progress}
			dismiss={finished ? dismiss : null}
			counts={summary && `${summary.imported} of ${summary.selected} imported`}>
			{summary ? <ImportSummary maps={entry.maps} summary={summary} /> : <p>Results are unavailable. Completed imports remain saved.</p>}
		</OperationFeedback>
	);
}

function OperationFeedback({ compact, title, label, progress, dismiss, counts, children }) {
	const finished = Boolean(dismiss);
	return (
		<div class={compact ? 'info-bar' : 'info-box'}>
			{!compact && !finished ? progress : <>
				{!compact && <strong role="status">{label}{counts && ` · ${counts}`}</strong>}
				<AppDrawer id="operation-details" title={title}
					renderFooterActions={finished ? ({ close }) => (
						<button type="button" class="btn-solid theme-primary" onClick={() => close(dismiss)}>Dismiss</button>
					) : undefined}
					renderTrigger={props => compact ? (
						<button {...props} class="info-bar-trigger">
							<span aria-live="polite">{label}</span>
							<span>{finished ? 'View Details' : 'Details'} <i class="bi bi-chevron-down" aria-hidden="true" /></span>
						</button>
					) : <button {...props} class="btn-outline">View Details</button>}
				>
					{finished ? <>
						<h2 role="status">{label}</h2>
						{children}
					</> : progress}
				</AppDrawer>
				{!compact && <button type="button" class="btn-text" onClick={dismiss}>Dismiss</button>}
			</>}
		</div>
	);
}
