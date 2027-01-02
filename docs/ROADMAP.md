# SOLACE Garden — Roadmap

**Status:** Working roadmap — accepted milestone evidence archived in [MILESTONE_HISTORY.md](MILESTONE_HISTORY.md)  
**Updated:** 2026-12-01  
**References:** [GOALS.md](GOALS.md), [TECH_SPEC.md](TECH_SPEC.md)

**Current working position (December 20, 2026)** — The developer accepted [8H Backup & Restore Foundation](TESTING_NOTES.md#8h5-developer-acceptance). [8I WebP benchmarking](TESTING_NOTES.md#8i-webp-benchmark-acceptance) is accepted. **[8J Media/Gallery](#8j-media-and-gallery) is in progress at 8J2.** See [8G acceptance history](MILESTONE_HISTORY.md#garden-v1-8g--build-id-and-pwa-freshness), [testing notes](TESTING_NOTES.md) and [UI issues](UI_ISSUES.md). Later release gates unchanged.

This roadmap tracks SOLACE Garden V1 implementation in small, testable slices, followed by the proposed longer-term version direction. **Build a navigable UI skeleton first; evolve it as we learn.** Later features should not require polishing every mockup up front. Previous Garden implementations are references, not designs we must reproduce.

## Step 0.5 — Equip Codex with Bootstrap 6 guidance

**Status:** Complete (November 4, 2026). Official Bootstrap 6 agent skills, pinned dependency guidance and initial build checks were established; review version-matched guidance when dependencies change. **Acceptance record:** [MILESTONE_HISTORY.md](MILESTONE_HISTORY.md#garden-v1-05).

## Milestone 1 — Finalize UI Choices

**Status:** Complete — initial UI decision checkpoint (retrospectively accepted November 22, 2026; original implementation decisions predate this confirmation). Initial Simple/Standard modes, Automatic preference, navigation, responsive foundations and working UI direction were settled sufficiently to proceed with the implemented V1 shell. **Complete does not mean the UI design is frozen.** Later refinements, unresolved early questions and current design requirements are handled through [UI_REDESIGN.md](UI_REDESIGN.md), [UI_CONVENTIONS.md](UI_CONVENTIONS.md) and their own approved milestones. **Historical checkpoint and original open-item list:** [MILESTONE_HISTORY.md](MILESTONE_HISTORY.md#garden-v1-1).

## V1 implementation sequence — UI-first iterative development

**Status:** Active; accepted milestones are marked below, future checkpoints require implementation and acceptance. Move through these milestones in order where practical, while allowing small shared infrastructure and accessibility fixes as soon as they are needed. A usable shell and real device feedback matter more than finishing a static design before coding.

### Milestone 2 — UI mockup and application skeleton

**Status:** Accepted. Running Preact/Bootstrap shell with provisional responsive Home and placeholder routes. **Acceptance and verification:** [MILESTONE_HISTORY.md](MILESTONE_HISTORY.md#garden-v1-2).

### Milestone 3 — Library integration and smoke tests

**Status:** Accepted. Integration smoke checks for selected UI/data libraries and PWA tooling. **Acceptance and verification:** [MILESTONE_HISTORY.md](MILESTONE_HISTORY.md#garden-v1-3).

### Milestone 4 — Router, route catalog, and Home navigation

**Status:** Accepted. Centralized route catalog and navigable Home destinations. **Acceptance and verification:** [MILESTONE_HISTORY.md](MILESTONE_HISTORY.md#garden-v1-4).

### Milestone 5 — Simple Mode layout first

**Status:** Accepted. Responsive Simple Mode and persistent interface-mode preference. **Acceptance and verification:** [MILESTONE_HISTORY.md](MILESTONE_HISTORY.md#garden-v1-5).

### Milestone 6 — Standard Mode layout

**Status:** Accepted. Grouped Standard navigation and shared Garden data across modes. **Acceptance and verification:** [MILESTONE_HISTORY.md](MILESTONE_HISTORY.md#garden-v1-6).

### Milestone 7 — Reusable UI building blocks

**Status:** Accepted. Reusable navigation/Settings-return and Bootstrap 6 Drawer patterns. **Acceptance and verification:** [MILESTONE_HISTORY.md](MILESTONE_HISTORY.md#garden-v1-7).

### Milestone 8 — Dependency-ordered V1 feature delivery

**Planning status:** Original V1 milestones 8A–8F and the post-8F UI redesign (including Steps 10 and 9) are accepted. 8G through 8I are accepted. Resume at 8J Media/Gallery, 8K Journal, 8L Calendar, 8M initial Search, 8N integrated SGA Backup/Restore and the remaining plant/PWA/release milestones. Scope each separately. Garden consumes the generated PlantDB reference artifact; the standalone publishing/admin application is not a V1 dependency. 8U remains the final readiness gate. Subdivide large deliverables when they cannot be independently tested. Acceptance history is in MILESTONE_HISTORY.md; detailed historical roadmap text remains in the [pre-consolidation revision](https://github.com/solacenetwork/solace-garden/blob/3c618a559907573f7e58372a870a8c907d9b92f4/docs/ROADMAP.md).

| ID | Scope | Dependencies | Acceptance focus |
|---|---|---|---|
| **8A — Complete** | **Storage foundations**: create `solace-config` and a UUID-named Garden data database; one minimal control record, six 8B–8F data stores, shared Dexie infrastructure and storage-neutral repository conventions. No feature UI or business workflows. | Scaffold and UI conventions | Test fresh offline initialization, reload/restart pointer reuse, UUID naming, six tables, minimal persistence, schema version handling, and safe missing/broken-pointer failure |
| **8B — Complete** | **Notes**: gardener-wide CRUD, plain text and optional `gardenId`; unlinked **Note** and **Linked Note** are one record type. | 8A | Create/edit/delete, link/unlink, reload, validation and plain-language empty/error states |
| **8C — Complete** | **Tasks and Wish List**: one gardener-wide Tasks list plus purchasing Wish List, both optionally linked to a garden; Wish List has optional quantity/notes/product URL and purchased status. | 8A and reusable CRUD patterns from 8B | Add/edit/check/uncheck/reorder/delete, reload; no e-commerce, tags or public sharing in V1 |
| **8D — Complete** | **Geographic Locations and Garden Types**: built-in Default location is editable/renameable but non-deletable; custom geographic locations, optional manual zone, restricted custom-location deletion; eight seeded immutable type definitions with independent multi-select toggles. | 8A | Seed idempotently; validate nonblank protected Default name, optional geographic Locations and type IDs; prevent prohibited deletions; test responsive toggle-grid multi-selection |
| **8E — Complete** | **Gardens**: Wizard/Quick Start/Advanced; geographic Location selector and `typeIds` toggle grid; lifecycle/status rules, optional 1,000-character **Garden Notes**, historical search eligibility. | 8D; Notes/Tasks garden-link integrity rules from 8A–8C | New independent garden IDs, form-state preservation, persistence, safe status transitions, archival history, deletion/association integrity |
| **8F — Complete** | **Garden Templates**: named independent snapshots for suggested name, description, `locationId`, `typeIds` array, and optional layout media reference. No copied historical activity or Garden Notes. | 8E | Save as new template, create independent Planned garden, reuse/delete safely, handle absent media before Gallery is built |

**8F Garden Templates — implementation plan (November 8, 2026):** Build on the existing `gardenTemplates` store and 8E Garden creation/draft services, without a schema version change. Keep this milestone focused on working Template behavior, with broad cosmetic and navigation improvements reserved for the post-8F UI Review. Saved Template snapshots are independent, newly named records; editing/overwriting them is outside V1. When a Template's saved custom Location has been deleted, automatically use the protected Default Location for the new Garden with a brief explanation; Template references alone do not prevent Location deletion, but existing Garden references continue to do so. Revalidate references on final creation.

| Slice | Deliverable | Basic acceptance target |
|---|---|---|
| **8F1 — Accepted** | **Template foundation:** storage-neutral Template repository/service, create/list/get/delete, named immutable configuration snapshots, validation and reference handling. | Independent new snapshots persist; missing/deleted Location falls back when applying; no copied history or schema change; service tests cover reference safety. |
| **8F2 — Accepted** | **Template management UI:** save an existing Garden as a new named Template, browse templates, and permanently delete after confirmation. | Save/list/reload/delete work; deleting a Template never removes a Garden or shared media. |
| **8F3 — Accepted** | **Create Garden from Template:** select a saved Template through the From Template chooser, open Wizard/Advanced and prefill editable creation draft, and create a new Planned Garden using existing validated atomic creation. | New UUID and independent record; editable prefills, recoverable drafts, repeat reuse, stale Template/Location handling; scratch/Quick Start regressions pass. |
| **8F4 — Accepted** | **Integrated acceptance:** test Template creation, application, reuse, deletion, fallback and regression workflows across Simple/Standard, reload, and installed offline PWA. | Integrated acceptance passes before 8F is marked complete; UI redesign remains deferred. |

**Accepted 8F1–8F4:** Implementation and integrated acceptance evidence are preserved in [MILESTONE_HISTORY.md](MILESTONE_HISTORY.md#garden-v1-8f1) through [MILESTONE_HISTORY.md](MILESTONE_HISTORY.md#garden-v1-8f4).

**8E Gardens — completed implementation slices (accepted November 8, 2026):** The eight slices below were used for implementation and acceptance. The Garden record contract and optional `startDate`/`endDate` semantics are documented in TECH_SPEC.md. **All eight slices are accepted; umbrella 8E is complete.** Template management remains in 8F; PlantDB/plant groups and complete cross-feature search remain in later milestones.

| Slice | Deliverable | Basic acceptance target |
|---|---|---|
| **8E1 — Accepted** | **Garden data foundation:** storage-neutral repository/service, immutable UUID, non-unique `name` and optional `subtitle`, nullable description/notes and reserved icon/color/thumbnail/layout media fields, optional Garden-project `startDate`/`endDate`, initial status/closure defaults, validation, and transactional Location/Garden Type reference integrity. Read/list/create/update only; lifecycle transitions in 8E6 and permanent deletion in 8E7. | Focused automated tests confirm duplicate names and subtitles remain separate by ID, valid records persist, dates and references validate, ordinary edits cannot bypass closure, and no schema change occurs. |
| **8E2 — Accepted** | **Gardens overview and detail:** replace the placeholder with Current/Previous Gardens and a bookmarkable detail page; empty, loading and error states. | Open and navigate saved Garden records, including reload and missing-record handling. |
| **8E3 — Accepted** | **Quick Start:** create a real Planned Garden from its name with the protected Default Location ID and In-Ground type ID; navigate to detail. | Create a Garden and confirm saved defaults after refresh. |
| **8E4 — Accepted** | **Wizard and Advanced creation with recoverable drafts:** original Wizard and single-page Advanced form (subsequently redesigned into five-step Wizard; see current TECH_SPEC) sharing a persistent `kind: 'garden'` draft in the existing Dexie `drafts` store, plus Location selector, reusable Garden Type selector, and one validated creation service. Support multiple drafts, resume after reload/restart, explicit discard, mode switching without data loss, and atomic Garden creation/draft cleanup. Scratch creation only; template prefill arrives in 8F. Quick Start stays draft-free. | Both views create equivalent records, recover saved progress, keep Note drafts isolated, and prevent partial writes or duplicate creation. No new Dexie schema version. |
| **8E5 — Accepted** | **Garden editing and embedded Garden Notes:** edit allowed Garden fields including Location, types and agreed dates; nullable plain-text `notes` up to 1,000 characters with countdown, distinct from Linked Notes. | Edits persist, invalid values are rejected, Notes retain their own semantics. |
| **8E6 — Accepted** | **Garden lifecycle:** manual Planned/Active/Completed/Archived statuses, optional Close, Reopen and Unarchive, read-only enforcement and Current/Previous classification; no automatic calendar-year transitions. | Required state changes work; closed and archived records cannot be edited until explicitly unlocked. |
| **8E7 — Accepted** | **Associations and permanent deletion:** link/unlink existing Notes, Tasks and Wish List items to Gardens; preserve them through status changes; after confirmation, atomically clear their `gardenId` when permanently deleting a Garden. Recheck protected Location references. | Associated independent records survive deletion without dangling references. |
| **8E8 — Accepted** | **Integrated 8E acceptance and polish:** end-to-end Garden workflows across Simple/Standard, desktop/mobile, reload and installed offline PWA; regressions for existing Notes, Lists, Locations and Garden Types. | Resolve issues and sign off 8E only after integrated browser/PWA acceptance. |

**Accepted 8E1–8E8:** Historical implementation and acceptance records: [8E1](MILESTONE_HISTORY.md#garden-v1-8e1), [8E2](MILESTONE_HISTORY.md#garden-v1-8e2), [8E3](MILESTONE_HISTORY.md#garden-v1-8e3), [8E4](MILESTONE_HISTORY.md#garden-v1-8e4), [8E5](MILESTONE_HISTORY.md#garden-v1-8e5), [8E6](MILESTONE_HISTORY.md#garden-v1-8e6), [8E7](MILESTONE_HISTORY.md#garden-v1-8e7), [8E8](MILESTONE_HISTORY.md#garden-v1-8e8).

**8E4 design refinement (November 7, 2026):** Replace the earlier in-memory-only Wizard/Advanced form-state proposal with durable Garden creation drafts. Reuse the existing kind-indexed `drafts` store, support `kind: 'garden'` structured payload validation alongside existing `kind: 'note'`, and reuse the debounced autosave machinery. Use one draft UUID across Wizard and Advanced, support interrupted-session recovery and multiple Garden drafts, never delete drafts solely on navigation, and remove the matching draft atomically only when the Garden is successfully created (or via deliberate confirmed discard). Protect all existing Note draft behavior. The full contract is in TECH_SPEC.md. This is part of 8E4, **not** a new schema migration or a separate milestone; 8E4 was subsequently accepted following implementation review and six focused manual browser checks.

**8E testing approach (agreed):** For **8E1–8E7**, use focused automated tests/build checks, review the committed code, and perform **basic functional acceptance** for the slice: does its main behavior work, persist where expected, and avoid an obvious regression? Do not require an exhaustive manual matrix, repeated clean PWA installations, or full end-to-end retesting at every intermediate checkpoint. Critical validation, storage safety, referential integrity and irreversible deletion rules should still have automated coverage in the owning slice; defer broader cross-feature, responsive, offline and lifecycle combinations to **8E8**. At **8E8**, conduct thorough end-to-end and regression tests across the integrated Garden feature **before** marking the umbrella milestone 8E accepted. A slice can be provisionally accepted without implying full 8E sign-off.

**Accepted 8A–8D:** Historical acceptance records: [8A](MILESTONE_HISTORY.md#garden-v1-8a), [8B Notes](MILESTONE_HISTORY.md#garden-v1-8b), [8C Lists](MILESTONE_HISTORY.md#garden-v1-8c), [8D1 Locations](MILESTONE_HISTORY.md#garden-v1-8d1), [8D2 Garden Types](MILESTONE_HISTORY.md#garden-v1-8d2).

**8A decisions (finalized for implementation):** Use a fixed, device-local **`solace-config`** IndexedDB control database, with one main record (`id: 'main'`, `configVersion: 1`, `activeDatabase`, nullable `previousDatabase` and nullable `recoveryState`). Resolve the physical Garden database by pointer, naming it **`solace-garden-data-<uuid>`**, generated using the shared UUID v4 helper (`crypto.getRandomValues()`); never assume a fixed physical name. Initialize offline on a demonstrably fresh installation and reuse the pointer on later launches. Missing/invalid control data, unknown previous databases, or failed opens must not trigger silent replacement/deletion; provide a simple actionable error/recovery screen, not a full repair utility. Avoid reliance on database enumeration alone to prove there is no stored data. The two databases have independently versioned schemas. Current UI preferences use localStorage, separate from `solace-config`; define portable preferences in 8H.

**8A schema and repositories:** Start the Garden schema at version 1 with exactly six stores: `notes`, `listItems` (Tasks and Wish List), `locations`, `gardenTypes`, `gardens`, and `gardenTemplates`. Establish primary keys and only sufficiently justified indexes; defer every other store and uncertain indexes. Use stable record UUIDs and reserved system preset IDs. Implement minimal, entity-specific repository boundaries with shared Dexie infrastructure, growing them only as the owning 8B–8F features are built. System preset seeding, feature CRUD/business rules and UI belong to the later slices; 8A can use isolated tests or a temporary harness with no permanent demo data.

**Deprecated smoke test:** Milestone 3 temporarily verified Dexie CRUD and reactive queries after library installation. Those test files were removed. Milestone 8A subsequently introduced the production IndexedDB control database and six-store Garden data schema. The old `SolaceGardenDB` version 1 `items` store is a **deprecated test detail**, not user data to migrate. The current UUID-named Garden data schema is Dexie version 2, including the shared drafts store. Obsolete alpha records are disposable; released data requires safe planned migrations.

**Shared record behavior:** Notes, Tasks and Wish List items belong to the gardener's local collection and optionally reference a garden; completion/archiving retains those links. Permanently deleting a garden atomically clears links to independent records, not the records themselves. The embedded Garden Notes is different: it is part of the Garden record and disappears if that garden is permanently deleted. Garden records stay searchable in archived state.

**Settings integration (planning, not new implementation):** Settings is the entry point for Location management, the selected Location's hardiness zone, Imperial/Metric units, and existing interface mode. V1 ships a single light-only visual theme; theme switching and Light/Dark/Automatic selection are deferred to V2 or later. Keep location zone on the Location record; keep user preferences distinct from deployment storage configuration. The initial system location name is **Default**, displayed as **Default (Location)** when disambiguation is useful; the gardener may rename/edit it but cannot delete it or leave its name blank. A Location is a geographic site, shared by many gardens; wizard/Advanced offer a selector and Quick Start uses the protected system location ID. No global preferred-location setting is required in V1. Step 10 uses Bootstrap baseline typography and consistent semantic colors; final palette/typography trials and broader theme readiness are deferred to 8T. Future address/GPS-based features (weather, frost alerts, maps, sunlight estimates) are strictly opt-in and deferred to V3/V4; never transmit a location without explicit permission.

**Garden Type scope:** Treat types as independent, user-selected descriptions with no required hierarchy or mutual-exclusion rules; save an array of stable IDs. Seed In-Ground, Raised Bed, Container, Greenhouse, Hydroponic, Other, Indoor and Outdoor. **Empty `typeIds: []` is valid** in full forms and editing (not `null`); Quick Start selects In-Ground. Optional user-created type definitions are post-V1 (V2/V3), not part of 8D.

**Renumbering (November 24, 2026):** Pending V1 work is now 8G–8U; completed IDs 8A–8F and all GARDEN-UI IDs remain unchanged. Former 8G.5 → 8I; former 8H–8O → 8J–8Q respectively; former PWA → 8R; former 8P/8Q → 8S/8T; former 9 → 8U. New 8H is the backup foundation, before the media benchmark. Historical acceptance records remain unchanged.

**Remaining Milestone 8 slices — scope individually:** Milestone 8F4 and the 8F umbrella are accepted. The post-8F UI redesign prerequisite was accepted November 30, 2026. 8G provides a simple About-page build identity and online PWA freshness comparison; 8H establishes portable backups for existing data; 8I is an isolated browser WebP encoder benchmark and decision gate before 8J Media/Gallery, followed by independent Garden features before plant integration. PWA update-management refinements and Contact/Feedback are deferred to 8S, followed by 8T integration/polish. Full diagnostics remain deferred to V1.5. These slices are planning candidates until separately scoped.

| Candidate | Workstream / dependency |
|---|---|
| **8G — Complete** | **About → Build Information (small V1 diagnostic):** show a concise read-only text area, usable on a phone without developer tools, with the **running application version**, **unique build ID and build timestamp embedded at build time**, active/service-worker and waiting-update status when available, and an **online-only comparison** to a matching deployed `build-info.json` retrieved from the network without serving a stale cached copy. State clearly **Current**, **Older build running**, **Offline**, or **Unable to check** only when evidence supports the label; show unknown/unsupported states rather than guessing. A waiting worker is not itself proof of the latest server deployment. Never infer the running version from freshly fetched server JSON; distinguish application assets from persistent IndexedDB Garden data. Read-only display only: no update activation, cache deletion, new IndexedDB stores, full cache scanner, generic logging, diagnostics export or Contact/Feedback here. Existing update consent remains unchanged; broader PWA updates/Contact are 8S and advanced diagnostics V1.5. |
| **8H — Backup & Restore Foundation** | Accepted December 16, 2026. Portable records and Welcome preference, validated staged restoration, rollback, factory reset and emergency recovery. See 8H1–8H5 below. |
| **8I — WebP encoder benchmark prototype** | **Accepted December 19, 2026.** 8I1 compared Canvas and jSquash. The comparison UI and WASM dependency have been removed. The 8I2 storage bench remains at `/dev/webptest`. [8I3 selected native Canvas WebP](TECH_SPEC.md#8i3-encoder-decision). See [results and the S22 large-batch follow-up for 8J](TESTING_NOTES.md#8i-webp-benchmark-acceptance). |
| **8J** | **[Media and Gallery](#8j-media-and-gallery) — planning in progress.** media records, references and relationships, image optimization, Gallery input/viewing, and storage integration; must precede Journal photo integration. Reassess the duplicate full dataset-validation pass in the 8H1C export path as media support expands (TECH_SPEC §7); optimize only if justified. |
| **8K** | **Journal:** Tiptap entries and references to 8J Gallery media. |
| **8L** | **Calendar and Reminders:** events, recurrence and reminders linked to existing Garden activities and records. |
| **8M** | **Cross-feature Search — phase 1:** search/filter the Garden data types implemented through 8L, including Gardens, historical Gardens, Garden Notes, Notes, Lists, Journal and Calendar where applicable. Include media tag management, default tags, quick assignment and filtering. Do not invent plant-data UI or indexing contracts prematurely. Extend search when plant-related records are added in 8O–8Q. |
| **8N** | **Integrated SGA and SGMA Backup/Restore:** verify all supported data through 8M, including media, Journal and Calendar added incrementally in 8J–8L. Expand end-to-end validation, corruption/quota/interruption/rollback, realistic media and mobile stress testing, offline portability and UI acceptance. Extend coverage again in 8O–8Q. Measure snapshot/export validation cost on realistic datasets, including the known duplicate validation pass noted in TECH_SPEC §7; preserve fail-closed initialization and full export validation. |
| **8O** | **Plant reference integration in Garden:** consume the existing generated `public/assets/data/plants.json` artifact and determine offline browsing, searching, selection, local plant records and reference behavior within Garden. Review early prototypes when scoping this milestone. **Does not depend on building the separate `solace-plantdb` administration/publishing backend**, deferred as a possible V2/V3 effort. |
| **8P** | **Plant Groups and Growing Phases:** link selected plant references and local plant records to Garden workflows, implement manually controlled growing phases, and extend Search and SGA coverage for these records. Depends on 8O. |
| **8Q** | **Harvest and History:** records and history tied to plant groups, including Search and SGA coverage. Depends on 8P. |
| **8R** | **Production PWA infrastructure acceptance:** complete remaining production installation, offline and authenticated deployment/update checks; existing infrastructure remains implemented, not newly built. See detailed 8R checklist below. |
| **8S** | **PWA Updates and Contact/Feedback:** retain Workbox-generated precache revisioning and implement a clear, non-disruptive update prompt/consent flow that protects local data and offline usage. Provide a Help/contact email path, feedback entry point, and plain-language beta/local-data/backup guidance; no full support system or advanced diagnostics. |
| **8T** | **Feature Integration, Accessibility and Polish:** validate complete integrated V1 functionality and updated Search/Backup coverage, perform deferred final palette/typography trials and broader CSS/theme-readiness review, and audit application-wide navigation scroll/focus behavior (including same-route Home logo activation and Wizard browser-history restoration; see [UI_ISSUES.md](UI_ISSUES.md)) ahead of 8U readiness. UI-025 begins in 8H4C. Retain the application-wide feedback audit and broader adoption in 8T. Review Gardens Hub carousel paging, control placement and accidental heading selection ([UI-035](UI_ISSUES.md#ui-035--gardens-hub-carousel-navigation-and-text-selection)). Selectable themes/dark mode remain V2. |
| **8U** | **Integrated Offline V1 Readiness:** final beta readiness gate. Verify the 8H4C alert workflow offline after reload, including one-time delivery and keyboard dismissal. See detailed checklist below. |

**8G accepted December 1, 2026:** All seven slices closed by developer. See [8G acceptance history](MILESTONE_HISTORY.md#garden-v1-8g--build-id-and-pwa-freshness) and [deployment guide](DEPLOYMENT.md).

**8G outcome:** Build identity, source provenance, About diagnostics, Apache headers and verified deployment synchronization accepted. Production offline/recovery, update, rollback and data preservation passed. Manual hPanel deployment is the accepted workaround; automatic deployment was subsequently verified during 8H4D.3. UI-027 moved forward from 8T to 8H4D.2.

**Incremental Search and SGA scope:** Backup starts in 8H with all currently supported persistent data; 8J–8L add media metadata, tags, Journal and Calendar to SGA and separate optimized photos into SGMA. Search starts in 8M; 8N verifies integrated backup coverage. The plant-related phases (8O–8Q) extend both features and tests as persistent records are introduced. Every new persistent user dataset must include tested export, validation and restore coverage in its owning milestone. Do not silently omit **currently supported** persistent data from a backup. The packaged plant catalog is reference data, not a copy of user-owned records to export in every SGA. During alpha, outdated IndexedDB records, SGA formats and test fixtures are disposable: update the intended contract and regenerate test data, without legacy readers or migrations to preserve obsolete alpha formats. Nevertheless, current-format restore must remain validated and atomic, with existing valid user data protected against partial failures. Establish data-preservation and backup-format compatibility requirements before public release.

**PlantDB project boundary:** `solacenetwork/solace-plantdb` is the future standalone backend/administration and publishing project. Garden's V1 requirement is to consume the generated `plants.json` artifact and integrate plant selection into its own workflows; neither central publishing infrastructure nor community submission/moderation is required for V1. The exact Garden plant browse/select UX and local-versus-reference plant behavior remain to be designed in 8O.

**Post-V1 scope rule:** **Only V1 is the current implementation commitment.** All proposed V2 and later features—including potential Laravel API or SQLite data-source adapters around V3/V4—are optional, revisable directions, not guaranteed deliverables or schedules. Do not implement speculative adapters in Milestone 8A.

**Validation layering:** 8A introduces minimal storage-neutral shared record-validation conventions, without building a complete archive scanner. Implement per-entity validators as those features are delivered. Starting in 8H, reuse those rules in a standalone read-only `BackupValidator.validate(file)` report and `BackupValidator.isValid(file)` boolean API, exposed through a **Validate Backup** UI action and shared by import/export checks. Validate ZIP safety/format, record schemas, cross-record references and media integrity; distinguish *archive validity* from device-specific restore feasibility. A validation scan must not write to IndexedDB or change the active pointer.

**8I decision:** Keep the benchmark development-only. Begin 8J with Canvas WebP at quality 80, a 1920 px display edge and a 256 px thumbnail edge.

### 8J Media and Gallery

See the [Gallery, Media Manager and Data Storage workflow and visual references](MEDIA_UI.md).

**December 31, 2026 — 8J1 and [8J3 Gallery](TESTING_NOTES.md#8j3-gallery-acceptance) accepted. Import is implemented. [8J2E combined media acceptance](TESTING_NOTES.md#8j2e-combined-media-acceptance) accepted. 8J4A sample media fixtures accepted. 8J4A.1 instrumentation and baseline complete. 8J4A.2 Gardens Hub thumbnail optimization accepted.** The [storage contract](TECH_SPEC.md#8j1-collection-and-media-identity) and [backup boundaries](TECH_SPEC.md#8j-backup-and-operation-boundaries) are agreed. Carry forward [real-browser checks](TESTING_NOTES.md#8j1f--integrated-acceptance) for import, restoration and integrated acceptance.

| Slice | Deliverable |
| --- | --- |
| 8J1 | Independent Garden and Media database identities, portable collection identity, local device label, shared tags and media references, recovery metadata, mismatch detection and observable operation state. |
| 8J1D | Coordinated photo saves, authorized tombstone-first deletion, safe retries and read-only reconciliation. |
| 8J1E | Shared observable operation state using Preact Signals. Media reports write phases and cancellable reconciliation progress. |
| 8J2 | Sequential Canvas imports, photo dates and orientation, budget enforcement and recovery across separate writes. Expose one observable import operation per batch with overall progress. Suppress individual photo operations or remove each as it finishes. Address the [S22 large-batch failure](TESTING_NOTES.md#8i-webp-benchmark-acceptance). |
| 8J2A | [Input validation, decoding, orientation and photograph dates](TECH_SPEC.md#8j2-photograph-import). |
| 8J2B | Native Canvas WebP display and thumbnail processing. |
| 8J2C | [Sequential imports and safeguards](TECH_SPEC.md#8j2c-import-safeguards), verified duplicate skipping, cancellation and recovery. |
| 8J2D | Native browser file selection, progress, cancellation and summaries for the [shared picker](MEDIA_UI.md#reusable-media-picker). |
| 8J2D.2.7 | Production in-app camera integration — complete December 26, 2026. See [camera acceptance](TESTING_NOTES.md#8j2d27-camera-acceptance) for the native Android fallback limitation and 8J2E follow-up. |
| 8J2D.2.8 | Diagnostic retention and production cleanup ([accepted December 27, 2026](TESTING_NOTES.md#8j2d28-build-acceptance)). See the [three diagnostic build configurations](TECH_SPEC.md#diagnostic-build-configurations-8j2d28). |
| 8J2D.3 | Batch photo import and Gallery form one coordinated delivery. |
| 8J2D.3.1 | [Info Box and mobile Info Bar](UI_CONVENTIONS.md#operation-feedback-in-v1) for persistent operation progress. |
| 8J2D.3.2 | Gallery batch file selection, cancellation, operation progress and [import summaries](MEDIA_UI.md#import-feedback). |
| 8J3 | Accepted December 29, 2026. [Gallery browsing and viewing](MEDIA_UI.md), including placeholders for unavailable or deleted media. |
| 8J3A | Collection queries and progressively loaded image-only thumbnail grid. |
| 8J3B | Selection, collapsible Details panel and mobile drawer. |
| 8J3C.1 | Gallery toolbar layout, Photo date or Import date ordering and year filtering. |
| 8J3C.2 | lightGallery viewer. Advanced filters, search and tag controls follow in 8M. Contextual help follows in 8T. |
| 8J2E | [Combined media acceptance](TESTING_NOTES.md#8j2e-combined-media-acceptance) completed December 29, 2026. All four primary workflows passed. |
| 8J4 | **Garden associations, thumbnails and Garden Maps.** In progress. [Accepted through 8J4E.1](TESTING_NOTES.md#8j4-acceptance-through-cover-photo) on January 1, 2027. 8J4F.2 is ready for browser acceptance. |
| 8J4A | **Sample Media Dataset and Fixture Integration.** Accepted December 31, 2026. The read-only exporter and optional `--with-media` restore preserve 64 WebP pairs, 63 Garden covers and six draft covers, including shared photos. `sample-data.json` remains independently loadable. P4-01 through P4-04 passed in isolated Chromium. Missing thumbnails, display images or both produce independent placeholders while retaining metadata and cover references. Restoring the complete fixture brings both images back. Pass 3 moves to 8J4. |
| 8J4A.1 | **Development Performance Instrumentation.** Implemented. Use a reusable, opt-in `<DevPerformanceFooter />` to Gardens Hub and Gallery before optimizing thumbnail loading. Show page name, navigation type (full load or SPA), elapsed milliseconds to initial content render and to completion of loading and decoding initially visible thumbnails, plus the number measured. Time both from navigation start and reset on navigation. Exclude offscreen images and placeholders. Use native browser APIs. Development only, excluded from both production builds. No dependencies, history, telemetry or dashboard. The second line reports request count, distinct media IDs, peak outstanding calls and mean retrieval time. |
| 8J4A.2 | **Gardens Hub Thumbnail Loading Optimization.** Accepted December 31, 2026. Visible and nearby cards share a four-read queue across all Hub sections. Thumbnail caching remains deferred. |
| 8J4B | Accepted. Reusable Garden associations and independent cover handling. |
| 8J4C | Accepted. Media Library picker, upload and camera capture. |
| 8J4D | Accepted. Garden Details photographs, View All, scoped storage and Add to Gardens. |
| 8J4E | Accepted including 8J4E.1. Cover Photo picker and responsive accordion preview. |
| 8J4F.1 | **Implemented · [Garden Maps foundation](TECH_SPEC.md#8j4f-garden-maps-contract).** Shared media classification, many-to-many links and one optional primary map per Garden. |
| 8J4F.2 | Implemented · [Garden Details and Gallery](MEDIA_UI.md#garden-maps-8j4f). Add, browse and designate maps separately from photographs. |
| 8J4F.3 | [Garden Maps guide](GOALS.md#24-garden-maps). Explain why and how to create and upload a reference image. |
| 8J4G | Complete deferred 8J4A Pass 3 through the GUI. Verify cover associations, unassociated photos, multiple and shared photos and varied dates. Re-export and verify the expanded fixture. |
| 8J5 | Metadata editing, unlinking, confirmed deletion and tombstone protection. Tag UI belongs to 8M. |
| 8J6 | Storage usage and budget controls. Add **Unassociated Images** review for verified same-collection pairs without metadata. Require explicit recovery or removal decisions. Exclude tombstone residuals and Gallery photos without Garden links. Scope Backup History and the Large Files and Duplicates filters. |
| 8J7 | Separate Garden and Media backup workflows, cross-links and dedicated collection mismatch review. Validate and restore both formats. Before launch, rename `tests/fixtures/octet.sga` to `tests/fixtures/sample-data.sga` to match `sample-data.json`. Use `sample-media.sgma` for the future Media archive alongside `sample-media.json` and `sample-media/`. Update scripts, tests, development tools and documentation. Verify the renamed archive still restores the canonical sample data. No legacy filename alias is needed. Keep `/dev/octet` if it still serves a diagnostic purpose. |
| 8J8 | Integrated acceptance covering navigation, interruption, collection isolation, older Garden snapshots, device-local settings and cross-device restore. |

**8J4A.2 baseline, December 31, 2026.** Vivaldi development build, populated local collection, same viewport, three runs per row. Repeat from the top with default carousels and browser caching enabled. Wait for measurements to settle before scrolling. Times are means in milliseconds from navigation start except for the gap and mean retrieval duration. Peak counts outstanding service calls.

| Page | Navigation | Content | Thumbnails | Gap | Measured | Requests | Unique | Peak | Mean retrieval |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Gardens Hub | Reload | 512 | 853 | 341 | 6 | 69 | 64 | 69 | 264.5 |
| Gallery | Reload | 410 | 507 | 97 | 12 | 16 | 16 | 4 | 22.3 |
| Gardens Hub | SPA | 134 | 532 | 398 | 6 | 69 | 64 | 69 | 330.4 |
| Gallery | SPA | 40 | 139 | 99 | 12 | 16 | 16 | 4 | 22.6 |

**8J4A.2 results after [d28caea](https://github.com/solacenetwork/solace-garden/commit/d28caea9fc6d01bcb176c84d7c800c698446df56).** PO-01 through PO-04 repeated the same 12 measurements.

| Page | Navigation | Content | Thumbnails | Gap | Measured | Requests | Unique | Peak | Mean retrieval |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Gardens Hub | Reload | 553 | 712 | 159 | 6 | 12 | 12 | 4 | 39.3 |
| Gallery | Reload | 431 | 535 | 104 | 12 | 16 | 16 | 4 | 25.9 |
| Gardens Hub | SPA | 138 | 288 | 151 | 6 | 12 | 12 | 4 | 43.0 |
| Gallery | SPA | 35 | 136 | 101 | 12 | 16 | 16 | 4 | 21.6 |

Hub SPA requests fell from 69 to 12 and the mean content-to-thumbnail gap fell from 398 to 150.7 ms. The result was accepted just above the provisional 150 ms target. PO-05 passed for scrolling, carousels and expanded views. PO-06 confirmed that a missing Sunflowers thumbnail leaves placeholders in the Hub and Gallery while the full image still opens.

Extend backup coverage alongside new records. Complete it within 8J before Journal integration. Defer collection switching, naming controls and interactive photo recovery. Use 8J1D failure handling and resolve inactive media ownership before enabling dependent workflows.

**8J pre-implementation research (November 21, 2026; read-only):** Feasibility audit confirmed existing FilePond, Dexie, lightGallery and browser Blob capabilities but identified concurrency, EXIF capture-date and mobile memory/quota risks. The completed 8I benchmark selected native Canvas WebP. The 8J2D decision supersedes the original picker proposal with native browser file selection. The [application import service](TECH_SPEC.md#8j2c-import-safeguards) handles validation and sequential display and thumbnail generation.

**Implementation guardrails:** Keep every sub-milestone independently reviewable, test UI → service → Dexie and persistence across reloads, and apply slice-appropriate basic functional acceptance; reserve exhaustive cross-feature/device end-to-end browser/PWA acceptance for each feature milestone's final integration gate (8E8 for Gardens). Calendar recurrence merits early isolated testing even though complete Calendar is later. Backup manifest/versioning principles begin in 8A; SGA foundation arrives in 8H before media, expands in 8J–8L and 8O–8Q, and receives integrated reliability acceptance at 8N. Garden creation must precede plant groups, media services must precede Journal image integration, and photo-selector/camera behavior belongs to its later media milestone.

**Done when:** Each accepted sub-milestone has scoped work, declared dependencies, passing tests, and a completion record. Do not treat the umbrella Milestone 8 as a single coding task.

### 8H — Backup & Restore Foundation (accepted)

**December 2, 2026 — 8H1 groundwork:** Source audit (8H1A) and ZIP feasibility benchmark (8H1A.1) reviewed. Select exact `@zip.js/zip.js` 2.25.1, native core, initially workers disabled, STORE and CRC32 for the restricted prototype profile. Reuse shared JavaScript validators; Ajv deferred. See [TECH_SPEC.md §7](TECH_SPEC.md#7-backup-and-restore-confirmed-v1-policy-implementation-in-progress) and [benchmark evidence](TESTING_NOTES.md#8h1a1--zip-library-feasibility-benchmark). JSZip has been removed. The 8H1B shared contract was accepted December 3, 2026 (1,008/1,008 Vitest; 57/57 desktop Playwright). 8H1C implements the consistent read-only snapshot and reusable export service (December 3; developer-accepted: full Vitest 1,037/1,037 across 89 files, full Playwright 57/57, source review passed). Ready sessions supply an existing-handle snapshot adapter; storage-independent serialization and native-core zip.js produce the restricted STORE archive. 8H1D implements the isolated SGA Test Bench at `/dev/archivetest` (`ArchiveTest`): explicit snapshot capture, retained-snapshot generation, native download, generated manifest/inventory and diagnostics. Developer accepted 8H1D and completed 8H1 on December 9, 2026; all developer acceptance tests passed. 8H remains open. 8H2A is developer accepted with manual, Vitest and Playwright checks passing. The developer accepted 8H2B standalone validation and archive selection after all manual, Vitest and Playwright tests passed without regressions. The developer also reported successful post-rename smoke and Playwright tests. The developer accepted 8H2C on December 12, 2026. All manual, Vitest and Playwright tests passed, including desktop, phone and tablet acceptance. Keep restore coordination proportionate to single-instance use while protecting current valid data.

**Approved direction, November 24, 2026:** deliver a reusable, isolated development test bench first, then production backup/restore for the currently supported dataset. Scope each slice separately before coding; acceptance is recorded separately for each slice.

The developer accepted 8H2, including 8H2D, on December 12, 2026. All required manual, Vitest and Playwright tests passed. Automated coverage satisfied the competing-operation protection requirement. Detailed screen-reader testing was deferred to the final accessibility audit.

| Slice | Deliverable |
|---|---|
| 8H1 | Development-only test bench (approved `/dev/archivetest`, superseding proposed `/dev/backup` without alias), shared backup definition and read-only consistent snapshot/export from active data; inventory actual current stores and portable preferences. |
| 8H2 | A: restricted ZIP admission/extraction, configurable 100 MiB limits and `.sga` filename adoption; B: standalone validator and archive selection; C: owned sandbox restoration using actual target schema and readback comparison; D: bench integration and failure simulations. No real active pointer writes. |
| 8H3A | Shared [Dialog and ConfirmDialog](UI_CONVENTIONS.md#reusable-dialogs) implemented with controlled visibility, focus management and one decision per confirmation. Regression passed with 1,160 Vitest and 59 Playwright tests. |
| 8H3B | Implemented Settings → Backup & Restore at `/settings/backup` with local SGA export, independent validation, preview and confirmed sandbox-only test restore. The developer accepted 8H3B on December 12, 2026. Manual, responsive layout, dialog, Vitest and Playwright checks passed. |
| 8H4A | Implemented production staging, advisory quota preflight, verified readback and explicit disposal of durable staging. The developer accepted 8H4A including 8H4A.1 on December 14, 2026. Vitest and all 59 Playwright tests passed. |
| 8H4A.1 | Implemented live staging ownership, SHA-256 corroboration after interruption, safe abandonment and durable pending deletion. |
| 8H4B | Production activation, exclusive access, restart verification, rollback and retryable cleanup implemented. Developer accepted 8H4B including 8H4B.1 (1,217 Vitest and 59 Playwright tests passed on the full rerun). |
| 8H4B.1 | Previous database retirement follows successful session initialization on every startup. Activation failures report whether a restart is required. |
| 8H4C.1 | Developer accepted the shared infrastructure. Vitest and Playwright suites passed. Brought forward part of [UI-025](UI_ISSUES.md#ui-025--standardize-application-wide-alerts-and-feedback) from 8T. Added shared Bootstrap 6 alerts and one-time flash messages per [UI conventions](UI_CONVENTIONS.md#shared-alerts-and-flash-messages). Automatic dismissal remains deferred. |
| 8H4C.2 | Implemented verified staging, confirmation, activation and controlled reload. Startup acknowledges the Welcome preference and delivers success and warnings on Settings or rollback on Backup & Restore. The developer accepted 8H4C including the draft settlement and preparation feedback fixes. |
| 8H4D | Production PWA integration and offline Backup & Restore accepted December 16, 2026. [Desktop `.sga` association](PARKING_LOT.md#desktop-pwa-file-association-for-sga-archives) is deferred beyond 8H4. |
| 8H4D.1 | Implemented same-instance PWA update coordination with Backup & Restore. Developer accepted 8H4D.1 with 1,249 Vitest and 59 Playwright tests passing. Cross-instance coordination remains deferred. |
| 8H4D.2 | Implemented offline UI asset corrections for 8H4D-02 and UI-027. Production builds check exact precache matches for icon fonts and built-in graphics. Installed PWA checks passed on all three devices. |
| 8H4D.2.1 | Implemented automatic content revisions for stable precache URLs and postbuild revision verification. Controlled same-path SVG build comparison passed. Desktop PWA upgrade passed. |
| 8H4D.3 | [Developer acceptance](TESTING_NOTES.md#8h4-developer-acceptance) passed on Linux desktop and two Android devices. |
| 8H4E | Completed during 8H4D.3. Desktop-to-phone and phone-to-tablet transfer, offline restoration and interrupted staging recovery passed. |
| 8H5 | [Emergency Restoration accepted December 16, 2026](TESTING_NOTES.md#8h5-developer-acceptance). Desktop recovery and installed offline Chrome passed. Android emergency testing deferred. |

Use actual persistent records (including Gardens, drafts, Templates, Locations, Garden Types as applicable, Notes, Lists and portable settings); audit implemented stores rather than exporting empty future placeholders. No media pipeline or future entities here. Keep archive definition authoritative and manifest descriptive; use shared per-dataset handlers where needed. Preserve normal data integrity even during alpha. Prototype must not write active Garden records or change `solace-config`; keep dev route/assets out of production. Retain reusable services and test bench for later feature increments. Existing direct IndexedDB Playwright fixtures remain independent; optional portable synthetic ZIP fixtures supplement them. See TECH_SPEC §7.

### 8R — Production PWA infrastructure acceptance (pending)

**Implementation status (2026-11-06):** The installable/offline application infrastructure is implemented with the existing `vite-plugin-pwa` dependency and Workbox `generateSW`. This milestone is **not fully accepted** until the production deployment is tested in supported desktop and Android browsers on the current public Hostinger deployment.

- [x] Generate and reference a root-scoped SOLACE Garden web app manifest with standalone display, the existing 192 × 192 and 512 × 512 icons, SOLACE theme/background colors, and the existing SVG favicon retained in `index.html`.
- [x] Generate a service worker that precaches the revisioned application shell, required branding/icon files, and both Bootstrap Icons font formats. Use `index.html` as the offline SPA navigation fallback.
- [x] Exclude PlantDB and temporary-media paths from this initial precache and configure no arbitrary API/runtime caches. PlantDB catalog/image caching remains part of its later feature milestone.
- [x] Register the service worker explicitly in Preact with prompt-based updates. Show a small accessible notice with **Update now** and **Later**; do not activate or reload for an update until the gardener accepts it.
- [x] Leave the Dexie schemas, `solace-config` pointer, UUID-named Garden database, and storage lifecycle unchanged.
- [x] Verify Desktop Chrome installation and standalone launch on the production origin (user-tested on Linux, 2026-11-06; desktop launcher confirmed).
- [ ] Verify Android Chrome installation and standalone launch on the production origin.
- [x] Verify offline startup after an authenticated visit, including a cold start after closing the browser, on tested desktop Chrome (2026-11-06). A Note was created and saved offline, survived navigation and reopening offline, and no errors were reported.
- [x] Verify offline navigation among existing client-side routes on tested desktop Chrome (2026-11-06).
- [ ] Deploy a new build and verify update detection, **Later** session continuity, and consent-based **Update now** reload behavior.
- [ ] Verify both IndexedDB databases and existing records remain unchanged across the application update.
- [ ] Verify manifest, service worker, precache installation and offline launch across supported browsers on public Hostinger hosting.

**Deployment limitation:** A first visit, service-worker installation, and cache population require successful network responses. Current hosting is public; `public/.htaccess` is included in the production build. Hostinger routing, headers and installed-PWA offline behavior passed in 8G; remaining cross-device verification belongs to 8R/8U.

### 8U — Integrated offline V1 readiness

- [ ] Connect cross-feature relationships, navigation and empty/error paths; verify both presentation modes use the same data and business rules.
- [ ] Complete portable SGA backup and staged, validated **replace-only** restore; test failures, quotas, media size, rollback and fresh-device import.
- [ ] Verify PWA installation/offline launch, local data persistence, bundled PlantDB availability, and operation without any account, remote API or sync connection.
- [ ] Review keyboard/touch accessibility, unsaved-change safeguards, and practical garden use before declaring MVP ready.
- [x] Verify SPA routes and offline navigation after deployment of 8G-D1 cleanup: obsolete collector routing exclusions removed from Apache and Workbox; collector now hosted separately at `qa.solace.network`.

**Done when:** A gardener can install the PWA, manage gardens and their records offline, and manually export/restore a complete portable backup.

**V1 beta backup communication acceptance:** In Welcome and Help, state plainly that Garden is beta software, records are stored locally in browser/installed-PWA storage, bugs or device/browser storage loss are possible, and there is no automatic cloud backup or redundancy. Recommend **regular manual SGA exports**, explain where to create them and that backup files should be stored somewhere safe outside the browser/device when possible, and provide understandable steps for validating and restoring one. Check that the user-facing guidance matches the implemented SGA workflow. Do not add backup reminders, background backups, or cloud sync to V1 merely for this messaging; those may be evaluated after release.

### Post-8F UI redesign checkpoint (historical)

**Historical UI acceptance and original Step 5.5 Playwright baseline:** [MILESTONE_HISTORY.md](MILESTONE_HISTORY.md#garden-ui-historical-checkpoint). The redesign is closed; accepted UI behavior is documented in TECH_SPEC.md and UI_CONVENTIONS.md. Detailed historical decisions and test evidence remain in UI_REDESIGN.md and TESTING_NOTES.md.

### Continuous workstream — Browser, device and regression testing

**Begin at Milestone 2 and repeat during every milestone; this is not a final-only step.**

- [ ] Test at small phone, large phone/foldable, tablet and desktop viewport sizes; include orientation changes, browser toolbar behavior, safe areas and `vh`/`dvh` where applicable.
- [ ] Test representative browsers and devices available to the project (including Android mobile browsers and desktop Chromium/Firefox where practical); document unsupported or untested combinations.
- [ ] Check Automatic and manual mode overrides, navigation, touch hit targets, keyboard accessibility, and dirty-form behavior after each relevant UI change.
- [ ] Test IndexedDB persistence, offline startup, library compatibility and regression coverage incrementally; add deeper Gallery, Calendar and backup stress tests when those features exist.
- [ ] Treat findings as reasons to revise mockups, component boundaries or implementation order rather than as blockers requiring the entire UI to be frozen.

### V1 Welcome page and startup preference — accepted November 20, 2026

**Step 7 accepted (November 20, 2026):** Welcome, startup preference, deep-link behavior and offline/mobile acceptance are documented in [MILESTONE_HISTORY.md](MILESTONE_HISTORY.md#garden-ui-7); current UX contract in [UI_REDESIGN.md](UI_REDESIGN.md).

**Separate release work still pending:** Beta data/backup messaging, fuller Help/FAQ contact material and an optional user-initiated Install SOLACE Garden action in Help/About remain release-communication/installation tasks, **not unfinished Welcome Step 7 requirements**. Coordinate these with the relevant release milestones and verify them separately without reopening Step 7.

## V1 UI detail — New interaction candidate (November 2026)

- **Contextual drawer:** Use the validated optional Bootstrap 6 bottom Drawer (`.drawer-bottom` on native `<dialog>`) for secondary information, with a small accessible fixed Info/arrow tab while closed and a full-width panel when open. Approx. 40–50% viewport height is a starting point; evaluate `dvh` with `vh` fallback and mobile safe-area spacing. It is optional, not a replacement for fullscreen modal editing. Hide/show the trigger as the Drawer opens/closes.
- **Simple Mode:** Accepted Home cards are Gardens (featured), Tasks, Journal, Calendar, Notes, Wish List and PlantDB. Future plant-group selection/phase editing remains scoped to 8P; preserve working context after Save. See TECH_SPEC §5.1 and UI_CONVENTIONS for the current shell and automatic breakpoint.

## V1 architecture milestone — Storage abstraction and ZIP portability

**V1 acceptance objectives (8A bootstrap completed; later V1 work remains):**

- [x] Initialize the device-local `solace-config` control database and resolve the active physical Garden database pointer before opening the V1 Dexie implementation. Keep storage-neutral repository boundaries and raw Dexie table calls out of presentation components. **8A accepted; additional entity repositories will be added with their features.**
- [ ] Default to Dexie/IndexedDB without a storage configuration file; synchronization remains disabled. Validate optional provider settings centrally; separate provider configuration from gardener preferences. Do not ship or require other backends in V1.
- [ ] Provide read-only, standalone backup validation with a yes/no API and actionable detailed error/warning report, reused by export verification and import, without touching existing data. Preserve portable schema versions, stable record UUIDs, media references, and device-independent SGA exports. Include portable user settings in `solace.config.json` without active pointers, restore state, credentials or deployment routing. Full restore is **staged, validated, pointer-switched and replace-only**, not diff/merge or database renaming; retain old physical database temporarily for recovery.
- [ ] Test fully offline PWA use, multi-device independence, ZIP portability, storage quota and media limits. Explicitly explain that using a different browser/device does not expose the phone's records until a manual restore or a future sync service.
- [ ] Ensure storage configuration and authentication secrets do not leak into portable backups; future provider swaps must never silently overwrite local data.

These objectives supplement the existing V1 feature plan. They **do not introduce accounts, hosted infrastructure, Tauri, or live sync** into the current MVP.

## Database schema release gates — standing policy

- **Current alpha / V1 development:** Keep the Garden Dexie schema at version 1 while it is still being designed; explicitly reset disposable development databases and the `solace-config` pointer together when necessary. No alpha migration framework is required. Do not perform silent resets on ordinary startup.
- **Before data-preserving public beta/stable V1:** Declare the supported persistent schema and data-preservation boundary; document the reset/migration policy and test upgrades and backup recovery.
- **Routine 1.x maintenance/features:** Keep the supported schema compatible; do not introduce routine breaking schema bumps with minor releases. Critical fixes requiring a migration are exceptional and must be reviewed and tested.
- **Future major-version planning (e.g. 2.0.0-beta):** Open a dedicated branch/workstream for proposed structural changes; specify migration and rollback/recovery behavior, supported upgrade paths, backup/restore compatibility, and release notes. Merge only after tests with existing user data.
- **PWA update gate for schema-changing releases:** Test Workbox update detection/activation, offline old clients, multiple tabs and blocked IndexedDB upgrades. Do not equate cached app version with database schema version; ensure user data survives.

**Status:** Policy agreed; future major migration work is not scheduled or implemented. Application versions, Dexie schema versions, and portable backup-format versions remain independent. See `GOALS.md` for the governing policy.

## Long-term version roadmap (exploratory ideas, not guaranteed features or release commitments)

| Version | Focus | Scope boundary |
|---|---|---|
| **V1 (initial 1.0 beta soft launch)** | Offline-first Preact PWA, Dexie, Simple/Standard Mode, local SGA export/replace-restore; basic running version and contact path | Clearly labeled beta; limited release expectations, no accounts/server/sync, but operational data protection and backup are still required |
| **V1.5** | Post-V1 GitHub Actions integration and expanded Playwright regression hardening (building on the earlier local test foundation), Vite-generated build metadata and detailed diagnostics **before V2 work begins** | Engineering/quality phase, not a V1 beta launch blocker; retain Vitest, manual checks and user-data safety |
| **V2** | Hosted Laravel/MariaDB accounts and Garden backend; one-way phone/PWA upload, authenticated online viewing | Local PWA remains source of truth; not two-way edit sync |
| **V3** | True bidirectional cloud synchronization | Revisions, deletions, conflicts, resumable/retry-safe transfers |
| **V4** | OAuth integrations for third-party cloud providers (Dropbox, OneDrive, Google Drive as candidates) | Decide backup vs sync semantics per provider |
| **V5/V6** | Household SOS/SHD synchronization via pared-down Laravel/PHP/MariaDB server | One HID and authorized sub-MIDs locally; optional central sync |
| **V7/V8** | Separate generic SOLACE Sync/Tauri initiative for cross-application/device interchange | SQLite/filesystem handling, pairing, manifests and shared transport; not Garden-only |

**V1 beta and V1.5 sequencing:** The first public release is a **1.0 beta soft launch**, not a promise of comprehensive automation or a bug-free application. Provide plain-language beta limitations, a contact path and backup guidance without promising redundancy or recovery that does not exist. Still protect existing valid user data in normal operations: reliable saves, safe updates, and tested SGA backup/restore remain V1 gates. After release, pause V2 feature work to expand the local Playwright foundation into a GitHub Actions testing pipeline and implement deeper diagnostics. 8G generates one build identity (version, unique build ID and timestamp), embeds it in running JavaScript and emits matching `build-info.json` for online comparison; the executing bundle remains authoritative for its running identity, distinct from a deployed or waiting worker. V1.5 may expand this into read-only on-demand `collectDiagnostics()`/`getDiagnostics()`, detailed cache/service-worker and IndexedDB schema reporting, and optional user-reviewed diagnostics for problem reports. Do not collect/transmit private Garden records or secrets. See `PARKING_LOT.md` for the proposed testing/deployment and diagnostics scope.

### Backend distinction for future phases

The network-wide **`solace-main`** backend manages SOLACE users, HIDs/MIDs and broader governance/membership. The future **SOS household Laravel** service is deliberately narrower: one HID and its authorized MIDs, local Garden/other app data and related synchronization. Share compatible app-level interchange/API contracts where practical **without assuming that a household must deploy the entire central server**.

### Deferred research / design decisions

- V2 account provisioning, upload ownership, hosted image quotas, optional free-tier advertising and premium storage/business model.
- V3 revision scheme, tombstones, conflict UX, cross-device identity, offline queues and media consistency.
- V4 cloud-provider OAuth permissions and whether connected storage supports backups, sync, or both.
- V5/V6 local trust/identity, LAN discovery and HTTPS/certificates, central + household topology and authoritative-record policies.
- V7/V8 reusable SOLACE Sync archive/manifest spec, Tauri/SQLite media design, transport security and app-owned merge behavior.
