import { validateName } from '../storage/collection.js';

export const DEVICE_NAME_KEY = 'solace-garden.device-name';

export function readDeviceName(storage) {
	try {
		const name = (storage ?? globalThis.localStorage)?.getItem(DEVICE_NAME_KEY);
		if (name == null) return undefined;
		validateName(name, 'deviceName');
		return name;
	} catch {
		return undefined;
	}
}

export function writeDeviceName(name, storage) {
	try {
		const target = storage ?? globalThis.localStorage;
		if (name === undefined) target.removeItem(DEVICE_NAME_KEY);
		else {
			validateName(name, 'deviceName');
			target.setItem(DEVICE_NAME_KEY, name);
		}
		return true;
	} catch {
		return false;
	}
}
