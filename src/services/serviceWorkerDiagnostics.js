export const SERVICE_WORKER_REGISTRATION_STATUS = Object.freeze({
	PRESENT: 'present',
	ABSENT: 'absent',
	UNKNOWN: 'unknown',
});

function result({
	supported,
	registrationStatus,
	active = null,
	controlling = null,
	waiting = null,
	installing = null,
	failureCode = null,
}) {
	return Object.freeze({
		supported,
		registrationStatus,
		active,
		controlling,
		waiting,
		installing,
		failureCode,
	});
}

export async function inspectServiceWorkerState({
	navigatorObject = globalThis.navigator,
} = {}) {
	let serviceWorker;
	try {
		serviceWorker = navigatorObject?.serviceWorker;
	} catch {
		return result({
			supported: null,
			registrationStatus: SERVICE_WORKER_REGISTRATION_STATUS.UNKNOWN,
			failureCode: 'service-worker-api-unavailable',
		});
	}

	if (!serviceWorker || typeof serviceWorker.getRegistration !== 'function') {
		return result({
			supported: false,
			registrationStatus: SERVICE_WORKER_REGISTRATION_STATUS.UNKNOWN,
			failureCode: 'service-worker-unsupported',
		});
	}

	let controlling = null;
	try {
		controlling = Boolean(serviceWorker.controller);
	} catch { /* Registration state may still be independently available. */ }

	try {
		const registration = await serviceWorker.getRegistration();
		if (!registration) {
			return result({
				supported: true,
				registrationStatus: SERVICE_WORKER_REGISTRATION_STATUS.ABSENT,
				active: false,
				controlling,
				waiting: false,
				installing: false,
			});
		}
		return result({
			supported: true,
			registrationStatus: SERVICE_WORKER_REGISTRATION_STATUS.PRESENT,
			active: Boolean(registration.active),
			controlling,
			waiting: Boolean(registration.waiting),
			installing: Boolean(registration.installing),
		});
	} catch {
		return result({
			supported: true,
			registrationStatus: SERVICE_WORKER_REGISTRATION_STATUS.UNKNOWN,
			controlling,
			failureCode: 'registration-query-failed',
		});
	}
}
