# Gallery, Media Manager and Data Storage

Approved V1 design direction • December 20, 2026

Use the existing [SOLACE shell and UI conventions](UI_CONVENTIONS.md#selection-and-contextual-details). The [8J roadmap](ROADMAP.md#8j-media-and-gallery) sets delivery order. Gallery currently supports batch import, browsing, selection and read-only Details. Management and storage screens remain planned.

## Where gardeners start

| Starting point | Action | Destination |
| --- | --- | --- |
| Gallery | Browse or open a photograph | Photo viewer |
| Gallery | Manage | Media Manager controls on the shared grid |
| Media Manager | Manage Storage | Data Storage |
| Settings | Data Storage | The same storage overview |
| Data Storage | Review a category | Media Manager with that filter applied |
| Settings or Data Storage | Garden Backup & Restore | Garden archive workflow (`.sga`) |
| Media Manager or Data Storage | Media Backup & Restore | Media archive workflow (`.sgma`) |
| Data Storage | View Backup History | Archive creation history for both types |

Keep Gallery as the navigation destination. Reuse its grid, filters and selection in management mode. For example, **Review Duplicates** opens that grid with the duplicate filter visible. The gardener can inspect linked Gardens before deciding what to keep. Exact route paths remain open.

## Reusable Media Picker

**8J4C.1–2 · Media Library and Upload.** Keep `MediaLibraryPicker` mounted inside the application’s storage and Gallery import providers. Control it with `open`, `multiple` (default false), `initialMediaIds`, `title` and `confirmLabel`. Close it in both `onConfirm(ids)` and `onCancel()`. The caller owns the returned IDs and decides when to save them. The picker makes no association writes.

Use a large centered Dialog and `md-down:dialog-fullscreen` on mobile. Open on **Media Library**. Switch between **Media Library** and **Upload** with the tabs, arrow keys, Home or End. **Upload a new photo** beneath the grid also opens Upload, even in an empty library. Switching tabs preserves pending choices. Show disabled **Search photos** with **Coming soon** until 8M. Keep the title, Close and footer reachable while browsing the scrollable grid.

- Reuse Gallery photo date and import date ordering, year groups, filtering and viewport-aware previews. Show placeholders for unavailable previews and offer Retry if loading fails.
- Activate a thumbnail directly with a click, tap, Enter or Space. A pressed button, checkmark and outline identify selected photos. Single selection replaces the previous choice. Activating a selected photo clears it. Sorting and filtering preserve all choices, including hidden ones.
- The footer counts all selected photos. **Clear Selection** clears even hidden choices. Enable the caller's confirmation action only for a nonempty selection. **Cancel**, Close, Escape and backdrop dismissal discard pending changes. Reopening starts from the caller's current IDs. Keep browsing inside the dialog without a viewer or navigation.
- In development or a diagnostic build, open `/photos?picker=1` to try **Pick one** and **Pick multiple** against the active collection. Confirmed IDs stay in memory for this visit only. Open `/photos` for the ordinary Gallery. Standard production builds exclude the preview.

**Upload.** Drop files or use **Choose Photos** for one or more photos in either selection mode. **Take Photo** uses the existing camera preview, review and native fallback where supported. Only **Use Photo** submits a reviewed capture. All sources use [the shared import service](TECH_SPEC.md#8j2c-import-safeguards), including validation, storage limits and duplicate checks.

- Show progress and **Cancel import** within the dialog. Expand **Details** for skipped files, failures and storage feedback. A failed batch with no usable photos stays on Upload for retry.
- Return to Media Library after importing photos, clear the year filter and show **Just imported** first regardless of capture date. Show verified duplicates under **Already in your library** for manual selection. Changing sort or year restores normal grouping.
- Multiple selection adds successful imports to pending choices. Single selection picks the sole new import automatically. With several new photos, retain the previous choice until the user selects one. Verified duplicates do not change selection automatically.
- Cancelling an import stops remaining work at a safe boundary. Closing the picker also requests cancellation of its own running batch. Completed imports remain in the library. Only explicit confirmation returns IDs.

**Integration guidance.**

- In Garden creation and Details editing, choose or replace a single cover. Removing it restores the placeholder. For Garden photos, support multiple selection, a thumbnail strip and **View All** filtered to that Garden. Unlinking leaves the library photo intact.
- A verified duplicate can be selected using its existing ID. Cancelling an editor discards pending link changes. Completed imports remain in the library. Keep permanent deletion in Media Manager.
- Use inline feedback for one photo, compact progress for small batches and more detail for larger imports. Support cancellation at safe boundaries. Summarize skipped duplicates without interrupting selection.

Plan picker reuse for Templates, Plant Groups and Journal as their features are implemented. The picker UI is separate from 8J2A decoding.

## Gallery and management · 8J2–8J5

**8J3A implemented.** Gallery groups active photos by effective capture year, including photos without Garden links. Missing thumbnails retain their square. Home previews up to 12 recent imports and links to Gallery. Both views update on each committed import.

**8J3B implemented.** Choose **Select** on any device or use a checkbox revealed on hover or keyboard focus. In selection mode every thumbnail toggles its checkbox. The green border and checkmark identify selected photos. The toolbar shows **Done**, **Clear Selection**, **Add to Gardens**, then the count. Hide **Clear Selection** and **Add to Gardens** at zero. Clearing keeps selection mode active. **Done** clears and exits. New imports leave existing selections intact.

From 64rem up, **Hide Details** and **Show Details** label the same toggle beside the grid. Desktop thumbnails scale with the viewport between 10rem and 12rem. Toggling Details reflows the left-aligned grid without resizing the squares or changing the gaps. The panel starts expanded and saves visibility per browser. On smaller screens **Details** opens the shared drawer. Selection controls stay in the toolbar on both layouts. Localize capture dates and ranges without shifting days, preserve EXIF clock values and show import timestamps in local time. The table below describes the full design. Current Details are read-only. Storage counts include both optimized files, and the selection range follows the grid’s effective dates. Media backup status is unavailable until tracking ships. Storage and backup links and management actions remain deferred.

**8J3C.1 implemented.** On desktop, selection sits on the left, **Sort by** and **Year** in the center and Details on the right. On smaller screens the selectors share a second row. **Photo date** defaults to the effective capture date, falling back to the local import date. **Import date** uses the import timestamp. Both sort newest first. The browser remembers the sort choice. Home always shows recent imports.

Each Gallery visit starts at **All years**. Year options and headings follow the active date source, newest first. Changing Year clears selection and exits selection mode. Switching date sources retains the year when available and otherwise returns to All years. Keep selection only if every selected photo remains visible. Committed imports refresh the options and matching grid. With no selection, Details shows library storage for the ordinary Gallery. A Garden filter, a year filter or both limit the count, years and storage to visible photos. Count each photo once and compare its collection’s measured usage with the full library, for example **1.42 MB of 14.91 MB library total**. Selection ranges use the same calendar dates as the grid.

**8J3C.2 implemented.** Open a photo in normal browsing mode. Checkboxes and selection mode still select photos. The dark viewer keeps the filtered Gallery order or Home’s latest 12 imports as of opening, even during imports. Navigate with arrows, keyboard or swipe. The counter stops at each end. Zoom with controls or pinch and use fullscreen where supported. Captions show the title and localized photo date when available. Unavailable photos retain their position with the offline placeholder.

Close or press Escape to return to the same browsing state and scroll position. Focus returns to the opener, or the first remaining Home photo if imports displaced it. Slideshow, thumbnails inside the viewer, sharing, downloads, rotation, editing and association changes remain deferred.

| Selection | Details |
| --- | --- |
| None | Photo count, storage used, years covered, backup status and links to storage and Media backup |
| One | Larger preview, title, description, photo date and time, Garden links, original filename, dimensions, stored size and import date. Offer viewing, editing and linking. Distinguish unlinking from confirmed permanent deletion. |
| Several | Selection count, combined size, date range, applicable bulk actions |

Use a collapsible desktop panel and mobile `AppDrawer`. Preserve placeholders for unavailable or deleted photos where referenced. Read shared operation progress when returning to the page.

## Import feedback

In Gallery (`/photos`), **Import Photos** opens the native multiple-file picker. Even a single file chosen here uses batch feedback. In desktop, mobile and Simple Mode, Import Photos stays available whenever photo storage is available and no batch is importing or cancelling. Completed, cancelled and failed results survive navigation and picker cancellation until you choose new files or dismiss them. The fixed details footer offers **Close** (like the X, retains results) and **Dismiss** (clears results and closes the drawer). Storage added uses decimal units consistent with photo limits. Reloading or closing the app ends in-memory feedback. Saved photos remain in storage.

In 8J3, update the grid as each imported photo becomes available and matches the active filter. Use the [Info Box or Info Bar](UI_CONVENTIONS.md#operation-feedback-in-v1) for batch progress even in Gallery. Keep one operation visible across navigation. Open the private summary from its completion message. Single-photo feedback remains inline.

Confirm a successful single import inline. For a batch, show progress and cancellation, then explain whether it finished, stopped or was cancelled. Show selected, imported, duplicates skipped, unsupported, failed and unprocessed counts plus storage added. **View Details** lists skipped or failed filenames and reasons. Completed imports remain saved. Reselecting the batch skips verified duplicates.

Distinguish a configured limit from low estimated space or a failed storage write. Offer **Manage Storage** when relevant once the storage workspace is available. Keep device-specific cleanup instructions in a future [support FAQ](SUPPORT_FAQs.md) linked from **Get Help**. Warn there against clearing site data without verified Garden and Media backups.

## Data Storage · 8J6

Use a multicolored bar with a text legend for **Garden Data**, **Protected Space**, **Photos** and **Available Space**. Distinguish used photo bytes from unused allowance with two shades. Only **Photo Storage Limit** is adjustable. Follow the [device-local limits and Garden protection rules](TECH_SPEC.md#8j2c-import-safeguards).

Show measured photo usage and remaining allowance separately from estimated browser capacity. Account for other origin usage and avoid double-counting unused allowances. Never present estimates as physical device free space. If estimates are unavailable, show measured usage and the configured limit. Keep the terminology gardener-friendly.

Stack cards on phones and use columns where space permits. For each applicable category show a count or size, representative thumbnails when safe and available, and a specific review action. Hide empty review categories. Age alone is no reason to recommend removal.

- **Large Photos and Duplicates** open filtered results. Count a shared photo once regardless of Garden links.
- **Unassociated Images** covers verified same-collection pairs without metadata. A Gallery photo without Garden links is valid. Recovery or removal requires an explicit choice.
- **Missing Photos** show placeholders. **Incomplete Deletions** covers verified residual pairs behind active tombstones. Keep invalid or foreign data out of cleanup and recovery candidates. Follow the [reconciliation rules](TECH_SPEC.md#media-availability-and-recovery).

## Backup and history · 8J6–8J7

Show separate Garden and Media status cards with last archive dates and independent actions. Cross-link both workflows. Explain that Garden backups contain metadata and exclude photo binaries. After a Garden backup, offer **Back Up Media** or **Not Now** when photos remain unarchived. Show their count and size when known.

Backup History lists creation date, filename, archive type, size and a brief contents summary. A history entry cannot confirm that an exported file still exists. Keep collection mismatch review in its dedicated Media Manager workflow.

## Visual references

These cropped examples illustrate layout and interaction. Use SOLACE terminology and the V1 light theme. The demo's public URLs, folders and pagination and the phone's device-wide storage figures are outside this design.

### Media Manager demo · collection overview

![Thumbnail grid and collection summary beside the grid](references/8j/overview.webp)

### Media Manager demo · selected photograph

![Selected card with checkmark and updated preview and actions](references/8j/selection.webp)

### Samsung Manage storage · mobile cards

<img src="references/8j/storage.webp" width="340" alt="Usage bar, category sizes and a thumbnail strip with a review action">


## Cover Photo (8J4E)

Quick Start, Guided Wizard, Advanced Form, template creation, resumed drafts and Edit Garden share the **Cover Photo** accordion. **Choose Photo** opens **Choose a cover** in single-selection mode. **Replace Photo** preselects the current cover. Browse the library or use Upload for files, bulk import or camera capture. Only **Use photo** applies the selected UUID. Dismissing the picker preserves the prior cover and leaves completed imports in Gallery. Selecting an existing photo never imports another copy.

**Remove Photo** clears the reference and returns focus to **Choose Photo**. The collapsed header reads **Choose photo** or **Photo selected**. The expanded body shows the full thumbnail without cropping or stretching, or identifies a deleted or unavailable photo. At 32rem of available body width and above, the controls and explanation sit to the left of the preview. In narrower panels the preview is centered below them. Without a selection, the controls use the full width. Hub cards fall back to the section illustration. The direct **Take Photo** shortcut applies a successful import or verified duplicate without opening the library. Processing a direct capture disables submission. An unsuccessful replacement keeps the previous selection.

In creation and editing, **Take Photo** requests an in-app preview when supported. **Capture Photo** stops the camera and prepares a temporary review. **Retake** discards the review and requests a fresh stream. Only **Use Photo** imports it. Cancel or backgrounding discards the attempt. The centered preview fits the whole frame within 800 px and uses side controls on short landscape screens.

When in-app capture is unavailable, **Take Photo** opens native capture if supported. If a request or capture fails, offer **Retry**, **Use Device Camera** where supported and **Choose Photo**. The camera error dialog retains its native file chooser.

Only the nullable `thumbnailMediaId` belongs to the creation draft or pending Edit Garden form. **Save Changes** applies all edits together. **Cancel** drops pending edits. Creating a Garden with a cover or saving a new cover automatically associates that Gallery photo with the Garden. Drafts and cancelled edits create no links. Replacing or removing a cover keeps all previously associated photos in the Garden and Gallery. Associating other photos leaves the cover unchanged. Garden Layout remains separate.

## Garden Details photos (8J4D.1)

**Photos** appears above **Associated items**. The count and horizontal carousel include active photos explicitly linked through `gardenMedia`, in Gallery photo-date order. The cover field alone never adds an entry. A Garden with no links shows a zero count and an empty message. Thumbnails load near the viewport. Missing binaries retain their place and show the shared unavailable state. Opening a thumbnail limits viewer navigation to this Garden’s collection.

On editable Gardens, **Add Photos** opens the library picker for multiple selections. Confirming adds new links and refreshes the section in place. Selecting an existing link again is harmless. Existing links and the cover stay unchanged. Cancelling creates no links, and completed imports remain in Gallery. Locked and archived Gardens keep the carousel and viewer without the add action.

## View All Garden photographs (8J4D.2)

When the carousel has photos, **View All** appears beside **Add Photos** and opens `/photos?garden=<uuid>`. Locked and archived Gardens retain **View All**. The Gallery reads the Garden from the URL on navigation, reload and history traversal. The **Gardens > [Garden name] > Photos** breadcrumb links back to the Hub and Garden Details. **Clear Garden filter** opens `/photos`.

Only active photos explicitly linked through `gardenMedia` participate in sorting, year choices, selection, Details and viewer navigation. The Gallery keeps its viewport-based thumbnail loading. An empty Garden shows an empty message. A missing, invalid or unreadable Garden shows an alert and a way to clear the filter. Neither state displays unrelated photos.

**Import Photos** continues to add photos to the ordinary Gallery without creating Garden links. Unlinking, deletion, cover editing in this section and Garden Layout integration remain deferred.

## Add to Gardens from Gallery (8J4D.3)

Select one or more photos in Gallery or a Garden-filtered Gallery and choose **Add to Gardens**. Check saved Gardens under **Current Gardens**, **Planned Gardens** or **Previous Gardens** in Hub order. Unlocked completed Gardens are eligible. Drafts, locked Gardens and archived Gardens are excluded. Each checkbox label includes the Garden name and its subtitle when present. **Find a Garden** matches either field case-insensitively and keeps hidden choices selected. The dialog shows overall selection totals without per-Garden association counts.

Confirming adds every selected photo to every checked Garden in one transaction. Existing links are skipped and covers stay unchanged. Cancel leaves the photos selected and writes nothing. A failed save keeps both selections for retry. Success keeps the Gallery selection and filters, refreshes Details and reports **Photos selected**, **Gardens selected**, **New associations** and **Existing associations skipped** in the [shared operation summary](UI_CONVENTIONS.md#shared-operation-summaries). If nothing was added, all selected photos were already associated with every checked Garden.

## Garden Maps (8J4F)

**8J4F.2 implemented · browser acceptance pending.** See [Garden Maps goals](GOALS.md#24-garden-maps) and the [data contract](TECH_SPEC.md#8j4f-garden-maps-contract).

| Gallery view | Scope |
| --- | --- |
| `/photos` | Ordinary photographs |
| `/photos?garden=<uuid>` | One Garden’s photographs |
| `/photos?type=map` | All maps, including unlinked maps |
| `/photos?garden=<uuid>&type=map` | One Garden’s maps |

Use the View All breadcrumb and history pattern. Keep filtering, selection, counts and viewer navigation within scope. Empty or unavailable Gardens must never expose unrelated media.

Garden Details provides access to multiple maps. A gardener may designate one linked map as primary, change it or clear the designation. Show the primary first when present. With no primary, use the current Gallery sort order. Garden Details uses the default photo-date order. Locked and archived Gardens allow browsing.

Use **Change to Garden Map** on a photo and **Change to Photo** on a map. Explain that the change applies everywhere and keeps the image, details and Garden links. If blocked, show each Garden by name and subtitle and explain what to do first. Replace its cover or primary map, unlock it or unarchive it as applicable. Refresh the list if eligibility changes during confirmation.

**Reference recovery.** Open Gardens for new and edit draft recovery, or Templates for primary map recovery. If a change removes a template’s primary map or a Garden draft’s cover, retain the previous selection. Offer restoration only when that image is active and has the required category again. Let the gardener dismiss it or choose a replacement. Keep later selections intact. Locked and archived Gardens remain read-only. Deliberate changes have no undo in V1. See [Media reference recovery](TECH_SPEC.md#8j4f12-media-reference-recovery).

An import matching an image in the other category leaves the library unchanged. Identify the existing category and offer the appropriate change action separately. Never select a map as a duplicate photo.

**Workflow.** Switch between **Photos** and **Garden Maps** without losing the Garden filter. **Clear Garden filter** keeps the category. **Import Garden Maps** adds library images only. From Garden Details, **Add Maps** opens the map-only picker for existing images or uploads. Confirm to link them. **View All Garden Maps** opens the filtered Gallery even when empty. Select several maps for **Add to Gardens** or one linked map to set, change or clear the primary and unlink it. Confirming unlink keeps the library image and other Gardens’ links. A primary gets its own first group when visible in the year filter. Keep the entire image visible in square tiles, Details and the initial viewer fit.

**Category changes.** Select one image in Gallery or open the failed import’s Details to start a separate change. Review the consequences and confirm. A cross-category match never creates a link or selects a cover. Garden-type grouping, educational content, sample expansion, interactive editing and general undo remain deferred.
