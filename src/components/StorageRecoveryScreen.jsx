import { traceCamera } from '../dev/camera/recorder.js';
import { useEffect, useRef, useState } from 'preact/hooks';
import { GardenBrand } from './GardenBrand.jsx';
import { RecoveryDiagnostics } from './RecoveryDiagnostics.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { Alert } from './Alert.jsx';
import { operationGuard } from '../services/operationGuard.js';
import { invalidReason, Preview } from '../pages/Backup/Preview.jsx';
import { backupProgress, quotaDecision, requestDecision, storageWarning, verifiedChecks } from '../pages/Backup/restoreControls.jsx';
import '../pages/Backup/style.css';

const progress = {
	validate: 'Checking your backup…',
	estimate: 'Checking available space…',
	'storage-check': 'Checking browser storage…',
	reset: 'Resetting Garden…',
	write: 'Preparing your backup for restoration…',
	verify: 'Checking the restored copy…',
	activate: 'Activating your restored data…',
	restart: 'Restarting Garden…',
};

function storageUnavailable(error) {
	if (error.code === 'EXCLUSIVE_ACCESS_REQUIRED') return false;
	const diagnostics = error.diagnostics;
	return error.storageCode === 'INSUFFICIENT_STORAGE' || error.code === 'INSUFFICIENT_STORAGE' ||
		diagnostics?.stage === 'storage-verification' || diagnostics?.indexedDBAvailable === false ||
		diagnostics?.exceptions?.some(({ name }) =>
			['SecurityError', 'NotAllowedError', 'MissingAPIError', 'QuotaExceededError'].includes(name));
}

function failureMessage(error) {
	if (error.code === 'RESTART_FAILED') return 'Garden needs to restart to check the restored data. Choose Retry or reopen Garden.';
	if (error.phase === 'after-reset' && error.code === 'STAGING_QUOTA') {
		return 'Garden was reset, but there was not enough space to restore. Free some space, then choose Retry. Restore your backup through Settings → Backup & Restore.';
	}
	if (error.phase === 'after-reset') {
		return 'Garden was reset, but restoration did not finish. Retry to reopen Garden. You can try the backup again in Settings → Backup & Restore.';
	}
	if (error.restartRequired || error.phase === 'during-reset') {
		return 'Garden may have started resetting. Retry to finish setup or check which recovery options are available.';
	}
	if (error.code === 'EXCLUSIVE_ACCESS_REQUIRED') return 'Close other Garden tabs, windows and installed app instances, then retry.';
	if (error.code === 'RECOVERY_CHANGED') return 'Garden’s storage has changed. Retry to check it again.';
	if (error.code === 'INVALID_BACKUP') return invalidReason(error.report.errors[0]);
	return 'Garden could not complete recovery. Check browser storage and retry.';
}

