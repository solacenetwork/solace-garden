import { useLocation } from 'preact-iso';
import { useEffect, useRef, useState } from 'preact/hooks';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { PageHeader } from '../../components/PageHeader.jsx';
import { useStorage } from '../../context/StorageContext.jsx';
import { getBackupReturn } from '../../routes.js';
import { operationGuard } from '../../services/operationGuard.js';
import { exportBackup } from '../../services/backup/export.js';
import { BackupValidator } from '../../services/backup/validator.js';
import { createBackupStaging } from '../../storage/backupStaging.js';
import { restoreBackup } from '../../services/backup/restore.js';
import { Alert } from '../../components/Alert.jsx';
import { FlashMessage } from '../../components/FlashMessage.jsx';
import { createArchiveDownload } from '../../utils/archiveDownload.js';
import { invalidReason, Preview, Warnings } from './Preview.jsx';
import '../Settings/style.css';
import './style.css';

const completedChecks = ['Backup verified', 'Temporary copy prepared', 'Temporary copy checked'];

function failure(error, operation) {
	if (error.code === 'DRAFT_SAVE_FAILED') return 'Restore stopped because Garden could not save a draft. Keep this tab open, check available storage, then try Restore Backup again to retry the save.';
	if (error.code === 'STAGING_QUOTA') return 'There is not enough device space to restore. Free some space and try again.';
	if (error.code === 'INVALID_BACKUP') return invalidReason(error.report.errors[0]);
	if (operation === 'restore') return 'Garden could not prepare this backup. Check browser storage and try again.';
	if (operation === 'create' && error.code === 'INVALID_BACKUP_DATASET') return 'Some Garden records are incomplete. Review recently saved changes and try again.';
	if (operation === 'create' && ['ARCHIVE_TOO_LARGE', 'EXTRACTED_TOO_LARGE'].includes(error.code)) return 'Your data exceeds the 100 MiB backup limit. Keep your original device data safe.';
	if (operation === 'create') return 'Could not create or download the backup. Check browser storage and download permissions, then try again.';
	return 'Could not read this file. Check that it is available on this device and select it again.';
}

