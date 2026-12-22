import DialogController from 'bootstrap/js/dist/dialog.js';
import { useId, useLayoutEffect, useRef } from 'preact/hooks';
import './Dialog.css';

export function Dialog({
	open = false, staticBackdrop = false, keyboard = true,
	className = '', title, children, footer, onDismiss, initialFocusRef,
}) {
	const titleId = useId();
	const elementRef = useRef(null);
	const closeRef = useRef(null);
	const controller = useRef(null);
	const latest = useRef();
	latest.current = { open, onDismiss, initialFocusRef };

	useLayoutEffect(() => {
		const element = elementRef.current;
		const instance = new DialogController(element, {
			backdrop: staticBackdrop ? 'static' : true,
			keyboard,
		});
		controller.current = instance;
		let closing = false;

		function handleShown(event) {
			if (event.target !== element) return;
			if (!latest.current.open) {
				void instance.hide();
				return;
			}
			const active = element.ownerDocument.activeElement;
			if (active === element || !element.contains(active)) {
				(latest.current.initialFocusRef?.current ?? closeRef.current).focus();
			}
		}

		function handleHide(event) {
			if (event.target !== element) return;
			// Route Bootstrap dismissal requests through the owner before hiding.
			if (latest.current.open) {
				event.preventDefault();
				latest.current.onDismiss?.();
			} else {
				closing = true;
			}
		}

		function handleHidden(event) {
			if (event.target !== element) return;
			const wasClosing = closing;
			closing = false;
			if (!latest.current.open) return;
			// show() is ignored during an exit transition. Native close bypasses hide.
			if (wasClosing) void instance.show();
			else latest.current.onDismiss?.();
		}

		element.addEventListener('shown.bs.dialog', handleShown);
		element.addEventListener('hide.bs.dialog', handleHide);
		element.addEventListener('hidden.bs.dialog', handleHidden);
		return () => {
			element.removeEventListener('shown.bs.dialog', handleShown);
			element.removeEventListener('hide.bs.dialog', handleHide);
			element.removeEventListener('hidden.bs.dialog', handleHidden);
			instance.dispose();
			controller.current = null;
		};
	}, [staticBackdrop, keyboard]);

	useLayoutEffect(() => {
		if (open) void controller.current.show();
		else if (elementRef.current.open) void controller.current.hide();
	}, [open, staticBackdrop, keyboard]);

	return (
		<dialog ref={elementRef} class={('dialog dialog-scrollable app-dialog ' + className).trim()} aria-labelledby={titleId}>
			<div class="dialog-header">
				<h2 class="dialog-title" id={titleId}>{title}</h2>
				<button ref={closeRef} type="button" class="btn-close" aria-label="Close"
					autofocus={!initialFocusRef} onClick={() => open && onDismiss?.()} />
			</div>
			<div class="dialog-body">{children}</div>
			{footer != null && <div class="dialog-footer">{footer}</div>}
		</dialog>
	);
}
