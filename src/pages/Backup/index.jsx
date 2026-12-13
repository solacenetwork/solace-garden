import { useLocation } from 'preact-iso';
import { useEffect, useRef, useState } from 'preact/hooks';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { PageHeader } from '../../components/PageHeader.jsx';
import { useStorage } from '../../context/StorageContext.jsx';
import { getBackupReturn } from '../../routes.js';
import { exportBackup } from '../../services/backup/export.js';
import { BackupValidator } from '../../services/backup/validator.js';
import { createBackupSandboxSession } from '../../storage/backupSandbox.js';
import { createArchiveDownload } from '../../utils/archiveDownload.js';
import { invalidReason, Preview, Warnings } from './Preview.jsx';
import '../Settings/style.css';
import './style.css';

const notice = 'Temporary test only. Restore checks a separate copy and removes it afterward. Your actual Garden data and preferences stay unchanged.';

function failure(error, operation) {
	if (error.code === 'SANDBOX_QUOTA') return 'There is not enough device space for the temporary copy. Free some space and try again.';
	if (error.code === 'INVALID_SANDBOX_BACKUP') return invalidReason(error.report.errors[0]);
	if (operation === 'restore') return 'Garden could not verify the temporary copy. Try another backup or check your browser storage.';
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
	const [confirming, setConfirming] = useState(false);
	const [cleanupError, setCleanupError] = useState(null);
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
		function pageHide(event) {
			if (!event.persisted) release();
		}
		globalThis.addEventListener?.('pagehide', pageHide);
		return () => {
			globalThis.removeEventListener?.('pagehide', pageHide);
			release();
		};
	}, []);

	async function run(section, operation, file) {
		if (active.current || !mounted.current || confirming && operation !== 'restore') return;
		const controller = new AbortController();
		const { signal } = controller;
		active.current = controller;
		setBusy(section);
		function update(result) {
			if (mounted.current) setResults(previous => ({ ...previous, [section]: { file, ...result } }));
		}
		const preview = operation === 'restore' ? results.restore.report : undefined;
		update({ report: preview, message: {
			create: 'Preparing your backup…', validate: 'Checking your backup…', restore: 'Restoring and checking a temporary copy…',
		}[operation] });
		try {
			if (operation === 'create') {
				const archive = await exportBackup({ source: storage.backupSnapshotSource, signal });
				signal.throwIfAborted();
				const download = createArchiveDownload(archive.blob, archive.filename);
				try { download.initiate(); } finally { download.dispose(); }
				update({ message: `Download requested. Check your downloads for ${archive.filename}.`, warnings: archive.warnings });
			} else if (operation === 'validate') {
				const report = await BackupValidator.validate(file, { signal });
				signal.throwIfAborted();
				if (!report.valid) update({ error: invalidReason(report.errors[0]) });
				else update({ report, message: report.warnings.length ? 'Valid backup with warnings.' : 'Valid backup.' });
			} else {
				const session = createBackupSandboxSession();
				try {
					await session.restore(file, { signal });
				} finally {
					// Dispose even when cancellation races a successful readback.
					await session.dispose();
				}
				signal.throwIfAborted();
				update({ report: preview, message: 'Test restore complete. The temporary copy was verified and removed. Your Garden data is unchanged.' });
			}
		} catch (error) {
			if (error.code === 'SANDBOX_CLEANUP_FAILED') {
				if (mounted.current) setCleanupError(error.databaseName);
				else console.error(error.code, error.databaseName);
				update({ error: 'Could not confirm removal of the temporary copy. Your Garden data is unchanged.' });
			} else if (signal.aborted || error.name === 'AbortError') {
				update({ report: preview, message: 'Cancelled. Your Garden data is unchanged.' });
			} else {
				update({ error: failure(error, operation), report: error.code === 'INVALID_SANDBOX_BACKUP' ? undefined : preview });
			}
		} finally {
			active.current = null;
			if (mounted.current) setBusy(null);
		}
	}

	function feedback(section) {
		const result = results[section];
		return <>
			<div role="status">
				{result?.message && <p>{result.message}</p>}
			</div>
			{result?.error && <p role="alert">{result.error}</p>}
			{busy === section && <div class="backup-progress">
				<progress aria-label={result.message} />
				<button class="btn-outline" type="button" onClick={() => active.current?.abort()}>Cancel</button>
			</div>}
		</>;
	}

	function picker(section) {
		const result = results[section];
		const id = `backup-${section}`;
		const input = section === 'restore' ? restoreInput : validateInput;
		return <>
			<button type="button" class="btn-outline" aria-describedby={id + '-result'} disabled={!!busy}
				onClick={() => input.current.click()}>Choose a backup to {section}</button>
			<input hidden ref={input} type="file" id={id} accept=".sga,.zip" disabled={!!busy}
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
				<section class="settings-card" aria-labelledby="create-heading">
					<h2 id="create-heading">Create a Backup</h2>
					<p>Save your latest changes first. Keep the downloaded .sga file somewhere safe. Anyone with the file can read it.</p>
					<button type="button" class="btn-solid theme-primary" disabled={!!busy || storage.status !== 'ready'}
						onClick={() => run('create', 'create')}>
						<i class="bi bi-download" aria-hidden="true" /> Download Backup
					</button>
					{feedback('create')}
					{results.create?.warnings && <Warnings warnings={results.create.warnings} />}
				</section>
				<section class="settings-card" aria-labelledby="restore-heading">
					<h2 id="restore-heading">Restore a Backup</h2>
					<p class="backup-notice"><strong>{notice}</strong></p>
					<p>A full restore replaces your current records, drafts and Welcome screen preference. Back up your current data before continuing.</p>
					{cleanupError && <p role="alert">A temporary database may remain. Contact support with this name: <bdi>{cleanupError}</bdi>. Avoid clearing browser data.</p>}
					{picker('restore')}
					{results.restore?.report?.valid && <button type="button" class="btn-solid theme-primary"
						disabled={!!busy || !!cleanupError} onClick={() => setConfirming(true)}>
						<i class="bi bi-upload" aria-hidden="true" /> Restore Backup
					</button>}
				</section>
				<section class="settings-card" aria-labelledby="validate-heading">
					<h2 id="validate-heading">Validate a Backup</h2>
					<p>Choose an .sga file to check its contents without restoring or changing any data.</p>
					{picker('validate')}
				</section>
			</div>
			<ConfirmDialog open={confirming} title="Confirm Restore" confirmLabel="Replace My Data" confirmTheme="danger"
				onCancel={() => setConfirming(false)} onConfirm={() => {
					setConfirming(false);
					if (confirming && results.restore?.report?.valid && !cleanupError) return run('restore', 'restore', results.restore.file);
				}}>
				<p>Are you sure you want to replace your current Garden data with the data from this backup?</p>
				<p><strong>This action cannot be undone.</strong></p>
				<p class="backup-notice">{notice}</p>
			</ConfirmDialog>
		</section>
	);
}
