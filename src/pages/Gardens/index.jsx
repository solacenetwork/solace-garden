import { MediaReferenceRecovery } from '../../components/MediaReferenceRecovery.jsx';
import { performanceEnabled, DevPerformanceFooter } from '../../dev/DevPerformanceFooter.jsx';
import { useLocation } from 'preact-iso';
import { createContext } from 'preact';
import { thumbnailViewport } from '../../components/thumbnailViewport.js';
import { useContext, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CardCarousel } from '../../components/CardCarousel.jsx';
import { GardenIdentityBadge } from '../../components/GardenIdentity.jsx';
import { PhotoThumbnail } from '../../components/PhotoSelection.jsx';
import { PageHeader } from '../../components/PageHeader.jsx';
import { useStorage } from '../../context/StorageContext.jsx';
import { formatDateOnly } from '../../utils/formatDateTime.js';
import {
	createGardenReaders, gardenGroup, loadGardenDetail, loadGardenDrafts, loadGardenOverview,
} from './viewModel.js';
import { GardenPhotos } from './GardenPhotos.jsx';
import { GardenLifecycle } from './GardenLifecycle.jsx';
import { GardenDeletion } from './GardenDeletion.jsx';
import { GardenSaveTemplate } from './GardenSaveTemplate.jsx';
import './style.css';

const GARDEN_CARD_PLACEHOLDERS = Object.freeze({
	draft: '/assets/img/garden/placeholders/wheelbarrow.svg',
	current: '/assets/img/garden/placeholders/flowers.svg',
	planned: '/assets/img/garden/placeholders/tools.svg',
	previous: '/assets/img/garden/placeholders/veggies.svg',
});

function useGardenRead(load) {
	const [state, setState] = useState({ status: 'loading' });
	const [attempt, setAttempt] = useState(0);
	useEffect(() => {
		let cancelled = false;
		setState({ status: 'loading' });
		void load().then((result) => {
			if (!cancelled) setState(result);
		});
		return () => { cancelled = true; };
	}, [load, attempt]);
	return [state, () => setAttempt((value) => value + 1)];
}

function ReadState({ state, onRetry }) {
	if (state.status === 'loading') {
		return <p class="gardens-state" role="status">Loading Gardens…</p>;
	}
	if (state.status === 'error') {
		return (
			<div class="gardens-state" role="alert">
				<p>Garden data could not be loaded. Please try again.</p>
				<button class="btn-outline" type="button" onClick={onRetry}>Retry</button>
			</div>
		);
	}
	if (state.status === 'not-found') {
		return (
			<div class="gardens-state">
				<h1>Garden not found</h1>
				<p>This Garden link is invalid or the record is no longer available.</p>
			</div>
		);
	}
	return null;
}

function gardenPlaceholder(src) {
	return <img key={src} src={src} alt="" loading="lazy" decoding="async"
		onError={({ currentTarget }) => { currentTarget.hidden = true; }} />;
}

function GardenPhoto({ mediaId, src, alt = '' }) {
	const placeholder = gardenPlaceholder(src);
	return (
		<>
			{mediaId ? <PhotoThumbnail mediaId={mediaId} alt={alt} fallback={placeholder} /> : placeholder}
			<i class="garden-card__fallback bi bi-flower1" aria-hidden="true"></i>
		</>
	);
}

const HubViewport = createContext(null);

function HubThumbnails({ children }) {
	const { media } = useStorage();
	// Expand nested carousel scrollports horizontally as well as the page viewport.
	const viewport = useMemo(() => typeof IntersectionObserver === 'undefined'
		? null : thumbnailViewport(media, { scrollMargin: '0px 180px' }), [media]);
	return <HubViewport.Provider value={viewport}>{children}</HubViewport.Provider>;
}

function HubPhoto({ garden, src }) {
	const viewport = useContext(HubViewport);
	const element = useRef(null);
	const [url, show] = useState(null);
	useEffect(() => {
		if (!viewport) return;
		return viewport.observe(element.current, garden.thumbnailMediaId, show);
	}, [viewport, garden.thumbnailMediaId]);

	if (!viewport) return <CardVisual garden={garden} src={src} />;
	return <CardVisual garden={garden} visualRef={element}>
		{url ? <img key={url} src={url} alt="" decoding="async"
			onError={() => viewport.failed(element.current, url)} /> : gardenPlaceholder(src)}
		{import.meta.env.DEV && performanceEnabled && url === null && <span hidden data-dev-photo-pending />}
	</CardVisual>;
}

