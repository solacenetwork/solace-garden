import { useEffect, useRef, useState } from 'preact/hooks';
import { create, registerPlugin, FileStatus } from 'filepond';
import validateType from 'filepond-plugin-file-validate-type';
import preview from 'filepond-plugin-image-preview';
import 'filepond/dist/filepond.min.css';
import 'filepond-plugin-image-preview/dist/filepond-plugin-image-preview.css';
import { benchmark, inputType } from './benchmark.js';
import { StorageTest } from './StorageTest.jsx';
import { Options, readSettings } from './Options.jsx';
import './style.css';

registerPlugin(validateType, preview);

function release(urls) {
	for (const url of urls.values()) URL.revokeObjectURL(url);
	urls.clear();
}

function Results({ report, urls }) {
	const { wasm } = report;
	return <section>
		<h2>Results at {report.settings.quality}% quality</h2>
		<p>jSquash WebP {wasm.version} · {wasm.binary} · initialization {wasm.initMs.toFixed(2)} ms</p>
		{wasm.error && <p role="alert">WASM failed to initialize. {wasm.error}</p>}
		<a href={urls.get('json')} download="webp-benchmark.json">Download JSON including filenames</a>
		{report.images.map((image, index) => <article key={index}>
			<h3>{image.name}</h3>
			<p>{image.mime} · {image.bytes} bytes · reported type {image.declaredMime || 'unknown'}</p>
			{image.error ? <p>Input failed. {image.error}</p> : <>
				<p>{image.width} × {image.height} · decode {image.decodeMs.toFixed(2)} ms</p>
				{image.variants.map(variant => <section key={variant.variant}>
					<h4>{variant.variant} · {variant.width} × {variant.height}</h4>
					{variant.error ? <p>Resize failed. {variant.error}</p> : <>
						<p>Resize and pixel readback {variant.resizeAndReadMs.toFixed(2)} ms</p>
						<div class="webptest-images">
							<figure><figcaption>Original</figcaption>
								<img loading="lazy" src={urls.get(index)} alt={image.name} />
							</figure>
							{variant.outputs.map(output => <figure key={output.encoder}>
								<figcaption>{output.encoder}</figcaption>
								{output.error ? <p>Encoding failed. {output.error}</p> : <>
									<img loading="lazy" src={urls.get(output.download)} alt={output.encoder + ' ' + variant.variant} />
									{!output.webp && <strong>Not verified WebP. Exclude from comparison.</strong>}
									<p>{output.mime || 'unknown MIME'} · {output.bytes} bytes<br />
										{output.reductionPercent.toFixed(2)}% reduction · {output.encodeMs.toFixed(2)} ms</p>
									<a href={urls.get(output.download)} download={output.download}>Download {output.encoder} {variant.variant}</a>
								</>}
							</figure>)}
						</div>
					</>}
				</section>)}
			</>}
		</article>)}
	</section>;
}

export function WebpTest() {
	const [storage, setStorage] = useState(false);
	const [busy, setBusy] = useState(false);
	const session = useRef(null);
	return <main class="webptest container py-4">
		<h1>WebP benchmark</h1>
		<label>Benchmark mode
			<select disabled={busy} value={storage ? 'storage' : 'compare'}
				onChange={event => setStorage(event.currentTarget.value === 'storage')}>
				<option value="compare">Encoder comparison</option>
				<option value="storage">IndexedDB storage</option>
			</select>
		</label>
		{storage ? <StorageTest busy={busy} setBusy={setBusy} sessionRef={session} />
			: <Comparison busy={busy} setBusy={setBusy} />}
	</main>;
}

function Comparison({ busy, setBusy }) {
	const host = useRef();
	const pond = useRef();
	const urls = useRef(new Map());
	const [status, setStatus] = useState('');
	const [report, setReport] = useState(null);

	useEffect(() => {
		const picker = create({
			allowMultiple: true, allowPaste: false, allowProcess: false, instantUpload: false,
			acceptedFileTypes: ['image/jpeg', 'image/png'],
			dropValidation: true, beforeDropFile: file => file instanceof File,
			fileValidateTypeDetectType: inputType,
			onerror: error => setStatus(error.main || String(error)),
		});
		picker.appendTo(host.current);
		pond.current = picker;
		return () => {
			pond.current = null;
			picker.destroy();
			release(urls.current);
		};
	}, []);

	async function run(event) {
		event.preventDefault();
		const picker = pond.current;
		const items = picker.getFiles();
		if (!items.length || items.some(item => item.status !== FileStatus.IDLE)) {
			setStatus('Add JPEG or PNG files and wait for loading to finish. Remove any failed files.');
			return;
		}
		const files = items.map(item => item.file);
		const settings = readSettings(event.currentTarget);
		setBusy(true);
		picker.disabled = true;
		setReport(null);
		release(urls.current);
		setStatus('Initializing WebAssembly…');
		try {
			const result = await benchmark(files, settings, urls.current, setStatus);
			files.forEach((file, index) => urls.current.set(index, URL.createObjectURL(file)));
			urls.current.set('json', URL.createObjectURL(new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' })));
			setReport(result);
			setStatus('Run complete. Check each result for errors or fallback formats.');
		} catch (error) {
			release(urls.current);
			setStatus(`Run failed. ${error}`);
		} finally {
			if (pond.current) picker.disabled = false;
			else release(urls.current);
			setBusy(false);
		}
	}

	return <section>
		<h2>WebP encoder benchmark</h2>
		<p>Development only · Choose local JPEG or PNG files. Images stay in this tab. A new run or switching modes discards comparison results.</p>
		<div ref={host} />
		<form onSubmit={run}>
			<fieldset disabled={busy}>
				<Options />
				<button class="btn-solid theme-primary" type="submit">Run comparison</button>
			</fieldset>
		</form>
		<p role="status">{status}</p>
		{report && <Results report={report} urls={urls.current} />}
	</section>;
}
