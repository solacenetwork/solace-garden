import { createGardenEditSession, gardenEditRecovery } from '../../services/gardenEdits.js';
import { traceCamera } from '../../dev/camera/recorder.js';
import { useLocation } from 'preact-iso';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { GardenFields } from '../../components/GardenFields.jsx';
import { GardenVisualIdentity } from '../../components/GardenVisualIdentity.jsx';
import { validateBootstrapIconName, validateGardenColor } from '../../gardenIdentity.js';
import { PageHeader } from '../../components/PageHeader.jsx';
import { useStorage } from '../../context/StorageContext.jsx';
import { createGardensService } from '../../services/gardens.js';
import { createGardenTypesService } from '../../services/gardenTypes.js';
import { createLocationsService } from '../../services/locations.js';
import { StorageError, ValidationError } from '../../storage/errors.js';

export function gardenEditFields(garden) {
	return {
		name: garden.name,
		icon: garden.icon,
		color: garden.color,
		thumbnailMediaId: garden.thumbnailMediaId,
		subtitle: garden.subtitle ?? '',
		description: garden.description ?? '',
		locationId: garden.locationId,
		typeIds: [...garden.typeIds],
		startDate: garden.startDate ?? '',
		endDate: garden.endDate ?? '',
		notes: garden.notes ?? '',
	};
}

export function gardenEditInput(fields) {
	return {
		name: fields.name,
		icon: fields.icon,
		color: fields.color,
		thumbnailMediaId: fields.thumbnailMediaId,
		subtitle: fields.subtitle,
		description: fields.description,
		locationId: fields.locationId,
		typeIds: [...fields.typeIds],
		startDate: fields.startDate || null,
		endDate: fields.endDate || null,
		notes: fields.notes,
	};
}

export function validateGardenEdit(fields, references, gardens) {
	const input = gardenEditInput(fields);
	gardens.validate(input);
	if (!references.locations.some(({ id }) => id === input.locationId)) {
		throw new ValidationError('LOCATION_NOT_FOUND', 'Select an available Location.', { field: 'locationId' });
	}
	const availableTypeIds = new Set(references.types.map(({ id }) => id));
	if (input.typeIds.some((id) => !availableTypeIds.has(id))) {
		throw new ValidationError('UNKNOWN_GARDEN_TYPE', 'Remove unavailable Garden Types before saving.', { field: 'typeIds' });
	}
	return input;
}

export async function loadGardenEdit(workspace, id) {
	try {
		let garden, draft;
		try {
			({ garden, draft } = await workspace.gardens.getEditSnapshot(id));
		} catch (error) {
			if (error instanceof ValidationError && error.code === 'INVALID_RECORD_ID') {
				return { status: 'not-found' };
			}
			throw error;
		}
		if (!garden) return { status: 'not-found' };
		const [locations, types] = await Promise.all([
			workspace.locations.list(), workspace.types.list(),
		]);
		return { status: 'ready', garden, draft, recovery: gardenEditRecovery(garden, draft), references: { locations, types } };
	} catch {
		return { status: 'error' };
	}
}

function editError(error) {
	if (error instanceof ValidationError) return error.message;
	if (error instanceof StorageError) {
		return 'Changes could not be saved. Your entries are still here. Please try again.';
	}
	return 'Something unexpected prevented these changes from being saved. Please try again.';
}

