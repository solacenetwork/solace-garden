import { performanceEnabled, PerformanceNavigation } from './dev/DevPerformanceFooter.jsx';
import { factoryResetStartup, restoreStartup } from './services/backup/restoreStartup.js';
import { cameraRecorder, traceCamera } from './dev/camera/recorder.js';
import { CapturePrototype } from './dev/camera/CapturePrototype.jsx';
import { CameraDiagnostics, RecordingIndicator } from './dev/camera/CameraDiagnostics.jsx';
import { getBuildInfo } from './buildInfo.js';
import { render } from 'preact';
import { LocationProvider, Router, Route } from 'preact-iso';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import { Header } from './components/Header.jsx';
import { PwaUpdateNotice } from './components/PwaUpdateNotice.jsx';
import { EXPANDED_NAVIGATION_QUERY, StandardNavigation } from './components/StandardNavigation.jsx';
import { StorageRecoveryScreen } from './components/StorageRecoveryScreen.jsx';
import { InterfaceModeProvider, useInterfaceMode } from './context/InterfaceModeContext.jsx';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { Gallery } from './pages/Gallery.jsx';
import { GalleryImportFeedback } from './components/OperationFeedback.jsx';
import { GalleryImportContext } from './context/GalleryImportContext.js';
import { createGalleryImport } from './services/galleryImport.js';
import { StorageProvider, useStorage } from './context/StorageContext.jsx';
import { applicationRoutes } from './routes.js';
import { Home } from './pages/Home/index.jsx';
import { Lists } from './pages/Lists/index.jsx';
import { Gardens, GardenDetail, GardenDrafts } from './pages/Gardens/index.jsx';
import { CreateGarden, QuickStartGarden } from './pages/Gardens/CreateGarden.jsx';
import { GardenDraftRoute, NewGardenDraftRoute } from './pages/Gardens/FullGardenCreation.jsx';
import { EditGarden } from './pages/Gardens/EditGarden.jsx';
import { Locations } from './pages/Locations/index.jsx';
import { Plants } from './pages/Plants/index.jsx';
import { EditNote, NewNote, NewNoteDraft, Notes } from './pages/Notes/index.jsx';
import { PlaceholderPage } from './pages/PlaceholderPage.jsx';
import { Backup } from './pages/Backup/index.jsx';
import { Settings } from './pages/Settings/index.jsx';
import { Templates } from './pages/Templates/index.jsx';
import { Welcome } from './pages/Welcome/index.jsx';
import { Help } from './pages/Help/index.jsx';
import { About } from './pages/About/index.jsx';
import { Harvest } from './pages/Harvest/index.jsx';
import { Search } from './pages/Search/index.jsx';
import { NotFound } from './pages/_404.jsx';
import { applyWelcomeStartupPreference } from './services/welcomePreference.js';
import { CAROUSEL_POC_PATH } from './dev/carousel/route.js';
import { HUBTEST_PATH } from './dev/hubtest/route.js';
import { WIZARD_PREVIEW_PATH } from './dev/wizard/route.js';
import { ARCHIVE_TEST_PATH } from './dev/archivetest/route.js';
import { WEBP_TEST_PATH } from './dev/webptest/route.js';
import './style.css';

const pageComponents = {
	home: Home,
	gallery: Gallery,
	...(__DIAGNOSTICS__ && {
		'camera-diagnostics': CameraDiagnostics,
		'capture-prototype': CapturePrototype,
	}),
	plants: Plants,
	lists: Lists,
	locations: Locations,
	gardens: Gardens,
	'garden-new': CreateGarden,
	'garden-quickstart': QuickStartGarden,
	'garden-drafts': GardenDrafts,
	'garden-wizard-new': () => <NewGardenDraftRoute mode="wizard" />,
	'garden-advanced-new': () => <NewGardenDraftRoute mode="advanced" />,
	'garden-wizard': (props) => <GardenDraftRoute {...props} mode="wizard" />,
	'garden-advanced': (props) => <GardenDraftRoute {...props} mode="advanced" />,
	'garden-edit': EditGarden,
	'garden-detail': GardenDetail,
	notes: Notes,
	'note-new': NewNote,
	'note-new-draft': NewNoteDraft,
	'note-edit': EditNote,
	settings: Settings,
	backup: Backup,
	templates: Templates,
	welcome: Welcome,
	help: Help,
	about: About,
	harvest: Harvest,
	search: Search,
};

function AppShell() {
	const { preference, effectiveMode } = useInterfaceMode();
	const { media, mediaAvailable } = useStorage();
	const batch = useMemo(() => createGalleryImport(mediaAvailable ? media : null), [media, mediaAvailable]);
	const desktop = useMemo(() => globalThis.matchMedia?.(EXPANDED_NAVIGATION_QUERY), []);
	const [wide, setWide] = useState(desktop?.matches);
	useEffect(() => {
		const update = () => setWide(desktop.matches);
		desktop?.addEventListener('change', update);
		return () => desktop?.removeEventListener('change', update);
	}, [desktop]);
	const expanded = effectiveMode === 'standard' && wide;

	return (
		<div
			class={`app-shell app-shell--${effectiveMode}`}
			data-interface-mode={effectiveMode}
			data-interface-preference={preference}
		>
			<Header>{!expanded && <GalleryImportFeedback batch={batch} compact />}</Header>
			<div class="app-workspace">
				{effectiveMode === 'standard' && <StandardNavigation>{expanded && <GalleryImportFeedback batch={batch} />}</StandardNavigation>}
				<main id="main-content" class="app-main">
					<GalleryImportContext.Provider value={batch}>
						<Router>
							{applicationRoutes.map((route) => (
								<Route
									key={route.path}
									path={route.path}
									component={pageComponents[route.view] ?? PlaceholderPage}
								/>
							))}
							<Route default component={NotFound} />
						</Router>
					</GalleryImportContext.Provider>
				</main>
			</div>
		</div>
	);
}

