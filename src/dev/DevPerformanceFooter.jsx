import { createContext } from 'preact';
import { useContext, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { performanceEnabled, startRetrievals } from './thumbnailRetrievals.js';

export { performanceEnabled };
const Navigation = performanceEnabled && createContext(null);

export function PerformanceNavigation({ children }) {
	const { url } = useLocation();
	const next = useRef(null);
	useLayoutEffect(() => {
		// Capture pushState, replaceState and history traversal before route rendering.
		const begin = event => {
			const destination = new URL(event.destination.url);
			next.current = { url: destination.pathname + destination.search, start: event.timeStamp };
		};
		window.navigation?.addEventListener('navigate', begin);
		return () => window.navigation?.removeEventListener('navigate', begin);
	}, []);
	const navigation = useMemo(() => {
		const pending = next.current;
		next.current = {};
		if (!pending) return { type: 'Full reload', start: 0 };
		return { type: 'SPA', start: pending.url === url ? pending.start : performance.now() };
	}, [url]);
	return <Navigation.Provider value={navigation}>{children}</Navigation.Provider>;
}

// Snapshot real viewport intersections, including clipping by carousel scrollports.
// A slot can still be waiting for a storage read at this point.
export function measureThumbnails(root, selector, start, report) {
	const slots = root.querySelectorAll(selector);
	const waiting = new Set();
	let remaining = slots.length;
	let count = 0;
	let elapsed = null;
	let finished = false;
	let intersections, changes, timeout;

	function cancel() {
		finished = true;
		intersections?.disconnect();
		changes?.disconnect();
		clearTimeout(timeout);
	}

	function finish(incomplete = false) {
		if (finished) return;
		cancel();
		report({ count, elapsed, incomplete });
	}

	function settled(decoded) {
		if (finished) return;
		if (decoded) {
			count++;
			elapsed = Math.round(performance.now() - start);
		}
		if (--remaining === 0) finish();
	}

	function inspect() {
		for (const slot of waiting) {
			const image = slot.querySelector('img[src^="blob:"]');
			if (root.contains(slot) && !image && slot.querySelector('[data-dev-photo-pending]')) continue;
			waiting.delete(slot);
			// decode() also waits for loading and works after a cached load event.
			if (image?.decode && root.contains(slot)) image.decode().then(() => settled(true), () => settled(false));
			else settled(false);
		}
		if (!waiting.size) changes.disconnect();
	}

	if (!remaining || typeof IntersectionObserver === 'undefined') {
		finish(remaining > 0);
		return cancel;
	}
	timeout = setTimeout(() => finish(true), 15000);
	changes = new MutationObserver(inspect);
	intersections = new IntersectionObserver(entries => {
		if (finished) return;
		for (const entry of entries) {
			intersections.unobserve(entry.target);
			if (entry.isIntersecting && entry.intersectionRatio > 0) waiting.add(entry.target);
			else settled(false);
		}
		if (waiting.size) {
			changes.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
			inspect();
		}
	});
	for (const slot of slots) intersections.observe(slot);
	return cancel;
}

export function DevPerformanceFooter({ page, selector }) {
	const navigation = useContext(Navigation);
	const footer = useRef(null);
	const [content, setContent] = useState(null);
	const [photos, setPhotos] = useState(null);
	const [reads, setReads] = useState(null);
	useLayoutEffect(() => {
		setPhotos(null);
		setContent(Math.round(performance.now() - navigation.start));
		setReads(null);
		// Both tile loaders start in passive effects, after this layout effect.
		const retrievals = startRetrievals(setReads);
		const stop = measureThumbnails(footer.current.parentElement, selector, navigation.start, result => {
			retrievals.freeze();
			setPhotos(result);
		});
		return () => {
			retrievals.cancel();
			stop();
		};
	}, [navigation, selector]);

	const completion = !photos ? 'pending' : photos.incomplete ? 'incomplete' :
		photos.count ? `${photos.elapsed} ms` : 'N/A';
	const average = !reads || reads.pending ? 'pending' :
		reads.requests ? `${reads.average.toFixed(1)} ms` : 'N/A';
	return <footer ref={footer} aria-label="Development performance">
		<small>{page} · {navigation.type} · Initial content {content} ms · Thumbnails {completion} · Measured {photos?.count ?? '…'}</small>
		<br />
		<small>Thumbnail requests {reads?.requests ?? '…'} · Unique UUIDs {reads?.unique ?? '…'} · Peak concurrent {reads?.peak ?? '…'} · Average retrieval {average}</small>
	</footer>;
}
