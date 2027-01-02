import { PhotoSelection, PhotoThumbnail } from './PhotoSelection.jsx';
import { GardenIdentityBadge } from './GardenIdentity.jsx';
import { useEffect, useRef, useState } from 'preact/hooks';
import {
	CURATED_GARDEN_ICONS,
	GARDEN_NUMBER_ICONS,
	GARDEN_COLOR_PALETTE,
	normalizeGardenColor,
	validateBootstrapIconName,
	validateGardenColor,
} from '../gardenIdentity.js';
import {
	readGardenIdentityAccordionPreference,
	writeGardenIdentityAccordionPreference,
} from '../services/gardenIdentityAccordionPreference.js';

const icons = [...CURATED_GARDEN_ICONS, ...GARDEN_NUMBER_ICONS];
const paletteValues = new Set(GARDEN_COLOR_PALETTE.map(({ value }) => value));

function GardenIconChoices({ selected, onSelect, disabled = false }) {
	return (
		<div class="garden-identity-options garden-identity-options--icons">
			{icons.map((name) => {
				const active = selected === name;
				return (
					<button
						class={`garden-identity-option garden-identity-option--icon${active ? ' garden-identity-option--selected' : ''}`}
						type="button"
						aria-pressed={active}
						aria-label={`Use ${name} icon`}
						disabled={disabled}
						onClick={() => onSelect(name)}
						key={name}
					>
						<i class={`bi bi-${name}`} aria-hidden="true"></i>
						{active && <i class="bi bi-check-circle-fill garden-identity-option__check" aria-hidden="true"></i>}
					</button>
				);
			})}
		</div>
	);
}

function GardenColorChoices({
	selected,
	onSelect,
	idPrefix,
	disabled = false,
}) {
	const normalizedSelected = normalizeGardenColor(selected);
	const [isCustom, setCustom] = useState(
		() => Boolean(normalizedSelected && !paletteValues.has(normalizedSelected)),
	);
	const pickerValue = normalizedSelected ?? '#287D46';
	const nativeInputChange = useRef(false);
	useEffect(() => {
		if (normalizedSelected === null) {
			setCustom((current) => current ? false : current);
		} else if (!paletteValues.has(normalizedSelected)) {
			setCustom((current) => current ? current : true);
		} else if (!nativeInputChange.current) {
			setCustom((current) => current ? false : current);
		}
		nativeInputChange.current = false;
	}, [normalizedSelected]);
	return (
		<div class="garden-identity-options garden-identity-options--colors">
			{GARDEN_COLOR_PALETTE.map(({ name, value }) => {
				const active = !isCustom && normalizedSelected === value;
				return (
					<button
						class={`garden-identity-option garden-identity-option--color${active ? ' garden-identity-option--selected' : ''}`}
						type="button"
						style={{ '--garden-swatch-color': value }}
						aria-pressed={active}
						aria-label={`${name}, ${value}`}
						disabled={disabled}
						onClick={() => {
							setCustom(false);
							onSelect(value);
						}}
						key={value}
					>
						<span class="garden-identity-option__swatch" aria-hidden="true"></span>
						<span>{name}</span>
						{active && <i class="bi bi-check-circle-fill garden-identity-option__check" aria-hidden="true"></i>}
					</button>
				);
			})}
			<button
				class={`garden-identity-custom${isCustom ? ' garden-identity-custom--selected' : ''}`}
				type="button"
				aria-pressed={isCustom}
				disabled={disabled}
				onClick={() => {
					setCustom(true);
				}}
			>
				<i class="bi bi-palette-fill" aria-hidden="true"></i> Custom
			</button>
			{isCustom && (
				<div class="form-field garden-identity-custom-field">
					<label class="form-label" for={`${idPrefix}-custom-ring-color`}>Custom Ring Color</label>
					<input
						id={`${idPrefix}-custom-ring-color`}
						class="form-control form-control-color"
						type="color"
						value={pickerValue}
						disabled={disabled}
						onInput={(event) => {
							nativeInputChange.current = true;
							onSelect(normalizeGardenColor(event.currentTarget.value));
						}}
					/>
				</div>
			)}
		</div>
	);
}

function readableIconLabel(name) {
	return name
		.replace(/-fill$/, '')
		.replace(/([a-z])([0-9])/g, '$1 $2')
		.replaceAll('-', ' ')
		.replace(/^./, (character) => character.toUpperCase());
}