// The standalone index must load before Garden storage, outside the SPA router.
const gardenScope = __DIAGNOSTICS__ ? /^(?!\/dev\/?(?:[?#]|$))/ : undefined;

export function App({ storage, onReady }) {
	return (
		<>
			{storage.status === 'recovery-required'
				? <StorageRecoveryScreen recovery={storage} onReady={onReady} />
				: <LocationProvider scope={gardenScope}>
					<StorageProvider storage={storage}>
						<InterfaceModeProvider>
							{import.meta.env.DEV && performanceEnabled ? <PerformanceNavigation><AppShell /></PerformanceNavigation> : <AppShell />}
						</InterfaceModeProvider>
					</StorageProvider>
				</LocationProvider>}
			<PwaUpdateNotice />
			{__DIAGNOSTICS__ && <RecordingIndicator />}
		</>
	);
}

function ToolLink() {
	return <nav class="container py-4"><a href="/dev/">Developer Tools</a></nav>;
}

async function startApplication() {
	if (__DIAGNOSTICS__) cameraRecorder.initialize(globalThis, getBuildInfo());
	const root = document.getElementById('app');

	if (__DIAGNOSTICS__ && ['/dev', '/dev/'].includes(globalThis.location?.pathname)) {
		const { DeveloperTools } = await import('./dev/DeveloperTools.jsx');
		render(<><DeveloperTools /><RecordingIndicator /><PwaUpdateNotice /></>, root);
		return;
	}

	if (__DIAGNOSTICS__ && globalThis.location?.pathname === WEBP_TEST_PATH) {
		const { WebpTest } = await import('./dev/webptest/WebpTest.jsx');
		render(<><ToolLink /><WebpTest /><RecordingIndicator /><PwaUpdateNotice /></>, root);
		return;
	}

	if (import.meta.env.DEV && globalThis.location?.pathname === '/dev/mediafixture') {
		const { MediaFixture } = await import('./dev/mediafixture/MediaFixture.jsx');
		render(<><ToolLink /><MediaFixture /></>, root);
		return;
	}

	// Temporary download MIME experiment; never initialize or access Garden storage.
	if (import.meta.env.DEV && globalThis.location?.pathname === '/dev/octet') {
		async function downloadOctet() {
			try {
				const response = await fetch('/tests/fixtures/octet.sga');
				if (!response.ok || response.headers.get('content-type')?.includes('text/html')) {
					throw new Error('Place a Playwright-generated SGA at tests/fixtures/octet.sga.');
				}
				const url = URL.createObjectURL(new Blob([await response.arrayBuffer()], { type: 'application/octet-stream' }));
				const link = document.createElement('a');
				link.href = url;
				link.download = 'octet.sga';
				document.body.appendChild(link);
				link.click();
				link.remove();
				setTimeout(() => URL.revokeObjectURL(url), 60000);
			} catch (error) {
				alert(error.message);
			}
		}
		render(<><ToolLink /><main class="container py-4"><button type="button" class="btn btn-primary" onClick={downloadOctet}>Download SGA (octet-stream)</button></main></>, root);
		return;
	}

	if (
		import.meta.env.DEV
		&& globalThis.location?.pathname === CAROUSEL_POC_PATH
	) {
		const { CarouselPoc } = await import('./dev/carousel/CarouselPoc.jsx');
		render(<><ToolLink /><CarouselPoc /></>, root);
		return;
	}

	if (
		import.meta.env.DEV
		&& globalThis.location?.pathname === HUBTEST_PATH
	) {
		const { HubTest } = await import('./dev/hubtest/HubTest.jsx');
		render(<><ToolLink /><HubTest /></>, root);
		return;
	}

	if (
		import.meta.env.DEV
		&& globalThis.location?.pathname === WIZARD_PREVIEW_PATH
	) {
		const { WizardPreview } = await import('./dev/wizard/WizardPreview.jsx');
		render(<><ToolLink /><WizardPreview /></>, root);
		return;
	}

	const { initializeStorage } = await import('./storage/index.js');
	if (__DIAGNOSTICS__) traceCamera('session-init');
	let storage = await initializeStorage();
	if (__DIAGNOSTICS__) traceCamera(storage.status === 'ready' ? 'session-ready' : 'session-recovery');
	globalThis.addEventListener('pagehide', () => storage.close?.(), { once: true });
	globalThis.addEventListener('pageshow', event => {
		if (event.persisted) {
			if (__DIAGNOSTICS__) traceCamera('reload-persisted');
			globalThis.location.reload();
		}
	});

	if (import.meta.env.DEV && globalThis.location?.pathname === ARCHIVE_TEST_PATH) {
		const { ArchiveTest } = await import('./dev/archivetest/ArchiveTest.jsx');
		render(<><ToolLink /><StorageProvider storage={storage}><ArchiveTest /></StorageProvider></>, root);
		return;
	}

	if (storage.status === 'recovery-required') {
		function showWelcome(fresh) {
			factoryResetStartup();
			storage = fresh;
			if (__DIAGNOSTICS__) traceCamera('session-replaced');
			render(<App storage={storage} />, root);
		}
		render(<App storage={storage} onReady={showWelcome} />, root);
		return;
	}

	if (!await restoreStartup(storage)) applyWelcomeStartupPreference();
	render(<App storage={storage} />, root);
}

void startApplication();
