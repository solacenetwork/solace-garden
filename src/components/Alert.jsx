import { useEffect, useRef, useState } from 'preact/hooks';
import './Alert.css';

const icons = {
	info: 'bi-info-circle-fill',
	success: 'bi-check-circle-fill',
	warning: 'bi-exclamation-triangle-fill',
	danger: 'bi-exclamation-octagon-fill',
};

export function Alert({
	type = 'info', title, message, children, icon, dismissible = false, onDismiss, urgent = false,
}) {
	const [ready, setReady] = useState(false);
	const [dismissed, setDismissed] = useState(false);
	const closing = useRef(false);
	// Establish the live region before inserting its initial announcement.
	useEffect(() => setReady(true), []);
	if (dismissed) return null;

	function dismiss() {
		if (closing.current) return;
		closing.current = true;
		setDismissed(true);
		onDismiss?.();
	}

	const theme = Object.hasOwn(icons, type) ? type : 'info';
	return (
		<div class={`alert theme-${theme} garden-alert`}>
			{icon !== false && <i class={`bi ${icon ?? icons[theme]}`} aria-hidden="true" />}
			<div class="garden-alert__content" role={urgent ? 'alert' : 'status'} aria-atomic="true">
				{ready && (
					<>
						{title && <strong class="alert-heading">{title}</strong>}
						{children ?? message}
					</>
				)}
			</div>
			{dismissible && (
				<button type="button" class="garden-alert__close" aria-label="Dismiss alert" onClick={dismiss}>
					<i class="bi bi-x-lg" aria-hidden="true" />
				</button>
			)}
		</div>
	);
}
