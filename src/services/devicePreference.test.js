import { expect, it } from 'vitest';
import { DEVICE_NAME_KEY, readDeviceName, writeDeviceName } from './devicePreference.js';

it('sets and clears only the local device name and rejects invalid replacements', () => {
	const values = new Map();
	const storage = {
		getItem: key => values.get(key),
		setItem: (key, value) => values.set(key, value),
		removeItem: key => values.delete(key),
	};
	expect(readDeviceName(storage)).toBeUndefined();
	expect(writeDeviceName('Office 🌱', storage)).toBe(true);
	expect(values.get(DEVICE_NAME_KEY)).toBe('Office 🌱');
	expect(writeDeviceName(' ', storage)).toBe(false);
	expect(readDeviceName(storage)).toBe('Office 🌱');
	expect(writeDeviceName(undefined, storage)).toBe(true);
	expect(values.size).toBe(0);
});

it('omits malformed or inaccessible local preferences', () => {
	const blocked = () => { throw new Error('Storage blocked'); };
	expect(readDeviceName({ getItem: () => ' ' })).toBeUndefined();
	expect(readDeviceName({ getItem: blocked })).toBeUndefined();
	expect(writeDeviceName('Office', { setItem: blocked })).toBe(false);
});
