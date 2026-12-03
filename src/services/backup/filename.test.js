import { expect, it } from 'vitest';
import { formatBackupFilename } from './filename.js';

it.each([
	[[2026, 0, 2, 3, 4, 5, 987], '2026-01-02_030405'],
	[[2026, 10, 30, 23, 59, 59, 999], '2026-11-30_235959'],
	[[2026, 10, 30, 24, 0, 0, 0], '2026-12-01_000000'],
	[[2026, 11, 31, 24, 0, 0, 0], '2027-01-01_000000'],
	[[2028, 1, 29, 12, 1, 9, 100], '2028-02-29_120109'],
])('formats local components %j as %s', (parts, stamp) => {
	const instant = new Date(...parts);
	const timestamp = instant.toISOString();
	expect(formatBackupFilename(instant)).toBe(`solace_garden_backup_${stamp}.zip`);
	expect(instant.toISOString()).toBe(timestamp);
});

it('rejects an invalid date', () => {
	expect(() => formatBackupFilename(new Date(NaN))).toThrow(RangeError);
});
