import { useState } from 'preact/hooks';
import { defaults } from './benchmark.js';

export function readSettings(form) {
	return Object.fromEntries(Object.keys(defaults).map(key => [key, form.elements.namedItem(key).valueAsNumber]));
}

export function Options() {
	const [quality, setQuality] = useState(defaults.quality);
	return <>
		<label>Quality {quality}%<input type="range" name="quality" min="0" max="100" value={quality}
			onInput={event => setQuality(event.currentTarget.valueAsNumber)} /></label>
		{['display', 'thumbnail'].map(key => <label key={key}>Maximum {key} edge (px)
			<input type="number" name={key} required min="1" defaultValue={defaults[key]} />
		</label>)}
	</>;
}
