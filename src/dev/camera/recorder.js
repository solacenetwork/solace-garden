import { signal } from '@preact/signals';
import { createUUID } from '../../utils/uuid.js';

const key = 'solace-garden.camera-log.v1';
const enabledKey = key + '.enabled';
const limit = 250;
// Only fixed event names and boolean observations cross the diagnostic boundary.
const events = __DIAGNOSTICS__ && new Set(`
	recording-start recording-stop startup visibilitychange pagehide pageshow freeze resume
	reload-persisted reload-update reload-backup reload-recovery session-init session-ready session-recovery session-close session-replaced
	editor-mount editor-unmount editor-init editor-loaded editor-load-failed editor-load-abandoned
	draft-saving draft-saved draft-cleared draft-error draft-checkpoint draft-discarded
	draft-none draft-recovered draft-conflict draft-locked draft-load-failed
	editor-dirty editor-photo editor-save editor-saved editor-cancel
	camera-open picker-open camera-change picker-change camera-cancel picker-cancel
	capture-request capture-live capture-frame capture-stopped capture-retake capture-use capture-cancel
	capture-denied capture-unavailable capture-unsupported capture-error capture-ready capture-failed capture-ended
	file-received selection-ignored selection-unmount import-start read-start decode-start
	draw-start encode-display encode-thumbnail hash-start duplicate-check publish-start
	import-success import-duplicate import-failed result-abandoned reference-assigned
	preview-start preview-ready preview-loaded preview-failed preview-unavailable preview-release
`.trim().split(/\s+/));
const flags = ['hidden', 'persisted', 'discarded', 'dirty', 'subtitleDirty', 'photoDirty', 'hasPhoto',
	'replacing', 'samePhoto', 'pending', 'camera', 'readOnly', 'retry', 'workspaceChanged', 'closed'];
const failureReasons = __DIAGNOSTICS__ && new Set([
	'cancelled', 'busy', 'unsupported-format', 'animated-image', 'source-too-large', 'decode-failed',
	'read-failed', 'display-draw-failed', 'display-encode-failed', 'thumbnail-draw-failed',
	'thumbnail-encode-failed', 'hash-failed', 'invalid-filename', 'storage-unavailable',
	'partial-write', 'quota', 'protected-space', 'photo-limit',
]);
const navigationTypes = ['navigate', 'reload', 'back_forward', 'prerender'];

function observations(data) {
	const result = {};
	for (const flag of flags) if (typeof data[flag] === 'boolean') result[flag] = data[flag];
	if (failureReasons.has(data.reason)) result.reason = data.reason;
	if (navigationTypes.includes(data.navigation)) result.navigation = data.navigation;
	return result;
}

function restore(raw) {
	if (!Array.isArray(raw)) return [];
	return raw.slice(-limit).filter(row => row && events.has(row.event) &&
		Number.isSafeInteger(row.seq) && typeof row.time === 'string' && Number.isFinite(Date.parse(row.time)) &&
		typeof row.instance === 'string' && /^[a-f0-9-]{36}$/.test(row.instance) &&
		typeof row.build === 'string' && /^[\w.+-]{1,80}$/.test(row.build)
	).map(({ seq, time, instance, build, event, ...data }) => ({
		seq, time: new Date(time).toISOString(), instance, build, event, ...observations(data),
	}));
}

export function createRecorder() {
	const recording = signal(false);
	const history = signal([]);
	const warning = signal('');
	let instance, build, browser;
	let closed = false;

	function unavailable() {
		warning.value = 'Local storage unavailable or full. Changes may only last on this page. Export before leaving.';
	}
	function read() {
		try {
			recording.value = browser.localStorage.getItem(enabledKey) === '1';
			history.value = restore(JSON.parse(browser.localStorage.getItem(key) || '[]'));
		} catch { unavailable(); }
	}
	function persist(rows) {
		history.value = rows;
		try {
			if (rows.length) browser.localStorage.setItem(key, JSON.stringify(rows));
			else browser.localStorage.removeItem(key);
		} catch { unavailable(); }
	}
	function log(event, data = {}) {
		if (event === 'session-close') closed = true;
		if (event === 'session-replaced' || event === 'session-ready') closed = false;
		if (!recording.peek() || !events.has(event)) return;
		const rows = history.peek();
		const row = {
			seq: (rows.at(-1)?.seq ?? 0) + 1, time: new Date().toISOString(),
			instance, build, event, ...observations(data),
		};
		persist([...rows.slice(1 - limit), row]);
	}
	function snapshot(event) {
		if (!recording.peek()) return;
		log(event, {
			navigation: browser.performance?.getEntriesByType?.('navigation')?.[0]?.type,
			discarded: browser.document.wasDiscarded,
			hidden: browser.document.hidden,
		});
	}
	function initialize(host, info) {
		browser = host;
		instance = createUUID();
		build = info.version + '+' + info.buildId;
		read();
		snapshot('startup');
		host.addEventListener('storage', e => {
			if (e.key === key || e.key === enabledKey || e.key === null) read();
		});
		for (const type of ['visibilitychange', 'freeze', 'resume']) {
			host.document.addEventListener(type, () => log(type, { hidden: host.document.hidden }));
		}
		for (const type of ['pagehide', 'pageshow']) {
			host.addEventListener(type, e => {
				if (e.persisted && type === 'pageshow' && !warning.peek()) read();
				log(type, { persisted: e.persisted, closed });
			});
		}
	}
	function start() {
		if (recording.peek()) return;
		recording.value = true;
		try { browser.localStorage.setItem(enabledKey, '1'); } catch { unavailable(); }
		snapshot('recording-start');
	}
	function stop() {
		log('recording-stop');
		recording.value = false;
		try { browser.localStorage.removeItem(enabledKey); } catch { unavailable(); }
	}
	return {
		recording, history, warning, initialize, start, stop, log,
		clear: () => persist([]),
		json: () => JSON.stringify({ events: history.peek() }, null, 2),
	};
}

export const cameraRecorder = __DIAGNOSTICS__ ? createRecorder() : null;
export const traceCamera = cameraRecorder?.log;
