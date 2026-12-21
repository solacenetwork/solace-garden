import { renderableGardenColor, renderableGardenIcon } from '../gardenIdentity.js';

export function GardenIdentityBadge({ icon = null, color = null, className = '' }) {
	const iconName = renderableGardenIcon(icon);
	const ringColor = renderableGardenColor(color);
	return (
		<span
			class={`garden-identity-badge${className ? ` ${className}` : ''}`}
			style={{ '--garden-identity-color': ringColor }}
			aria-hidden="true"
		>
			<span class="garden-identity-badge__inner">
				<i class={`bi bi-${iconName}`}></i>
			</span>
		</span>
	);
}
