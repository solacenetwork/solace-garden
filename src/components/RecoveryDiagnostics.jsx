import { useRef, useState } from 'preact/hooks';

export function RecoveryDiagnostics({ report }) {
	const diagnosticsField = useRef(null);
	const [copyStatus, setCopyStatus] = useState('');
	const diagnostics = JSON.stringify(report, null, 2);
	async function copyDiagnostics() {
		try {
			if (globalThis.navigator?.clipboard?.writeText) {
				await globalThis.navigator.clipboard.writeText(diagnostics);
			} else {
				diagnosticsField.current.focus();
				diagnosticsField.current.select();
				if (!document.execCommand('copy')) throw new Error('Copy unavailable');
			}
			setCopyStatus('Technical diagnostics copied.');
		} catch {
			diagnosticsField.current.focus();
			diagnosticsField.current.select();
			setCopyStatus('Select and copy the technical diagnostics below.');
		}
	}

	return (
		<details class="mt-4">
			<summary>Technical diagnostics</summary>
			<p>No Garden records are included. Nothing is sent automatically.</p>
			<button type="button" class="btn-outline" onClick={copyDiagnostics}>Copy technical diagnostics</button>
			<p role="status">{copyStatus}</p>
			<label for="storage-diagnostics">Technical diagnostics to copy</label>
			<textarea id="storage-diagnostics" class="w-100" rows="10" readOnly value={diagnostics} ref={diagnosticsField} />
		</details>
	);
}