function GardenCardVisual({ src, garden }) {
	return garden?.thumbnailMediaId
		? <HubPhoto key={garden.thumbnailMediaId} garden={garden} src={src} />
		: <CardVisual garden={garden} src={src} />;
}

function CardVisual({ src, garden, visualRef, children }) {
	return (
		<>
			<span class="garden-card__visual" ref={visualRef}>
				{children ?? gardenPlaceholder(src)}
				<i class="garden-card__fallback bi bi-flower1" aria-hidden="true"></i>
				{garden?.isClosed && (
					<span class="garden-card__lock" role="img" aria-label="Locked">
						<i class="bi bi-lock-fill" aria-hidden="true"></i>
					</span>
				)}
			</span>
			{garden && <GardenIdentityBadge icon={garden.icon} color={garden.color} className="garden-card__identity" />}
		</>
	);
}

function GardenCardContent({ title, subtitle = null, startDate = null, actionLabel = null }) {
	const formattedStartDate = formatDateOnly(startDate);
	return (
		<div class="garden-card__content">
			<h3>{title}</h3>
			{subtitle && <span class="garden-card__subtitle">{subtitle}</span>}
			{actionLabel && <span class="garden-card__action-label">{actionLabel}</span>}
			{formattedStartDate && (
				<span class="garden-card__date">
					<span>Start date: </span>
					<time dateTime={startDate}>{formattedStartDate}</time>
				</span>
			)}
		</div>
	);
}

export function SavedGardenCard({ garden, placeholder }) {
	return (
		<a class="garden-card garden-card--saved" href={garden.href}>
			<GardenCardVisual src={placeholder} garden={garden} />
			<GardenCardContent title={garden.name} subtitle={garden.subtitle} startDate={garden.startDate} />
		</a>
	);
}

export function GardenDraftCard({ draft, onDiscard, discardingId = null }) {
	return (
		<article class="garden-card garden-card--draft">
			<a
				class="garden-draft-card__resume"
				href={draft.href}
				aria-label={`Continue draft: ${draft.label}`}
			>
				<GardenCardVisual
					src={GARDEN_CARD_PLACEHOLDERS.draft}
					garden={{ icon: draft.icon, color: draft.color, thumbnailMediaId: draft.thumbnailMediaId, isClosed: false }}
				/>
				<GardenCardContent title={draft.label} subtitle={draft.subtitle} />
			</a>
			<button
				class="btn-text theme-danger garden-draft-card__discard"
				type="button"
				disabled={discardingId === draft.id}
				aria-label={`${discardingId === draft.id ? 'Discarding' : 'Discard'} draft: ${draft.label}`}
				onClick={() => onDiscard(draft)}
			>
				<i class="bi bi-trash3" aria-hidden="true"></i>
				Discard
			</button>
			<div class="garden-draft-card__ribbon">{draft.creationMethodLabel}</div>
		</article>
	);
}

export function GardenSectionView({
	title, id, items = [], emptyMessage, placeholder, expanded, hasOverflow = false,
	onToggle, onOverflowChange,
}) {
	const collectionId = `${id}-collection`;
	const renderCard = (garden) => (
		<SavedGardenCard garden={garden} placeholder={placeholder} key={garden.id} />
	);

	return (
		<section class="gardens-section" aria-labelledby={id}>
			<div class="gardens-section__heading">
				<h2 id={id}>{title}</h2>
				{items.length > 0 && (expanded || hasOverflow) && (
					<button
						class="btn-outline theme-primary"
						type="button"
						aria-expanded={expanded}
						aria-controls={collectionId}
						onClick={onToggle}
					>
						{expanded ? 'Collapse' : 'View All'}
					</button>
				)}
			</div>
			{items.length === 0 ? <p class="gardens-state">{emptyMessage}</p> : (
				<div id={collectionId} data-presentation={expanded ? 'grid' : 'filmstrip'}>
					{expanded ? (
						<ul class="gardens-grid gardens-collection__grid" aria-label={`All ${title}`}>
							{items.map((garden) => <li key={garden.id}>{renderCard(garden)}</li>)}
						</ul>
					) : (
						<CardCarousel
							id={`${id}-carousel`}
							label={title}
							className="gardens-collection__carousel"
							onOverflowChange={onOverflowChange}
						>
							{items.map(renderCard)}
						</CardCarousel>
					)}
				</div>
			)}
		</section>
	);
}

