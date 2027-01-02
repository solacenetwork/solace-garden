// Reads already sent to storage cannot be cancelled. Count them until they
// settle, but discard their results if the slide has left the window.
export function displayWindow(media, records, update) {
	const slots = new Map();
	let reads = 0;

	async function load(index, slot) {
		reads++;
		try {
			const blob = await (records[index].kind === 'map' ? media.getMapDisplay(records[index].id) : media.getPhotoDisplay(records[index].id));
			if (slots.get(index) !== slot) return;
			slot.url = blob && URL.createObjectURL(blob);
		} catch {
			slot.url = null;
		} finally {
			reads--;
			if (slots.get(index) === slot) update(index, slot.url || false);
			pump();
		}
	}

	function pump() {
		for (const [index, slot] of slots) {
			if (reads === 3) break;
			if (slot.started) continue;
			slot.started = true;
			void load(index, slot);
		}
	}

	function release(index) {
		const slot = slots.get(index);
		slots.delete(index);
		update(index, null);
		if (slot.url) URL.revokeObjectURL(slot.url);
	}

	return {
		move(current) {
			for (const index of slots.keys()) {
				if (Math.abs(index - current) > 1) release(index);
			}
			for (const index of [current, current - 1, current + 1]) {
				if (records[index] && !slots.has(index)) slots.set(index, {});
			}
			pump();
		},
		dispose() {
			for (const index of slots.keys()) release(index);
		},
	};
}
