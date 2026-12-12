// Browser behavior belongs to the bench, never to the reusable export service.
export function createArchiveDownload(blob, filename, browser = globalThis) {
	let url;
	let lastInitiated = 0;
	return {
		initiate() {
			url ??= browser.URL.createObjectURL(blob);
			const anchor = browser.document.createElement('a');
			anchor.href = url;
			anchor.download = filename;
			try {
				browser.document.body.append(anchor);
				anchor.click();
				lastInitiated = Date.now();
			} finally { anchor.remove(); }
		},
		dispose() {
			if (!url) return;
			const ownedUrl = url;
			url = undefined;
			// Allow an initiated download to acquire the Blob even if navigation or
			// recapture immediately discards the result. The timer retains only a URL.
			const delay = Math.max(0, 30_000 - (Date.now() - lastInitiated));
			if (delay) browser.setTimeout(() => browser.URL.revokeObjectURL(ownedUrl), delay);
			else browser.URL.revokeObjectURL(ownedUrl);
		},
	};
}
