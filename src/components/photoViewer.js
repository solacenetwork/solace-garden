import lightGallery from 'lightgallery';
import zoom from 'lightgallery/plugins/zoom';
import fullscreen from 'lightgallery/plugins/fullscreen';
import 'lightgallery/css/lightgallery.css';
import 'lightgallery/css/lg-zoom.css';
import 'lightgallery/css/lg-fullscreen.css';
import { formatDateOnly } from '../utils/formatDateTime.js';
import { displayWindow } from './displayWindow.js';

const pending = 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=';
const unavailable = '/assets/img/garden/placeholders/no-image.svg';
const icon = name => `<i class="bi bi-${name}"></i>`;

export function caption(record) {
	const title = record.title?.trim();
	const text = [
		title && title !== record.originalFilename && !/^untitled( photo)?$/i.test(title) && title,
		record.photoDate && formatDateOnly(record.photoDate),
	].filter(Boolean).join(' · ');
	// lightGallery interprets captions as HTML or selectors.
	return text ? `<span>${text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</span>` : '';
}

export function openPhotoViewer(media, items, id, trigger, closed) {
	const records = items.map(item => item.record);
	const maps = records[0]?.kind === 'map';
	const imageLabel = maps ? 'Garden map' : 'Garden photo';
	const missingLabel = maps ? 'Map unavailable' : 'Photo unavailable';
	const host = document.createElement('div');
	const rail = trigger.closest('.card-carousel__viewport');
	const railPosition = rail?.scrollLeft;
	const { scrollX, scrollY } = window;
	const gallery = lightGallery(host, {
		licenseKey: import.meta.env.VITE_LIGHTGALLERY_LICENSE_KEY,
		dynamic: true,
		dynamicEl: records.map(record => ({ src: pending, subHtml: caption(record) })),
		plugins: [zoom, fullscreen],
		icons: {
			close: icon('x-lg'), prev: icon('chevron-left'), next: icon('chevron-right'),
			zoomIn: icon('zoom-in'), zoomOut: icon('zoom-out'), more: icon('three-dots-vertical'),
			fullscreen: icon('fullscreen'), fullscreenExit: icon('fullscreen-exit'),
		},
		mobileSettings: { controls: true, showCloseIcon: true, showGestureButtons: true, download: false },
		actualSize: false,
		showZoomInOutIcons: true,
		download: false,
		loop: false,
		hideScrollbar: true,
		preload: 1,
		numberOfSlideItemsInDom: 3,
	});

	// v3 can retain a third slide at either end. Update both its mounted
	// image and the source used if lightGallery recreates the slide later.
	const images = displayWindow(media, records, (index, url) => {
		const src = url === null ? pending : url || unavailable;
		gallery.galleryItems[index].src = src;
		const image = gallery.getSlideItem(index).get()?.querySelector('img.lg-image');
		if (!image) return;
		if (url === null) image.removeAttribute('src');
		else {
			image.alt = url ? imageLabel : missingLabel;
			image.src = src;
		}
	});
	const move = event => images.move(event.detail.index);
	host.addEventListener('lgBeforeSlide', move);
	host.addEventListener('lgAfterAppendSlide', event => {
		const { index } = event.detail;
		const image = gallery.getSlideItem(index).get()?.querySelector('img.lg-image');
		if (!image) return;
		// Wait for the real source before v3 attaches load and zoom behavior.
		if (gallery.galleryItems[index].src === pending) image.removeAttribute('src');
		image.alt = gallery.galleryItems[index].src === unavailable ? missingLabel : imageLabel;
		image.addEventListener('error', error => {
			if (!image.src.startsWith('blob:')) return;
			// Prevent lightGallery replacing the entire slide with its error message.
			error.stopImmediatePropagation();
			image.src = unavailable;
			image.alt = missingLabel;
		}, true);
	});

	let disposed = false;
	function dispose() {
		if (disposed) return;
		disposed = true;
		host.removeEventListener('lgBeforeSlide', move);
		images.dispose();
		gallery.destroy();
	}
	// lgAfterClose fires just before v3 clears lgOpened and restores focus.
	host.addEventListener('lgAfterClose', () => queueMicrotask(() => {
		if (disposed) return;
		dispose();
		closed();
		if (rail) rail.scrollLeft = railPosition;
		const target = trigger.isConnected ? trigger : rail?.querySelector('.photo-open');
		target?.focus({ preventScroll: true });
		window.scrollTo({ left: scrollX, top: scrollY, behavior: 'instant' });
	}));
	gallery.openGallery(records.findIndex(record => record.id === id));
	return dispose;
}
