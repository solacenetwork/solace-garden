import { Alert } from '../../components/Alert.jsx';

// Every prompt belongs to one attempt. Dismissal and page teardown must
// settle it exactly once, including while a dialog is transitioning.
export function requestDecision(signal, show, details, onDecline) {
	signal.throwIfAborted();
	return new Promise(resolve => {
		let answered = false;
		function cancel() { answer(false); }
		function answer(yes) {
			if (answered) return;
			answered = true;
			signal.removeEventListener('abort', cancel);
			show(null);
			if (!yes) onDecline?.();
			resolve(yes);
		}
		signal.addEventListener('abort', cancel);
		show({ ...details, answer });
	});
}

export function storageWarning(capacity, insufficient = capacity.status === 'insufficient') {
	if (insufficient) {
		return `Garden estimates it needs ${capacity.requiredBytes.toLocaleString()} bytes, but only ${capacity.availableBytes.toLocaleString()} bytes may be available. Restore may fail.`;
	}
	return capacity.status === 'unavailable' ? 'Garden could not estimate available storage.' : null;
}

export function quotaDecision(decision, cancelRef) {
	return decision?.kind === 'quota' && <>
		<Alert type="warning">{decision.warning}</Alert>
		<button ref={cancelRef} type="button" class="btn-outline" onClick={() => decision.answer(false)}>Cancel</button>
		<button type="button" class="btn-solid theme-primary" onClick={() => decision.answer(true)}>Continue Anyway</button>
	</>;
}

export function verifiedChecks(staged) {
	const checks = ['Backup verified'];
	if (staged) checks.push('Temporary copy prepared', 'Temporary copy checked');
	return <ul class="list-unstyled">
		{checks.map(check => (
			<li key={check}><i class="bi bi-check-circle-fill fg-success" aria-hidden="true" /> {check}</li>
		))}
	</ul>;
}

export function backupProgress(message, cancel) {
	return <div class="backup-progress">
		{message && <progress aria-label={message} />}
		{cancel && <button class="btn-outline" type="button" onClick={cancel}>Cancel</button>}
	</div>;
}
