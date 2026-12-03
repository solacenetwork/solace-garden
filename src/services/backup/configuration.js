import { ValidationError } from '../../storage/errors.js';
import {
	DEFAULT_SHOW_WELCOME_AT_STARTUP,
	readShowWelcomeAtStartup,
} from '../welcomePreference.js';

export function validatePortableConfiguration(configuration) {
	if (!configuration || Object.getPrototypeOf(configuration) !== Object.prototype ||
		Object.keys(configuration).length !== 1 || !Object.hasOwn(configuration, 'preferences')) {
		throw new ValidationError('INVALID_PORTABLE_CONFIGURATION',
			'Portable configuration must contain only preferences.', { field: 'preferences' });
	}
	const { preferences } = configuration;
	if (!preferences || Object.getPrototypeOf(preferences) !== Object.prototype ||
		Object.keys(preferences).length !== 1 || !Object.hasOwn(preferences, 'showWelcomeAtStartup') ||
		typeof preferences.showWelcomeAtStartup !== 'boolean') {
		throw new ValidationError('INVALID_PORTABLE_PREFERENCES',
			'Portable preferences must contain only the showWelcomeAtStartup boolean.',
			{ field: 'preferences.showWelcomeAtStartup' });
	}
}

export function createPortableConfiguration(showWelcomeAtStartup = DEFAULT_SHOW_WELCOME_AT_STARTUP) {
	const configuration = { preferences: { showWelcomeAtStartup } };
	validatePortableConfiguration(configuration);
	return configuration;
}

export function capturePortableConfiguration(storage) {
	return createPortableConfiguration(readShowWelcomeAtStartup(storage).showWelcomeAtStartup);
}
