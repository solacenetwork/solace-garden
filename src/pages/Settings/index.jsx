import { FlashMessage } from '../../components/FlashMessage.jsx';
import { useLocation } from 'preact-iso';
import { PageHeader } from '../../components/PageHeader.jsx';
import { useInterfaceMode } from '../../context/InterfaceModeContext.jsx';
import { getBackupHref, getLocationsHref, getSettingsReturnPath } from '../../routes.js';
import './style.css';

const modeOptions = [
	{
		value: 'auto',
		label: 'Automatic',
		description: 'Automatically adapt the interface to your screen size.',
	},
	{
		value: 'simple',
		label: 'Simple Mode',
		description: 'A simplified, card-based navigation experience.',
	},
	{
		value: 'standard',
		label: 'Standard Mode',
		description: 'Full workspace navigation adapted to your screen size.',
	},
];

export function Settings() {
	const { query } = useLocation();
	const returnPath = getSettingsReturnPath(query.ref);
	const {
		preference,
		effectiveMode,
		storageAvailable,
		setPreference,
	} = useInterfaceMode();

	return (
		<section class="workspace-page settings-page" aria-labelledby="settings-title">
			<PageHeader
				eyebrow="Application preferences"
				title="Settings"
				titleId="settings-title"
				description="Manage your SOLACE Garden preferences and data."
				actions={<a class="settings-close" href={returnPath} aria-label="Close" title="Close"><i class="bi bi-x-lg" aria-hidden="true"></i><span class="d-none sm:d-inline">Close</span></a>}
			/>
			<div class="page-content settings-content">
				<FlashMessage />

			<fieldset class="settings-card" aria-describedby="interface-mode-help">
				<legend>Interface mode</legend>
				<p id="interface-mode-help" class="settings-card__help">
					Automatic chooses Simple Mode on smaller screens and Standard Mode on
					larger screens.
				</p>

				<div class="settings-mode-options">
					{modeOptions.map((option) => (
						<div class="form-field form-field-card settings-mode-option" key={option.value}>
							<input
								class="radio radio-lg"
								type="radio"
								name="interface-mode"
								id={`interface-mode-${option.value}`}
								value={option.value}
								checked={preference === option.value}
								onChange={(event) => setPreference(event.currentTarget.value)}
							/>
							<label for={`interface-mode-${option.value}`}>
								<span class="settings-mode-option__label">{option.label}</span>
								<span class="settings-mode-option__description">{option.description}</span>
							</label>
						</div>
					))}
				</div>

				<p class="settings-mode-status" aria-live="polite">
					<span>Currently showing </span>
					<strong>{effectiveMode === 'simple' ? 'Simple Mode' : 'Standard Mode'}</strong>
					{preference === 'auto' && (
						<span> based on your screen size.</span>
					)}
				</p>

				{!storageAvailable && (
					<p class="settings-storage-warning" role="status">
						<i class="bi bi-exclamation-triangle" aria-hidden="true"></i>
						Your choice is active for this visit, but this browser did not allow it
						to be saved.
					</p>
				)}
			</fieldset>

			<section class="settings-card settings-locations" aria-labelledby="settings-locations-title">
				<div>
					<h2 id="settings-locations-title">Geographic Locations</h2>
					<p class="settings-card__help">
						Manage growing sites and their optional USDA Hardiness Zones.
					</p>
				</div>
				<a class="btn-outline" href={getLocationsHref('settings', query.ref)}>
					<i class="bi bi-geo-alt" aria-hidden="true"></i>
					Manage Locations
				</a>
			</section>

			<section class="settings-card settings-locations" aria-labelledby="settings-backup-title">
				<div>
					<h2 id="settings-backup-title">Backup &amp; Restore</h2>
					<p class="settings-card__help">Save a copy of your Garden data or check a backup file.</p>
				</div>
				<a class="btn-outline" href={getBackupHref(query.ref)}>
					<i class="bi bi-arrow-down-up" aria-hidden="true"></i>
					Manage Backups
				</a>
			</section>
			</div>
		</section>
	);
}
