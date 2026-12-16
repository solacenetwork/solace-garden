import { useLayoutEffect, useRef } from 'preact/hooks';
import { Dialog } from './Dialog.jsx';

export function ConfirmDialog({
	open = false, staticBackdrop = true, keyboard = true, title, children,
	confirmLabel = 'Confirm', cancelLabel = 'Cancel', confirmTheme = 'primary', confirmDisabled = false,
	onConfirm, onCancel,
}) {
	const cancelRef = useRef(null);
	const decided = useRef(false);
	useLayoutEffect(() => {
		decided.current = false;
	}, [open]);

	function decide(callback) {
		if (!open || decided.current) return;
		decided.current = true;
		callback();
	}

	const cancel = () => decide(onCancel);
	return (
		<Dialog open={open} staticBackdrop={staticBackdrop} keyboard={keyboard}
			title={title} onDismiss={cancel} initialFocusRef={cancelRef}
			footer={<>
				<button ref={cancelRef} type="button" class="btn-outline" autofocus onClick={cancel}>
					{cancelLabel}
				</button>
				<button type="button" class={`btn-solid theme-${confirmTheme}`} disabled={confirmDisabled} onClick={() => !confirmDisabled && decide(onConfirm)}>
					{confirmLabel}
				</button>
			</>}>
			{children}
		</Dialog>
	);
}
