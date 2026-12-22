import { expect, it } from 'vitest';
import { capturePortableConfiguration } from '../../services/backup/configuration.js';
import { createRecorder } from './recorder.js';

function setup(values = new Map()) {
	const host = Object.assign(new EventTarget(), {
		document: Object.assign(new EventTarget(), { hidden: false, wasDiscarded: true }),
		performance: { getEntriesByType: () => [{ type: 'reload' }] },
		localStorage: {
			getItem: key => values.get(key) ?? null,
			setItem: (key, value) => values.set(key, value),
			removeItem: key => values.delete(key),
		},
	});
	const recorder = createRecorder();
	recorder.initialize(host, { version: '1', buildId: 'development' });
	return { host, recorder };
}

it('requires opt-in, preserves ordered events across restarts and respects stop and clear', () => {
	const values = new Map();
	const { recorder, host } = setup(values);
	recorder.log('editor-init');
	expect(values.size).toBe(0);
	recorder.start();
	recorder.log('camera-open', { hasPhoto: true });
	host.document.hidden = true;
	for (const name of ['visibilitychange', 'freeze', 'resume']) host.document.dispatchEvent(new Event(name));
	host.dispatchEvent(Object.assign(new Event('pagehide'), { persisted: true }));
	recorder.log('session-close');
	host.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
	recorder.log('reload-persisted');
	const second = setup(values).recorder;
	const rows = second.history.value;
	expect(rows.map(row => row.event)).toEqual(['recording-start', 'camera-open', 'visibilitychange',
		'freeze', 'resume', 'pagehide', 'session-close', 'pageshow', 'reload-persisted', 'startup']);
	expect(rows[7]).toMatchObject({ persisted: true, closed: true });
	expect(rows.at(-1)).toMatchObject({ navigation: 'reload', discarded: true, build: '1+development', seq: 10 });
	expect(rows[0].instance).not.toEqual(rows.at(-1).instance);
	second.stop();
	const third = setup(values).recorder;
	third.log('camera-open');
	expect(third.history.value.at(-1).event).toBe('recording-stop');
	third.clear();
	expect(setup(values).recorder.history.value).toEqual([]);
});

it('bounds and filters both stored and exported evidence and excludes it from portable configuration', () => {
	const values = new Map();
	const { recorder, host } = setup(values);
	recorder.start();
	for (let i = 0; i < 255; i++) recorder.log('editor-dirty', { dirty: true });
	recorder.log('private');
	recorder.log('file-received', { name: 'private.jpg', id: 'private', camera: true, hidden: 'private', error: Error('private') });
	expect([...values.values()].join('')).not.toContain('private');
	expect(recorder.history.value).toHaveLength(250);
	expect(recorder.history.value[0].seq).toBe(8);
	expect(JSON.parse(recorder.json()).events.at(-1)).toMatchObject({ camera: true });
	expect(capturePortableConfiguration(host.localStorage)).toEqual({ preferences: { showWelcomeAtStartup: true } });
});

it('keeps a usable in-memory log when localStorage access fails', () => {
	const { recorder, host } = setup();
	Object.defineProperty(host, 'localStorage', { get() { throw Error('private'); } });
	recorder.start();
	recorder.log('import-failed');
	recorder.stop();
	expect(recorder.warning.value).toBeTruthy();
	expect(recorder.json()).toContain('import-failed');
	expect(recorder.json()).not.toContain('private');
	recorder.clear();
	expect(recorder.history.value).toEqual([]);
});

it('keeps in-app shutdown evidence without camera or photo details', () => {
	const { recorder } = setup();
	recorder.start();
	recorder.log('capture-stopped', { closed: true, deviceId: 'private', width: 1920, message: 'private' });
	expect(recorder.history.value.at(-1)).toMatchObject({ event: 'capture-stopped', closed: true });
	expect(recorder.json()).not.toMatch(/private|"width"/);
});