export function GardenSection(props) {
	const [expanded, setExpanded] = useState(false);
	const [hasOverflow, setHasOverflow] = useState(false);
	return (
		<GardenSectionView
			{...props}
			expanded={expanded}
			hasOverflow={hasOverflow}
			onToggle={() => setExpanded((value) => !value)}
			onOverflowChange={setHasOverflow}
		/>
	);
}

function GardenDraftGrid({ drafts, onDiscard, discardingId }) {
	return (
		<ul class="gardens-grid garden-drafts__grid">
			{drafts.map((draft) => (
				<li key={draft.id}>
					<GardenDraftCard draft={draft} onDiscard={onDiscard} discardingId={discardingId} />
				</li>
			))}
		</ul>
	);
}

function GardenDraftSection({ drafts = [], onDiscard, discardingId, error = '' }) {
	return (
		<section class="gardens-section garden-drafts" aria-labelledby="garden-drafts-title">
			<div class="garden-drafts__header">
				<h2 id="garden-drafts-title">Draft Gardens</h2>
				{drafts.length > 0 && <a href="/gardens/drafts">View All</a>}
			</div>
			<p>Select a draft to continue working on your Garden, or discard one you no longer need.</p>
			{error && <div class="garden-create__error" role="alert">{error}</div>}
			{drafts.length === 0 ? <p class="gardens-state">No unfinished Garden drafts.</p> : (
				<CardCarousel id="garden-drafts-carousel" label="Draft Gardens" className="garden-drafts__carousel">
					{drafts.map((draft) => (
						<GardenDraftCard draft={draft} onDiscard={onDiscard} discardingId={discardingId} key={draft.id} />
					))}
				</CardCarousel>
			)}
		</section>
	);
}

export function GardensOverviewView({ state, onRetry, onDiscard = () => {}, discardingId = null, draftError = '' }) {
	return (
		<section class="workspace-page gardens-page" aria-labelledby="gardens-title">
			<PageHeader
				title="Gardens"
				titleId="gardens-title"
				leading={<i class="bi bi-leaf-fill" aria-hidden="true" />}
				description="Continue drafts, manage growing projects, and revisit previous Gardens."
				actions={(
					<nav class="gardens-header__actions" aria-label="Garden management">
					<a class="btn-outline" href="/locations?ref=gardens"><i class="bi bi-geo-alt" aria-hidden="true"></i> Locations</a>
					<a class="btn-outline" href="/templates"><i class="bi bi-copy" aria-hidden="true"></i> Templates</a>
					<a class="btn-solid theme-primary gardens-create-action" href="/gardens/new">
						<i class="bi bi-plus-lg" aria-hidden="true"></i> Create Garden
					</a>
					</nav>
				)}
			/>
			<div class="page-content">
				{state.status !== 'ready' ? <ReadState state={state} onRetry={onRetry} /> : (
					<>
						{state.recoveries?.map(draft => <section key={draft.id}>
							<h2>{draft.isNew ? 'New Garden draft' : 'Edit Garden draft'} — {draft.fields.name || 'Untitled Garden'}</h2>
							<MediaReferenceRecovery type="draft" id={draft.id} previous={draft.previousThumbnailMediaId} onSaved={onRetry} />
						</section>)}
						<GardenDraftSection drafts={state.drafts} onDiscard={onDiscard} discardingId={discardingId} error={draftError} />
						<GardenSection title="Current Gardens" id="current-gardens" items={state.current} emptyMessage="No active Gardens." placeholder={GARDEN_CARD_PLACEHOLDERS.current} />
						<GardenSection title="Planned Gardens" id="planned-gardens" items={state.planned} emptyMessage="No planned Gardens." placeholder={GARDEN_CARD_PLACEHOLDERS.planned} />
						<GardenSection title="Previous Gardens" id="previous-gardens" items={state.previous} emptyMessage="No locked, completed, or archived Gardens." placeholder={GARDEN_CARD_PLACEHOLDERS.previous} />
					</>
				)}
			</div>
			{import.meta.env.DEV && performanceEnabled && state.status === 'ready' &&
				<DevPerformanceFooter page="Gardens Hub" selector=".garden-card__visual" />}
		</section>
	);
}

