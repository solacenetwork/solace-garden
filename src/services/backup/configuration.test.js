import { expect, it, vi } from 'vitest';
import { SHOW_WELCOME_STORAGE_KEY } from '../welcomePreference.js';
import {
	capturePortableConfiguration,
	createPortableConfiguration,
	validatePortableConfiguration,
} from './configuration.js';

it.each([true, false])('constructs, validates and captures %s without writing device preferences', (value) => {
	const storage = { getItem: vi.fn(() => String(value)), setItem: vi.fn() };
	const configuration = { preferences: { showWelcomeAtStartup: value } };
	expect(createPortableConfiguration(value)).toEqual(configuration);
	expect(capturePortableConfiguration(storage)).toEqual(configuration);
	expect(storage.getItem).toHaveBeenCalledExactlyOnceWith(SHOW_WELCOME_STORAGE_KEY);
	expect(storage.setItem).not.toHaveBeenCalled();
});

it('exports the effective default true when the preference is unset or unavailable', () => {
	const expected = { preferences: { showWelcomeAtStartup: true } };
	expect(createPortableConfiguration()).toEqual(expected);
	expect(capturePortableConfiguration({ getItem: () => null })).toEqual(expected);
	expect(capturePortableConfiguration({ getItem() { throw new Error('Storage unavailable'); } })).toEqual(expected);
});

it.each([
	null, [], {}, { preferences: {} }, { preferences: [] },
	{ preferences: { showWelcomeAtStartup: null } },
	{ preferences: { showWelcomeAtStartup: 'true' } },
	{ preferences: { showWelcomeAtStartup: 1 } },
	{ preferences: { showWelcomeAtStartup: true, interfaceMode: 'simple' } },
	{ preferences: { showWelcomeAtStartup: false }, formatVersion: 1 },
])('rejects malformed configuration %j', (value) => {
	expect(() => validatePortableConfiguration(value))
		.toThrow(expect.objectContaining({ name: 'ValidationError' }));
});

it('validates a frozen configuration without accessing browser storage', () => {
	const storage = { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn(), clear: vi.fn() };
	vi.stubGlobal('localStorage', storage);
	try {
		const configuration = createPortableConfiguration(false);
		Object.freeze(configuration.preferences);
		Object.freeze(configuration);
		expect(() => validatePortableConfiguration(configuration)).not.toThrow();
		for (const operation of Object.values(storage)) expect(operation).not.toHaveBeenCalled();
	} finally {
		vi.unstubAllGlobals();
	}
});
