import { useState } from 'preact/hooks';
import { MediaLibraryPicker } from '../components/MediaLibraryPicker.jsx';

export default function MediaPickerPreview() {
	const [mode, setMode] = useState(null);
	const [values, setValues] = useState({ single: [], multiple: [] });
	const multiple = mode === 'multiple';
	return <>
		<h2>Media picker preview</h2>
		{Object.keys(values).map(key => <p key={key}>
			<button type="button" class="btn-outline theme-primary" onClick={() => setMode(key)}>
				{key === 'single' ? 'Pick one' : 'Pick multiple'}
			</button>{' '}
			<output style={{ overflowWrap: 'anywhere' }}>{values[key].join(', ') || 'None confirmed'}</output>
		</p>)}
		<MediaLibraryPicker open={!!mode} multiple={multiple} initialMediaIds={values[mode]}
			title={multiple ? 'Select photographs' : 'Choose a cover'} confirmLabel={multiple ? 'Add photos' : 'Use photo'}
			onCancel={() => setMode(null)} onConfirm={ids => {
				setValues({ ...values, [mode]: ids });
				setMode(null);
			}} />
	</>;
}