export function GardenVisualIdentity({
	fields,
	errors = {},
	onChange,
	disabled = false,
	idPrefix,
	onProcessing,
	onBeforeOpen,
	allowCustomIcon = false,
}) {
	const [showCustomIcon, setShowCustomIcon] = useState(false);
	const [preference, setPreference] = useState(readGardenIdentityAccordionPreference);

	function toggle(section, open) {
		setPreference((current) => {
			if (current[section] === open) return current;
			const next = { ...current, [section]: open };
			writeGardenIdentityAccordionPreference(next);
			return next;
		});
	}

	const { name, error: iconError } = validateBootstrapIconName(fields.icon);
	const iconPreview = name
		? <><i class={`bi bi-${name}`} aria-hidden="true"></i> {readableIconLabel(name)}</>
		: iconError || 'Choose icon';
	const normalizedColor = validateGardenColor(fields.color).color;
	const paletteColor = GARDEN_COLOR_PALETTE.find(({ value }) => value === normalizedColor);
	const colorPreview = normalizedColor
		? <>
			<span
				class="garden-create__color-preview"
				style={{ '--garden-swatch-color': normalizedColor }}
				aria-label={paletteColor ? paletteColor.name : 'Custom color'}
				title={paletteColor ? paletteColor.name : 'Custom color'}
			></span>
			{paletteColor ? paletteColor.name : 'Custom color'}
		</>
		: 'Choose color';

	return (
		<section class="garden-create__identity garden-fields__wide" aria-labelledby={`${idPrefix}-visual-identity`}>
			<div class="garden-identity-preview">
				<GardenIdentityBadge icon={name} color={normalizedColor} />
				<h2 id={`${idPrefix}-visual-identity`}>Visual Identity <span>(optional)</span></h2>
			</div>
			<div class="accordion accordion-gap">
				<details class="accordion-item" open={preference.icon} onToggle={(event) => toggle('icon', event.currentTarget.open)}>
					<summary class="accordion-header">
						<span class="garden-create__accordion-title">Icon</span>
						<span class="garden-create__accordion-preview">{iconPreview}</span>
						<i class="accordion-icon bi bi-chevron-down" aria-hidden="true"></i>
					</summary>
					<div class="accordion-body">
						<GardenIconChoices
							selected={name}
							disabled={disabled}
							onSelect={(value) => {
								setShowCustomIcon(false);
								onChange('icon', value);
							}}
						/>
						{allowCustomIcon && (
							<button
								class="garden-identity-custom"
								type="button"
								aria-expanded={showCustomIcon}
								disabled={disabled}
								onClick={() => setShowCustomIcon(!showCustomIcon)}
							>Custom Icon</button>
						)}
						{allowCustomIcon && showCustomIcon && (
							<div class="form-field garden-identity-custom-field">
								<label class="form-label" for={`${idPrefix}-custom-icon`}>Bootstrap Icon name</label>
								<input
									id={`${idPrefix}-custom-icon`}
									class={`form-control${iconError ? ' is-invalid' : ''}`}
									type="text"
									autoComplete="off"
									value={fields.icon ?? ''}
									disabled={disabled}
									aria-invalid={iconError ? 'true' : undefined}
									aria-describedby={iconError ? `${idPrefix}-custom-error` : undefined}
									onInput={(event) => onChange('icon', event.currentTarget.value)}
									onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault(); }}
								/>
								{iconError && <div class="invalid-feedback" id={`${idPrefix}-custom-error`}>{iconError}</div>}
							</div>
						)}
						<button
							id={`${idPrefix}-icon`}
							class="btn-text garden-create__clear-identity"
							type="button"
							disabled={disabled || fields.icon === null}
							aria-describedby={errors.icon ? `${idPrefix}-icon-error` : undefined}
							onClick={() => {
								setShowCustomIcon(false);
								onChange('icon', null);
							}}
						>Reset Icon</button>
						{errors.icon && <p id={`${idPrefix}-icon-error`} class="garden-create__field-error" role="alert">{errors.icon}</p>}
					</div>
				</details>
				<details class="accordion-item" open={preference.color} onToggle={(event) => toggle('color', event.currentTarget.open)}>
					<summary class="accordion-header">
						<span class="garden-create__accordion-title">Ring Color</span>
						<span class="garden-create__accordion-preview">{colorPreview}</span>
						<i class="accordion-icon bi bi-chevron-down" aria-hidden="true"></i>
					</summary>
					<div class="accordion-body">
						<GardenColorChoices
							selected={fields.color}
							disabled={disabled}
							onSelect={(value) => onChange('color', value)}
							idPrefix={idPrefix}
						/>
						<button
							id={`${idPrefix}-color`}
							class="btn-text garden-create__clear-identity"
							type="button"
							disabled={disabled || fields.color === null}
							aria-describedby={errors.color ? `${idPrefix}-color-error` : undefined}
							onClick={() => onChange('color', null)}
						>Reset Color</button>
						{errors.color && <p id={`${idPrefix}-color-error`} class="garden-create__field-error" role="alert">{errors.color}</p>}
					</div>
				</details>
				<details class="accordion-item" open={preference.image} onToggle={(event) => toggle('image', event.currentTarget.open)}>
					<summary class="accordion-header">
						<span class="garden-create__accordion-title">Cover Photo</span>
						<span class="garden-create__accordion-preview garden-cover-summary">
							{fields.thumbnailMediaId ? 'Photo selected' : 'Choose photo'}
						</span>
						<i class="accordion-icon bi bi-chevron-down" aria-hidden="true"></i>
					</summary>
					<div class="accordion-body">
						<div class={fields.thumbnailMediaId ? 'garden-cover-layout' : undefined}>
							<PhotoSelection id={`${idPrefix}-image`} mediaId={fields.thumbnailMediaId} disabled={disabled}
								onBeforeOpen={onBeforeOpen} onProcessing={onProcessing} onSelect={(id) => onChange('thumbnailMediaId', id)} />
							{fields.thumbnailMediaId && (
								<div class="garden-cover-preview">
									<PhotoThumbnail mediaId={fields.thumbnailMediaId} {...(__DIAGNOSTICS__ && { diagnose: true })}
										alt="Selected photo" className="garden-image-preview" />
								</div>
							)}
						</div>
					</div>
				</details>
			</div>
		</section>
	);
}