export function GardenEditView({
	state,
	fields,
	errors = {},
	message = '',
	saving = false,
	processing = false,
	onChange = () => {},
	onSubmit = () => {},
	onCancel = () => {},
	onRetry = () => {},
	forceReadOnly = false,
	identity = null,
	draftStatus = '',
	onDiscard = () => {},
}) {
	if (state.status === 'loading') {
		return <section class="container gardens-page"><p class="gardens-state" role="status">Loading Garden editor…</p></section>;
	}
	if (state.status === 'error') {
		return <section class="container gardens-page"><div class="gardens-state" role="alert"><h1>Garden editor could not be loaded</h1><p>Garden data could not be loaded. Please try again.</p><div class="garden-edit__state-actions"><button class="btn-outline" type="button" onClick={onRetry}>Retry</button><a class="btn-text" href="/gardens">All Gardens</a></div></div></section>;
	}
	if (state.status === 'not-found') {
		return <section class="container gardens-page"><div class="gardens-state"><h1>Garden not found</h1><p>This Garden link is invalid or the record is no longer available.</p><a class="btn-outline" href="/gardens">All Gardens</a></div></section>;
	}

	if (state.recovery === 'conflict') {
		return <section class="container gardens-page">
			<h1>Unfinished edits found</h1>
			<p role="alert">This Garden changed since these edits began. They were kept separate from the saved Garden.</p>
			{message && <p role="alert">{message}</p>}
			<button type="button" class="btn-outline theme-danger" disabled={saving} onClick={onDiscard}>Discard unfinished edits</button>
			<a class="btn-text" href={`/gardens/${state.garden.id}`}>Back to Garden</a>
		</section>;
	}

	const readOnly = forceReadOnly || state.garden.isClosed || state.garden.status === 'archived';
	const validIdentity = validateBootstrapIconName(fields.icon).isValid && validateGardenColor(fields.color).isValid;
	const readOnlyReason = forceReadOnly
		? 'became read-only before these changes could be saved'
		: state.garden.isClosed ? 'is locked' : 'is archived';
	return (
		<section class="workspace-page gardens-page garden-edit" aria-labelledby="garden-edit-title">
			<PageHeader
				eyebrow="Garden details"
				title={`Edit ${state.garden.name}`}
				titleId="garden-edit-title"
				description={readOnly ? 'Garden details are shown here for reference.' : undefined}
			/>
			<div class="page-content">
			{state.recovery === 'recovered' && !readOnly && draftStatus !== 'all-saved' &&
				<div class="alert theme-info" role="status">We recovered unfinished edits. Choose Save Changes to apply them or Cancel to discard them.</div>}
			{draftStatus === 'saving' && <p role="status">Saving draft…</p>}
			{draftStatus === 'draft-saved' && <p role="status">Draft saved locally</p>}
			{draftStatus === 'error' && <p role="alert">Draft could not be saved. Keep this page open to protect your entries.</p>}
			{readOnly && <div class="garden-edit__notice" role="status"><i class="bi bi-lock" aria-hidden="true"></i><span>This Garden is read-only because it {readOnlyReason}. It must be unlocked in a later lifecycle workflow before it can be edited.</span></div>}
			{message && <div class="garden-create__error" role="alert"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i><span>{message}</span></div>}
			<form class="garden-full-create__form" noValidate onSubmit={readOnly ? (event) => event.preventDefault() : onSubmit}>
				<GardenFields
					identity={identity}
					fields={fields}
					errors={errors}
					locations={state.references.locations}
					types={state.references.types}
					onChange={onChange}
					disabled={saving || readOnly}
					includeNotes
					idPrefix="edit-garden"
				/>
				<div class="garden-full-create__actions garden-edit__actions">
					<button class="btn-outline" type="button" disabled={saving} onClick={onCancel}>Cancel</button>
					{!readOnly && <button class="btn-solid theme-primary" type="submit" disabled={saving || processing || !validIdentity}><i class="bi bi-check2" aria-hidden="true"></i>{saving ? 'Saving…' : 'Save Changes'}</button>}
				</div>
			</form>
			</div>
		</section>
	);
}

function isDirty(fields, saved) {
	return Object.keys(fields).some(key => key === 'typeIds'
		? fields.typeIds.join(',') !== saved.typeIds.join(',')
		: fields[key] !== saved[key]);
}

const draftEvents = {
	saving: 'draft-saving', 'all-saved': 'draft-cleared', 'draft-saved': 'draft-saved', error: 'draft-error',
};

