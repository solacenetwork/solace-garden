const pending = new Map();
const types = ['info', 'success', 'warning', 'danger'];

function storageKey(path) {
	if (typeof path !== 'string' || !/^\/(?!\/)[^?#]*$/.test(path)) {
		throw new TypeError('Expected a destination pathname.');
	}
	return 'solace-garden.flash:' + (path.replace(/\/+$/g, '') || '/');
}

// Project both incoming and stored records onto the same plain-data contract.
function messageData(value) {
	if (typeof value?.message !== 'string' || !value.message.trim()) return null;
	const { message, type = 'info', title, icon, dismissible = false, urgent = false } = value;
	if (!types.includes(type) || (title !== undefined && typeof title !== 'string')
		|| (icon !== undefined && icon !== false && (typeof icon !== 'string' || !/^bi-[a-z0-9-]+$/.test(icon)))
		|| typeof dismissible !== 'boolean' || typeof urgent !== 'boolean') return null;
	return { message, type, title, icon, dismissible, urgent };
}

function readQueue(storage, key) {
	const raw = storage.getItem(key);
	if (raw === null) return [];
	try {
		const records = JSON.parse(raw);
		return Array.isArray(records) ? records.map(messageData).filter(Boolean) : [];
	} catch {
		return [];
	}
}

// False means delivery is available only while this document remains loaded.
export function queueFlashMessage(path, options) {
	const key = storageKey(path);
	const record = messageData(options);
	if (!record) throw new TypeError('Invalid flash message.');
	const additions = [...(pending.get(key) ?? []), record];
	try {
		const storage = globalThis.sessionStorage;
		storage.setItem(key, JSON.stringify([...readQueue(storage, key), ...additions]));
		pending.delete(key);
		return true;
	} catch {
		pending.set(key, additions);
		return false;
	}
}

export function consumeFlashMessages(path) {
	const key = storageKey(path);
	const local = pending.get(key) ?? [];
	pending.delete(key);
	try {
		const storage = globalThis.sessionStorage;
		const records = readQueue(storage, key);
		storage.removeItem(key);
		return [...records, ...local];
	} catch {
		// Never announce persisted messages if we cannot remove them first.
		return local;
	}
}
