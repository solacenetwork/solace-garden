# Parking Lot

Unassigned ideas, deferred alternatives and research for future scoping. This is not a second roadmap or specification. Monday.com is the milestone-status source of truth; ROADMAP.md records committed delivery order, TECH_SPEC.md technical contracts, UI_CONVENTIONS.md approved UI patterns and UI_ISSUES.md actionable UI findings. Promote an idea only through an explicit scope decision. Keep tentative versions tentative.

[Parking Lot archive](PARKING_LOT_ARCHIVE.md) covers completed work and superseded approaches reviewed December 29, 2026. [Revision before the November 30 cleanup](https://github.com/solacenetwork/solace-garden/blob/0512fde5eb1d51ed5d779828deb749654018073b/docs/PARKING_LOT.md) preserves earlier proposals.

## Feedback and messaging ideas for the 8T review

Consider these options alongside [UI-025](UI_ISSUES.md#ui-025--standardize-application-wide-alerts-and-feedback). Keep the current one-time flash delivery in 8H4C.1. No message queue or additional infrastructure is planned for 8H.

- Report one outcome per operation. Show distinct, actionable warnings alongside it. Evaluate suppressing duplicates and replacing stale results so one dismissal never reveals the same success message again.
- Consider keeping important messages visible on their destination across refresh and Back/Forward navigation until dismissed. Dismissed messages should stay gone.
- Evaluate Preact Signals for delivering new feedback to an already mounted page and Bootstrap Toasts for a sequence of distinct notifications.
- Revisit optional automatic dismissal (proposed default 3000 ms, 0 for persistent display), including keyboard focus, pointer interaction and accessibility. Keep critical information available.

### Backup restore messages for 8T

Replace the combined Web Locks message with guidance specific to the cause.

- **Another instance open:** “Garden is open in another tab or window. Close it and try again.”
- **Unsupported browser:** “Your browser doesn't support the features needed to safely restore a backup. Please try an updated browser.”

## Browser capability baseline and graceful degradation

Consider during 8U readiness, with an earlier 8T review if useful. Define the minimum features Garden needs to operate safely and identify which features are optional.

- Check capabilities at startup so gardeners learn about limitations before starting an affected workflow. Detect actual feature support and distinguish browser limitations from connection or permission issues.
- Keep Garden and existing data accessible wherever safe. Offer a fallback when available. Otherwise disable only the affected feature and explain why. For example, if Garden cannot obtain exclusive access for restoration, keep ordinary Garden use available.
- Reserve a startup block for cases where no safe way to use Garden remains. Explain what went wrong and how to retry.
- Treat memory and available storage estimates as advisory. Missing estimates alone must never prevent access.

**Support FAQ example**

**Why don’t I have this feature?** Your browser doesn’t support this feature. You can keep using the rest of Garden. Updating your browser or trying another supported browser may make the feature available.

## Android backup downloads with a double extension (.sga.zip)

**Status (December 16, 2026)** — Parked for investigation. No milestone assigned.

During 8H4D.3 E4 on a Samsung Galaxy S22, the installed Chrome PWA created a backup offline. The file selected for validation appeared as `solace_garden_backup_2026-12-16_002612.sga.zip`. Garden validated all 239 records with the expected warning.

The S22 ran Android 16 and Chrome 159.0.8154.58. Its backup transferred via Bluetooth and restored offline without manual renaming on a Samsung SM-T397U running Android 9 and Chrome 138.0.7204.179. A new tablet download ended in `.sga` alone. Both the OS and browser versions differ, so the cause remains open.

Garden suggests a `.sga` filename and supplies an `application/zip` Blob. Investigate whether Chrome or Android appends `.zip` based on the MIME type, or whether the file picker changes the displayed name. Compare the suggested name, the saved name in Downloads and the name returned by the picker across devices. Preserve content-based archive validation.

**Workaround demonstrated on the S22 (December 16, 2026).** The [development experiment](https://github.com/solacenetwork/solace-garden/commit/74bb63f7d77e05d2e65134df98e72d35b8ab69df) at `/dev/octet` served a fixed SGA fixture and advertised its bytes as `application/octet-stream` when creating the download Blob.

| Test environment | Downloaded filename | Garden validation |
| --- | --- | --- |
| Galaxy S22, Android 16, Chrome | Retained `.sga` without the extra `.zip` | Passed in `/dev/archivetest` |
| Linux desktop, Vivaldi | Retained `.sga` | Passed |
| Galaxy Tab Active2, Android 9, Chrome | Octet-stream test pending | Pending |

The S22 showed a download warning on the local HTTP test site. The download completed. The earlier tablet result above used the original download flow. These findings establish a viable S22 workaround while leaving the exact cause open.

**If revisited**, compare identical bytes under both MIME types, check byte equality and restoration, and verify the installed HTTPS PWA and older tablet. Prefer a single download MIME type across browsers if compatible. Preserve the ZIP container, manifest, checksums and content-based admission, including `.sga.zip`. Remove the temporary test route when testing concludes. No production change is approved or required for 8H5.

## Desktop PWA file association for .sga archives

Deferred from 8H4D. Neither evaluation nor implementation is required for 8H4 acceptance. No milestone assigned.

Explore opening an `.sga` file from a desktop file manager in the installed Garden PWA. Validate the archive and display its preview in Backup & Restore. Opening a file must never initiate restoration or bypass explicit replacement confirmation. Keep the ordinary file picker available on all platforms.

Explore a Garden-branded document icon for associated `.sga` files. Check browser and operating system support separately from the ability to open files, including how the icon appears when file extensions are hidden.

## Future idea: Android Web Share Target for SOLACE Garden Archives

**Status (December 11, 2026):** Parked research; no assigned milestone. Investigate whether an installed Android PWA can receive `.sga` files from the system Share menu using Web Share Target. Verify WebAPK/browser support and whether incoming files can be handled locally without a server upload, including offline behavior. Feed the ordinary archive validation and explicit restore-confirmation workflow; never restore automatically. Keep the in-app file picker available. No native Android packaging or implementation authorized by this entry. See [Web Share Target](https://developer.chrome.com/docs/capabilities/web-apis/web-share-target).

## Future prototype: Searchable Garden association selector with Bootstrap 6 Combobox

**Status (November 30, 2026):** Parked prototype, no assigned milestone. UI-026 in [UI_ISSUES.md](UI_ISSUES.md) records the observed duplicate-label ambiguity during CP-11. No production change approved.

The current shared `GardenAssociationSelector` uses a native select with labels constructed from Garden name, lifecycle status and Location. Two Gardens with the same name, status and Location can display identical options despite their distinct UUIDs. Prefer **Garden Name — Subtitle (Location)**, omitting the subtitle and separator if blank (and Location parentheses if unavailable). The developer proposes eventually including the existing Garden visual identity badge. The 118 candidate Gardens in the manual reference schedule also motivate searchable selection.

**Bootstrap 6 research to retain:** The earlier documentation review identified the new Combobox component, built on Bootstrap Menu, as a candidate for rich HTML options containing icons, images, descriptions and badges. It supports single/multiple selection, searchable options, button/editable variants and chips for multiple selection. Garden associations remain optional **single selection**; multiple selection and chips are capabilities for possible other use cases, not requirements here. A button-based combobox with search inside the popup is a promising pattern.

- [Bootstrap 6 full documentation for agents](https://getbootstrap.com/llms-full.txt)
- [Combobox](https://getbootstrap.com/docs/6.0/forms/combobox/)
- [Custom content](https://getbootstrap.com/docs/6.0/forms/combobox/#custom-content)
- [Button examples](https://getbootstrap.com/docs/6.0/forms/combobox/#button-examples)

**Reusable presentation component:** Source review on November 28 confirmed that `src/components/GardenIdentity.jsx` already exports `GardenIdentityBadge({ icon, color, className })`, with normalized icon/ring-color fallbacks and decorative markup. Reuse that component rather than introducing another badge implementation. If wider adoption warrants it, consider extracting the presentational badge into its own lightweight module, separate from the identity editor's dialog/tab dependencies, and using it consistently in other Garden cards, detail headers, association selectors and future contextual pages. Preserve accessible text labels independently of the decorative badge. No refactor authorized now.

Prototype in isolation before replacing the production selector. Explore a compact option row with the existing Garden identity badge, name, subtitle and Location; search these text fields, retain an explicit No Garden option, and keep the selected value as the Garden UUID. Check the pinned Bootstrap 6 alpha distribution/API (documentation may describe a different revision), Preact lifecycle/event integration, selected-value rendering, keyboard navigation, screen-reader labels, focus restoration, Escape, touch/mobile popup positioning and virtual keyboard, large option sets and offline behavior. Compare with native select usability; native mobile picker behavior is not automatically preserved. No extra dependency should be introduced without demonstrated need.

Preserve existing optional association, validation, draft recovery and saved-record behavior in Notes, Tasks and Wish List. No schema changes, new association semantics, automatic selection or migrations. Exact identical name/subtitle/Location combinations may still need a later disambiguation strategy. The simpler text-only label adjustment is an alternative if rich selection is not appropriate. This entry records both ideas; neither is authorized for implementation during current acceptance preparation. Return to current Step 9 preparation.

## Future prototype: On-demand Simple Mode workspace launcher drawer

**Status (November 26, 2026):** Developer approved parking this idea after discussing an independent Grok design review. Prototype candidate only; no assigned implementation milestone or approved production change.

**Problem to explore:** Simple Mode's large Home navigation cards are no longer visible after entering a workspace. An on-demand launcher could make workspace discovery and switching easier without requiring a return to Home or permanently occupying scarce vertical screen space.

- On narrow screens, explore an accessible workspace-launcher trigger in the Simple Mode header that opens a bottom drawer containing the existing Simple Mode navigation cards. The Calendar information button and its bottom drawer are an existing interaction reference.
- Reuse `AppDrawer`, shared route metadata and the existing card presentation where practical; retain all seven current destinations and the featured Gardens card rather than arbitrarily reducing the set. Preserve the Home launcher and Standard Mode navigation.
- On wider screens with manually selected Simple Mode, consider a side drawer instead of a bottom drawer. Exact trigger icon, placement, responsive breakpoint and drawer layout remain open.
- Prototype before committing to production; compare discoverability, touch targets, available viewport height, safe areas, virtual keyboard, existing bottom-drawer interactions, focus restoration, Escape/backdrop dismissal, reduced motion, and navigation with recoverable drafts. Avoid stacked overlays and preserve existing navigation and data integrity.
- A persistent bottom tab bar was considered in the external review, but is not the preferred direction for this experiment because it consumes vertical space and requires additional navigation prioritization and overlay coordination.

**Scope boundary:** No change to Step 10D, Step 9, current Simple/Standard behavior, route contracts, or storage. Revisit after current feature work or when a separate prototype is explicitly authorized.

## Future improvement idea: Home dashboard Tasks and Wish List previews

**Status:** Interactive widgets remain a parked V2 candidate. The V1 read-only correction was implemented and accepted in Step 10B; see UI_CONVENTIONS.md.

**V2 candidate:** Explore genuinely interactive dashboard widgets allowing completion/reopening of Tasks and purchased/unpurchased Wish List items directly from Home. Reuse authoritative list services, validation, persistence and operation guards; refresh the preview consistently after successful changes and provide accessible feedback on failure. Do not create a second record type, duplicate list editor or widget framework for V1. Coordinate later with the separate configurable dashboard widget idea.


## V2 candidate: Expanded and contextual list-item creation

**Status (November 25, 2026):** Parked for V2 Lists planning; no committed implementation milestone. Explicitly outside V1 and UI redesign 8B6.

- Retain the lightweight Quick Add action. Consider a second **Add More Details** action that expands optional fields before creation, so the gardener can save a complete Task or Wish List item in one operation instead of adding it and subsequently editing it.
- Tasks can optionally select an associated Garden; Wish List items can additionally supply quantity, product URL and notes. Reuse the existing list-item field validation, Garden association selector and creation service rather than adding a separate record type or Garden-specific editor.
- Consider contextual creation actions on Garden detail pages, such as **Add a Task** and **Add a Wish List Item**, opening the ordinary expanded form with the current Garden preselected. Candidate URL proposed by the developer: `/lists?type=wishlist&gardenId=UUID&extra=true` if a combined Lists workspace is adopted. Alternatives using existing separate routes include `/wishlist?gardenId=UUID&extra=true`, `/tasks?gardenId=UUID&extra=true`, and `/wishlist?extra=true` for expanded creation without Garden context. The exact routing and parameter contract remain undecided.
- Treat URL parameters as initial UI context only, never authorization or an instruction to write. Validate the Garden UUID and existence, handle missing Gardens visibly, keep association optional and editable, and do not create a record until explicit submission succeeds. Do not overwrite user edits on rerender or repeated context application. Design Save/Cancel and contextual return navigation when scoped.
- Align with the parked contextual Note creation idea below, potentially establishing a reusable contextual record creation convention across SOLACE Garden. No combined Lists workspace, schema change, automatic record creation, or expanded creation flow is approved for V1.

## Future test maintenance: Shared Playwright accordion expansion helper

**Status:** Parked November 24, 2026; no assigned milestone. Identified during post-8B5 Playwright maintenance ([`097a133`](https://github.com/solacenetwork/solace-garden/commit/097a133d4420df877109f34e6adcd1a3fdf04f3e)).

Accordion expansion logic is duplicated across several Playwright specs (Garden lifecycle deletion, viewport scrolling, shell navigation, Notes persistence and populated navigation). During a future test-maintenance pass, consolidate this into a small shared test helper that accepts a scoped accordion locator, checks whether its native `details` is open, clicks `summary` only when necessary, and waits for the open state. Preserve actual user interaction, visibility assertions and each test's original intent. Avoid production code changes or unnecessary test abstractions. Verify affected specs and the full Playwright suite after consolidation.

## Future idea: Linking Gardens Back to Notes — contextual creation

**Status (November 24, 2026):** Parked; no assigned milestone or release commitment. Explicitly outside 8B5-A.

From an existing Garden detail workspace, consider a **+ Add Note** action that opens the normal new Note editor with that Garden preselected in the existing association selector. This complements the existing Note-to-Garden association workflow, analogous to the two-way Template creation entry points. Candidate URL concept: `/notes?type=garden&id=UUID`; actual dispatcher/new-editor route and query contract to be designed when scoped. Use the stable Garden UUID, validate the target, handle missing/deleted Gardens visibly, and apply context only once without overwriting resumed draft edits. Keep association optional and editable. Create an ordinary independent Note, not embedded Garden Notes, and retain explicit Save and lazy draft establishment. Do not create a saved Note merely by following the shortcut. Consider return navigation and lifecycle rules during design; no automatic reassociation, new record type or storage change is implied.

## Future idea: Actionable Location deletion restrictions

**Status (November 24, 2026):** Parked usability enhancement discovered during UI 8B3 manual acceptance. No assigned milestone or release commitment; not an 8B3 blocker.

- The existing Location deletion protection correctly refuses deletion when saved Gardens reference the Location. The current repository query counts matching Gardens, and the error asks the gardener to reassign every referencing Garden.
- Instead of requiring the gardener to find those Gardens manually, consider displaying a list of the blocking saved Gardens by name, optionally with subtitle or lifecycle status to distinguish similar names. Each entry should link to its existing `/gardens/:id` details route, using the stable Garden UUID rather than its name.
- Retrieve the matching records or a minimal summary using the existing `locationId` index; decide the service/error-details and accessible dialog or inline feedback presentation at implementation time. Keep the transactional deletion check authoritative and recheck on retry.
- Preserve all existing deletion rules: do not silently reassign or delete Gardens, do not make drafts or Template snapshots block deletion, and retain their current missing-Location recovery/fallback behavior. Consider how locked or archived Gardens can be handled under existing lifecycle rules; do not bypass those protections.
- Consider reusing the actionable dependency-list pattern for other deletion restrictions (e.g. Garden Types) where the existing data contract warrants it. No new data store, automatic bulk reassignment or compatibility migration is required by this idea.

## V4+ candidate: Optional AI assistance and agent interoperability

**Status (November 23, 2026):** Long-term exploration only, **not before approximately V4** and not a committed release target. **Prerequisites:** Server-side user accounts, authenticated APIs, suitable authorization and permissions, and a defined offline-first synchronization/conflict model. Do not expand V1 UI redesign or current server plans to implement this.

**Two complementary integration directions:**

- **Bring Your Own AI (inside Garden):** An optional Settings connection where the gardener selects a compatible hosted AI provider or potentially a locally operated model. Example: attach a photograph of a tomato leaf and ask, “Why do my tomatoes look like this?” The assistant could suggest possible explanations and follow-up checks without claiming certainty; the gardener decides whether to save notes or create tasks. Explore provider connections, model capabilities (including image input), costs, offline limitations, and safe credential handling at design time. Never assume a third-party provider API key is safe to store directly in browser/IndexedDB data; prefer appropriately secured server-side or delegated connection mechanisms when available.
- **External assistants interacting with Garden:** A documented, authenticated Garden API could eventually allow authorized assistants—including a potential ChatGPT connector and other third-party/local agents—to read selected Garden information or perform scoped actions (e.g., add a Task, record a harvest, create a Journal entry). Use explicit per-capability permissions, separate read and write access, user approval for consequential changes, auditability, and revocation. The underlying API should not depend on one AI vendor.

**Agent discovery and developer guidance:** Consider repository `AGENTS.md` for coding-agent guidance independently of the server rollout. Once a public server/API and useful agent-facing documentation exist, evaluate a site `llms.txt`, published API reference, and supported integration protocol(s). Discovery text alone does not provide authentication, tools, or authorization.

**Nonnegotiable product direction:** Garden remains fully useful through its ordinary manual UI, with **AI optional and off by default**. A user must be able to continue using their data after disconnecting an assistant. Only data explicitly required and authorized for an individual request should be shared; photo and journal privacy matter. Preserve offline-first operation, user ownership/control, and normal data integrity.

**Open future design questions:** Account architecture, credential protection, user consent and permission scopes, API authentication/rate limits, hosted versus local inference, supported providers, cost transparency, photo handling, server sync and conflicts, and a revocation/audit interface. Reassess versions and scope when the prerequisite server capabilities exist.

## Post-launch diagnostic hosting

After public launch, consider hosting Garden test and diagnostic builds at `dev.solace.network` so testing can proceed independently of public releases. If several SOLACE apps share the host, evaluate app paths such as `/garden/`, service worker scope and shared-origin storage before choosing a layout.

During alpha, continue using `garden.solace.network` for normal and diagnostic deployments. Hosting changes are outside 8J2D.2.8.

## V1 release-candidate tooling review

**Status:** Deferred until the V1 release-candidate preparation and repository-wide cleanup; not part of current feature development.

Review development-only utilities and test harnesses, including `/dev/wizard` (Wizard Stepper tester) and other `/dev/` tooling. For each, decide whether to **keep it beside the application component**, **extract it into a possible `solace-garden-tooling` repository** (following the FreeTV tooling approach), or **retire it** if no longer useful. Standalone fixture generators, validators, and test-data utilities may be better extraction candidates than tightly coupled UI harnesses.

Keep development tooling out of the distributed production PWA, regardless of its source repository. Verify existing development-only build exclusions before relocating anything. Coordinate this review with the final repository sweep for unused files and assets, without disrupting active V1 development or regression coverage.

Keep the development sample photographs until release preparation, then review them with the other development assets.

## Future idea: Add key command shortcuts

**Status (December 12, 2026):** Parked navigation enhancement identified during 8H3B acceptance. No assigned milestone or implementation approval.

Candidate keyboard shortcuts proposed by the developer:

| Shortcut | Destination |
| --- | --- |
| Shift + H | Home |
| Shift + G | Gardens |
| Shift + B | Backup & Restore |
| Shift + N | Notes |
| Shift + W | Wish List |
| Shift + C | Calendar |
| Shift + T | Tasks |
| Shift + S | Settings |

**Approved preference direction:** Keyboard shortcuts are disabled by default and explicitly enabled in Settings by advanced users. Store this as a device-local preference, excluded from portable SGA backup/restore, so each device can retain its own choice.

Evaluate modifier-key alternatives, browser/OS and assistive-technology conflicts, and a way to disable or remap character shortcuts. Never intercept normal typing in inputs, textareas or rich-text editors, or bypass modal focus, unsaved-change guards or existing navigation return conventions. Shortcuts should navigate only, never initiate backup or restoration operations. Consider discoverability and an accessible shortcut reference when scoped. The proposed key combinations are candidates, not a finalized keyboard contract.

## Future performance review: Bundle organization and lazy loading

**Status (December 12, 2026):** Parked for production integration or later performance review; no assigned milestone. The 8H3B production build reported a 689 kB main-chunk size warning after the Backup & Restore page and ZIP services entered the normal application bundle.

Review actual bundle composition and startup costs before choosing optimizations. Evaluate route-level lazy loading of Backup & Restore (`/settings/backup`) and its ZIP/validation dependencies, and other infrequently used features where measurement justifies splitting. Preserve offline-first behavior: verify that required lazy-loaded chunks are available through the installed PWA service worker, including first navigation to a lazy-loaded route while offline after a completed installation. Compare build output and startup performance before and after any changes; do not merely suppress the chunk-size warning. Use Chrome DevTools Lighthouse on production builds, with repeatable desktop/mobile profiles, consistent datasets and throttling, and multiple runs. Record performance score, FCP, LCP, Speed Index, TBT, JavaScript transfer size and unused JavaScript. Distinguish cold initial loads from cached PWA startup; verify offline functionality separately. No dependency changes, code splitting or performance refactor authorized during 8H3B.

## Date and time display preferences

Under **Settings → Display Preferences**, offer two independent Bootstrap select lists. Start each at **System default** so users can override either format and switch back at any time.

- **Date format** — System default, US (MM/DD/YYYY), European (DD/MM/YYYY), ISO (YYYY-MM-DD).
- **Time format** — System default, 12-hour, 24-hour.

Show a live example in each option label, including **System default**. Generate all examples from the same current date and time when the settings open so users can compare formats. Use the device locale for the system examples.

Apply these preferences through the shared formatting utility across Garden. Keep stored values, backup formats and time zone handling unchanged.

## Future appearance work (8T and later)

**Status:** PageHeader and baseline visual standardization were implemented and accepted in Step 10. UI-011/012/013/020/025 and UI_CONVENTIONS.md own the remaining UI work. Retain the following research ideas only:

- **Live palette/typography comparison (8T development aid):** Consider a small, temporary preview/harness that applies the preserved Original Garden and Natural Earth palette candidates and font treatments to representative *real* Garden elements: buttons, links, breadcrumb states, navigation, cards, forms, headings, and labels. Inspect contrast, interactive states, responsive layouts, and outdoor readability before selecting the V1 default. This is a visual comparison tool, not a V1 user-facing theme picker.
- **Light/dark theme switcher (candidate for 8T):** Parked December 12, 2026. Consider a Settings appearance preference with Automatic (follow system preference), Light and Dark options. Reuse Bootstrap 6 color modes; audit custom CSS, Garden cards, palettes, illustrations and third-party components for contrast, readability and consistent behavior in both modes. Keep this separate from the V2+ custom theme/font ideas below. No implementation or milestone assignment approved; outside 8H3B scope.
- **Future appearance preferences (V2+):** Explore a restrained built-in choice of approximately 2–3 color themes and seven fonts. Later, potentially support schema-validated drop-in third-party themes/fonts, initially for the hosted web deployment and eventually offline PWA use if feasible. Keep the full theme architecture, validation/fallback concept, and version boundaries in `UI_CONVENTIONS.md`, rather than duplicating them here.

## Data Storage Overview, Dataset Metadata & Cleanup (December 16, 2026)

**Future discussion only.** Revisit alongside [8J Media/Gallery](ROADMAP.md) and consider the metadata decision before public release. No change to 8H5 or committed 8J scope.

Consider **Settings → Data Storage** to answer “How much space does my Garden data use?” Show item counts and sizes by category, including gallery media and previous datasets. Distinguish calculated content sizes from estimated browser usage and quota. Avoid double-counting shared media.

- Expect one active dataset. Identify other copies by date, Garden count and status, keeping UUIDs private. Show Unknown or Unreadable when details cannot be established.
- Consider local metadata in each production database so it survives loss of the control database. Record physical creation time (`createdAt`), `creationSource` (`installation`, `restore` or `factory-reset`) and `lastActivatedAt`. Keep these out of portable SGAs. Restored record dates cannot establish database age.
- Explore individual selection and **Clean Up Old Data** with explicit confirmation. Under exclusive access, recheck ownership and eligibility immediately before deletion. Protect active, staging, rollback and recovery data. Preserve uncertain copies, including unreadable ones whose ownership cannot be verified. Age alone never authorizes deletion.

### Backup History and separate backup workflows (December 17, 2026)

- Show **Backup History** on the Data Storage overview. List each archive’s creation date, filename and a short summary of its contents. Users locate the files themselves. History cannot confirm that a download still exists.
- Link to **Garden Backup & Restore** in Settings (`.sga`) and **Media Backup & Restore** in the Media Archive (`.sgma`). Cross-link both screens and explain that garden backups exclude photos.
- After a successful garden backup, offer **Back Up Media** or **Not Now** only when photos remain unarchived. Show their count and size based on which files were included in completed media archives. Open the media workflow only if requested.

### Independent backup destinations and Bring Your Own Storage (BYOS) — V2/V3 candidate

**Deferred December 20, 2026.** Let gardeners choose separate destinations for Garden data (`.sga`) and Media (`.sgma`). For example, a gardener could back up Garden records to a free SOLACE account and keep 2 GB of photos in their existing Google Drive account. Managed SOLACE photo storage could be an optional Premium service. Keep local downloads available for both archives.

- Separate archive creation and validation from transfer. A common provider interface could handle upload and retrieval, with each provider managing authentication and transfer details. Consider Google Drive, Dropbox, Nextcloud/WebDAV and self-hosted SOLACE.
- Allow independent schedules and network preferences where supported, such as daily Garden backups and weekly Media backups over Wi-Fi. Show the destination and last successful transfer for each in Backup History.
- During restore, use the collection UUID to check that archives from different destinations belong to the same collection. Show backup dates and source device names when available so gardeners can distinguish snapshots taken at different times.

Provider support, pricing and automatic scheduling remain open. This proposal covers archive backups separately from live synchronization.

### Photo storage by Garden (V2 candidate)

Explore a Storage Manager chart showing how much of the photo library each Garden uses. For a pie chart, consider separate slices for shared and unassociated photographs so each stored photo contributes to the total only once. Provide a text breakdown and explain how shared photos count in individual Garden totals. Removing a link alone frees no photo storage.

### Media cleanup filters (December 17, 2026)

Consider two filters inspired by Samsung’s **Manage storage** screen. Show a size summary for each and let gardeners review thumbnails and linked Gardens before confirming any cleanup.

- **Large Files** — Show the largest photos first. Count the space Garden uses for the display image and thumbnail together.
- **Duplicates** — Group identical stored copies and estimate how much space keeping one copy would save. A single photo linked to several Gardens counts once. Preserve those links when consolidating copies.

### Collection Switcher (V2 candidate)

**Deferred December 20, 2026.** Let a gardener keep Community Garden and Ken’s Garden on the same device and choose the active collection from a dropdown. Show each installed collection’s name and storage use. Switching reopens its verified Garden and Media databases locally, without importing an archive or retiring either collection.

- Allow creation, renaming and installation from a backup as a separate collection. Distinguish installation from replacing an existing collection.
- Require explicit confirmation for deletion and explain which records and photos it affects.
- Only offer installed collections for switching. A registry entry with preserved photos alone needs recovery before it can supply Garden records.

V1 retains one active collection and the existing Garden replacement lifecycle. The [8J1B ownership contract](TECH_SPEC.md#8j1b-media-database-ownership) supports preservation and recovery. It does not implement switching.

### Named Garden collections and separate media archives

The [8J contract](TECH_SPEC.md#8j1-collection-and-media-identity) defines collection identity. [8J7](ROADMAP.md#8j-media-and-gallery) owns separate Garden and Media backups and mismatch review. Remaining ideas:

- Edit the collection name under **Settings → Data Storage**. Consider preserving the original collection creation date across restores and devices, independently of the physical database creation time.
- Explore year-based media archives and selective photo restoration on devices with limited storage. Reconnect photos by ID and distinguish unavailable images from intentional deletions.
- Show the collection name, original creation date, backup date, record counts, referenced photo count and media availability in the backup preview. Keep UUIDs private. Use a filename-safe version of the name as an optional prefix, omitting it when blank.

Example exports for **Ken’s Backyard**:

```text
Kens_Backyard_Garden_Backup_20261216.sga
Kens_Backyard_Garden_Media_2024.sgma
Kens_Backyard_Garden_Media_2025.sgma
Kens_Backyard_Garden_Media_2026.sgma
```

A stable collection ID could also support future V2/V3 discussions about synchronization, cloud backup, sharing and household ownership. No archive format change is approved by this entry.

### Archive Previous Gardens — Historical Media Management

**V3/V4 candidate for discussion.** Build on [named collections and separate media archives](#named-garden-collections-and-separate-media-archives). No milestone or implementation commitment.

Let gardeners archive photographs by collection, garden or season while keeping historical records searchable and current and planned gardens available locally. Each proposed `.sgma` volume should contain its own manifest and media so it can be read independently. Keep this a manual archive and retrieval workflow without snapshot histories, backup chains or automatic age-based deletion.

Offer to retain thumbnails. Before removing local images, verify the saved external archive, obtain explicit confirmation and protect media still needed by other records. Distinguish intentionally archived photos from missing or deleted ones. Show the last known archive name as a hint.

#### Locate Archived Media

When a gardener opens an archived photograph, offer **Search for Archives** and **Choose Archive File**. For example, “Connect your external drive and choose a folder. Garden can search it for this photograph.”

- On supported browsers, search only the gardener-selected folder and its subfolders with read permission. Keep manual file selection available. Support local offline searches without background monitoring or a permanent drive index.
- Inspect candidate manifests without extracting every image. Match the collection and media IDs, using the archive ID to identify the volume. A renamed or moved archive should still work. Verify the requested content against its hash before use.
- Show the matching archive, garden or season and photo count. Offer **View Without Restoring**, **Restore This Photo** or **Restore All** for the selected garden. Confirm the selection before saving anything locally. If no match is found, offer another folder or file.

Later, consider the same search experience for an authorized SOLACE OS home server or Nextcloud folder.

## Garden dataset size calculation during photo imports (8J2C.1 follow-up)

8J2C.1 measures Media usage once per batch. When browser capacity information is available, it still recalculates Garden dataset size before each new photo write so edits made during import are reflected in the protected space allowance.

If import performance becomes a concern, check whether this repeated scan noticeably slows imports on a populated device, especially the Galaxy S22. Compare everyday batches of 1–10 photos with larger imports. Revisit the calculation only if measurements justify it. Any optimization must account for concurrent Garden edits and preserve storage safeguards.

## Photo import options (V2/V3 candidates)

Evaluate additional formats such as HEIC with device coverage, optional duplicate preferences, visual similarity detection and reviewed consolidation. [V1 import](TECH_SPEC.md#8j2-photograph-import) automatically skips verified exact duplicates.

## Photograph deletion history and synchronization (V2/V3 considerations)

If future versions synchronize collections across devices, evaluate how to distinguish intentional restoration from stale updates, reconcile concurrent edits and deletions, and handle offline devices returning after a deletion. Consider retention, privacy and user review before adopting any history beyond the active snapshot. These questions are deferred. [V1 historical restoration](TECH_SPEC.md#media-availability-and-recovery) uses the active Garden snapshot and independently verifies local binary availability.

## Future Wizard UX and diagnostics refinements (post-V1 candidates)

**Status (November 20, 2026):** Deferred, not requirements for V1 Step 8A.

- **Contextual Wizard field help and external FAQ links (November 23 idea):** Consider a small accessible question-mark icon beside selected Wizard field labels. On click/tap/keyboard activation, show a concise, plain-English explanation in a Bootstrap popover (or a tooltip only for truly brief text). Optionally include a **More information** link to a dedicated, longer support FAQ article with examples and screenshots, potentially at the future centralized `support.solace.network` site. Bundle short popover text locally so it works **offline**; clearly identify the FAQ as an external, online resource. A reusable presentational `FieldHelp` component could accept a title, explanation, and optional URL (omit link until an article exists). The help UI must not modify field values, validation, draft persistence, IndexedDB contracts, or Wizard behavior. Defer design, placement, URL strategy, accessibility/focus/dismissal details, and implementation until a later Wizard UX polish milestone; **not part of 8A7**.

- **Clickable progress indicator:** V1's horizontal Wizard Stepper displays progress only; Back/Continue and browser history handle navigation. Later evaluate clicking completed/reachable step indicators, including validation/accessibility rules, after real-user testing.
- **Richer diagnostics and error handling:** V1 distinguishes recoverable user input/navigation errors from application/configuration/storage failures; use native/browser validation, concise on-screen messages, and basic meaningful `console.error` details without logging private Garden data. Later consider standardized diagnostic codes, richer developer logging, centralized error handling, and optional user-reviewed diagnostic exports if real support requirements justify them. Avoid building a logging framework prematurely.
- **Wizard configuration integrity:** V1's production JSON includes every active step, with stable IDs and explicit ordering; no `showInWizard` or production test-configuration URL override. Future engine/test-harness work can expand development-only step/form testing without exposing incomplete steps to users.

## Future development tooling: Configurable Wizard Engine and isolated full-Wizard test harness

Explore using portable sample backups for isolated Wizard testing. Keep direct IndexedDB fixtures available for Playwright.

- **Future Wizard Engine:** Separate the reusable stepper *display* from orchestration of ordered step definitions, step-form component registration/rendering, Back/Continue navigation, URL history, validation, draft autosave/resume, and final creation. Reuse the same engine in production and in a development testing host; avoid special production URLs, `showInWizard` switches, or test-only branches in the production Wizard.
- **Full step-form testing:** Eventually extend `/dev/wizard` beyond visual stepper previews to test newly implemented or experimental form steps and their validation before adding them to the production Wizard configuration. Development-only components/configurations must not accidentally enter the production bundle.
- **Storage isolation:** The future test host injects a **separate storage session** pointing to an isolated, disposable IndexedDB database, never the active production Garden database. Keep Dexie selection and database naming outside the Wizard Engine; use existing storage-neutral services, not global production singletons. Testing may create/delete draft and Garden records **only in this test database**.
- **Fixture setup:** Start from empty/seeded test data; consider one-way snapshots of selected real data or import of portable sample ZIP fixtures. No live synchronization or writes back to production. Provide an explicit **Reset Test Database** control.
- **Integrity boundary:** Test operations must not affect the active Garden database. Alpha test data in the isolated database is expendable; no legacy alpha-format migrations are needed, while ordinary operational write/transaction integrity remains necessary.
- **Delivery sequence:** Consider the full engine/test harness only as a separate scoped effort.

## V2 candidate: Re-enable switching between Garden Wizard and Advanced during creation

**Status (November 20, 2026):** Explicitly **deferred from V1 Step 8A** for simplicity; possible V2 improvement, not a release commitment. The technical capability already exists in the current shared-draft creation infrastructure.

- V1 gardeners choose **Guided Wizard** or **Advanced Form** from the four-card `/gardens/new` chooser and stay with that presentation for the current draft. Template-based creation selects the intended editor at the entry point too.
- Revisit exposing **Switch to Advanced** / **Switch to Wizard** controls only after the distinct V1 creation paths have been tested with real users and the interaction is demonstrably clearer.
- If reintroduced, preserve the same draft identity, validated field state, autosaved content, selected Template's copied values, and last Wizard step across transitions. Do not silently reset fields or start new drafts when changing editor.
- Avoid a second implementation of creation or a V1-only migration/compatibility layer. This idea concerns **visible workflow switching**, not the existing application-wide Simple/Standard interface-mode preference.

## V2/V3 candidate: Bookmarklet, list-item deep links, and sharing

**Status (November 19, 2026):** Future exploration; **not part of V1** and not a committed V2 or V3 release requirement. Related to, but independent of, the proposed combined Lists overview below.

**Initial local-first proof of concept**

- Explore a desktop browser **“Save to SOLACE Garden” bookmarklet** that captures the current shopping page's title and product URL, then opens Garden with a prefilled **Wish List** Add form. Task-item links could use the same pattern.
- An illustrative URL might be `/lists?add=true&list=wishlist&title=Tomato+Seeds&quantity=2&url=https%3A%2F%2Fexample.com%2Fseeds`. This **does not establish /lists as the chosen route**; dedicated `/tasks`, `/wishlist`, or another import entry point may be better. The combined Lists dashboard must not be a prerequisite.
- Parse and validate URL parameters, reject unsupported types/fields, show a review/edit/confirmation step, and **never write to IndexedDB merely because a link was opened**. Preserve the offline-first model and existing Tasks/Wish List semantics.
- A local bookmarklet can work without a PHP API when the installed or otherwise available Garden app and its cached assets are accessible. Test browser/PWA handling and offline behavior rather than assuming custom protocol support.

**Person-to-person sharing**

- Consider an in-app **Share Item** action that produces a self-contained link containing only selected transferable fields. A recipient running Garden could open it, review the proposed Task/Wish List item, and choose whether to add a **copy** to their own list. Sharing an item must **not** grant access to the sender's list, household data, internal IDs or other private records.
- When offline, offer **Copy formatted text** (item name, quantity, optionally product URL and notes) so the user can paste it into email or messaging when a communications channel is available. Generating that text must not require a server.
- Clarify URL length, escaping, validation, privacy of URL query strings (history/logging/referrers), size limits, and which fields are safe to include before defining a permanent format.

**Server-backed evolution and SOLACE interoperability**

- As Garden eventually introduces authenticated PHP APIs, server-side persistence and mirroring/synchronization, investigate authorized import and sharing endpoints. Server writes should be authenticated, authorized, rate-limited and treated separately from simple prefilled-link navigation.
- Organization-wide concepts such as a shared SOLACE short-link resolver (candidate `snlink.org`) and a future native `sn://` protocol belong in [the organization-level Parking Lot](https://github.com/solacenetwork/.github/blob/main/docs/PARKING_LOT.md). Garden could eventually consume or generate such links but should not depend on the central link service for local/offline operation.
- Keep payload/schema validation and user confirmation common across local URLs, server APIs, and eventual cross-app imports. Versioning and cross-device conflict/sync rules belong to the later backend design rather than the bookmarklet proof of concept.

## V2 candidate: Combined Lists overview for Tasks and Wish List

**Status (November 19, 2026):** Deferred from the V1 UI redesign Step 8. This is a possibility to evaluate for V2, not a committed V2 feature.

- Revisit whether a common **Lists** entry point or a combined Lists overview improves navigation for people using both Tasks and Wish List.
- A possible dashboard could show both lists and offer separate Add actions; investigate the actual benefit after observing how people use the existing pages.
- Preserve dedicated /tasks and /wishlist destinations and independent editing workflows and item semantics. No new data model or shared Lists page is required for V1.
- Do not conflate this proposal with the already approved Home dashboard's separate Tasks and Wish List previews.

## Future idea: Preferred Garden creation method

**Status (November 19, 2026):** Deferred user preference, not an implementation requirement for Step 7. Current entry is the four-method chooser; no preferred method is implemented.

- Add a preference such as **“When I click Create Garden, open: Wizard | Advanced Form.”** The preference selects the default entry point only; both methods remain accessible at all times.
- Do not automatically switch a user to Advanced after a certain number of Gardens. A gardener who has created 10–20 Gardens may choose Advanced themselves.
- Wizard remains guided and incremental; Advanced presents the full form for experienced users and historical-record entry. Current lifecycle and editor contracts are in TECH_SPEC.md.

## V3 candidate — Hands-free operation with smartphone accessibility tools

Explore how gardeners with limited hand mobility or both hands occupied can use Garden through Android Voice Access and iOS Voice Control. Build on the phone’s accessibility features. Keep visible button labels and accessible names consistent so people can speak the action they see. No custom speech recognition is planned.

Try a complete workflow by voice, from **Take Photo** through **Capture Photo**, **Use Photo** and **Save Changes**. Also check that gardeners who use their phone’s native voice shutter or a paired watch can import the resulting photos through **Choose Photo**. Apply lessons from these checks to other Garden workflows.

## V3 candidate — Preferred camera workflow

Under **Settings → Image Preferences**, offer two radio buttons for the gardener’s preferred way to add photos.

- **Use SOLACE Garden’s built-in camera** — show **Take Photo** where supported and keep **Choose Photo** available.
- **Use my own camera app and import photos** — hide **Take Photo** and other in-app camera controls throughout Garden. Gardeners take photos independently and use **Choose Photo** to import saved pictures. Garden opens the file picker without launching a camera app or requesting camera permission.

Switching back to the built-in camera option restores its controls.

## V1.5 candidate — First-run onboarding improvements

Treat the current Welcome Wizard as a placeholder for V1. Revisit it alongside marketing ideas after the core app is complete.

### Welcome Wizard

Aim for **Get started in five minutes**. Within that time, a new user should be able to explore a Garden and do something useful, such as adding a Task. Keep the overview short enough to leave time for hands-on use. Let users skip it and revisit it later.

Focus on one idea per screen. Show where to start, how Gardens connect to everyday activities, and how offline storage and backups work. Consider annotated UI closeups with brief instructions and illustrations (possibly AI-generated) for broader concepts. Avoid a feature-by-feature tutorial or a slideshow of screenshots with marketing copy.

### Optional sample Gardens

Near the end of the wizard, ask whether the user would like to try a few sample records. Offer **Yes, add sample data** and **No, start fresh**. Both choices lead to Home. Help people learn the installed app by exploring a few connected examples before entering their own data.

Curate a small subset of the full testing and online demo dataset. Aim for three Gardens (one current, one planned and one previous), a few photos, Notes, Tasks, Wish List items and Journal entries. Keep Home approachable and give each section something useful to explore. Reserve the full collection for testing and the V2 demo.

Keep sample media optional so people starting fresh skip the download. Once loaded, samples should work offline without an account. Explore a **Remove Sample Data** action that preserves personal records and photos.

## Post-V1 marketing concept — The Gardener’s Companions

Explore whether a friendly illustrated guide could help gardeners feel at home when faced with many screens and options. The name, characters and art direction are tentative.

Try a few sketches of **Trowley**, a garden trowel who introduces the app in the Welcome Wizard and occasionally returns in the Info Box with a relevant tip. Compare mockups with and without the character. Can gardeners spot what to do next more easily?

Keep the illustration simple and understated, avoiding exaggerated cartoon or anime styling. Use a warm, respectful voice. Keep appearances optional and occasional, with no interruptions or required responses.

If gardeners find Trowley helpful, explore companions such as **Rako** the rake and **Candi** the watering can.

## V2 candidate — Interactive Garden demo and conversion tracking

Revisit alongside server-side account work. Let visitors explore several seasons of sample Gardens, photos, Notes and Tasks before installing. Reuse the curated 8J4A dataset. Give each visitor an isolated, editable copy so they can create, change and delete records without affecting other visitors or their own production data.

Offer immediate **Try as Guest** access. Invite visitors to create a free account, explain any benefits and keep registration optional. Clearly label the demo, explain that changes are temporary and offer **Reset Demo** and **Get SOLACE Garden**. Keep the demo online only, with no offline PWA or demo installation flow. Explain that the full app works offline first, requires no account and keeps Garden data on the device by default. Disclose demo analytics separately.

Always start with a populated collection. Allow individual edits and deletions. Omit blank collection creation, bulk deletion, Factory Reset and backup/restore. **Reset Demo** and expired sessions return visitors to the original sample data.

Use a rolling inactivity timeout (30 minutes proposed). Active use renews the session with no fixed overall time limit. Before expiry, warn that temporary changes will be lost and offer **Continue Demo** to renew the full interval. Background requests alone should never count as activity. Leave hosting, storage and implementation details open.

Use first-party, demo-only analytics to evaluate active use, page visits, return visits and progression to the production app. Record route names only for page views. Exclude raw URLs, UUIDs, query strings, fragments and user-generated page titles. Distinguish a click from a confirmed installation where measurable. Keep Garden content, filenames, photos and personal records out of analytics. Consider a follow-up invitation for engaged registered visitors who opted into email and have no known conversion. Include an easy opt-out.

Explore reuse across SOLACE Network applications later. No implementation milestone assigned.

## V2 candidate — Guided support diagnostics

**Parked December 27, 2026.** Give gardeners a short troubleshooting wizard in About or Help. A support code opens the relevant test directly. Keep developer tools and destructive operations inaccessible. Explain what the test records and ask permission before starting.

For a camera issue, use three screens.

1. **Take a picture.** Try the camera and record the permission result, camera startup and capture outcome.
2. **Use the picture.** Try processing and previewing the test photo. Leave Garden records and the Media Library unchanged.
3. **Submit report.** Show a plain-language summary of what will be sent. Tapping **Submit report** sends the diagnostic data directly to a server support API. Confirm receipt or offer a retry if offline or unsuccessful. The gardener never needs to view, download or attach JSON.

If a step fails, let the gardener submit the partial report immediately. Include relevant build, device and browser information, timings, errors and test outcomes. Exclude the photograph and personal Garden content. Allow cancellation without submission and end diagnostic recording when the session closes.

## Future candidate: External support and knowledge base

Collect draft questions and answers in [SUPPORT_FAQs.md](SUPPORT_FAQs.md) until the support site is ready.

**Status:** Parked idea (November 2026), not a V1 launch requirement or committed platform choice.

- Keep the Garden PWA focused on gardening and offline use. Retain brief, essential in-app help (especially backup/restore and other tasks users may need while offline), while putting longer tutorials, FAQs, troubleshooting, and support contact/tickets on a separately maintained support website.
- Explore an external knowledge-base/helpdesk system such as **HESK** (candidate only), potentially hosted at `https://garden.solace.network/support` (illustrative path, not a deployed endpoint). Check Apache routing and SPA rewrite exclusions if it shares the Garden host; keep support availability independent of the PWA's offline operation.
- Possible knowledge-base categories: Getting Started; Using Garden; Privacy and Sharing; Troubleshooting; Contact Support.
- Include **photo-sharing privacy guidance** in the external documentation: simple staged/stock *safer versus risky* example images (e.g. close-up plant versus photo with identifiable sign/building); background landmarks and visible text; EXIF/GPS metadata; using device tools to crop or fully cover sensitive details; links to up-to-date Apple, Google, and other trusted instructions. Don't build a photo editor or an EXIF inspection UI into Garden. Keep any future public-image metadata stripping verification in the separate sharing/privacy planning notes.
- Store development screenshots and visual reference material in `docs/pics/` as appropriate, but keep documentation examples and other development-only assets out of the production PWA bundle. Review/remove disposable development material from the V1 production distribution; externally hosted support content can be maintained separately.
- Consider an app-specific support site now and a consistent support strategy across SOLACE applications later, without requiring a single shared helpdesk from the outset.

## Post-V2 candidate: Household Garden publishing and read-only sharing

**Status:** Concept from November 2026; not part of V1, and **not a V2 launch requirement**. First establish authenticated online access at `garden.solace.network`; define publishing and sharing after that foundation exists. Precise release/version sequencing remains undecided.

**Ownership and participants**
- The Garden dataset belongs to a **Household ID (HID)**, not separate gardener profiles or per-member records. Authorized household members may use and edit the same Garden database, locally or through future authenticated remote access. Household membership is independent of where a member lives (for example, a student away at college); access policy is supplied by SOLACE identity services rather than location checks.
- Non-household recipients—public visitors and explicitly invited, authenticated friends, relatives, or neighboring households—receive **read-only** access to permitted content. External sharing never grants editing rights or ownership. Authentication does not by itself authorize access to a household's data.

**Public gardening knowledge, not personal profiles**
- A household could opt to publish selected plant varieties, growing methods, dates, harvest information, photos, and public journal entries, possibly via RSS or other feeds. The subject is the gardening knowledge, not the household's members or street address.
- A changeable public display name such as “Sally's Garden” is independent of the internal HID and of stable opaque public URLs/identifiers. Private records, household identity, mailing address, precise coordinates, private journals, tasks, and wishlist content remain undisclosed unless separately and deliberately authorized for a sharing context.

**Graduated location disclosure**
- Internal Locations may eventually hold optional addresses or GPS coordinates for weather, rainfall, frost alerts, growing guidance, etc. Such internal data is not automatically published; external weather providers receiving coordinates is a separate privacy consideration.
- Consider opt-in public location precision: **hidden → country → broad region → state → town/city → exact coordinates**. An explicit exact-location exception may be useful for a community garden. Visibility choices can differ between public and invited audiences and perhaps by Garden or published item.
- Inspect published photos/media metadata and text for location leakage; preview the recipient-visible result before enabling sharing. Broad locations may still reveal information in small communities.
- **Photo privacy education first:** When public photo publishing is designed, provide plain-language Help documentation explaining EXIF metadata (especially embedded GPS coordinates), how gardeners can inspect/remove location information using their own devices, and how to disable camera geotagging. Remind users that visible landmarks and text can also disclose location. Link to that guidance near public photo-sharing controls rather than building a separate EXIF-management UI by default.
- **Verify image processing before publishing originals:** Garden already plans image optimization/resizing. Investigate whether the produced public-facing image derivatives omit EXIF/GPS metadata and confirm this with tests; do not assume resizing automatically removes metadata. Prefer distributing metadata-free derivatives for public photos where feasible, while keeping private originals and any needed metadata under appropriate controls. If an original image would be served publicly, document and assess that exposure explicitly. Defer exact processing requirements until the post-V2 publishing feature is scoped.

**Sharing management (hypothetical UI)**
- A central **Sharing** page could list recipients, invite authenticated contacts, inspect what each may view, adjust read-only scopes, and revoke access. An individual Garden could provide a reciprocal view of who can see it. Both manage one authorization model, not duplicate permissions.
- Keep all publication **private by default**. A shared view is server-enforced read-only; revocation prevents future authorized access, but cannot retract already downloaded information. Cross-household editing, collaborative conflict resolution, personal activity feeds, and a conventional social-profile system are outside this concept.
- Household-to-household identity relationships and member transitions are governed by the organization-level `IDENTITY_AND_GOVERNANCE.md`, not by Garden's own profile system.

**Future dependency:** Hosted authorization and publishing require explicit server-side privacy enforcement and tested data-provider boundaries. V3 two-way synchronization and conflict resolution are separate from the read-only sharing model; do not build either as part of the current UI review.

## V1.5 developer testing and regression hardening — Playwright

See [testing notes](TESTING_NOTES.md) for the local baseline. The following ideas remain V1.5 candidates.

**Purpose:** After V1 ships, expand the established local Chromium/IndexedDB browser-test suite into a CI-supported regression pipeline before V2 work. Keep the established Vitest suite and hands-on device testing; Playwright complements rather than replaces them.

**Initial proposed coverage:**
- Critical flows: Garden creation through Wizard and Advanced, Template save/apply, Location reassignment/deletion safeguards, draft recovery, and SGA backup/restore.
- Cross-mode/browser behavior: Simple and Standard presentations, representative phone/tablet/desktop viewports, and Chromium/Firefox where practical.
- Offline-first integrity: installed PWA startup and navigation offline, IndexedDB persistence across reload/reopen and app updates, and safe behavior when storage or restore fails.
- Repeatable test fixtures with clean isolated browser profiles and disposable synthetic data; after public V1 release, never destroy or reset actual user data for testing.
- Consider CI via GitHub Actions once local execution is dependable; document how developers run the suite and diagnose failures.

### V1.0 beta versus V1.5 build identification and diagnostics

**Beta guidance:** Explain local storage, possible data loss, manual export, validation and replace-only restore on Welcome and Help. Encourage regular backups kept somewhere safe and provide an obvious Help or feedback link. Consider reminders, easier backup management and optional online backup or sync later.

**Defer to V1.5:** Detailed `collectDiagnostics()` shared by About/Help and `window.getDiagnostics()`; optional user-reviewed diagnostic content for Help → Report a Problem; deep service-worker/Workbox cache, IndexedDB schema, browser/OS/PWA diagnostics; and expanded Playwright update/offline/persistence validation. Avoid sending user content, secrets or identifying diagnostics automatically.

**Versioning distinction:** Application version, IndexedDB schema version, service-worker asset revisions and portable backup format version are independent. There is no need for an IndexedDB store dedicated to running-build identification or manual cache-version increments.

### Future GitHub Actions deployment with manual approval

Consider during the transition to 1.0.0-beta. On pushes to main, run tests and retain verified production and diagnostic artifacts with their source revision. Keep publication manual. Let the maintainer choose a successful run and trigger **Deploy Production** or **Deploy Diagnostic** without copying hashes or build metadata.

Publish the exact verified artifact from that run, even if main has advanced. Check the source SHA, configuration and artifact integrity before synchronizing `solace-garden-www`. Stop if verification fails or the artifact has expired. Generate the destination commit message from the version, build ID, configuration, source SHA and workflow run link, then commit and push with narrowly scoped credentials.

Retain local deployment commands as a fallback. Explore manual rollback to a previously published build separately.

### Future local release orchestration and deployment verification

Keep build and deployment independently usable. Explore these additional local commands before considering CI/CD. Retain deliberate publication and a separate development environment.

- `npm run check` (proposed): read-only deployment identity verification, independently runnable after manual or automated publication.
- `npm run release` (proposed): orchestrate the complete local release pipeline, retaining one explicit human publication decision.

**Standalone deployment check:** Read local `dist/build-info.json` and retrieve live `https://garden.solace.network/build-info.json` over HTTPS without relying on cached responses. Prefer built-in Node facilities and reuse the existing production metadata validator. Validate and compare all five metadata fields (version, buildId, builtAt, gitCommit, gitDirty); report local and deployed IDs and any differing fields. On exact match, print a clear PASS message, e.g. “Deployed build ID matches local build ID,” and exit zero. Distinguish mismatch, invalid/missing metadata, missing local artifact, and network/HTTP/timeout failures; return nonzero on any unverifiable result. Use bounded requests, reject redirects or unexpected responses, and do not silently substitute stale metadata. No build, file mutation, Git operation, service-worker activation or hosting action in this command. A match verifies deployment identity, not overall application health or every served asset.

**Proposed release sequence:**

1. Preflight both repositories: expected roots/remotes/branches, clean source and destination, source synchronization; refuse unsafe states.
2. Run required Vitest and Playwright suites and stop on failure.
3. Build once from the accepted clean source; generate the unique build identity.
4. Validate the production artifact and required asset/worker references.
5. Reuse the existing deployment synchronization utility; do not rebuild after validation.
6. Generate deployment commit summary and description from the actual artifact version, build ID, full source SHA and meaningful change summary. Do not invent change descriptions or test claims.
7. **GO/NO GO**, inspired by the FreeTV publishing tool: if all required checks passed, display “GO — All checks passed” and one simple confirmation to publish (default No); otherwise display “NO GO — Validation failed,” report the reason and terminate without committing/pushing the deployment. No override, automatic repair, elaborate menus or multiple approval prompts. A declined confirmation must not publish; make any locally prepared artifact state clear.
8. On explicit GO approval, commit and push the exact verified deployment artifact. Preserve Git history and the existing revert-based rollback workflow.
9. Let Hostinger publish through its Git integration; current manual hPanel deployment remains a valid fallback while hosting automation is unresolved. Use bounded verification/polling if publication is asynchronous; do not blindly retry a push or declare success merely because Git accepted it.
10. Invoke `npm run check` against the intended artifact. A mismatch or unavailable response means publication is not verified, not necessarily that nothing was pushed. Finish with a human browser smoke check of the deployed site, including installed-PWA freshness where relevant.

Preserve the principle **automate the mechanics, not the decision to release**. Automated regression tests, deployment identity verification and human browser acceptance are complementary checks. Keep release tooling separate from application data and normal runtime behavior; no schema changes or new dependencies are implied. Review possible GitHub Actions integration later without requiring it for the local pipeline. See [DEPLOYMENT.md](DEPLOYMENT.md), [TECH_SPEC.md](TECH_SPEC.md) and [8G acceptance history](MILESTONE_HISTORY.md#garden-v1-8g--build-id-and-pwa-freshness).

### Possible future CI/CD deployment pipeline

**Status:** Parked design follow-up to the V1.5 testing infrastructure, not an approved deployment implementation or a prerequisite for V1 release.

- Run Vitest and Playwright in GitHub Actions; retain failure logs and Playwright reports/traces for diagnosis. Only publish a built `dist/` artifact after required tests pass. The dedicated production-artifact repository is now implemented and accepted in 8G; evaluate CI integration with that baseline before considering alternatives.
- **Hostinger behavior observed in FreeTV testing:** An existing `.htaccess` in the hosting destination was **overwritten** by Git auto-deployment when the deployed repository included its own `.htaccess`. Earlier FreeTV testing also suggested destination contents are replaced rather than selectively merged. Design Garden deployments on the conservative assumption that **server-side hand edits and files are not preserved**; verify removal semantics and the exact Hostinger configuration before implementation.
- Keep a **production-safe `.htaccess`** with the deployment artifact for Apache SPA fallback/PWA delivery and caching. Never depend on an existing server-side `.htaccess` surviving automatic deployment.
- Hostinger hosting is currently public. Keep authentication directives and `.htpasswd` credentials out of the public deployment repository and build artifact; any future host-managed protection must remain separate from application routing.
- Treat the deployable folder as fully reproducible: no irreplaceable uploads, manual customizations, or secrets in a directory subject to replacement. Validate SPA deep links, cached/PWA clients during deploys, missing/stale assets, and recovery/rollback before enabling unattended production releases.

**Scope boundary:** No new gardening features or V2 backend/sync development in this phase. Playwright automation does not substitute for V1's existing manual accessibility, device, offline/PWA, backup, and data-preservation release checks. Prioritize stable, meaningful end-to-end tests over a brittle requirement for exhaustive coverage. Revisit exact test scenarios, dependencies, browser matrix, and CI configuration when V1.5 begins.


## Future candidate (V2): Garden discovery through Location filters and user-defined tags

**Status:** Parked V2 ideas (November 16, 2026); not approved for V1 or the current UI redesign Steps 6B–6.5. Exact UX, scope, and data design remain to be determined.

- **Filter Gardens by geographic Location:** Consider an optional **All Locations / specific Location** filter on the Gardens Hub for people managing multiple properties or community plots. Reuse the existing Garden `locationId` associations; do not repeat a Location label on every V1 card. Decide later how filtering interacts with Draft, Current, Planned, and Previous sections, and whether Location filters should apply elsewhere.
- **User-created tags:** Let gardeners assign their own descriptive tags to Gardens (examples: `vegetables`, `perennials`, `experiment`), then **search or filter by those tags** to find Gardens faster. These are gardener-defined organizational labels, distinct from Garden Type, geographic Location, lifecycle state, or the personal icon/color identity planned for Step 6.5.
- **Combined discovery:** Explore whether keyword search, tags, and Location filtering should work together, without requiring all three controls to be visible on every Garden card. Keep the ordinary Gardens Hub usable for gardeners with only one Location and no custom tags.
- **Future design questions:** Tag creation/editing/removal and normalization; single versus multiple tag selection; whether tags apply only to Gardens or later to Notes/other records; filtering of drafts; persistence and future sync behavior; mobile presentation and accessibility.

**V1 boundary:** Step 6B cards display the illustration, title, optional subtitle, and optional start date—no Location line, lifecycle badge, or user-defined tags. Do not add tag fields, filters, schema changes, or search functionality to the current milestone.

## Future candidate (possibly V2): Per-filmstrip sorting preferences

**Status:** Parked enhancement (November 17, 2026); not part of V1 or UI redesign Step 6D. V2 is a possible timeframe, not a commitment.

- Consider a small **Sort** affordance beside each Garden filmstrip, using a recognizable sort/order icon (such as arrows up/down), **not a gear/settings icon**.
- Offer sorting by **most recently modified**, **alphabetical Garden name**, or **creation date**; decide ascending/descending choices and precise labeling when designed.
- Keep sorting preferences independent for each filmstrip rather than imposing one global order; use local UI preferences if implemented. The dedicated `/gardens/drafts` page should honor the same Draft sort choice as the Hub filmstrip.
- Maintain **most recently modified first** as the current V1 Draft filmstrip default. Editing a draft updates its timestamp and may move it to the beginning; do not change that existing behavior now.
- **Longer-term V2/V3 possibility: Custom/manual order with explicit Edit Mode.** The Android home-screen analogy describes the separation between normal interaction and rearranging items, **not a requirement for long-press activation**. Offer a visible **Edit** (or **Arrange**) button/link in the filmstrip controls to enter Edit Mode on desktop and mobile. Within Edit Mode, users rearrange cards by drag-and-drop where appropriate, with accessible keyboard/Move Up/Move Down alternatives; normal Resume/Open/Discard actions should not activate accidentally during rearrangement. Provide a clear **Done** control to exit and return to normal browsing. Save the custom order across visits and ordinary record edits, so item positions do not automatically change. Mobile long press could be considered later as an optional shortcut, never the sole way to enter the mode. Decide later whether changes persist immediately or on Done, how cancellation works, where new cards go, and whether dedicated collection pages share the same order. Keep this distinct from preset sorting choices; no V1 implementation.
- Later review how sorting applies to saved Garden collections and Home rails, responsive presentation, accessibility, and future synchronization of preferences.

**Reason for parking:** During Step 6D manual testing, modifying a draft moved it from third to first in the Draft filmstrip, making its previous position unreliable. User-controlled sorting may improve predictability without complicating the current V1 Hub work.

## Future candidate (possibly V2): Show Drafts on Gardens dashboard preference

**Status:** Parked future enhancement from November 14, 2026. **Not in V1 scope.** The dedicated `/gardens/drafts` route is implemented; the display preference is not.

- Add a **Show drafts on Garden dashboard** checkbox governing unfinished drafts on `/gardens` (not Home `/`).
- **Checked:** show the compact Draft Gardens horizontal filmstrip, with resume actions.
- **Unchecked:** replace that filmstrip with a **Drafts** button linking to the existing `/gardens/drafts` page listing all unfinished drafts and resume actions.
- The setting affects **presentation only**: drafts, autosave, resume mode, and operational data integrity remain unchanged. Hiding the rail never deletes drafts.
- If implemented later, use the existing local UI preferences rather than a special store; no obsolete alpha data compatibility migrations.
- **Future decisions:** default checkbox state, where its control lives, and responsive accessibility. Reuse the existing route.

**V1 baseline:** UI_CONVENTIONS.md records the accepted Draft Gardens rail and exclusion from Home.


## V1 release preparation: Consolidated license and third-party notices page

**Status:** Parked release-preparation idea; not an immediate implementation task. Revisit during the V1 distribution and license-compliance review.

**Concept:** Provide a single offline-accessible `/license` page where users can read SOLACE Garden's software license and the required third-party notices/license texts, without navigating to GitHub. A scrollable, selectable text presentation (such as a read-only `<textarea>` or `<pre>`) is sufficient; prefer accessible formatting and clickable links where useful.

- Keep the repository's primary `LICENSE` file distinct from `THIRD_PARTY_NOTICES.md`. Garden's own software license does not automatically apply to bundled Pexels photographs or other third-party assets.
- Continue expanding `THIRD_PARTY_NOTICES.md` during development with appropriate project, copyright, license and attribution details; Pexels is already acknowledged there.
- For the final distribution, audit actual bundled dependencies and assets for required notices and full license texts. Do not assume a short acknowledgment satisfies every license or that every npm package requires a manually written entry.
- Consider generating a consolidated distribution-ready notice/text artifact from maintained sources at build or release time, rather than editing duplicate lists by hand. Include it with the PWA's offline assets so `/license` works without an Internet connection.
- Decide the exact file name, generation method, format, and page presentation when preparing V1. Do not replace the top-level `LICENSE` with a mixture of unrelated licenses.

**Timing:** V1 release checklist / distribution polish; no immediate code or schema changes.

## Long-term idea (tentative V4/V5): Configurable dashboard preview widgets

**Status:** Speculative concept only; **not committed for V1, the post-8F UI Tweaks pass, or any particular future release**. V4/V5 is an illustrative horizon, not a schedule or roadmap promise. Inspired loosely by WordPress blocks, but **do not build a WordPress-like editor or arbitrary page builder**.

**Concept:** Give gardeners a curated menu of small, representational **widgets/blocks** that preview existing app features and link into the corresponding full-feature screens. A gardener could choose which widgets appear on a home/dashboard page and arrange their order. One person might display only one Current Gardens widget; another might enable the entire available set. This accommodates minimalists, action-oriented users, and gardeners who want a comprehensive dashboard without creating separate underlying workflows.

**Illustrative preview widgets (not committed features):** Current Gardens, Planned Gardens, Unfinished Garden Drafts, Tasks, Recent Journal Entries, Calendar/upcoming activities, and Quick Actions. Each widget shows a limited, purposeful subset (e.g. a few records plus **View All**), not an entire copy of its destination page. Widgets should route to the established full views and share their underlying data/services.

**Bounded customization, not free-form editing:**
- The application defines the **allowed widget types** and their presentations; users select which to display, hide, and reorder.
- Pages may have **constrained regions/slots** (e.g. main content and sidebar); only supported categories/types of widgets can appear in a given region, much like WordPress block-area restrictions.
- Initial customization could be just an available-widgets list with visibility controls and **Move Up / Move Down** ordering, with optional drag-to-reorder only if helpful and accessible. A full spatial layout editor, custom markup, arbitrary widget scripts, and per-widget visual builders are outside this idea.
- A sensible default layout works without customization. The user's selected layout could be saved with local UI preferences in the offline-first app; exact preference contract, persistence/versioning, fallback for missing/renamed widgets, and any multi-device sync remain future design questions.
- Keep **widget choice/order** separate from **widget content configuration**. First explore visibility and order; do not assume users need customizable internals, sizes, or data queries.

**Architectural note for today:** Continue favoring reusable Preact display components and independent view/service layers where practical, but **do not prematurely build a widget registry, configuration framework, or editor into V1**. The immediate post-8F Gardens hub/filmstrip idea (documented separately below) can remain fixed and simple; it is not automatically a V4/V5 block system.

**Revisit only if user demand or future design work justifies it.**

## Future idea: Compact Template card creation control

**Status:** Direct Guided Wizard and Advanced Form links were implemented and accepted in 8B4. The earlier alternative of a compact Creation method select plus one Create Garden button remains an unapproved presentation option only. If revisited, reuse the existing UUID dispatcher, one-time prefill and missing-Location fallback; preserve independent deletion and accessible responsive controls. See UI_CONVENTIONS.md and TECH_SPEC.md. No new route or service required.

## Future idea: Linked Garden indicator on list and Note cards

**Status:** Notes now use accepted Garden-UUID groups, resolving the original inability to distinguish associated Notes in the browse view. The optional reusable click/tap indicator/popover remains an unapproved convenience idea for contexts where the linked Garden is not already obvious.

**Candidate:** Show a small Bootstrap Icons **link indicator** on a Note card only when `gardenId` is present. A Bootstrap 6 **click/tap-triggered popover** is preferred over a hover-only tooltip: identify the linked Garden by readable name (and useful context if names are duplicated), allow a link to the Garden detail page, and support long names. The indicator should be keyboard-accessible and carry a meaningful accessible label (e.g. “Linked to Test Garden”). It should **not** change the association or unexpectedly open Note editing. Unlinked Notes need no icon. Evaluate using the same visual convention on Tasks and Wish List entries for consistency; do not introduce a broad component framework merely for this.

**Timing:** Unassigned; revisit only if useful in later feature work.

## Future candidate: Optional Garden name length limit

**Status:** Card/detail presentation resolved (UI-015). No stored name limit was adopted. The unapproved idea of a generous limit (around 200 characters) remains optional; if explicitly adopted, use the same shared domain validation and input maxlength across all editors. Preserve full accessible display of saved names. Alpha obsolete records are disposable; released data requires deliberate preservation. Do not reopen the accepted three-line title/two-line subtitle clamp or impose a new limit merely for visual layout.

## Starred items and views (V2/V3 candidate)

Both `/starred` and `/favorites` open the same page and display the same list. Use `/starred` for in-app links and support `/favorites` as an alias.

Place a star toggle next to eligible items and views. The star starts off (outlined). Activate it to star the item (filled), then activate it again to remove it from the list. Use **View starred items** to open the list. This wording distinguishes the app’s shortcuts from browser favorites.

For example, starring “Tomato photos” could reopen `/photos?garden=<uuid>` directly. Reuse bookmarkable routes and preserve browser Back behavior. Only state represented in the URL is guaranteed by the link. Consider how to explain a starred item whose Garden has been deleted or is unavailable in the current collection.

## Future alternatives: Gardens Hub navigation

**Status:** Current Hub and draft separation are accepted and recorded in UI_CONVENTIONS.md. The following alternatives were not selected and remain unassigned, not reasons to reopen the redesign.

### Alternatives still parked, not selected for V1

- **Tabs:** Bootstrap 6 tabs for Current / Drafts / Previous, perhaps with counts. Tradeoff: inactive tabs hide content.
- **Dedicated filtered routes:** Possible `/current`, `/planned`, `/drafts`, and `/previous` pages alongside `/gardens`. These are historical candidates, not approved routes. **Planned is not Draft.** Not every route needs a primary-navigation item.
- **“I want to…” action selector:** A task-oriented selector for Create a Garden, Continue a draft, Find an earlier Garden, or Manage Gardens. This remains an alternative, not a V1 requirement.
- **Selector visibility preference:** A possible future Settings option to hide the action selector, only if the selector is eventually adopted.

Preserve the separation between draft creation sessions, saved Garden lifecycle, navigation, and display. Do not change the accepted draft/autosave/atomic-creation contract to solve a presentation issue. Promote a parked alternative only through an explicit design decision.


## Future idea: Prefill Garden creation forms from URLs

**Status:** Parked enhancement; not part of the committed V1 milestones or 8E4 implementation.

A bookmarkable creation route such as `/gardens/new` could eventually accept optional URL query parameters to **prefill** the creation form. For example, `/gardens/new?name=My%20New%20Garden` might suggest the Garden name. This could support links from other SOLACE Garden features or external tools without requiring new navigation routes.

**Important distinction:** Opening the link must never automatically create a Garden. The gardener should review the prefilled values and explicitly confirm creation using the existing validated creation service. Treat URL parameters as untrusted input, not as authority to override defaults or bypass validation. Exact supported parameters, encoding, interaction with Quick Start/Wizard/Advanced and security/privacy details remain undecided. Do not implement this yet.

## Future idea: Garden Maps — visual plant-group layouts (not to scale)

**Status:** V1 uses an uploaded image as a garden map; an in-app layout editor is a tentative V2/V3 direction, not a committed milestone. This refines an earlier Garden Archive / Fabric.js prototype.

**Design reference (January 2, 2027).** Consider [Garden Map Maker](https://gardenmapmaker.com/) as an external planning resource for the V1 educational page. For V2/V3, revisit these ideas separately from the initial freeform editor.

- Show PlantDB details and companion planting guidance as the gardener selects a crop.
- In a scaled view, show the space each plant needs and flag spacing or path access problems.
- Keep the physical bed visible across seasons as crops change. Pair a map for a chosen date with a succession planting timeline that distinguishes planned and actual dates when a bed becomes available.

### Version boundary

- **V1 — Image upload only:** The gardener draws a plan externally (on paper and photographs/scans it, or in MS Paint, GIMP, or another drawing app), then uploads a **JPG or PNG** as the Garden's reference map. Garden displays and retains the image. It does **not** interpret its shapes, associate drawn areas with plant groups, or require any built-in drawing tool. This is the current approach, not merely a placeholder for the future editor.
- **V2/V3 — Possible in-app visual layouts:** Explore an optional, easy-to-use editor that arranges colored labeled rectangles/squares representing plant groups. A Mondrian-style **conceptual representation**, not a measured blueprint. Version placement is tentative.
- **Much later, if useful:** Optional AI-assisted spacing/dimension advice with independently supplied measurements and suitable reference data; not a dependency for the visual layout editor.

### Purpose

Give a gardener a simple visual representation of **which plant groups belong in an actual Garden and how the gardener imagines arranging them**. Preserve the useful “drag plants into the garden” interaction from the older Garden Maps experiments without building a CAD tool or making horticultural spacing promises.

### Two-layer concept: stable spaces and seasonal planting assignments

The original Maps vision has **two distinct parts**, which should not be collapsed into a single drawing or saved plant list:

1. **Define reusable physical growing spaces:** The gardener describes and optionally illustrates long-lived spaces, such as three 8 × 4-foot raised beds, large/medium containers, or a 20 × 30-foot in-ground bed. A named layout/template captures these areas and their optional dimensions. Such a template can be reused for years and edited when the physical setup changes.
2. **Assign plants by growing season:** The frequent operation is selecting/assigning plant groups into those predefined spaces for a specific season or crop cycle. A subsequent season can use the same physical layout with entirely different plant-group assignments; past plans should remain distinguishable from the current plan.

**Important domain distinction:** A Geographic Location is a physical site, a Garden Type describes a Garden, an actual Garden has its own lifecycle, and a *growing space in a reusable map layout* would be a further concept, not automatically identical to any of them. Do not silently repurpose the existing V1 Garden Templates model as a permanent physical-layout schema. Determine precise relationships, ownership and historical behavior when designing the future feature.

**Version scope:** V1 still means a gardener-supplied JPG/PNG reference map, with no built-in growing-space editor or per-space placement engine. V2/V3 could explore drawing/editing reusable spaces and overlaying season-specific plant assignments with colored labeled tiles. Dimensions may be stored as user annotations but should **not** drive automatic capacity/spacing calculations. AI or rigorous spacing assistance remains a separate, much later possibility.

### Lifecycle boundary cases for future Maps design

A reusable physical-space definition is created initially and normally changes only when the gardener changes the actual setup. Plant assignments have **independent lifetimes** and must not all be cleared by a new year or planting plan:

- **Orchard / permanent in-ground area:** The same planting areas and long-lived trees can remain associated for decades. New years primarily add observations, maintenance, harvests and history. A tree can still die, be removed or replaced without erasing the earlier record.
- **Perennial bed:** Plants such as asparagus or berries remain across years rather than being automatically replaced each season.
- **Seasonal vegetable beds:** The physical bed stays the same, while the chosen plant groups may change each spring, summer or fall.
- **Microgreens in a windowsill pot/tray:** The same small container might host many brief sow–harvest–replant cycles in a single year. A new crop does not require redefining the container.

**Design consequence:** Keep the lifetime of a growing space separate from the lifetime of plant groups and the dates/activity of particular plantings. A planting or harvest is not inherently a new physical space, nor is the calendar year necessarily a planting boundary. V1 need not implement a separate planting-cycle table; resolve representation and history rules when the later Maps/space-assignment workflow is designed.

## V2 candidate: Multiple saved PlantTrays and Garden associations

**Status:** Deferred V2 concept; not a V1 commitment. V1 uses one temporary `PlantTray` for collecting plant selections from PlantPicker or the full master catalog and adding them to **one chosen Garden**. The V1 tray is not a purchasing cart, Wish List or persistent planting record.

- Explore **multiple persistent, named PlantTrays**, each optionally associated with a Garden by its stable `gardenId`, allowing gardeners to plan different Gardens before adding Plant Groups.
- Default name pattern: **`[Garden Name] Tray [next sequence number]`**, with independent numbering per Garden (e.g. `Raised Bed 1 Tray 1`, `Raised Bed 1 Tray 2`, `Greenhouse Tray 1`). Names are editable, may repeat, and are not identity keys. Do not renumber surviving trays when one is deleted.
- If saved Tray records are introduced, give each its own immutable **Tray UUID**. Garden associations use Garden UUIDs, not names; renaming either entity does not break identity or references. Sequence numbers are naming conveniences only.
- Consider reopening, editing, renaming, moving and deleting saved trays; decide lifecycle, storage schema and how pending items are handled when destination Gardens are closed/deleted or changed at implementation time.
- Keep this separate from Garden Templates (reusable Garden configurations) and actual Plant Groups (saved planting records). No V1 saved tray store, migration, multi-tray management or per-item destination picker.

### Possible V2/V3 concept and interaction

- **Discover → collect → assign:** Reuse the V1 **PlantTray** selection concept as the starting point for possible later visual Maps planning. Explore assigning collected candidates to Garden plant groups and arranging their representations on a map; don't duplicate a separate “Potential Plants” basket model.
- **Visual Garden area:** Display the selected Garden as a simple rectangular workspace with **colored rectangles/squares representing its plant groups**, inspired by Piet Mondrian-style CSS layouts. Labels identify the actual plant groups. Tiles may be moved, resized, recolored, and rearranged to create a readable, *representational* layout.
- **Two areas on larger screens:** Potential Plants / unplaced plant groups on one side; the selected Garden's visual area on the other. Drag-and-drop is a candidate, with explicit **Add/Move to Garden** controls as a touch/keyboard-accessible alternative. On small screens, use sequential selection and placement instead of requiring precise dragging.
- **Not required for basic gardening:** The ordinary Garden and plant-group lists remain fully functional without a map; the layout is an optional visualization, not the authoritative record of which plants are being grown.
- **Identity:** Each tile references a persistent **plant-group ID**. Plant groups reference PlantDB records by stable plant ID. Assign to a **Garden ID**, not to a Garden Type (Raised Bed, Container, etc. are classifications, potentially multiple per Garden). Duplicated plant selections produce independent plant groups, not duplicate catalog records.
- **Future saved selection lifecycle:** Multiple persistent trays and Garden associations are parked separately in the V2 PlantTrays entry above; map layout work does not require them.

### Implementation direction to evaluate for V2/V3

- Prefer lightweight HTML/CSS Grid or SVG with a small arrangement editor before committing to Fabric.js. The old prototype had separate **Freehand Drawing Mode** and **Plant Picker Mode**, but the third-iteration concept needs only simple labeled rectangular tiles, not freehand drawing.
- A future layout record could contain references to plant-group UUIDs, tile order/position/size and display colors; keep diagram data separate from PlantDB and plant-group growing history. Exact storage schema, resizing, dragging, persistence and responsive controls need their own design/prototype.
- The map **is explicitly not to scale**. Tile size communicates a gardener's conceptual arrangement, not square footage, mature plant dimensions, guaranteed capacity, or recommended spacing. Avoid treating tile geometry as measured real-world data.

### Outside this initial concept

- No required drawing of beds to measured dimensions, predefined scale-accurate pot/container objects, automatic collision/fit checking, plant-density calculations or hard blocking of placement.
- In a much later version, optional AI-assisted planning might advise on space, dimensions and spacing **only with appropriate measurements and validated reference information**, clearly as suggestions rather than treating a not-to-scale diagram as physical evidence.

### Design references

- Earlier Garden Archive Fabric.js prototype: canvas with separate drawing and plant-picker toolbars, example vegetable selector, shape controls, and a simple PNG export experiment. Keep as historical reference rather than code to port directly.
- Mondrian-like rectangular CSS compositions: https://www.mondriangenerator.io/ and https://getmondrian.com/
- **Scope boundary:** Garden V1 uses the gardener's uploaded JPG/PNG map as reference media and implements PlantDB lookup/selection and real plant-group creation in 8O/8P. It does not implement an interactive Maps editor. Avoid speculative diagram/geometry fields in V1 storage.

## Header logo spin on click (8T)

When the SOLACE Garden Home link is activated, spin the round SOLACE mark once through 360° around its center, then return it to rest. Keep the wordmark stationary. Match [SOLACE Network](https://solace.network/) with a 600 ms counterclockwise turn. The reference uses `0deg` to `360deg` keyframes with `animation-direction: reverse` and the default CSS `ease` timing, so the easing also runs in reverse. The 700 ms timeout only removes the animation class for replay.

Preserve the current hover effect and Home navigation, including keyboard activation. Navigation should proceed immediately without waiting for the spin. Skip the rotation when the user prefers reduced motion.

## Desktop Info Box — idle illustration (8T)

Keep the centered green **SOLACE** and **Garden** branding on two lines. Beneath it, center one decorative gardening SVG (about 120–150 px square) with no border or background and empty alt text. Replace the green in all eight illustrations with SOLACE Garden’s brand green. Preserve the other colors and outlines.

Choose once at random per application load. Keep the same illustration across SPA navigation and restore it when operation feedback clears. No timers, animation or transitions. Leave the mobile Info Bar unchanged.

Use these eight files from `public/assets/branding/` only. Exclude `tools-trowel.svg` because its style differs.

- `tools-boot.svg`
- `tools-fork.svg`
- `tools-gloves.svg`
- `tools-hedge-trimmers.svg`
- `tools-rake.svg`
- `watering-can.svg`
- `tools-shears.svg`
- `tools-shovel.svg`

Verify each SVG Repo license and record any required attribution before distribution. The V2 contextual content ideas below remain separate.

## Info Box and mobile Info Bar (V2 candidate)

**Updated December 27, 2026.** [Operation feedback](UI_CONVENTIONS.md#operation-feedback-in-v1) shipped with V1 batch import. The following content and preferences remain V2 candidates from the December 20 proposal.

- **Content and controls.** Let gardeners choose informational categories such as gardening tips, PlantDB facts, weather and feature tips. Use the current page or plant to select relevant items locally. Share preferences and rotation across layouts, avoid recent repeats and pause rotation while reading. Keep bundled tips and plant information available offline.
- **Details.** Consider a shared `/info/:id` page that looks up the selected item by stable ID. Hide the panel on its own detail page. Give gardeners a separate, deliberate link to visit a sponsor’s website.
- **Free edition.** Start with occasional Premium promotions and voluntary donation prompts. Later, consider small, clearly labeled sponsor placements. Keep advertising separate from selectable informational categories and out of personal Journal entries. Avoid pop-ups and autoplay.
- **Premium.** Remove advertising. Allow gardeners to dismiss or disable tips about features already included in their subscription.
- **Privacy and delivery.** Serve all promotional copy and images from SOLACE infrastructure. A static JSON catalog and local images could suffice initially. No third-party advertising APIs, scripts, tracking cookies, fingerprinting or sharing of personal Garden data. Core use must remain independent of connectivity and sponsor availability.

See the original PHP implementation for [sidebar placement](https://github.com/solacenetwork/garden-archive/blob/main/app/garden/assets/garden_templates.php), [Info Box selection and rendering](https://github.com/solacenetwork/garden-archive/blob/main/app/garden/assets/info_box.php) and [detail page](https://github.com/solacenetwork/garden-archive/blob/main/app/garden/info.php).

## Notification preferences and reminder delivery

**Parked December 20, 2026.** Revisit delivery options as Calendar evolves and optional server infrastructure becomes available (V3 candidate). No additional V1 scope.

Default all reminder channels to **off**. In Settings → Notifications, let gardeners choose any combination, including an account inbox alone for people who prefer to check garden.solace.network without receiving interruptions.

- **On this device:** Offer in-app popups, an app icon badge where supported and browser notifications. Request system permission only when the gardener enables a channel that needs it. Explain that local reminders work offline while Garden is open and may be delayed in the background. Consider a missed-reminder summary on startup or resume for opted-in gardeners.
- **With an account:** Consider email and an inbox on garden.solace.network. Keep these choices separate from device preferences.
- **Web Push:** Allow opt-in per device. Push can reach a closed PWA where supported and requires connectivity for delivery. Preserve local-only operation without an account.
- **SMS (future option):** Consider opt-in text reminders only after identifying a sustainable way to cover recurring messaging costs and selecting a third-party SMS provider.

Keep scheduling separate from delivery. Use a stable reminder occurrence ID to prevent duplicate local and push alerts while honoring deliberately selected channels. Later, consider preferences by activity, such as watering or harvesting.

## Future idea: Subscribe to Garden Tasks via iCalendar (VTODO)

**Status:** Proposed optional V2 online integration; parked for future design, not committed implementation. V1 remains local-first/offline and does not require an account or feed endpoint.

### Purpose

Allow gardeners to subscribe to their Garden tasks from compatible external task/calendar applications using the open iCalendar (`.ics`) format and `VTODO` components (RFC 5545), rather than requiring a proprietary Garden client.

### Possible feed

Illustrative URL: `https://garden.solace.network/u/10120203/tasks.ics` (**example only**, not an existing endpoint or a recommended public identifier). The actual feed should use authentication or an unguessable, revocable subscription token; a predictable user ID alone must not expose private task information.

```ics
BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//SOLACE Network//Garden Tasks//EN
BEGIN:VTODO
UID:garden-task-001@garden.solace.network
DTSTAMP:20261106T170000Z
SUMMARY:Water tomato plants
DUE;VALUE=DATE:20261110
PRIORITY:5
STATUS:NEEDS-ACTION
END:VTODO
END:VCALENDAR
```

### Initial V2 scope to explore

- **Read-only, one-way publication** of tasks synchronized to Garden's optional online service. Garden remains the authoritative task editor; subscribing applications do not write back to Garden.
- Generate the feed from existing task data rather than designing V1 IndexedDB records around iCalendar fields. Preserve stable task IDs mapped to stable `UID` values so changes do not create duplicate tasks.
- Map task title, description, due date/time, priority, status and completion metadata where available; distinguish all-day due dates (`DUE;VALUE=DATE`) from timestamped due dates. Use valid `DTSTAMP` and update metadata (`LAST-MODIFIED` and/or `SEQUENCE`) as appropriate.
- Decide how completed/deleted tasks remain visible or disappear from subscription snapshots; ensure changes can be recognized by clients. Keep token rotation/revocation and feed caching in mind.
- Test real client behavior: `VTODO` subscription support is **not universal** (some calendar clients import/display `VEVENT` events but not tasks). A separate optional `VEVENT` calendar feed could be evaluated for wider compatibility; do not misrepresent it as equivalent to editable tasks.
- Consider CalDAV (RFC 4791) only if future requirements warrant **two-way** task editing/sync. It is not needed for a simple read-only `.ics` feed.

**Standards/reference:** https://www.rfc-editor.org/rfc/rfc5545 (iCalendar); https://www.rfc-editor.org/rfc/rfc4791 (CalDAV). Review newer iCalendar task extensions if relevant at implementation time.

**Version boundary:** This is a candidate V2 online service, not a V1 feature, database migration requirement, or commitment to full cloud/task synchronization.
