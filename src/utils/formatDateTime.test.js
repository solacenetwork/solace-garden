import { execFileSync } from 'node:child_process';
import { expect, it } from 'vitest';
import { formatDateOnly, formatDateRange, formatTime, formatTimestamp } from './formatDateTime.js';

it.each(['America/Los_Angeles', 'Pacific/Kiritimati'])('preserves calendar and capture fields in %s while localizing instants', timeZone => {
	// Start with the target timezone before Intl initializes, without changing other tests.
	const output = execFileSync(process.execPath, ['--input-type=module', '-e', `
		import * as display from './src/utils/formatDateTime.js';
		console.log(JSON.stringify([
			display.formatDateOnly('2024-03-10'),
			display.formatTime('02:30:45'),
			display.formatTimestamp('2024-03-10T00:30:45Z'),
			display.formatDateRange('2024-03-10', '2024-03-11'),
		]));
	`], { env: { ...process.env, TZ: timeZone, LC_ALL: 'de_DE.UTF-8', LANG: 'de_DE.UTF-8' }, encoding: 'utf8' });
	const calendar = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeZone: 'UTC' });
	const instant = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'medium', timeZone });
	expect(JSON.parse(output)).toEqual([
		calendar.format(Date.UTC(2024, 2, 10)),
		'02:30:45',
		instant.format(Date.UTC(2024, 2, 10, 0, 30, 45)),
		calendar.formatRange(Date.UTC(2024, 2, 10), Date.UTC(2024, 2, 11)),
	]);
});

it('collapses one-day ranges and omits missing or invalid fields', () => {
	expect(formatDateRange('2024-02-29', '2024-02-29')).toBe(formatDateOnly('2024-02-29'));
	expect(formatDateOnly('2023-02-29')).toBeNull();
	expect(formatDateRange(null, '2024-02-29')).toBeNull();
	expect(formatTime(null)).toBeNull();
	expect(formatTimestamp('invalid', 'short')).toBeNull();
});
