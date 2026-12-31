import { useEffect, useState } from 'preact/hooks';
import { getBuildInfo } from '../buildInfo.js';
import { ARCHIVE_TEST_PATH } from './archivetest/route.js';
import { CAROUSEL_POC_PATH } from './carousel/route.js';
import { HUBTEST_PATH } from './hubtest/route.js';
import { WIZARD_PREVIEW_PATH } from './wizard/route.js';
import { WEBP_TEST_PATH } from './webptest/route.js';

export const toolGroups = [
	['Camera and photos', [
		['/dev/camera', 'Camera diagnostics', 'Start or stop local recording and export the event log.'],
		['/dev/capture', 'In-app capture', 'Inspect frame size, processing time and thumbnails in memory.'],
		[WEBP_TEST_PATH, 'WebP benchmark', 'Measure encoding and storage in a separate test database.'],
	]],
	...(import.meta.env.DEV ? [
		['Archives', [
			['/dev/mediafixture', 'Sample media fixture', 'Verify and export curated photos without changing storage.'],
			[ARCHIVE_TEST_PATH, 'Archive test bench', 'Exercise archive operations with Garden storage.'],
			['/dev/octet', 'Download test', 'Download the local SGA fixture as an octet stream.'],
		]],
		['Interface previews', [
			[CAROUSEL_POC_PATH, 'Carousel', 'Explore garden card scrolling.'],
			[HUBTEST_PATH, 'Garden Hub', 'Compare compact and expanded collections.'],
			[WIZARD_PREVIEW_PATH, 'Wizard', 'Preview guided garden creation.'],
			['/src/dev/garden-types-preview.html', 'Garden types', 'Try the selector with local Garden types.'],
		]],
	] : []),
];

export function DeveloperTools() {
	const build = getBuildInfo();
	const [online, setOnline] = useState(navigator.onLine);
	const installed = navigator.standalone || window.matchMedia('(display-mode: standalone)').matches;
	useEffect(() => {
		const update = () => setOnline(navigator.onLine);
		window.addEventListener('online', update);
		window.addEventListener('offline', update);
		return () => {
			window.removeEventListener('online', update);
			window.removeEventListener('offline', update);
		};
	}, []);

	return <main class="container py-4">
		<a href="/">Back to Garden</a>
		<h1>Developer Tools</h1>
		{build.configuration === 'diagnostic' && <span class="badge badge-outline">Diagnostic Build</span>}
		<p>Garden {build.version} · {build.buildId}</p>
		<p role="status">{online ? 'Online' : 'Offline'} · {installed ? 'Installed PWA' : 'Browser'}</p>
		<div style={{ display: 'grid', gap: '1rem', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 18rem), 1fr))' }}>
			{toolGroups.map(([title, tools]) => <section class="card" key={title}>
				<div class="card-body">
					<h2>{title}</h2>
					{tools.map(([href, name, description]) => <p key={href}>
						<a href={href}>{name}</a><br />{description}
					</p>)}
				</div>
			</section>)}
		</div>
	</main>;
}
