import { queueFlashMessage } from '../flashMessages.js';
import { writeShowWelcomeAtStartup } from '../welcomePreference.js';

export function factoryResetStartup(history = globalThis.history) {
	history.replaceState(null, '', '/welcome');
	queueFlashMessage('/welcome', {
		type: 'info', dismissible: true,
		message: 'Remember to create regular backups through Settings → Backup & Restore.',
	});
}

export async function restoreStartup(session, history = globalThis.history) {
	const { status } = session.recovery ?? {};
	const backup = '/settings/backup';
	function deliver(path, type, message) {
		queueFlashMessage(path, { type, message, dismissible: true });
	}
	function destination(path) {
		history.replaceState(null, '', path);
		return true;
	}

	if (status === 'rolled-back') {
		deliver(backup, 'warning', 'Garden could not verify the restored data and automatically returned to your previous data.');
		return destination(backup);
	}
	if (session.pendingPreferences) {
		let result;
		try {
			result = await session.acknowledgeRestore(writeShowWelcomeAtStartup);
		} catch {
			deliver('/settings', 'warning', 'Garden could not finish processing the Welcome preference. Restart Garden to retry.');
			return destination('/settings');
		}
		if (result) {
			deliver('/settings', 'success', 'Your Garden data was restored.');
			const warnings = session.recovery?.recordWarnings;
			if (warnings?.length) deliver('/settings', 'warning', `Review these restored records. ${warnings.join(' ')}`);
			if (!result.applied) deliver('/settings', 'warning', 'Could not save the Welcome screen preference. Review it on the Welcome screen.');
			if (status === 'cleanup-pending') {
				deliver('/settings', 'warning', 'Your previous data still occupies storage. Close other Garden instances and restart before restoring again.');
			}
			return destination('/settings');
		}
	}
	if (['discarded', 'missing', 'abandoned'].includes(status)) {
		deliver(backup, 'warning', 'Restore did not finish. Your backup was not activated. You can try restoring it again.');
		for (const warning of session.recovery?.warnings ?? []) deliver(backup, 'warning', warning.message);
		return destination(backup);
	}
	if (status === 'pending') {
		deliver(backup, 'warning', 'Cleanup is still pending. Close other Garden instances and restart to finish cleanup.');
		return destination(backup);
	}
	return false;
}
