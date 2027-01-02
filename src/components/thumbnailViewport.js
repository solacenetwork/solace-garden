// One observer per collection. Queue elements only, never Blobs.
export function thumbnailViewport(media, options = {}) {
	const tiles = new Map();
	const queued = new Set();
	let reads = 0;
	let observer;

	function release(tile) {
		if (tile.url) URL.revokeObjectURL(tile.url);
		tile.url = null;
		tile.request = null;
	}

	async function load(tile, request) {
		reads++;
		try {
			const blob = await (options.maps ? media.getMapGridThumbnail(tile.id) : media.getGridThumbnail(tile.id));
			if (tile.request !== request) return;
			tile.url = blob && URL.createObjectURL(blob);
			tile.show(tile.url || false);
		} catch {
			if (tile.request === request) tile.show(false);
		} finally {
			reads--;
			pump();
		}
	}

	function pump() {
		while (reads < 4 && queued.size) {
			const tile = queued.values().next().value;
			queued.delete(tile);
			tile.request = Symbol();
			void load(tile, tile.request);
		}
	}

	function update(entries) {
		for (const { target, isIntersecting } of entries) {
			const tile = tiles.get(target);
			if (!tile) continue;
			if (isIntersecting) {
				if (!tile.request) queued.add(tile);
			} else {
				queued.delete(tile);
				release(tile);
				tile.show(null);
			}
		}
		pump();
	}

	return {
		observe(element, id, show) {
			const tile = { id, show };
			tiles.set(element, tile);
			observer ??= new IntersectionObserver(update, { rootMargin: '180px', ...options });
			observer.observe(element);
			return () => {
				observer.unobserve(element);
				tiles.delete(element);
				queued.delete(tile);
				release(tile);
				if (!tiles.size) observer.disconnect();
			};
		},
		failed(element, url) {
			const tile = tiles.get(element);
			if (tile?.url !== url) return;
			release(tile);
			tile.show(false);
		},
	};
}
