// UTC is a neutral frame for calendar and wall-clock fields, including DST gaps.
const calendar = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
const clock = new Intl.DateTimeFormat(undefined, { timeStyle: 'medium', timeZone: 'UTC' });
const timestamps = {
	short: new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }),
	medium: new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' }),
};

function calendarDay(value) {
	if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
	const date = new Date(`${value}T00:00:00Z`);
	return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value) ? date : null;
}

export function formatDateOnly(value) {
	const date = calendarDay(value);
	return date && calendar.format(date);
}

export function formatDateRange(first, last) {
	const start = calendarDay(first);
	const end = calendarDay(last);
	if (!start || !end) return null;
	return first === last ? calendar.format(start) : calendar.formatRange(start, end);
}

export function formatTime(value) {
	if (typeof value !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(value)) return null;
	return clock.format(new Date(`1970-01-01T${value}Z`));
}

export function formatTimestamp(value, timeStyle = 'medium') {
	const date = new Date(value);
	return value != null && Number.isFinite(date.getTime()) ? timestamps[timeStyle].format(date) : null;
}
