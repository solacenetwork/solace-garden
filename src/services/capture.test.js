import { afterEach, expect, it, vi } from 'vitest';
import { cameraAttempt } from './capture.js';

afterEach(() => vi.unstubAllGlobals());

function setup() {
	const track = Object.assign(new EventTarget(), {
		readyState: 'live',
		stop: vi.fn(() => { track.readyState = 'ended'; }),
	});
	const stream = { getTracks: () => [track], getVideoTracks: () => [track] };
	const getUserMedia = vi.fn(async () => stream);
	vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
	const video = Object.assign(new EventTarget(), { play: vi.fn(), videoWidth: 1440, videoHeight: 2560, readyState: 4 });
	const update = vi.fn();
	const canvases = [];
	vi.stubGlobal('document', { createElement() {
		const canvas = {
			getContext: () => ({ drawImage: vi.fn() }),
			toBlob: vi.fn(callback => callback(new Blob(['RIFF1234WEBP'], { type: 'image/webp' }))),
		};
		canvases.push(canvas);
		return canvas;
	} });
	return { attempt: cameraAttempt(video, update), video, track, getUserMedia, update, canvases };
}

it('requests only ideal video after start and stops before encoding portrait variants', async () => {
	const { attempt, track, getUserMedia, video, update, canvases } = setup();
	expect(getUserMedia).not.toHaveBeenCalled();
	await attempt.start();
	expect(getUserMedia).toHaveBeenCalledWith({
		video: { width: { ideal: 1920 }, height: { ideal: 1080 }, facingMode: { ideal: 'environment' } },
		audio: false,
	});
	await attempt.capture();
	expect(track.stop).toHaveBeenCalledBefore(canvases[0].toBlob);
	expect(video.srcObject).toBeNull();
	expect(update.mock.lastCall[0].photo).toMatchObject({
		source: { width: 1440, height: 2560 }, display: { width: 1080, height: 1920 },
		thumb: { width: 144, height: 256 },
	});
	for (const canvas of canvases) expect(canvas.width).toBe(0);
});

it.each(['permission', 'live', 'encoding'])('cancels during %s without publishing late results', async phase => {
	const { attempt, track, video, update } = setup();
	const opening = attempt.start();
	if (phase !== 'permission') await opening;
	const processing = phase === 'encoding' && attempt.capture();
	attempt.cancel();
	update.mockClear();
	await opening;
	await processing;
	expect(track.stop).toHaveBeenCalledOnce();
	expect(video.srcObject).toBeFalsy();
	expect(update).not.toHaveBeenCalled();
});

it.each([['NotAllowedError', /blocked/], ['NotFoundError', /No suitable/], ['NotReadableError', /could not start/]])(
	'reports %s without exposing exception text', async (name, message) => {
		const { getUserMedia, attempt, update } = setup();
		getUserMedia.mockRejectedValue({ name, message: 'private' });
		await attempt.start();
		expect(update.mock.lastCall[0].error).toMatch(message);
		expect(update.mock.lastCall[0].error).not.toContain('private');
	}
);

it('handles missing APIs', async () => {
	const { attempt, update } = setup();
	vi.stubGlobal('navigator', {});
	await attempt.start();
	expect(update.mock.lastCall[0].error).toMatch(/HTTPS/);
});

it.each(['ended', 'video', 'draw', 'play'])('releases on %s failure', async phase => {
	const { attempt, video, track, update } = setup();
	if (phase === 'play') video.play.mockRejectedValue(Error());
	await attempt.start();
	if (phase === 'video') video.dispatchEvent(new Event('error'));
	if (phase === 'ended') track.dispatchEvent(new Event('ended'));
	if (phase === 'draw') {
		video.readyState = 0;
		await attempt.capture();
	}
	expect(track.stop).toHaveBeenCalledOnce();
	expect(update.mock.lastCall[0].error).toBeTruthy();
});
