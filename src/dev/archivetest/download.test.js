import { afterEach, expect, it, vi } from 'vitest';
import { createArchiveDownload } from '../../utils/archiveDownload.js';
afterEach(() => vi.useRealTimers());
function browser() {
	const anchor = { click: vi.fn(), remove: vi.fn() };
	return { anchor, URL: { createObjectURL: vi.fn(() => 'blob:owned'), revokeObjectURL: vi.fn() },
		document: { createElement: () => anchor, body: { append: vi.fn() } }, setTimeout };
}
it('owns one URL for repeated downloads and delays revocation on immediate discard', () => {
	vi.useFakeTimers(); const api = browser(); const blob = new Blob(['same']);
	const download = createArchiveDownload(blob, 'same.zip', api);
	download.initiate(); download.initiate();
	expect(api.URL.createObjectURL).toHaveBeenCalledExactlyOnceWith(blob);
	expect(api.anchor.download).toBe('same.zip'); expect(api.anchor.href).toBe('blob:owned');
	expect(api.anchor.remove).toHaveBeenCalledTimes(2);
	download.dispose(); download.dispose();
	expect(api.URL.revokeObjectURL).not.toHaveBeenCalled();
	vi.advanceTimersByTime(30_000);
	expect(api.URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:owned');
});
it('releases an unused URL immediately on failed initiation and removes its anchor', () => {
	const api = browser(); api.anchor.click.mockImplementation(() => { throw new Error('blocked'); });
	const download = createArchiveDownload(new Blob(), 'file.zip', api);
	expect(() => download.initiate()).toThrow('blocked'); expect(api.anchor.remove).toHaveBeenCalledOnce();
	download.dispose(); expect(api.URL.revokeObjectURL).toHaveBeenCalledOnce();
});
it('does not allocate a URL until download and releases an older URL immediately', () => {
	vi.useFakeTimers(); const api = browser(); const download = createArchiveDownload(new Blob(), 'file.zip', api);
	download.dispose(); expect(api.URL.createObjectURL).not.toHaveBeenCalled();
	download.initiate(); vi.advanceTimersByTime(30_001); download.dispose();
	expect(api.URL.revokeObjectURL).toHaveBeenCalledOnce();
});
