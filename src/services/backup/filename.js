export function formatBackupFilename(instant) {
	const pad = (value, digits = 2) => String(value).padStart(digits, '0');
	const year = instant.getFullYear();
	if (!Number.isInteger(year) || year < 0 || year > 9999) {
		throw new RangeError('Backup filename requires a valid date with a four-digit local year.');
	}
	const date = [pad(year, 4), pad(instant.getMonth() + 1), pad(instant.getDate())].join('-');
	const time = [instant.getHours(), instant.getMinutes(), instant.getSeconds()].map((value) => pad(value)).join('');
	return `solace_garden_backup_${date}_${time}.sga`;
}