export function GardenDraftsView({ state, onRetry, onDiscard = () => {}, discardingId = null, draftError = '' }) {
	return (
		<section class="workspace-page gardens-page garden-drafts-page" aria-labelledby="garden-drafts-page-title">
			<PageHeader
				breadcrumbs={(
					<nav class="garden-creation-breadcrumb" aria-label="Draft Gardens breadcrumb">
						<ol class="breadcrumb">
							<li class="breadcrumb-item"><a class="breadcrumb-link" href="/gardens">Gardens</a></li>
							<li class="breadcrumb-divider" aria-hidden="true"></li>
							<li class="breadcrumb-item"><span class="breadcrumb-link active" aria-current="page">Drafts</span></li>
						</ol>
					</nav>
				)}
				title="Draft Gardens"
				titleId="garden-drafts-page-title"
				description="Select a draft to continue working on your Garden, or discard one you no longer need."
			/>
			<div class="page-content">
				{state.status !== 'ready' ? <ReadState state={state} onRetry={onRetry} /> : (
					<>
						{draftError && <div class="garden-create__error" role="alert">{draftError}</div>}
						{state.drafts.length === 0
							? <p class="gardens-state">No unfinished Garden drafts.</p>
							: <GardenDraftGrid drafts={state.drafts} onDiscard={onDiscard} discardingId={discardingId} />}
					</>
				)}
			</div>
		</section>
	);
}

function AssociatedRecords({ associations, onRefresh }) {
	const sections = [
		{ id: 'associated-notes', title: 'Notes', items: associations.notes, href: '/notes', empty: 'No Notes are associated with this Garden.' },
		{ id: 'associated-tasks', title: 'Tasks', items: associations.tasks, href: '/tasks', empty: 'No Tasks are associated with this Garden.' },
		{ id: 'associated-wishlist', title: 'Wish List', items: associations.wishlist, href: '/wishlist', empty: 'No Wish List items are associated with this Garden.' },
	];
	return <section class="garden-associations" aria-labelledby="garden-associations-title">
		<div class="garden-associations__header"><div><h2 id="garden-associations-title">Associated items</h2><p>These remain independent records in their gardener-wide workspaces.</p></div><button class="btn-outline" type="button" onClick={onRefresh}><i class="bi bi-arrow-clockwise" aria-hidden="true"></i> Refresh</button></div>
		{sections.map((section) => <section class="garden-associated-section" aria-labelledby={section.id} key={section.id}>
			<div class="garden-associated-section__header"><h3 id={section.id}>{section.title}</h3><a href={section.href}>Open {section.title}</a></div>
			{section.items.length === 0 ? <p class="gardens-state">{section.empty}</p> : <ul>{section.items.map((item) => <li key={item.id}>
				<a href={section.title === 'Notes' ? `/notes/${item.id}` : section.href}>{item.text}</a>
				{section.title !== 'Notes' && item.completed && <span class="badge theme-success">{section.title === 'Tasks' ? 'Completed' : 'Purchased'}</span>}
			</li>)}</ul>}
		</section>)}
	</section>;
}

export function GardenDetailView({ state, onRetry, lifecycle = null, deletion = null, saveTemplate = null }) {
	const garden = state.garden;
	return (
		<section class="workspace-page gardens-page garden-detail" aria-label="Garden details">
			{state.status !== 'ready' ? (
				<>
					<a class="btn-outline gardens-back gardens-back--standalone" href="/gardens"><i class="bi bi-arrow-left" aria-hidden="true"></i> All Gardens</a>
					<ReadState state={state} onRetry={onRetry} />
				</>
			) : (
				<>
					<PageHeader
						title={garden.name}
						titleId="garden-detail-title"
						badge={<GardenIdentityBadge icon={garden.icon} color={garden.color} />}
						description={garden.subtitle}
						actions={(
							<>
								<a class="btn-outline gardens-back" href="/gardens"><i class="bi bi-arrow-left" aria-hidden="true"></i> All Gardens</a>
								<div class="garden-detail__actions">
									{!garden.isClosed && garden.status !== 'archived' && (
										<a class="btn-solid theme-primary garden-detail__edit" href={`/gardens/${garden.id}/edit`}>
											<i class="bi bi-pencil" aria-hidden="true"></i> Edit Garden
										</a>
									)}
									{saveTemplate}
								</div>
							</>
						)}
					/>
					<div class="page-content">
						<div class="garden-detail__info">
							<div class="garden-detail__photo">
								<GardenPhoto mediaId={garden.thumbnailMediaId} alt={`Garden photo for ${garden.name}`}
									src={GARDEN_CARD_PLACEHOLDERS[gardenGroup(garden)]} />
							</div>
							<dl class="garden-facts">
								<div><dt>Status</dt><dd>{garden.statusLabel}</dd></div>
								<div><dt>Locked</dt><dd>{garden.isClosed ? 'Yes' : 'No'}</dd></div>
								<div><dt>Location</dt><dd>{garden.locationName}</dd></div>
								<div><dt>Garden Types</dt><dd>{garden.typeNames.length ? garden.typeNames.join(', ') : 'No types selected'}</dd></div>
								{garden.startDate && <div><dt>Start date</dt><dd><time dateTime={garden.startDate}>{formatDateOnly(garden.startDate)}</time></dd></div>}
								{garden.endDate && <div><dt>End date</dt><dd><time dateTime={garden.endDate}>{formatDateOnly(garden.endDate)}</time></dd></div>}
							</dl>
						</div>
						{lifecycle}
						{garden.description && (
							<section class="garden-text" aria-labelledby="garden-description">
								<h2 id="garden-description">Description</h2>
								<p>{garden.description}</p>
							</section>
						)}
						{garden.notes && (
							<section class="garden-text" aria-labelledby="garden-notes">
								<h2 id="garden-notes">Garden Notes</h2>
								<p>{garden.notes}</p>
							</section>
						)}
						<GardenPhotos key={garden.id} garden={garden} />
						<GardenPhotos key={garden.id + '-maps'} garden={garden} maps />
						<AssociatedRecords associations={state.associations ?? { notes: [], tasks: [], wishlist: [] }} onRefresh={onRetry} />
						{deletion}
					</div>
				</>
			)}
		</section>
	);
}

