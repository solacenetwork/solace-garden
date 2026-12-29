export function formatStorage(bytes) {
	const units = ['B', 'KB', 'MB', 'GB', 'TB'];
	let index = 0;
	while (bytes >= 1000 && index < units.length - 1) {
		bytes /= 1000;
		index++;
	}
	return `${bytes.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${units[index]}`;
}