function GardenEditRecord({ id }) {
	const { repositories } = useStorage();
	const { route } = useLocation();
	const workspace = useMemo(() => ({
		gardens: createGardensService(repositories.gardens),
		locations: createLocationsService(repositories.locations),
		types: createGardenTypesService(repositories.gardenTypes),
	}), [repositories]);
	const [attempt, setAttempt] = useState(0);
	const [state, setState] = useState({ status: 'loading' });
	const [fields, setFields] = useState(null);
	const [errors, setErrors] = useState({});
	const [message, setMessage] = useState('');
	const [processing, setProcessing] = useState(false);
	const [saving, setSaving] = useState(false);
	const [forceReadOnly, setForceReadOnly] = useState(false);
	const submitting = useRef(false);
	const session = useRef(null);
	const latest = useRef(null);
	const [draftStatus, setDraftStatus] = useState('');
	const baseline = useRef(null);
	const diagnostic = __DIAGNOSTICS__ ? useRef({}) : null;
	// The build flag is constant for the lifetime of the application.
	if (__DIAGNOSTICS__) {
		useEffect(() => {
			traceCamera('editor-mount');
			return () => traceCamera('editor-unmount', diagnostic.current.flags);
		}, []);

		useEffect(() => {
			const previous = diagnostic.current;
			if (!fields || !previous.saved) return;
			const flags = {
				dirty: isDirty(fields, previous.saved),
				subtitleDirty: fields.subtitle !== previous.saved.subtitle,
				photoDirty: fields.thumbnailMediaId !== previous.saved.thumbnailMediaId,
				hasPhoto: Boolean(fields.thumbnailMediaId),
			};
			if (flags.dirty !== previous.flags?.dirty || flags.subtitleDirty !== previous.flags?.subtitleDirty) {
				traceCamera('editor-dirty', flags);
			}
			if (previous.photo !== fields.thumbnailMediaId) traceCamera('editor-photo', flags);
			previous.flags = flags;
			previous.photo = fields.thumbnailMediaId;
		}, [fields]);
	}

	useEffect(() => {
		const previous = diagnostic?.current;
		if (__DIAGNOSTICS__) traceCamera('editor-init', {
			...previous.flags, retry: attempt > 0, replacing: Boolean(previous.saved),
			workspaceChanged: Boolean(previous.workspace && previous.workspace !== workspace),
		});
		let active = true;
		function checkpoint() { void session.current?.checkpoint(); }
		function visibility() { if (document.hidden) checkpoint(); }
		document.addEventListener('visibilitychange', visibility);
		document.addEventListener('freeze', checkpoint);
		window.addEventListener('pagehide', checkpoint);
		setDraftStatus('');
		setState({ status: 'loading' });
		void loadGardenEdit(workspace, id).then((result) => {
			if (!active) return __DIAGNOSTICS__ ? traceCamera('editor-load-abandoned') : undefined;
			setState(result);
			if (result.status === 'ready') {
				const saved = gardenEditFields(result.garden);
				if (__DIAGNOSTICS__) traceCamera('editor-loaded', {
					...previous.flags, replacing: Boolean(previous.saved),
					hasPhoto: Boolean(saved.thumbnailMediaId), samePhoto: previous.photo === saved.thumbnailMediaId,
					readOnly: result.garden.isClosed || result.garden.status === 'archived',
				});
				baseline.current = saved;
				if (__DIAGNOSTICS__) diagnostic.current = { saved, workspace, photo: saved.thumbnailMediaId };
				if (__DIAGNOSTICS__) traceCamera('draft-' + result.recovery);
				session.current = createGardenEditSession({
					repository: repositories.gardens, garden: result.garden, initialDraft: result.draft,
					onStatus(status, error) {
						if (__DIAGNOSTICS__) traceCamera(draftEvents[status]);
						if (!active) return;
						setDraftStatus(status);
						if (status === 'all-saved') setState(current => ({ ...current, recovery: 'none', draft: null }));
						if (error instanceof ValidationError) setMessage(error.message);
						if (error?.code === 'GARDEN_READ_ONLY') setForceReadOnly(true);
					},
				});
				latest.current = result.recovery === 'recovered' ? result.draft.fields : saved;
				setFields(latest.current);
			} else {
				if (__DIAGNOSTICS__) traceCamera('editor-load-failed');
				if (__DIAGNOSTICS__ && result.status === 'error') traceCamera('draft-load-failed');
			}
		});
		setForceReadOnly(false);
		return () => {
			active = false;
			document.removeEventListener('visibilitychange', visibility);
			document.removeEventListener('freeze', checkpoint);
			window.removeEventListener('pagehide', checkpoint);
			checkpoint();
			session.current = null;
		};
	}, [workspace, id, attempt]);

	function changeField(field, value) {
		if (submitting.current || readOnly || !session.current) return;
		const next = { ...latest.current, [field]: value };
		latest.current = next;
		setFields(next);
		session.current.change(next, isDirty(next, baseline.current), field === 'thumbnailMediaId');
		setErrors((current) => ({ ...current, [field]: undefined }));
		setMessage('');
	}

	async function save(event) {
		event?.preventDefault();
		if (processing || submitting.current || state.status !== 'ready' || readOnly) return;
		let input;
		try {
			input = validateGardenEdit(latest.current, state.references, workspace.gardens);
		} catch (error) {
			setErrors(error?.field ? { [error.field]: error.message } : {});
			setMessage(editError(error));
			return;
		}

		if (__DIAGNOSTICS__) traceCamera('editor-save');
		submitting.current = true;
		setSaving(true);
		setErrors({});
		setMessage('');
		try {
			const edit = await session.current.prepareSave();
			const updated = await workspace.gardens.update(id, input, edit);
			if (!updated) {
				setMessage('This Garden is no longer available. Your entries have not been saved.');
				return;
			}
			if (__DIAGNOSTICS__) traceCamera('editor-saved');
			if (__DIAGNOSTICS__ && edit.draft) traceCamera('draft-cleared');
			route(`/gardens/${id}`, true);
		} catch (error) {
			setErrors(error?.field ? { [error.field]: error.message } : {});
			setMessage(error?.code === 'GARDEN_READ_ONLY'
				? 'This Garden became read-only before the save completed. Your entries have not been saved.'
				: editError(error));
			if (error?.code === 'GARDEN_READ_ONLY') {
				setForceReadOnly(true);
			}
		} finally {
			submitting.current = false;
			setSaving(false);
		}
	}

	async function cancel() {
		if (submitting.current) return;
		if (__DIAGNOSTICS__) traceCamera('editor-cancel');
		submitting.current = true;
		setSaving(true);
		try {
			if (!readOnly) {
				await session.current.discard();
				if (__DIAGNOSTICS__) traceCamera('draft-discarded');
			}
			route(`/gardens/${id}`);
		} catch (error) {
			if (__DIAGNOSTICS__) traceCamera('draft-error');
			setMessage(error instanceof ValidationError ? error.message : 'Could not discard unfinished edits. Please try again.');
		} finally {
			submitting.current = false;
			setSaving(false);
		}
	}

	if (state.status !== 'ready' || !fields) {
		return <GardenEditView state={state} onRetry={() => setAttempt((value) => value + 1)} />;
	}

	const readOnly = forceReadOnly || state.garden.isClosed || state.garden.status === 'archived';
	return <GardenEditView
		state={state}
		draftStatus={draftStatus}
		onDiscard={cancel}
		fields={fields}
		errors={errors}
		message={message}
		saving={saving}
		processing={processing}
		forceReadOnly={forceReadOnly}
		identity={
			<GardenVisualIdentity
				onProcessing={setProcessing}
				onBeforeOpen={() => {
					if (__DIAGNOSTICS__) traceCamera('draft-checkpoint');
					void session.current.checkpoint();
				}}
				fields={fields}
				onChange={changeField}
				disabled={saving || readOnly}
				idPrefix="edit-garden"
				allowCustomIcon
			/>
		}
		onChange={changeField}
		onSubmit={save}
		onCancel={cancel}
	/>;
}

export function EditGarden({ id }) {
	return <GardenEditRecord key={id} id={id} />;
}
