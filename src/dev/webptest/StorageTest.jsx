import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Options, readSettings } from './Options.jsx';
import { createMediaStore } from './mediaStore.js';
import { importBatch, measure, newSession, statistics, summarize } from './storageBenchmark.js';

const pageSize = 12;

function StoredImage({ item }) {
	const image = useRef();
	const [failed, setFailed] = useState(false);
	useEffect(() => {
		setFailed(false);
		if (!item.blob) return;
		const url = URL.createObjectURL(item.blob);
		image.current.src = url;
		return () => URL.revokeObjectURL(url);
	}, [item]);
	if (item.error) return <p role="alert">{item.error}</p>;
	return <>
		<img ref={image} alt={item.photo.name} hidden={failed} onError={() => setFailed(true)} />
		{failed && <p role="alert">Browser could not decode this WebP.</p>}
	</>;
}

function download(report) {
	const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
	const link = document.createElement('a');
	link.download = 'webp-storage.json';
	link.href = url;
	link.click();
	setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export function StorageTest({ busy, setBusy, sessionRef }) {
	const store = useRef();
	const controller = useRef();
	const session = sessionRef.current ??= newSession();
	const [photos, setPhotos] = useState([]);
	const [items, setItems] = useState([]);
	const [page, setPage] = useState(0);
	const [display, setDisplay] = useState(null);
	const viewer = useRef();
	useEffect(() => {
		if (display) viewer.current?.scrollIntoView({ block: 'nearest' });
	}, [display]);
	const [progress, setProgress] = useState(null);
	const [status, setStatus] = useState('');
	const [confirm, setConfirm] = useState(false);

	async function run(action) {
		setBusy(true);
		setConfirm(false);
		setStatus('');
		try {
			setStatus(await action());
		} catch (error) {
			setStatus(`Operation failed. ${error}`);
		} finally {
			setBusy(false);
		}
	}

	async function read(photo, variant) {
		try {
			const blob = await measure(session, variant + 'Read', photo, async () => {
				const value = await store.current.read(photo.id, variant);
				if (!value) throw new Error('Missing stored image. Refresh the collection.');
				return value;
			});
			return { photo, blob };
		} catch (error) {
			return { photo, error: String(error) };
		}
	}

	async function browse(target, records = photos) {
		setDisplay(null);
		const next = Math.max(0, Math.min(target, Math.ceil(records.length / pageSize) - 1));
		const start = next * pageSize;
		const rows = [];
		for (const photo of records.slice(start, start + pageSize)) {
			rows.push(await read(photo, 'thumbnail'));
		}
		setItems(rows);
		setPage(next);
	}

	async function refresh(target = 0) {
		const records = await measure(session, 'list', null, () => store.current.list());
		setPhotos(records);
		await browse(target, records);
	}

	useEffect(() => {
		store.current = createMediaStore();
		run(() => refresh());
		return () => {
			controller.current?.abort();
			store.current.close();
		};
	}, []);

	function submit(event) {
		event.preventDefault();
		const form = event.currentTarget;
		const input = form.elements.namedItem('photos');
		const files = Array.from(input.files);
		const settings = readSettings(form);
		run(async () => {
			setDisplay(null);
			setItems([]);
			const abort = new AbortController();
			controller.current = abort;
			let batch;
			try {
				batch = await importBatch(store.current, session, files, settings, abort.signal,
					(done, name) => setProgress({ done, name, total: files.length }));
			} finally {
				controller.current = null;
				setProgress(null);
				input.value = '';
			}
			await refresh();
			return `${batch.cancelled ? 'Cancelled' : 'Complete'} · ${batch.saved} saved · ${batch.failed} failed · ${batch.unprocessed} unprocessed`;
		});
	}

	function remove(photo) {
		run(async () => {
			await measure(session, photo ? 'delete' : 'clear', photo,
				() => photo ? store.current.remove(photo.id) : store.current.clear());
			await refresh(photo ? page : 0);
			return photo ? `Deleted ${photo.name}.` : 'All benchmark photos cleared.';
		});
	}

	const stats = useMemo(() => statistics(photos), [photos]);
	const summary = busy ? null : summarize(session);
	const latest = session.batches.at(-1);
	return <section>
		<h2>Disposable IndexedDB storage</h2>
		<p>Native Canvas WebP · Only resized pairs and metadata persist on this origin. Repeated imports add copies. Export session timings before reloading.</p>
		<form onSubmit={submit}>
			<fieldset disabled={busy}>
				<label>Local JPEG or PNG files
					<input type="file" name="photos" accept=".jpg,.jpeg,.png" multiple required />
				</label>
				<Options />
				<button class="btn-solid theme-primary" type="submit">Import photos</button>
			</fieldset>
		</form>
		{progress && <div>
			<progress aria-label="Processed files" value={progress.done} max={progress.total} />
			<p>{progress.done} of {progress.total} processed · {progress.name}</p>
			<button type="button" class="btn-outline" onClick={() => {
				controller.current?.abort();
				setStatus('Cancelling after the current operation…');
			}}>Cancel import</button>
		</div>}
		<p role="status">{status}</p>
		{!progress && latest?.failed > 0 && <details>
			<summary>{latest.failed} import errors in the latest batch</summary>
			<ul>{latest.files.filter(file => file.error).map((file, i) => <li key={i}>{file.name} · {file.error}</li>)}</ul>
		</details>}
		<h3>Stored pairs</h3>
		<p>{stats.count} photos · {stats.totalBytes} Blob bytes ({stats.displayBytes} display + {stats.thumbnailBytes} thumbnail)</p>
		<fieldset disabled={busy}>
			<button class="btn-outline" onClick={() => run(() => refresh())}>Refresh collection</button>
			<button class="btn-outline" onClick={() => download({ ...session, summary, storage: stats, inventory: photos })}>Download session JSON with filenames</button>
			{confirm ? <>
				<strong>Delete every stored benchmark pair?</strong>
				<button class="btn-solid theme-danger" onClick={() => remove(null)}>Yes, clear all pairs</button>
				<button class="btn-outline" onClick={() => setConfirm(false)}>Cancel</button>
			</> : <button class="btn-outline theme-danger" onClick={() => setConfirm(true)}>Clear Benchmark Data</button>}
		</fieldset>
		{summary && <details>
			<summary>Session timings · {summary.saved} saved · {summary.failed} failed</summary>
			<ul>{Object.entries(summary.timings).map(([action, entry]) =>
				<li key={action}>{action} · {entry.samples} samples · {entry.totalMs.toFixed(2)} ms total · {entry.meanMs.toFixed(2)} ms mean</li>)}</ul>
		</details>}
		{display && <figure ref={viewer} class="webptest-display" key={display.photo.id}>
			<figcaption>{display.photo.name} · {display.photo.display.width} × {display.photo.display.height}</figcaption>
			<StoredImage item={display} />
			<button class="btn-outline" onClick={() => setDisplay(null)}>Close image</button>
		</figure>}
		{items.length > 0 && <>
			<fieldset disabled={busy}>
				<button class="btn-outline" disabled={!page} onClick={() => run(() => browse(page - 1))}>Previous</button>
				Page {page + 1} of {Math.ceil(photos.length / pageSize)}
				<button class="btn-outline" disabled={(page + 1) * pageSize >= photos.length} onClick={() => run(() => browse(page + 1))}>Next</button>
			</fieldset>
			<div class="webptest-images">
				{items.map(item => <figure key={item.photo.id}>
					<StoredImage item={item} />
					<figcaption>#{item.photo.id} · {item.photo.name} · {item.photo.settings.quality}%</figcaption>
					<fieldset disabled={busy}>
						<button class="btn-outline" onClick={() => run(async () => setDisplay(await read(item.photo, 'display')))}>View display</button>
						<button class="btn-outline theme-danger" onClick={() => remove(item.photo)}>Delete pair</button>
					</fieldset>
				</figure>)}
			</div>
		</>}
	</section>;
}
