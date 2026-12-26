import { useState } from 'preact/hooks';
import { PageHeader } from '../../components/PageHeader.jsx';
import { createArchiveDownload } from '../../utils/archiveDownload.js';
import { cameraRecorder as recorder } from './recorder.js';
if (__DIAGNOSTICS__) void import('./camera.css');

export function RecordingIndicator() {
	if (!recorder.recording.value) return null;
	return <aside class="camera-indicator">
		<span><i class="bi bi-record-circle" aria-hidden="true"></i> Recording{recorder.warning.value && ' (memory only)'}</span>
		<a class="btn-outline" href="/dev/camera" onClick={recorder.stop}>Stop &amp; View Log</a>
	</aside>;
}

export function CameraDiagnostics() {
	const [message, setMessage] = useState('');
	const active = recorder.recording.value;
	const rows = recorder.history.value;
	async function copy() {
		try {
			await navigator.clipboard.writeText(recorder.json());
			setMessage('JSON copied.');
		} catch { setMessage('Copy failed. Try Download JSON.'); }
	}
	function download() {
		let file;
		try {
			file = createArchiveDownload(new Blob([recorder.json()], { type: 'application/json' }), 'camera-log.json');
			file.initiate();
			setMessage('Download requested.');
		} catch { setMessage('Download failed. Try Copy JSON.'); }
		finally { file?.dispose(); }
	}
	return <section class="workspace-page camera-diagnostics">
		<a href="/dev/">Developer Tools</a>
		<PageHeader title="Camera diagnostics" description="Local only. Recording continues across restarts until stopped. The latest 250 events are kept." />
		<p role="status">{active ? 'Recording' : 'Stopped'} · {rows.length} events</p>
		{recorder.warning.value && <p role="alert">{recorder.warning.value}</p>}
		<div class="d-grid sm:d-flex flex-wrap gap-2">
			<button class="btn-solid theme-primary" type="button" disabled={active} onClick={recorder.start}>Start Recording</button>
			<button class="btn-outline" type="button" disabled={!active} onClick={recorder.stop}>Stop Recording</button>
			<a class="btn-outline" href="/gardens">Go to Garden Hub</a>
			<a class="btn-outline" href="/dev/capture">Test in-app capture</a>
			<button class="btn-outline" type="button" onClick={copy}>Copy JSON</button>
			<button class="btn-outline" type="button" onClick={download}>Download JSON</button>
			<button class="btn-text theme-danger" type="button" onClick={() => { recorder.clear(); setMessage('Log cleared.'); }}>Clear Log</button>
		</div>
		<p role="status">{message}</p>
		<h2>Event history</h2>
		<ol class="camera-history">
			{[...rows].reverse().map(({ seq, time, instance, build, event, ...details }) =>
				<li key={instance + seq}>
					<strong>#{seq} {event}</strong>
					<div>{time} · instance {instance.slice(0, 8)} · {build}</div>
					{Object.entries(details).map(([name, value]) => <span key={name}>{name}={String(value)} </span>)}
				</li>)}
		</ol>
	</section>;
}
