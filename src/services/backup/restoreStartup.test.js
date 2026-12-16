import { afterEach, expect, it, vi } from 'vitest';
import { factoryResetStartup, restoreStartup } from './restoreStartup.js';
import { consumeFlashMessages } from '../flashMessages.js';
import { applyWelcomeStartupPreference, SHOW_WELCOME_STORAGE_KEY } from '../welcomePreference.js';

afterEach(() => vi.unstubAllGlobals());

it.each([true, false])('delivers acceptance once and handles preference storage available=%s', async available => {
	const history = { replaceState: vi.fn() };
	const values = new Map([['device', 'local']]);
	vi.stubGlobal('localStorage', {
		setItem(key, value) {
			if (!available) throw new Error();
			values.set(key, value);
		},
		getItem: key => values.get(key),
	});
	const session = {
		recovery: { status: 'cleanup-pending' },
		pendingPreferences: { showWelcomeAtStartup: false },
		acknowledgeRestore: apply => ({ applied: apply(false) }),
	};
	expect(await restoreStartup(session, history)).toBe(true);
	expect(history.replaceState).toHaveBeenCalledWith(null, '', '/settings');
	expect(values.get('device')).toBe('local');
	expect(values.get(SHOW_WELCOME_STORAGE_KEY)).toBe(available ? 'false' : undefined);
	expect(consumeFlashMessages('/settings').map(item => item.type)).toEqual(
		available ? ['success', 'warning'] : ['success', 'warning', 'warning']);
	expect(await restoreStartup({ recovery: { status: 'accepted' } }, history)).toBe(false);
	expect(consumeFlashMessages('/settings')).toEqual([]);
	expect(applyWelcomeStartupPreference({ history, location: { pathname: '/' } })).toBe(available ? '/' : '/welcome');
});

it.each(['rolled-back', 'discarded'])('routes %s to Backup with a single warning', async status => {
	const history = { replaceState: vi.fn() };
	await restoreStartup({ recovery: { status } }, history);
	expect(history.replaceState).toHaveBeenCalledWith(null, '', '/settings/backup');
	expect(consumeFlashMessages('/settings/backup').map(item => item.type)).toEqual(['warning']);
	expect(consumeFlashMessages('/settings')).toEqual([]);
});

it('opens Welcome with one backup reminder even with session storage denied and Welcome disabled', () => {
	const history = { replaceState: vi.fn() };
	vi.stubGlobal('sessionStorage', undefined);
	vi.stubGlobal('localStorage', { getItem: () => 'false', setItem: vi.fn() });
	factoryResetStartup(history);
	expect(history.replaceState).toHaveBeenCalledWith(null, '', '/welcome');
	expect(localStorage.setItem).not.toHaveBeenCalled();
	expect(consumeFlashMessages('/welcome')).toMatchObject([{
		type: 'info', message: expect.stringContaining('Settings → Backup & Restore'),
	}]);
	expect(consumeFlashMessages('/welcome')).toEqual([]);
});
