import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { consumeFlashMessages, queueFlashMessage } from './flashMessages.js';

let records;
beforeEach(() => {
	records = new Map();
	vi.stubGlobal('sessionStorage', {
		getItem: key => records.get(key) ?? null,
		setItem: (key, value) => records.set(key, value),
		removeItem: key => records.delete(key),
	});
});
afterEach(() => vi.unstubAllGlobals());

it('delivers ordered batches only on the matching path, once across reloads', async () => {
	expect(queueFlashMessage('/settings/', { message: 'Saved', type: 'success' })).toBe(true);
	queueFlashMessage('/settings', { message: 'Check', type: 'warning', dismissible: true });
	queueFlashMessage('/other', { message: 'Separate' });
	expect(consumeFlashMessages('/')).toEqual([]);
	vi.resetModules();
	const reloaded = await import('./flashMessages.js');
	expect(reloaded.consumeFlashMessages('/settings')).toMatchObject([
		{ message: 'Saved', type: 'success' },
		{ message: 'Check', type: 'warning', dismissible: true },
	]);
	expect(consumeFlashMessages('/settings')).toEqual([]);
	expect(consumeFlashMessages('/other')).toMatchObject([{ message: 'Separate' }]);
	expect(records.size).toBe(0);
});

it('rejects non-text content and strips unknown fields before serialization and delivery', () => {
	const node = { type: 'div', props: {} };
	expect(() => queueFlashMessage('/', { message: node })).toThrow(TypeError);
	expect(() => queueFlashMessage('/', { message: 'Text', title: () => {} })).toThrow(TypeError);
	queueFlashMessage('/', { message: '<b>Text</b>', children: node, onDismiss: vi.fn() });
	const [[key, raw]] = records;
	expect(raw).not.toContain('children');
	records.set(key, JSON.stringify([null, { message: node }, { message: 'Safe', children: node }]));
	const batch = consumeFlashMessages('/');
	expect(batch).toHaveLength(1);
	expect(batch[0]).not.toHaveProperty('children');
	records.set(key, '{');
	expect(consumeFlashMessages('/')).toEqual([]);
	expect(records.size).toBe(0);
});

it('falls back to one-time in-memory delivery when storage is unavailable', () => {
	vi.stubGlobal('sessionStorage', undefined);
	expect(queueFlashMessage('/', { message: 'Local' })).toBe(false);
	expect(consumeFlashMessages('/elsewhere')).toEqual([]);
	expect(consumeFlashMessages('/')).toMatchObject([{ message: 'Local' }]);
	expect(consumeFlashMessages('/')).toEqual([]);
});

it('keeps overflow in order and withholds stored results until removal succeeds', () => {
	queueFlashMessage('/', { message: 'First' });
	sessionStorage.setItem = () => { throw Error('quota'); };
	expect(queueFlashMessage('/', { message: 'Second' })).toBe(false);
	expect(consumeFlashMessages('/').map(item => item.message)).toEqual(['First', 'Second']);
	records.set('solace-garden.flash:/', '[{"message":"Third"}]');
	sessionStorage.removeItem = () => { throw Error('blocked'); };
	expect(consumeFlashMessages('/')).toEqual([]);
});
