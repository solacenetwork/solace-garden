import { useState } from 'preact/hooks';
import { CaptureDialog, CaptureImage } from '../../components/CaptureDialog.jsx';
import { PageHeader } from '../../components/PageHeader.jsx';

function size({ width, height }) {
	return width + ' × ' + height;
}

function Review({ photo, thumbnail = false }) {
	return <>
		<p>Frame {size(photo.source)} · Processing {photo.duration} ms</p>
		<p>Display {size(photo.display)} · {photo.displayBlob.size} bytes</p>
		<CaptureImage blob={photo.displayBlob} alt="Captured photograph" />
		{thumbnail && <>
			<p>Thumbnail {size(photo.thumb)} · {photo.thumbBlob.size} bytes</p>
			<CaptureImage blob={photo.thumbBlob} alt="Captured thumbnail" />
		</>}
	</>;
}

export function CapturePrototype() {
	const [photo, setPhoto] = useState(null);
	return <section class="workspace-page capture-prototype">
		<a href="/dev/">Developer Tools</a>
		<PageHeader title="In-app capture prototype" description="Rear camera preferred · 1920 × 1080 requested · Video only. Photos stay in memory until replaced or you leave." />
		<CaptureDialog DiagnosticReview={Review} onUse={setPhoto} />
		<a href="/dev/camera">Camera diagnostics</a>
		{photo && <Review photo={photo} thumbnail />}
	</section>;
}
