import { GardenBrand } from './GardenBrand';
import { HeaderToolbar } from './HeaderToolbar.jsx';

export function Header({ children } = {}) {
	return (
		<header class="app-header">
			<div class="app-header__inner">
				<GardenBrand />
				<HeaderToolbar />
			</div>
		{children}
		</header>
	);
}