export async function discardGardenDraft(draft, drafts, {
	confirm = globalThis.confirm,
	onRemoved = () => {},
	setDiscardingId = () => {},
	setError = () => {},
} = {}) {
	if (!confirm(`Permanently discard the unfinished Garden “${draft.label}”?`)) return false;
	setDiscardingId(draft.id);
	setError('');
	try {
		await drafts.remove(draft.id);
		onRemoved();
		return true;
	} catch {
		setError('This Garden draft could not be discarded. Please try again.');
		return false;
	} finally {
		setDiscardingId(null);
	}
}

function useGardenDraftDiscard(drafts, onRemoved) {
	const [discardingId, setDiscardingId] = useState(null);
	const [draftError, setDraftError] = useState('');
	const discardDraft = (draft) => discardGardenDraft(draft, drafts, {
		onRemoved,
		setDiscardingId,
		setError: setDraftError,
	});
	return { discardDraft, discardingId, draftError };
}

export function Gardens() {
	const { repositories } = useStorage();
	const readers = useMemo(() => createGardenReaders(repositories), [repositories]);
	const load = useMemo(() => () => loadGardenOverview(readers), [readers]);
	const [state, retry] = useGardenRead(load);
	const { discardDraft, discardingId, draftError } = useGardenDraftDiscard(readers.drafts, retry);
	return (
		<HubThumbnails>
			<GardensOverviewView state={state} onRetry={retry} onDiscard={discardDraft} discardingId={discardingId} draftError={draftError} />
		</HubThumbnails>
	);
}

export function GardenDrafts() {
	const { repositories } = useStorage();
	const readers = useMemo(() => createGardenReaders(repositories), [repositories]);
	const load = useMemo(() => () => loadGardenDrafts(readers), [readers]);
	const [state, retry] = useGardenRead(load);
	const { discardDraft, discardingId, draftError } = useGardenDraftDiscard(readers.drafts, retry);
	return (
		<HubThumbnails>
			<GardenDraftsView
				state={state}
				onRetry={retry}
				onDiscard={discardDraft}
				discardingId={discardingId}
				draftError={draftError}
			/>
		</HubThumbnails>
	);
}

function GardenDetailRecord({ id }) {
	const { repositories } = useStorage();
	const { route } = useLocation();
	const load = useMemo(() => {
		const readers = createGardenReaders(repositories);
		return () => loadGardenDetail(readers, id);
	}, [repositories, id]);
	const [state, retry] = useGardenRead(load);
	const lifecycle = state.status === 'ready' ? (
		<GardenLifecycle garden={state.garden} repository={repositories.gardens} onChanged={retry} />
	) : null;
	const deletion = state.status === 'ready' ? (
		<GardenDeletion garden={state.garden} repository={repositories.gardens} onDeleted={() => route('/gardens', true)} />
	) : null;
	const saveTemplate = state.status === 'ready' ? (
		<GardenSaveTemplate garden={state.garden} repository={repositories.gardenTemplates} />
	) : null;
	return <GardenDetailView state={state} onRetry={retry} lifecycle={lifecycle} deletion={deletion} saveTemplate={saveTemplate} />;
}

export function GardenDetail({ id }) {
	// Each URL owns its request state, including while Back/Forward changes IDs.
	return <GardenDetailRecord key={id} id={id} />;
}
