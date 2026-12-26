import { traceCamera } from '../dev/camera/recorder.js';
import { useEffect, useRef, useState } from 'preact/hooks';
import { operationGuard } from '../services/operationGuard.js';
import { registerSW } from 'virtual:pwa-register';

export function PwaUpdateNotice() {
	const updateServiceWorker = useRef(null);
	const [notice, setNotice] = useState('hidden');
	const { backupActive, updating } = operationGuard;
	const [error, setError] = useState('');

	useEffect(() => {
		let active = true;

		updateServiceWorker.current = registerSW({
			onNeedReload() {
				if (__DIAGNOSTICS__) traceCamera('reload-update');
				globalThis.location.reload();
			},
			onNeedRefresh() {
				if (active) {
					setError('');
					const defer = operationGuard.backupActive;
					setNotice(previous => defer && previous !== 'visible' ? 'deferred' : 'visible');
				}
			},
			onRegisterError(registrationError) {
				console.error('SOLACE Garden service worker registration failed.', registrationError);
			},
		});

		return () => {
			active = false;
			updateServiceWorker.current = null;
		};
	}, []);

	useEffect(() => {
		if (notice === 'deferred' && !backupActive) setNotice('visible');
	}, [notice, backupActive]);

	async function applyUpdate() {
		if (!updateServiceWorker.current) {
			return;
		}

		const release = operationGuard.beginUpdate();
		if (!release) return;
		setError('');

		try {
			await updateServiceWorker.current(true);
		} catch (updateError) {
			console.error('SOLACE Garden update activation failed.', updateError);
			release();
			setError('The update could not be applied. You can keep working and try again later.');
		}
	}

	if (notice !== 'visible') {
		return null;
	}

	return (
		<aside
			class="pwa-update-notice theme-primary"
			role="status"
			aria-live="polite"
			aria-atomic="true"
			aria-labelledby="pwa-update-title"
		>
			<div class="pwa-update-notice__message">
				<i class="bi bi-arrow-repeat" aria-hidden="true"></i>
				<div>
					<strong id="pwa-update-title">An update is ready</strong>
					<span>{backupActive
						? 'Wait for the current Backup & Restore operation to finish before updating.'
						: 'Apply it when you are ready to reload SOLACE Garden.'}</span>
					{error && <span class="pwa-update-notice__error">{error}</span>}
				</div>
			</div>
			<div class="pwa-update-notice__actions">
				<button
					class="btn-text pwa-update-notice__button"
					type="button"
					onClick={() => setNotice('hidden')}
					disabled={updating}
				>
					Later
				</button>
				<button
					class="btn-solid theme-primary pwa-update-notice__button"
					type="button"
					onClick={applyUpdate}
					disabled={updating || backupActive}
				>
					{updating ? 'Updating…' : 'Update now'}
				</button>
			</div>
		</aside>
	);
}
