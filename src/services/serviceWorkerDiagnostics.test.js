import { describe, expect, it, vi } from 'vitest';
import {
	SERVICE_WORKER_REGISTRATION_STATUS,
	inspectServiceWorkerState,
} from './serviceWorkerDiagnostics.js';

function serviceWorkerNavigator({ registration, controller = null, error } = {}) {
	return {
		serviceWorker: {
			controller,
			getRegistration: vi.fn(error
				? () => Promise.reject(error)
				: () => Promise.resolve(registration)),
		},
	};
}

describe('read-only service worker inspection', () => {
	it('reports unsupported APIs without guessing registration state', async () => {
		await expect(inspectServiceWorkerState({ navigatorObject: {} })).resolves.toEqual({
			supported: false,
			registrationStatus: SERVICE_WORKER_REGISTRATION_STATUS.UNKNOWN,
			active: null,
			controlling: null,
			waiting: null,
			installing: null,
			failureCode: 'service-worker-unsupported',
		});
	});

	it('confirms a missing registration', async () => {
		const navigatorObject = serviceWorkerNavigator();
		await expect(inspectServiceWorkerState({ navigatorObject })).resolves.toMatchObject({
			supported: true,
			registrationStatus: SERVICE_WORKER_REGISTRATION_STATUS.ABSENT,
			active: false,
			controlling: false,
			waiting: false,
			installing: false,
		});
	});

	it.each([
		['active worker without controller', { active: {} }, null, { active: true, controlling: false }],
		['active controlling worker', { active: {} }, {}, { active: true, controlling: true }],
		['waiting worker', { waiting: {} }, null, { waiting: true }],
		['installing worker', { installing: {} }, null, { installing: true }],
	])('reports %s', async (_description, registration, controller, expected) => {
		await expect(inspectServiceWorkerState({
			navigatorObject: serviceWorkerNavigator({ registration, controller }),
		})).resolves.toMatchObject({
			registrationStatus: SERVICE_WORKER_REGISTRATION_STATUS.PRESENT,
			...expected,
		});
	});

	it('retains independently available controller state when registration query fails', async () => {
		await expect(inspectServiceWorkerState({
			navigatorObject: serviceWorkerNavigator({ controller: {}, error: new Error('denied') }),
		})).resolves.toMatchObject({
			supported: true,
			registrationStatus: SERVICE_WORKER_REGISTRATION_STATUS.UNKNOWN,
			active: null,
			controlling: true,
			waiting: null,
			installing: null,
			failureCode: 'registration-query-failed',
		});
	});

	it('does not register, update, activate, unregister or wait on ready', async () => {
		const registration = {
			active: {}, waiting: {}, installing: {},
			update: vi.fn(), unregister: vi.fn(),
		};
		const navigatorObject = serviceWorkerNavigator({ registration });
		Object.defineProperty(navigatorObject.serviceWorker, 'ready', {
			get() { throw new Error('ready must not be read'); },
		});
		await inspectServiceWorkerState({ navigatorObject });
		expect(navigatorObject.serviceWorker.getRegistration).toHaveBeenCalledOnce();
		expect(registration.update).not.toHaveBeenCalled();
		expect(registration.unregister).not.toHaveBeenCalled();
	});
});