export function Backup() {
	const { query } = useLocation();
	const storage = useStorage();
	const [results, setResults] = useState({});
	const [busy, setBusy] = useState(null);
	const [decision, setDecision] = useState(null);
	const [activating, setActivating] = useState(false);
	const blocked = operationGuard.backupActive || operationGuard.updating;
	const selected = useRef(null);
	const [cleanupError, setCleanupError] = useState(null);
	const restoreBlocked = storage.status !== 'ready' || (cleanupError && cleanupError !== 'abandoned');
	const restoreInput = useRef(null);
	const validateInput = useRef(null);
	const active = useRef(null);
	const mounted = useRef(true);

	useEffect(() => {
		mounted.current = true;
		function release() {
			mounted.current = false;
			active.current?.abort();
		}
		globalThis.addEventListener?.('pagehide', release);
		return () => {
			globalThis.removeEventListener?.('pagehide', release);
			release();
		};
	}, []);

	async function run(section, operation, file) {
		if (active.current || !mounted.current) return;
		if (operation === 'restore' && (selected.current !== file || restoreBlocked)) return;
		const release = operationGuard.beginBackup();
		if (!release) return;
		if (section === 'restore' && operation === 'validate') selected.current = null;
		const controller = new AbortController();
		const { signal } = controller;
		let restarting = false;
		let root;
		active.current = controller;
		setBusy(section);
		function update(result) {
			if (mounted.current) setResults(previous => ({ ...previous, [section]: { file, ...result } }));
		}
		const preview = operation === 'restore' ? results.restore.report : undefined;
		if (operation === 'restore') update({ report: preview, preparing: true });
		else update({ message: operation === 'create' ? 'Preparing your backup…' : 'Checking your backup…' });
		try {
			if (operation === 'create') {
				const archive = await exportBackup({ source: storage.backupSnapshotSource, signal });
				signal.throwIfAborted();
				const download = createArchiveDownload(archive.blob, archive.filename);
				try { download.initiate(); } finally { download.dispose(); }
				update({ message: `Check your downloads folder for ${archive.filename}.`, warnings: archive.warnings });
			} else if (operation === 'validate') {
				const report = await BackupValidator.validate(file, { signal });
				signal.throwIfAborted();
				if (!report.valid) update({ error: invalidReason(report.errors[0]) });
				else {
					if (section === 'restore') selected.current = file;
					update({ report, message: report.warnings.length ? 'Valid backup with warnings.' : 'Valid backup.' });
				}
			} else {
				restarting = await restoreBackup(file, {
					staging: createBackupStaging(), session: storage, signal, ask,
					onProgress(phase) {
						if (phase === 'validate') update({ report: preview, preparing: true });
						if (phase === 'save') update({ report: preview, message: 'Finishing pending saves…' });
					},
					onAbandoned: () => { if (mounted.current) setCleanupError('abandoned'); },
					beginActivation() {
						if (selected.current !== file || !mounted.current) throw new Error('Selection changed');
						root = globalThis.document?.getElementById('app');
						if (root) root.inert = true;
						setActivating(true);
						update({ report: preview, message: 'Replacing your data and restarting Garden…' });
					},
				});
				if (restarting) {
					globalThis.location.reload();
				} else {
					update({ report: preview, error: 'Garden could not activate this backup. Close other Garden tabs and windows, then retry in a browser that supports Web Locks.' });
				}
			}
		} catch (error) {
			if (error.code === 'STAGING_CLEANUP_FAILED') {
				if (mounted.current) setCleanupError(error.marker.databaseName);
				else console.error(error.code, error.marker.databaseName);
				update({ report: preview, error: 'Could not confirm cleanup. Close other Garden instances and restart Garden before trying again.' });
			} else if (signal.aborted || error.name === 'AbortError') {
				update({ report: preview, message: 'Cancelled. Your Garden data is unchanged.' });
			} else {
				update({ error: failure(error, operation), report: error.code === 'INVALID_BACKUP' ? undefined : preview });
			}
		} finally {
			if (!restarting) {
				if (root) root.inert = false;
				active.current = null;
				release();
				if (mounted.current) {
					setActivating(false);
					setBusy(null);
				}
			}
		}

		function ask(kind, capacity) {
			signal.throwIfAborted();
			const quota = kind === 'quota';
			update({ report: preview, message: quota ? 'Waiting for your storage decision.' : 'Backup verified. Waiting for confirmation.' });
			const warning = quota
				? `Garden estimates it needs ${capacity.requiredBytes.toLocaleString()} bytes, but only ${capacity.availableBytes.toLocaleString()} bytes may be available. Restore may fail.`
				: capacity.status === 'unavailable' ? 'Garden could not estimate available storage.' : null;
			return new Promise(resolve => {
				function cancel() { answer(false); }
				function answer(yes) {
					if (answered) return;
					answered = true;
					signal.removeEventListener('abort', cancel);
					if (mounted.current) setDecision(null);
					if (!yes) controller.abort();
					resolve();
				}
				let answered = false;
				signal.addEventListener('abort', cancel);
				setDecision({ kind, warning, answer });
			});
		}
	}

	function feedback(section) {
		const result = results[section];
		return <>
			{result?.preparing && <Alert type="info">
				<strong class="d-block">Preparing your backup for restoration…</strong>
				Your current Garden data will remain unchanged until you confirm replacement.
			</Alert>}
			{result?.message && <Alert key={result.message}>{result.message}</Alert>}
			{result?.error && <Alert key={result.error} type="danger">{result.error}</Alert>}
			{busy === section && !decision && <div class="backup-progress">
				{!result.preparing && <progress aria-label={result.message} />}
				{!activating && <button class="btn-outline" type="button" onClick={() => active.current?.abort()}>Cancel</button>}
			</div>}
		</>;
	}

	function picker(section) {
		const result = results[section];
		const id = `backup-${section}`;
		const input = section === 'restore' ? restoreInput : validateInput;
		return <>
			<button type="button" class="btn-outline" aria-describedby={id + '-result'} disabled={blocked}
				onClick={() => input.current.click()}>Choose a backup to {section}</button>
			<input hidden ref={input} type="file" id={id} accept=".sga,.zip" disabled={blocked}
				onChange={({ currentTarget }) => {
					const file = currentTarget.files?.[0];
					currentTarget.value = '';
					if (file) return run(section, 'validate', file);
				}} />
			<div id={id + '-result'}>
				{result?.file && <p class="backup-file">Selected file: <bdi>{result.file.name}</bdi></p>}
				{feedback(section)}
				{result?.report && <Preview report={result.report} />}
			</div>
		</>;
	}

	return (
		<section class="workspace-page settings-page backup-page" aria-labelledby="backup-title">
			<PageHeader eyebrow="Settings" title="Backup & Restore" titleId="backup-title"
				description="Save and check your Garden data on this device. Files stay local."
				actions={<a class="settings-close" href={getBackupReturn(query.ref, query.settingsRef)} aria-label="Close" title="Close">
					<i class="bi bi-x-lg" aria-hidden="true" /><span class="d-none sm:d-inline">Close</span>
				</a>} />
			<div class="page-content backup-content">
				<FlashMessage />
				<section class="settings-card" aria-labelledby="create-heading">
					<h2 id="create-heading">Create a Backup</h2>
					<p>Save your latest changes first. Keep the downloaded .sga file somewhere safe. Anyone with the file can read it.</p>
					<button type="button" class="btn-solid theme-primary" disabled={blocked || storage.status !== 'ready'}
						onClick={() => run('create', 'create')}>
						<i class="bi bi-download" aria-hidden="true" /> Download Backup
					</button>
					{feedback('create')}
					{results.create?.warnings && <Warnings warnings={results.create.warnings} />}
				</section>
				<section class="settings-card" aria-labelledby="restore-heading">
					<h2 id="restore-heading">Restore a Backup</h2>
					<p>A full restore replaces your current records, drafts and Welcome screen preference. Back up your current data before continuing.</p>
					{cleanupError && <Alert type="warning">{cleanupError === 'abandoned'
						? 'A possible restore copy was preserved and may occupy storage.'
						: <>A temporary database may remain. Avoid clearing browser data. <bdi>{cleanupError}</bdi></>}</Alert>}
					{picker('restore')}
					{decision?.kind === 'quota' && <>
						<Alert type="warning">{decision.warning}</Alert>
						<button type="button" class="btn-outline" onClick={() => decision.answer(false)}>Cancel</button>
						<button type="button" class="btn-solid theme-primary" onClick={() => decision.answer(true)}>Continue Anyway</button>
					</>}
					{results.restore?.report?.valid && <button type="button" class="btn-solid theme-primary"
						disabled={blocked || !!restoreBlocked}
						onClick={() => run('restore', 'restore', results.restore.file)}>
						<i class="bi bi-upload" aria-hidden="true" /> Restore Backup
					</button>}
				</section>
				<section class="settings-card" aria-labelledby="validate-heading">
					<h2 id="validate-heading">Validate a Backup</h2>
					<p>Choose an .sga file to check its contents without restoring or changing any data.</p>
					{picker('validate')}
				</section>
			</div>
			<ConfirmDialog open={decision?.kind === 'confirm'} title="Confirm Restore" confirmLabel="Replace My Data" confirmTheme="danger"
				onCancel={() => decision?.answer(false)} onConfirm={() => decision?.kind === 'confirm' && decision.answer(true)}>
				{decision?.kind === 'confirm' && <ul class="list-unstyled">
					{completedChecks.map(check => (
						<li key={check}><i class="bi bi-check-circle-fill fg-success" aria-hidden="true" /> {check}</li>
					))}
				</ul>}
				<p>Are you sure you want to replace your current Garden data with the data from this backup?</p>
				<p><strong>This action cannot be undone.</strong></p>
				{decision?.kind === 'confirm' && decision.warning && <Alert type="warning">{decision.warning}</Alert>}
			</ConfirmDialog>
		</section>
	);
}
