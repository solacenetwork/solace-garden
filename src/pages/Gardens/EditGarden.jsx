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
		let garden;
		try {
			garden = await workspace.gardens.getById(id);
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
		return { status: 'ready', garden, references: { locations, types } };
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

function editFlags(fields, saved) {
	return {
		dirty: Object.keys(fields).some(key => key === 'typeIds'
			? fields.typeIds.join(',') !== saved.typeIds.join(',')
			: fields[key] !== saved[key]),
		subtitleDirty: fields.subtitle !== saved.subtitle,
		photoDirty: fields.thumbnailMediaId !== saved.thumbnailMediaId,
		hasPhoto: Boolean(fields.thumbnailMediaId),
	};
}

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
	const diagnostic = useRef({});
	useEffect(() => {
		traceCamera('editor-mount');
		return () => traceCamera('editor-unmount', diagnostic.current.flags);
	}, []);

	useEffect(() => {
		const previous = diagnostic.current;
		if (!fields || !previous.saved) return;
		const flags = editFlags(fields, previous.saved);
		if (flags.dirty !== previous.flags?.dirty || flags.subtitleDirty !== previous.flags?.subtitleDirty) {
			traceCamera('editor-dirty', flags);
		}
		if (previous.photo !== fields.thumbnailMediaId) traceCamera('editor-photo', flags);
		previous.flags = flags;
		previous.photo = fields.thumbnailMediaId;
	}, [fields]);

	useEffect(() => {
		const previous = diagnostic.current;
		traceCamera('editor-init', {
			...previous.flags, retry: attempt > 0, replacing: Boolean(previous.saved),
			workspaceChanged: Boolean(previous.workspace && previous.workspace !== workspace),
		});
		let active = true;
		setState({ status: 'loading' });
		void loadGardenEdit(workspace, id).then((result) => {
			if (!active) return traceCamera('editor-load-abandoned');
			setState(result);
			if (result.status === 'ready') {
				const saved = gardenEditFields(result.garden);
				traceCamera('editor-loaded', {
					...previous.flags, replacing: Boolean(previous.saved),
					hasPhoto: Boolean(saved.thumbnailMediaId), samePhoto: previous.photo === saved.thumbnailMediaId,
					readOnly: result.garden.isClosed || result.garden.status === 'archived',
				});
				diagnostic.current = { saved, workspace, photo: saved.thumbnailMediaId };
				setFields(saved);
			} else traceCamera('editor-load-failed');
		});
		setForceReadOnly(false);
		return () => { active = false; };
	}, [workspace, id, attempt]);

	function changeField(field, value) {
		setFields((current) => ({ ...current, [field]: value }));
		setErrors((current) => ({ ...current, [field]: undefined }));
		setMessage('');
	}

	async function save(event) {
		event?.preventDefault();
		if (processing || submitting.current || state.status !== 'ready' || readOnly) return;
		let input;
		try {
			input = validateGardenEdit(fields, state.references, workspace.gardens);
		} catch (error) {
			setErrors(error?.field ? { [error.field]: error.message } : {});
			setMessage(editError(error));
			return;
		}

		traceCamera('editor-save');
		submitting.current = true;
		setSaving(true);
		setErrors({});
		setMessage('');
		try {
			const updated = await workspace.gardens.update(id, input);
			if (!updated) {
				setMessage('This Garden is no longer available. Your entries have not been saved.');
				return;
			}
			traceCamera('editor-saved');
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

	if (state.status !== 'ready' || !fields) {
		return <GardenEditView state={state} onRetry={() => setAttempt((value) => value + 1)} />;
	}

	const readOnly = forceReadOnly || state.garden.isClosed || state.garden.status === 'archived';
	return <GardenEditView
		state={state}
		fields={fields}
		errors={errors}
		message={message}
		saving={saving}
		processing={processing}
		forceReadOnly={forceReadOnly}
		identity={
			<GardenVisualIdentity
				onProcessing={setProcessing}
				fields={fields}
				onChange={changeField}
				disabled={saving || readOnly}
				idPrefix="edit-garden"
				allowCustomIcon
			/>
		}
		onChange={changeField}
		onSubmit={save}
		onCancel={() => {
			traceCamera('editor-cancel');
			route(`/gardens/${id}`);
		}}
	/>;
}

export function EditGarden({ id }) {
	return <GardenEditRecord key={id} id={id} />;
}