export function StorageRecoveryScreen({ recovery, onReady }) {
	const { error } = recovery;
	const active = useRef(null);
	const input = useRef(null);
	const quotaCancel = useRef(null);
	const retry = useRef(null);
	const mounted = useRef(true);
	const [phase, setPhase] = useState('');
	const [decision, setDecision] = useState(null);
	const [acknowledged, setAcknowledged] = useState(false);
	const [failure, setFailure] = useState(null);
	const [filename, setFilename] = useState('');
	const blocked = operationGuard.backupActive || operationGuard.updating;
	const unavailable = storageUnavailable(failure ?? error);
	const retryOnly = unavailable || failure?.restartRequired || failure?.code === 'RECOVERY_CHANGED';
	const destructive = ['reset', 'write', 'verify', 'activate', 'restart'].includes(phase);
	const factory = decision?.kind === 'factory';
	const combined = decision?.kind === 'reset-and-restore';
	const report = failure?.diagnostics ? { startup: error.diagnostics, recovery: failure.diagnostics } : error.diagnostics;

	useEffect(() => {
		mounted.current = true;
		function leave() {
			mounted.current = false;
			active.current?.abort();
		}
		globalThis.addEventListener('pagehide', leave);
		return () => {
			globalThis.removeEventListener('pagehide', leave);
			leave();
		};
	}, []);

	useEffect(() => {
		if (decision?.kind === 'quota') quotaCancel.current?.focus();
		if (failure) retry.current?.focus();
	}, [decision, failure]);

	async function run(kind, file) {
		if (!mounted.current || active.current || (retryOnly && kind !== 'retry')) return;
		const release = operationGuard.beginBackup();
		if (!release) return;
		const controller = new AbortController();
		const { signal } = controller;
		active.current = controller;
		let restarting = false;
		let switched = false;
		setFilename(file?.name ?? '');
		if (kind !== 'retry') setFailure(null);
		setAcknowledged(false);

		function show(value) {
			if (mounted.current) setDecision(value);
		}
		function ask(kind, details) {
			const quota = kind === 'quota';
			return requestDecision(signal, show, {
				kind, report: details.report, warning: storageWarning(quota ? details : details.storage),
			});
		}
		function onProgress(value) {
			if (mounted.current) setPhase(value);
		}
		try {
			if (kind === 'factory') {
				if (!await requestDecision(signal, show, { kind }) || signal.aborted) return;
				onProgress('reset');
				const fresh = await recovery.factoryReset({ authorized: true });
				if (fresh.status !== 'ready') {
					setFailure({ ...fresh.error, restartRequired: true });
					return;
				}
				if (!mounted.current) { fresh.close(); return; }
				try {
					onReady(fresh);
				} catch {
					fresh.close();
					setFailure({ restartRequired: true });
				}
				return;
			}
			if (kind === 'restore') {
				const result = await recovery.resetAndRestore(file, { signal, ask, onProgress });
				if (result.status !== 'restart-required') return;
				switched = true;
			}
			onProgress('restart');
			if (__DIAGNOSTICS__) traceCamera('reload-recovery');
			globalThis.location.reload();
			restarting = true;
		} catch (cause) {
			if (mounted.current) setFailure(switched ? { code: 'RESTART_FAILED', restartRequired: true } : cause);
		} finally {
			if (!restarting) {
				active.current = null;
				release();
				if (mounted.current) {
					setPhase('');
					setDecision(null);
					setAcknowledged(false);
				}
			}
		}
	}

	return (
		<main class="storage-recovery container">
			<div class="storage-recovery__panel">
				<div inert={blocked || undefined}><GardenBrand /></div>
				<h1 class="h2"><i class="bi bi-exclamation-triangle storage-recovery__icon" aria-hidden="true" /> {error.title}</h1>
				{unavailable ? <>
					<p>Garden needs access to browser storage before it can recover your data.</p>
					<p>Allow site storage, check that your device has free space and reopen Garden in your usual browser profile. Avoid clearing site data.</p>
				</> : !retryOnly && <>
					<p>{error.message}</p>
					<p>{error.action}</p>
				</>}
				{failure && <Alert type={failure.code === 'EXCLUSIVE_ACCESS_REQUIRED' ? 'warning' : 'danger'}>
					{failureMessage(failure)}
				</Alert>}
				<button ref={retry} type="button" class="btn-solid theme-primary" disabled={blocked} onClick={() => run('retry')}>
					<i class="bi bi-arrow-clockwise" aria-hidden="true" /> Retry
				</button>
				{phase && !decision && <>
					<Alert>{progress[phase]} {destructive && 'Keep Garden open until this finishes.'}</Alert>
					{backupProgress(progress[phase], !destructive && (() => active.current?.abort()))}
				</>}
				{!retryOnly && recovery.resetAndRestore && <section aria-labelledby="recovery-restore">
					<h2 id="recovery-restore">Restore from a Backup</h2>
					<p>If you have a Garden backup file (.sga), you can use it to recover your saved information.</p>
					<button type="button" class="btn-outline" disabled={blocked} onClick={() => input.current.click()}>
						Choose Backup File
					</button>
					<input ref={input} hidden type="file" accept=".sga,.zip" disabled={blocked} onChange={({ currentTarget }) => {
						const file = currentTarget.files?.[0];
						currentTarget.value = '';
						if (file) return run('restore', file);
					}} />
					{filename && <p class="backup-file">Selected file: <bdi>{filename}</bdi></p>}
					{quotaDecision(decision, quotaCancel)}
				</section>}
				{!retryOnly && recovery.factoryReset && <section aria-labelledby="recovery-fresh">
					<h2 id="recovery-fresh">Start Fresh</h2>
					<p>Erase existing Garden data on this device and start with an empty Garden.</p>
					<button type="button" class="btn-outline theme-danger" disabled={blocked} onClick={() => run('factory')}>
						Factory Reset
					</button>
				</section>}
				{report && <RecoveryDiagnostics report={report} />}
			</div>
			<ConfirmDialog open={factory || combined} title={factory ? 'Confirm Factory Reset' : 'Confirm Reset and Restore'}
				confirmTheme="danger" confirmLabel={factory ? 'Factory Reset' : 'Reset and Restore'}
				confirmDisabled={factory && !acknowledged} onCancel={() => decision?.answer(false)}
				onConfirm={() => { if (combined || (factory && acknowledged)) decision.answer(true); }}>
				{factory && <>
					<p>This permanently removes your Garden records and drafts from this device. This cannot be undone.</p>
					<div class="form-field">
						<input id="reset-loss" type="checkbox" class="check check-lg" required checked={acknowledged}
							onChange={event => setAcknowledged(event.currentTarget.checked)} />
						<label for="reset-loss">I understand that my existing Garden data will be lost.</label>
					</div>
				</>}
				{combined && <>
					<p>Reset Garden and restore <bdi>{filename}</bdi>?</p>
					<p><strong>Existing Garden data and drafts missing from this backup will be permanently lost.</strong> If restoration fails after reset, you may need to restore again.</p>
					{verifiedChecks(false)}
					{decision.warning && <Alert type="warning">{decision.warning}</Alert>}
					<Preview report={decision.report} />
				</>}
			</ConfirmDialog>
		</main>
	);
}
