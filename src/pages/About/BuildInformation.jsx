import { useEffect, useRef, useState } from 'preact/hooks';
import { getBuildInfo } from '../../buildInfo.js';
import { checkBuildFreshness, createInitialBuildFreshness } from '../../services/buildFreshness.js';
import { inspectServiceWorkerState } from '../../services/serviceWorkerDiagnostics.js';

const labels = {
	unknown: 'Unknown', development: 'Development', current: 'Current',
	'older-build-running': 'Older build running', 'newer-build-running': 'Newer build running',
	'different-build': 'Different build', offline: 'Offline', 'unable-to-check': 'Unable to check',
};
const utc = (value) => value ? value.replace('T', ' ').replace('Z', ' UTC') : 'Unavailable';
const yesNo = (value) => value === true ? 'Yes' : value === false ? 'No' : 'Unknown';
const workingTree = (value) => value === false ? 'Clean' : value === true ? 'Uncommitted changes' : 'Unknown';
function metadataLines(info) {
	return [
		`Version: ${info.version}`, `Configuration: ${info.configuration}`, `Build ID: ${info.buildId}`, `Built: ${utc(info.builtAt)}`,
		`Git commit: ${info.gitCommit ?? 'Unavailable'}`, `Working tree: ${workingTree(info.gitDirty)}`,
	];
}

export function formatBuildDiagnostics(running, freshness, worker, checking = false) {
	const lines = metadataLines(running);
	if (running.buildId === 'development') lines.push('Build type: Development build');
	let workerStatus = 'Checking';
	if (worker) {
		workerStatus = worker.supported === false ? 'Unsupported'
			: worker.registrationStatus === 'absent' ? 'Not registered'
				: worker.active === true ? 'Active'
					: worker.active === false ? 'No active worker' : 'Unknown';
	}
	lines.push('', `Service worker: ${workerStatus}`);
	if (worker?.supported == null && worker) lines.push('Service worker API: Unknown');
	for (const [label, key] of [['Controlling application', 'controlling'], ['Waiting update', 'waiting'], ['Installing update', 'installing']]) {
		lines.push(`${label}: ${worker ? yesNo(worker[key]) : 'Checking'}`);
	}
	lines.push('', `Status: ${checking ? 'Checking' : labels[freshness.status]}`);
	if (!checking && freshness.status === 'current') lines.push('Deployed build: Matches running build');
	else if (!checking && ['older-build-running', 'newer-build-running', 'different-build'].includes(freshness.status) && freshness.deployedBuildInfo) {
		lines.push('Deployed build:', ...metadataLines(freshness.deployedBuildInfo));
	}
	if (!checking && freshness.status === 'offline') lines.push('The deployed build could not be checked while offline.');
	if (!checking && freshness.status === 'unable-to-check') lines.push('The deployed build could not be verified. Try refreshing later.');
	lines.push(`Last checked: ${freshness.checkedAt ? utc(freshness.checkedAt) : 'Not checked'}`);
	return lines.join('\n');
}

export function BuildInformation() {
	const [running] = useState(getBuildInfo);
	const [freshness, setFreshness] = useState(() => createInitialBuildFreshness(running));
	const [worker, setWorker] = useState(null);
	const [checking, setChecking] = useState(false);
	const [pending, setPending] = useState(false);
	const [copyStatus, setCopyStatus] = useState('');
	const [copying, setCopying] = useState(false);
	const lifecycle = useRef({ generation: 0, busy: false, mounted: false, controller: null });
	const diagnostics = formatBuildDiagnostics(running, freshness, worker, checking);

	function refresh() {
		const state = lifecycle.current;
		if (!state.mounted || state.busy) return;
		state.busy = true;
		const generation = ++state.generation;
		const controller = new AbortController();
		state.controller = controller;
		const current = () => state.mounted && state.generation === generation;
		setPending(true);
		setChecking(running.buildId !== 'development');
		setFreshness(createInitialBuildFreshness(running));
		setWorker(null);
		setCopyStatus('');
		const freshnessTask = checkBuildFreshness({ runningBuildInfo: running, signal: controller.signal })
			.then((value) => { if (current()) setFreshness(value); })
			.catch(() => { if (current()) setFreshness({ status: 'unable-to-check', checkedAt: null }); })
			.finally(() => { if (current()) setChecking(false); });
		const workerTask = inspectServiceWorkerState()
			.then((value) => { if (current()) setWorker(value); })
			.catch(() => { if (current()) setWorker({ supported: null, registrationStatus: 'unknown' }); });
		Promise.allSettled([freshnessTask, workerTask]).then(() => {
			if (current()) { state.busy = false; setPending(false); }
		});
	}

	useEffect(() => {
		const state = lifecycle.current;
		state.mounted = true;
		refresh();
		return () => {
			state.mounted = false;
			state.generation++;
			state.controller?.abort();
		};
	}, []);

	async function copy() {
		if (copying) return;
		setCopying(true);
		setCopyStatus('');
		try {
			await globalThis.navigator.clipboard.writeText(diagnostics);
			if (lifecycle.current.mounted) setCopyStatus('Build information copied.');
		} catch {
			if (lifecycle.current.mounted) setCopyStatus('Unable to copy. Select and copy the build information below.');
		} finally {
			if (lifecycle.current.mounted) setCopying(false);
		}
	}

	return (
		<section class="card about-page__card" aria-labelledby="build-information-title">
			<div class="card-body about-build">
				<div class="about-build__heading">
					<h2 id="build-information-title">Build Information</h2>
					<button type="button" class="btn-outline" onClick={refresh} disabled={pending} aria-label="Refresh build information">
						<i class="bi bi-arrow-clockwise" aria-hidden="true" /> Refresh
					</button>
				</div>
				<p role="status">{pending ? 'Checking build diagnostics…' : `Build diagnostics ready. Status: ${labels[freshness.status]}.`}</p>
				<label for="about-build-diagnostics">Application build diagnostics</label>
				<textarea id="about-build-diagnostics" class="form-control about-build__text" rows="18" readOnly value={diagnostics} aria-describedby="about-build-note" />
				<button type="button" class="btn-outline" onClick={copy} disabled={copying}>Copy build information</button>
				<p role="status">{copyStatus}</p>
				<p id="about-build-note">Build information describes the application, not your locally stored Garden data.</p>
			</div>
		</section>
	);
}
