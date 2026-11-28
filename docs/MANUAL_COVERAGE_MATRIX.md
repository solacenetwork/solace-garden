# SOLACE Garden — Manual Coverage Matrix

## Purpose and evidence

Phase 3C of Step 9 preparation. This living matrix connects implemented contracts to the candidate dataset in [MASTER_PLANTING_SCHEDULE.md](MASTER_PLANTING_SCHEDULE.md), the reference content pool in [MANUAL_TEST_DATASET.md](MANUAL_TEST_DATASET.md), and eventual scenarios in [MANUAL_ACCEPTANCE.md](MANUAL_ACCEPTANCE.md). Initial revision: November 28, 2026, **3C.1 data contract inventory complete as a targeted static review; 3C.2 provisional lifecycle distribution prepared; 3C.3 population plan prepared**. Source pinned to [9a4ab9d](https://github.com/solacenetwork/solace-garden/tree/9a4ab9d9ba19ae94447d9683e022a74a978c8e03). The 118 schedule rows were recounted; no fixture created, tests run, browser behavior independently verified, or production code changed. Candidate mappings are not executed acceptance results. Later 3C steps establish actual distributions and remaining gaps; 3D/3E prescribe inputs, 3F assigns scenario IDs. Use stable MC identifiers below as coverage references, not new roadmap milestones or scenario IDs.

Read [TEST_COVERAGE_AUDIT.md](TEST_COVERAGE_AUDIT.md) for prior automated audit and baseline developer-reported 727 Vitest / 57 Playwright / build passes; no new test run is implied. Static review covers the named validators, services, repositories and selected UI paths below, not every component or every failure path. Preserve the current alpha data contract directly; no obsolete-format migration work. Operational integrity, autosave and transactions remain required.

## 1. Storage inventory (MC-001)

Source: [constants](../src/storage/dexie/constants.js), [controlDatabase](../src/storage/dexie/controlDatabase.js), [gardenDatabase](../src/storage/dexie/gardenDatabase.js), [UUID validation](../src/storage/validation.js).

| Database / store | Version / indexed fields |
| --- | --- |
| solace-config / configuration | Dexie v1; id |
| solace-garden-data-<UUID> / gardens | Dexie v2; id, name, locationId, *typeIds, status, updatedAt |
| notes | id, gardenId, updatedAt |
| listItems | id, kind, gardenId, [kind+sortOrder] |
| locations | id, name |
| gardenTypes | id, name, sortOrder |
| gardenTemplates | id, name, updatedAt |
| drafts | id, kind, subjectId, updatedAt, [kind+subjectId] |

All data stores use id key path; listed secondary indexes are nonunique; typeIds is multi-entry. Configuration record id main, configVersion 1, activeDatabase, previousDatabase (nullable), recoveryState (null or matching initialization marker); clean initialization finalizes recoveryState to null. Normal generated record IDs are UUID v4; exceptions include reserved default Location and fixed Garden Type catalog IDs. Do not hand-enter IDs, timestamps, configuration or internal indexes through UI; verify persistence through supported capture tooling. No requirement to inject malformed legacy records. Clean startup, active-pointer and current schema checks belong to fixture checkpoints; failure paths remain appropriate automated targets.

## 2. Garden record contract (MC-002–009)

Sources: [gardenValidation](../src/storage/gardenValidation.js), [gardens service](../src/services/gardens.js), [gardensRepository](../src/storage/dexie/gardensRepository.js), [GardenFields](../src/components/GardenFields.jsx), [EditGarden](../src/pages/Gardens/EditGarden.jsx), [gardenIdentity](../src/gardenIdentity.js).

| Persisted field | Current contract / creation default | Coverage requirement |
| --- | --- | --- |
| id | Generated UUID v4 | Distinct IDs despite duplicate names |
| name | Required non-whitespace string; trimmed; no maximum in reviewed validator | Ordinary, duplicate, long and Unicode; blank rejected |
| subtitle, description | Optional text or null; trimmed; blank becomes null; default null | Blank, populated, long/multiline description |
| locationId | Required existing Location ID; reserved default or UUID | Default renamed Home, custom Location, unavailable selection |
| typeIds | Array of unique built-in IDs, empty array valid; service default [] | All eight definitions, empty/single/multiple |
| startDate, endDate | Real YYYY-MM-DD or null independently; end must not precede start when both present; default null | Both absent, either absent, equal, cross-year, reversed rejected |
| notes | Garden-level optional text/null, max 1,000 before trim; default null | Edit/close notes, blank/limit, distinct from associated Notes |
| icon | null or valid Bootstrap icon name; trim/lowercase/optional bi- prefix normalized | Default, curated, numbers, valid custom name, invalid input/reset |
| color | null or six-digit hex uppercase with #; default null | Default, curated, custom, invalid/reset |
| status | planned (service default), active, completed, archived | All four; no automatic date-derived status |
| isClosed | Boolean default false; archived requires true | Locked/unlocked combinations, read-only and transitions |
| thumbnailMediaId, layoutMediaId | Initially null; not editable current fields | Remain null; disabled media UI; defer 8J |
| createdAt, updatedAt | Service-generated canonical UTC ISO timestamps | Real operation timestamps, not synthetic growing dates |

Garden dates are independent of lifecycle status; no rule requiring start/end for completion or dates tied to current day. The master schedule's seed/transplant/harvest planning metadata is not a persisted separate field. Proposed Start Date = beginning of cultivation; final mapping at 3D. Use descriptions/associated records for intermediate events. Garden-level notes are **not** the Notes workspace records. No separate Garden plant group, yield, flowering stage or media inputs in current creation contract. General optional text does not inherit the Garden Notes 1,000-character bound.

### Creation workflow matrix (MC-010)

Sources: [CreateGarden](../src/pages/Gardens/CreateGarden.jsx), [gardenWizardSteps](../src/pages/Gardens/gardenWizardSteps.jsx), [gardenDrafts](../src/services/gardenDrafts.js), [gardens service](../src/services/gardens.js).

| Capability | Quick Start | Guided Wizard | Advanced Form |
| --- | --- | --- | --- |
| Name, subtitle | Yes | Yes | Yes |
| Icon and ring color | Yes | Yes | Yes |
| Description | No | Yes | Yes |
| Location | Protected default | Select existing | Select existing |
| Types | In-Ground only | [] / single / multiple | [] / single / multiple |
| Dates | Not at creation | Optional | Optional |
| Status | Planned / Active | Planned / Active | All four |
| Locked at creation | No | No | Yes; archived forced locked |
| Template application / save-as | No | Yes | Yes |
| Garden-level notes | Not creation field | Not creation field | Not creation field |
| Draft | quickstart | wizard | advanced |

From Template is a fourth chooser card but dispatches to Wizard or Advanced, not a fourth persisted editor. Wizard steps: identity, details, types, dates, options. Default location may be hidden in Wizard Details when only default exists. Quick Start explicitly supports identity in current code: earlier planning ambiguity is superseded. Use saved edit after Quick Start to add schedule dates or change default type/location; create unlocked before editing. Garden Notes entered through saved edit or supported close/complete-and-close operations, not creation. Advanced historical imports can directly create Completed/Archived but still exercise ordinary lifecycle transitions on other records. No mass insert or storage manipulation.

### Lifecycle and associations (MC-011–013)

Sources: [gardenLifecycle](../src/services/gardenLifecycle.js), [gardensRepository](../src/storage/dexie/gardensRepository.js), [Garden view model](../src/pages/Gardens/viewModel.js), [Home dashboard data](../src/pages/Home/dashboardData.js), [association selector](../src/components/GardenAssociationSelector.jsx).

- Unlocked nonarchived status can change to planned/active (not identical status); dedicated complete supports completed open or complete-and-close, close preserves status, reopen unlocks nonarchived; archive forces archived+closed; unarchive produces completed+open. Lifecycle operations check expected status/closed state for stale transitions. Saved edits reject closed/archived.
- Hub Current = unlocked active; Planned = unlocked planned; Previous = any closed or completed/archived. Home Current combines unlocked active/planned; Previous same as Hub. Garden Hub orders newest updatedAt then id; drafts newest updatedAt; Home uses updatedAt for Gardens and createdAt for list previews (five). Count sections by status AND lock, not dates. Detailed card capacity and independent populations deferred to 3C.3.
- Permanent Garden deletion transaction preserves linked saved Notes/list items but sets gardenId null and updates timestamps. Do not assume draft cleanup by this Garden deletion transaction (draft recovery separate). Template snapshot not tied to source ID. Verify UI confirmation/eligibility in later scenario review.
- Association selector option labels are name + status + Location, not subtitle or identity; value is UUID. Identical name/status/Location may have identical visible labels (e.g. two grape trellises). This is a source-derived usability risk, not a confirmed defect. Include targeted manual observation; identify expected UUID through known creation/navigation or distinct temporary status/Location where appropriate, do not silently assume subtitle visible or alter app. QA evidence if ambiguous targeting obstructs workflow.

### Identity choices (MC-014)

Default rendering leaf-fill and #6B7280, persisted null allowed independently. Curated icons: flower1, tree-fill, trash2-fill, database-fill, brightness-high-fill, snow2, star-fill, bucket-fill, cloud-fill, cloud-rain-fill, cloud-sun-fill, droplet-fill, flag-fill, heart-fill, house-fill, bluesky; number icons 1-circle-fill through 9-circle-fill. Custom valid Bootstrap icon names validated against installed catalog; no assumption earlier broader brainstorm is curated list.

| Palette | Hex | Palette | Hex |
| --- | --- | --- | --- |
| Forest | #287D46 | Sage | #769B72 |
| Lime | #91AC35 | Olive | #777E38 |
| Gold | #C99A27 | Orange | #D77832 |
| Terracotta | #B85D42 | Red | #BD4851 |
| Rose | #C36D82 | Pink | #C67BAD |
| Purple | #8765B0 | Lavender | #A38DCD |
| Indigo | #5668A9 | Blue | #397CAD |
| Teal | #308F91 | Brown | #916C4B |

Cover independent icon/color defaults, reset, save/cancel, custom valid/invalid, numbers and curated palette; verify exact UI control behavior later. Default gray is rendering fallback, not a palette item. Do not manufacture obsolete alpha identity records to test fallback.

## 3. Location and Garden Type contracts (MC-015–016)

Sources: [locationValidation](../src/storage/locationValidation.js), [locations service](../src/services/locations.js), [locationsRepository](../src/storage/dexie/locationsRepository.js), [gardenTypeValidation](../src/storage/gardenTypeValidation.js).

Location: id, name, hardinessZone, isSystemDefault, createdAt, updatedAt. Name trimmed nonblank; zone nullable or normalized lowercase 1a–13b; default is system-default-location named Default, zone null initially, true system flag. Name/zone editable, protected identity immutable and deletion forbidden. Custom Location UUID and false system flag. Any finalized Garden reference blocks deletion; Template-only or draft-only references do not block this repository operation. Test rename Home 8a, Community Garden 7b, optional blank-zone site, temporary 8b site, invalid zone/name, in-use delete blocked, unused delete and fallback. Do not treat zone as inferred planting dates.

Built-in catalog records id, name, isSystem true, sortOrder 0–7, optional nonblank description. Fixed definitions in order: in-ground / In-Ground, raised-bed / Raised Bed, container / Container, greenhouse / Greenhouse, hydroponic / Hydroponic, other / Other, indoor / Indoor, outdoor / Outdoor. All required; no duplicate/unknown IDs, no custom catalog in current scope. Selection order retained by validator, empty array valid, no hierarchy/mutual exclusion enforced by validator. Use normal selection UI; do not inject stale catalog records. Valid current drafts may have unavailable references due to legitimate deletion; obsolete alpha formats excluded.

## 4. Template contract (MC-017–019)

Sources: [templateValidation](../src/storage/templateValidation.js), [gardenTemplates service](../src/services/gardenTemplates.js), [gardenTemplatesRepository](../src/storage/dexie/gardenTemplatesRepository.js), [gardenDrafts](../src/services/gardenDrafts.js), [gardensRepository](../src/storage/dexie/gardensRepository.js).

Record id, name (trimmed nonblank), configuration, createdAt/updatedAt (canonical UTC ISO). Configuration snapshot exactly name (suggested Garden name), description (nullable), locationId, typeIds, layoutMediaId (null). No subtitle, identity, dates, status, lock, Garden Notes, associated records or source Garden UUID in snapshot. Apply replaces name/description/location/types while preserving other draft fields; actual confirmation flow to verify. Template name duplicates allowed; target by UUID. Missing saved Location resolved to protected default with locationResolution original/resolved IDs and fallbackOccurred; stored snapshot unchanged. Deleting Template does not alter Garden. Garden+optional Template finalization consumes draft in one transaction. Test save from existing, save during creation, both target editors, duplicate names, cancel/confirm, deleted source Template, missing Location fallback, delete independence. Temporary Location source Garden must be reassigned or removed before deletion. No real media inheritance yet.

## 5. Draft contracts (MC-020–023)

Sources: [draftsRepository](../src/storage/dexie/draftsRepository.js), [gardenDrafts](../src/services/gardenDrafts.js), [notes service](../src/services/notes.js), [Notes editor](../src/pages/Notes/index.jsx), [gardensRepository](../src/storage/dexie/gardensRepository.js).

| Record | Fields / constraints |
| --- | --- |
| Common | id UUID, kind garden/note, subjectId UUID or null, isNew consistent with subjectId null, nonempty createdAt/updatedAt strings (services ISO) |
| Garden | subjectId null, isNew true; fields exactly name, subtitle, icon, color, description, locationId, typeIds, startDate, endDate, status, isClosed, saveAsTemplate |
| Garden context | sourceTemplateId UUID/null, preferredEditor quickstart/wizard/advanced, currentStepId nonblank string for Wizard (use actual stable steps), null otherwise |
| Note | text string including empty, gardenId UUID/null required; subjectId null for new or saved Note UUID for edit |

Garden draft text fields strings even when blank; identity nullable strings, typeIds string array, closed/saveAsTemplate boolean. Draft structural validity differs from finalized validation: invalid-but-editable input may persist. Baseline pristine form should not create a draft automatically; change/explicit persistence establishes it. Saved draft context preserves actual editor and step, no stale snapshot recreation after discard/finalization. Exercise all three creation editors, resume URL, Wizard step and mode switching, incomplete/invalid input, explicit discard, reload, template source context, finalization consumes draft. Note drafts new/edit, independent/associated, missing association recovery, save/discard, saved Note deletion removes its edit drafts. Exact persistence timing/route switching and transactional failures require scenario/automated verification, not inferred runtime success.

## 6. Notes, Tasks and Wish List (MC-024–028)

Sources: [validation](../src/storage/validation.js), [notes service](../src/services/notes.js), [notesRepository](../src/storage/dexie/notesRepository.js), [listItemValidation](../src/storage/listItemValidation.js), [listItems service](../src/services/listItems.js), [listItemsRepository](../src/storage/dexie/listItemsRepository.js), [Notes UI](../src/pages/Notes/index.jsx), [Lists UI](../src/pages/Lists/index.jsx).

| Entity / field | Contract |
| --- | --- |
| Note | id, text (nonblank, plain text, no maximum in reviewed validator), optional gardenId UUID/null, createdAt/updatedAt (service ISO); editor preserves spacing/line breaks |
| Task / Wish List | id, kind task/wishlist, text 1–200 chars nonblank, completed boolean, sortOrder nonnegative safe integer, gardenId UUID/null, timestamps |
| Wish List only | quantity optional text max 100, notes optional text max 1,000, url optional HTTP(S) max 2,048 with complete hostname (validator checks label/suffix shape, not DNS availability) |
| Creation | Task/Wish List initially outstanding, inserted at top; Wish List blanks null; Task cannot contain Wish List fields |
| Associations | Final saved nonnull association must reference existing Garden; independent null allowed |
| Ordering | Reorder requires all IDs of active kind exactly once, service updates persisted ordering; UI separates outstanding/completed and provides drag/up/down |
| Completion | Same persisted completed boolean for Task Completed and Wish List Purchased; reverse completion supported |

Quantity intentionally text (e.g. 3 bags, 50 ft, 2 pairs); do not reject alphabetic text solely for nonnumeric form. Cover short/long/multiline/Unicode Notes, empty rejection, association edit/removal, saved deletion, Note draft save and discard, duplicate text with separate UUIDs, list reorder both sections, completion/uncompletion and focus on collapsed summary, optional blanks/full Wish List metadata, URL validation and maximum boundaries. Verify exact UI limits separately from repository validation (do not promise every validator boundary can be typed through native controls). RB-016 remains one associated Note, zero Tasks/Wish List/intermediate records; other Gardens zero associations. Garden deletion clears saved links without deleting records.

## 7. Browser preferences (MC-029)

Sources: [interfaceMode](../src/services/interfaceMode.js), [welcomePreference](../src/services/welcomePreference.js), [listAccordionPreference](../src/services/listAccordionPreference.js), [notesAccordionPreference](../src/services/notesAccordionPreference.js), [gardenIdentityAccordionPreference](../src/services/gardenIdentityAccordionPreference.js).

| localStorage key | Default / supported values |
| --- | --- |
| solace-garden.interface-mode | auto; auto/simple/standard; auto uses narrow breakpoint max-width 47.999rem |
| solace-garden.show-welcome-at-startup | true; string true/false |
| solace-garden.lists.accordion-state | task:false, wishlist:false |
| solace-garden.notes.accordion-state | drafts:false, notes:true, gardens:{} (Garden ID → boolean) |
| solace-garden.garden-identity.accordion-state | icon:false, color:false |

Exercise clean defaults, independent accordion states, reload, auto responsive transitions and explicit interface mode, startup preference. Not exhaustive inventory of all transient UI state; verify UI conventions in 3C.3–6. No need to inject old preference formats. Current Search page is placeholder per reviewed [Search](../src/pages/Search/index.jsx); don't prescribe functional search results or plant/media/Calendar/Journal workflows before implementation.

## 8. Initial coverage mappings (pending 3C.2–7 and 3D/3E)

| Coverage ID | Candidate anchor / planned test | Audit cross-reference |
| --- | --- | --- |
| MC-001 | Clean initialization, fixture capture/restore checkpoints, current schema | PW001–003, VT001–003, FD007–010 |
| MC-002–009 | CT-007/008 duplicate names; RB-016 cross-year; PF-001–006 blank end; optional blank start/both dates and equal/reversed dates need explicit assignments | FD003, FD011 |
| MC-010 | All three editors; Quick Start saved edit; historical Advanced creation; assign records later | PW024–029, VT004 |
| MC-011–013 | CT-007/008 lock contrast, RB-023 failed historical crop, GE-006 Planned, PF-004/005 association ambiguity; temporary Garden deletion with linked Note/Task/Wish List | PW013–017, PW036–039, VT002–006 |
| MC-014 | CT-007/008 number icons + Red; OR-001 flower/Gold; default/custom/reset candidates pending | PW018–023, FD003 |
| MC-015–016 | Home, GE-009/010 Community; GE-001/002 single Greenhouse; GE-007 Hydroponic/Indoor; GE-008 Other/Indoor; empty selection and temporary/blank-zone site pending | PW030–035, FD011 |
| MC-017–019 | CT-001→CT-007, OR-002→OR-003, GE-009→GE-010 Template candidates; duplicate names and temporary site fallback to prescribe | PW030–035, VT006 |
| MC-020–023 | GE-D01 future hydroponic draft; more retained/discarded/finalized drafts across all editors, new/edit Note drafts needed | PW024–029, PW040–046, FD004–006 |
| MC-024–028 | RB-016 minimal interaction; CT-007/008 duplicate associated Tasks; PF-006 boundary work; OR-001/004 long Notes; independent yard tasks and full Wish List metadata | PW040–053, VT007–009, FD011 |
| MC-029 | Explicit settings and accordion checkpoints; not tied to growing dates | PW004–012, PW040–053 |

All mappings are provisional. The original schedule's 118 unique saved-Garden candidate IDs exclude drafts and support records; 3C.3 adds seven Planned candidates (125 total). Counts may change with coverage review; avoid unnecessary records and do not require full cross-product of fields. Source-derived observations are not defects until tested. Specific gaps: sufficient unlocked Planned/Active and Previous populations (including lock state), retained draft overflow, single/empty Types, optional start/end combinations, actual editor allocations, exact boundary strings and timestamps/order expectations, temporary deletion and fallback sequences, duplicate selector ambiguity, supported responsive states. These are next-step review items, not implementation tasks.

## 9. Phase 3C.2 — Lifecycle and lock distribution

Working assignment, November 28, 2026. Based on every row of [MASTER_PLANTING_SCHEDULE.md](MASTER_PLANTING_SCHEDULE.md) and MC-011–013 above. Use September 15, 2026 as the synthetic reference date for planning only, not a mocked system clock or a persisted field. Start after reference → Planned; end before reference → historical (Completed or Archived); otherwise Active, including continuing perennial/landscape Gardens. This is a dataset authoring convention, not automatic application behavior. Schedule dates remain unchanged; end dates of Active/Planned candidates are intended future termination dates relative to the reference, not recorded actual harvests. Actual createdAt/updatedAt are generated when the UI operations occur.

Historical allocation: selected older 2025 crops and retired experiments Archived (always locked); other ended crops Completed, mostly locked to preserve history, selected recent or useful records open for editing/Template/lifecycle exercises. RB-023 failed crop Archived, not a successful harvest. RB-016 successful gifted garlic Completed open, with its minimal associated history preserved. GE-005/007 Archived and GE-006 Planned as proposed; GE-008 Completed open. CT-007 Active locked and CT-008 Active open are the duplicate-name contrast; locking is an intentional UI state, not evidence of cultivation ending. No permanent Planned locked candidate at this checkpoint; exercise that valid combination temporarily by locking/reopening a Planned Garden and verifying movement between Hub groups. No Archived open state is valid. Historical status does not imply an obligatory harvest or support record.

| Section | Active open | Active locked | Planned open | Completed open | Completed locked | Archived locked | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Raised beds | 8 | 0 | 5 | 6 | 18 | 16 | 53 |
| Containers | 9 | 1 | 0 | 0 | 3 | 3 | 16 |
| South Side | 6 | 0 | 0 | 2 | 7 | 5 | 20 |
| Perennial fruit | 6 | 0 | 0 | 0 | 0 | 0 | 6 |
| Ornamentals | 8 | 0 | 0 | 0 | 3 | 2 | 13 |
| Alternative environments | 1 | 0 | 1 | 3 | 3 | 2 | 10 |
| **Total** | 38 | 1 | 6 | 11 | 34 | 28 | 118 |

### Hub and Home expected checkpoint counts

| Surface / section | Saved Gardens |
| --- | ---: |
| Gardens Hub Current (unlocked Active) | 38 |
| Gardens Hub Planned (unlocked Planned) | 6 |
| Gardens Hub Previous (all locked or Completed/Archived) | 74 |
| Home Current (unlocked Active + Planned) | 44 |
| Home Previous | 74 |

No drafts included; GE-D01 remains an unfinished draft candidate. The six unlocked Planned Gardens fill but do not overflow a six-visible-card filmstrip. Flag this for 3C.3 rather than silently shifting existing crop dates or inventing records now. Developer offered additional genuine Planned candidates: strawberries, ginger, artichoke, broccoli, cauliflower, bok choy, rutabagas, begonias and pansies. Select only useful additions after checking plausible future seasons and available growing space; no new records assigned yet. Current and Previous already substantially overflow. 3C.3 will determine additional Planned coverage and temporary checkpoints for empty/single/partial/exact/overflow, including draft populations; no arbitrary final size target. If an additional future planting is needed, use plausible nonconflicting future growing space, review against schedule and preserve existing IDs.

### Provisional per-record assignments

### Raised beds (RB)

| Status / lock | Candidate IDs |
| --- | --- |
| Active / open | RB-032, RB-033, RB-035, RB-039, RB-041, RB-050, RB-051, RB-052 |
| Planned / open | RB-036, RB-037, RB-042, RB-043, RB-053 |
| Completed / open | RB-016, RB-034, RB-040, RB-047, RB-048, RB-049 |
| Completed / locked | RB-007, RB-008, RB-009, RB-010, RB-015, RB-017, RB-024, RB-025, RB-026, RB-027, RB-028, RB-029, RB-030, RB-031, RB-038, RB-044, RB-045, RB-046 |
| Archived / locked | RB-001, RB-002, RB-003, RB-004, RB-005, RB-006, RB-011, RB-012, RB-013, RB-014, RB-018, RB-019, RB-020, RB-021, RB-022, RB-023 |

### Containers (CT)

| Status / lock | Candidate IDs |
| --- | --- |
| Active / open | CT-008, CT-009, CT-010, CT-011, CT-012, CT-013, CT-014, CT-015, CT-016 |
| Active / locked | CT-007 |
| Completed / locked | CT-001, CT-005, CT-006 |
| Archived / locked | CT-002, CT-003, CT-004 |

### South Side (SS)

| Status / lock | Candidate IDs |
| --- | --- |
| Active / open | SS-013, SS-016, SS-017, SS-018, SS-019, SS-020 |
| Completed / open | SS-011, SS-012 |
| Completed / locked | SS-005, SS-007, SS-008, SS-009, SS-010, SS-014, SS-015 |
| Archived / locked | SS-001, SS-002, SS-003, SS-004, SS-006 |

### Perennial fruit (PF)

| Status / lock | Candidate IDs |
| --- | --- |
| Active / open | PF-001, PF-002, PF-003, PF-004, PF-005, PF-006 |

### Ornamentals (OR)

| Status / lock | Candidate IDs |
| --- | --- |
| Active / open | OR-001, OR-003, OR-004, OR-006, OR-007, OR-009, OR-011, OR-013 |
| Completed / locked | OR-002, OR-010, OR-012 |
| Archived / locked | OR-005, OR-008 |

### Alternative environments (GE)

| Status / lock | Candidate IDs |
| --- | --- |
| Active / open | GE-010 |
| Planned / open | GE-006 |
| Completed / open | GE-003, GE-004, GE-008 |
| Completed / locked | GE-001, GE-002, GE-009 |
| Archived / locked | GE-005, GE-007 |

### Lifecycle scenario anchors (not final scenario scripts)

- CT-007/008: same name, different subtitle/identity/UUID, same active status, different lock; confirm Hub and Home membership independently. Association-label ambiguity remains an observation candidate; the simpler label and Bootstrap Combobox ideas are parked in [PARKING_LOT.md](PARKING_LOT.md).
- RB-036 (Planned open): temporary lock moves to Previous, reopen restores Planned; exercise status transition to Active and return to Planned only if appropriate for the checkpoint. Restore expected final state.
- RB-032 (Active open): exercise ordinary complete/open, close and reopen, then return to Active where supported. Do not change schedule dates or imply actual harvest by changing status.
- RB-034 (Completed open): exercise close/reopen, notes and edit read-only protection; restore open state. RB-038 (Completed locked): verify read-only and reopen then restore locked state.
- RB-023 (Archived locked): verify failed historical crop; choose another archived candidate (RB-001) for unarchive to Completed open and archive again, restoring expected state.
- GE-005/007 may be created directly through Advanced; other records should exercise ordinary creation/lifecycle transitions as allocated in 3C.4. Exact temporary destructive scenarios and checkpoint restoration defined later; no need to mutate every record through every transition.

Static verification: every one of 118 unique source IDs classified once, no archived unlocked, no ended candidates assigned Active or future starts historical. This is a working distribution, not final fixture prescription, actual UI test or completed acceptance. No schedule rows or application code changed.

## 10. Phase 3C.3 — Population coverage and checkpoints

Working population plan, November 28, 2026. Sources reviewed: [CardCarousel JSX](../src/components/CardCarousel.jsx), [container CSS](../src/components/CardCarousel.css), [Gardens Hub and Drafts](../src/pages/Gardens/index.jsx), [Garden grid CSS](../src/pages/Gardens/style.css), [Home Dashboard](../src/pages/Home/HomeDashboard.jsx), [dashboard ordering](../src/pages/Home/dashboardData.js), [Garden grouping](../src/pages/Gardens/viewModel.js), [Notes workspace](../src/pages/Notes/workspace.js), [Notes UI](../src/pages/Notes/index.jsx), [Lists UI](../src/pages/Lists/index.jsx), [completion collections](../src/pages/Lists/completionState.js), [Templates UI](../src/pages/Templates/index.jsx) and [Locations UI](../src/pages/Locations/index.jsx). Static source review; no browser measurements or runtime tests. This extends MC-011–013, MC-017–029; audit PW013–017, PW040–053 and FD003–006. Combined authoring/acceptance execution as approved November 28, not a second duplicate pass.

### Filmstrip and grid behavior to verify

Carousel uses container width, not viewport breakpoint alone. CSS sets nominal visible items to 2 below 34rem, 2.5 from 34rem, 3.5 from 42rem, 4.5 from 58rem and 6 from 64rem; gap .75rem, peek .25rem. Actual overflow is scrollWidth > clientWidth + 1, not a fixed count; use observed rendered capacity and overflow at each width. Controls hidden when no overflow; keyboard enabled, autoplay off, ends stop. ResizeObserver updates overflow; MutationObserver reinitializes on child-list change. Test responsive changes with populated collections and verify no missing/duplicated cards, reachable last card, stopped ends, reverse direction, touch/keyboard controls, and independent section expansion. Do not assume six full cards never overflow because of spacing/peek; check actual geometry.

| Surface | Expected behavior |
| --- | --- |
| Hub Current / Planned / Previous | Empty message when zero; filmstrip otherwise; View All when overflow or expanded, Collapse returns to filmstrip; each section independent |
| Hub Drafts | Empty message at zero; View All link whenever nonempty, even without overflow; goes to /gardens/drafts, not inline toggle |
| Drafts route | All draft cards in grid; responsive columns; discard/resume available; no saved Gardens in grid |
| Home Current / Previous | Shared carousel; View all link to /gardens even when empty; Current combines open Active and Planned |
| Home Tasks / Wish List | At most five newest by createdAt, not sortOrder/updatedAt; completed items may appear; read-only preview |
| Saved Garden grid | Auto-fill columns with minimum 13rem (bounded by available width); no fixed six-column assumption |
| Draft grid | Base auto-fill min/max 18rem, CSS also provides two-column/narrow variants; verify actual columns at test widths |

### Planned additions and revised saved-Garden checkpoint

The original six Planned candidates are retained. Add PL-001–PL-007 as specified in [MASTER_PLANTING_SCHEDULE.md](MASTER_PLANTING_SCHEDULE.md), all Planned/open. These use the developer's suggested crops and nonconflicting proposed future growing groups. No original assignment or date changed. 13 Planned cards span more than two nominal maximum-width groups of six, giving a partial final group and multiple navigation positions. The original six are an intermediate checkpoint, not necessarily exactly no-overflow on all devices. No more saved Gardens needed solely to increase filmstrip population.

| Surface | Original 3C.2 | Revised 3C.3 |
| --- | ---: | ---: |
| Saved Gardens | 118 | 125 |
| Active open / locked | 38 / 1 | 38 / 1 |
| Planned open / locked | 6 / 0 | 13 / 0 |
| Completed open / locked | 11 / 34 | 11 / 34 |
| Archived locked | 28 | 28 |
| Hub Current | 38 | 38 |
| Hub Planned | 6 | 13 |
| Hub Previous | 74 | 74 |
| Home Current | 44 | 51 |
| Home Previous | 74 | 74 |

Final fixture targets remain provisional until 3D/3E. Drafts excluded from saved counts. Planned additions are extra coverage candidates, not a seventh 3B section.

### Population checkpoints during authoring (MC-011–013)

Use existing intended records to build these states progressively. Do not create/delete dozens of temporary records or repeat the entire authoring pass merely to reach small populations. Exact order and inputs to be prescribed in 3D/3F, including prerequisites for Templates and associations.

| Checkpoint | Target | Checks |
| --- | --- | --- |
| POP-00 | Pristine app; zero saved Gardens/drafts/Notes/list items/Templates, one protected Location, eight system Types | Empty messages, Home create links, no phantom cards or draft View All; explicit clean startup |
| POP-01 | First retained record in each collection (separately) | Single card/row, correct link/identity, controls based on actual overflow, Drafts View All even at one |
| POP-02 | 2–5 records in each saved section and Drafts, as they grow | Narrow overflow, wider partial fill, resize, no stretched/clipped inaccessible content |
| POP-03 | Six records in each saved section/Drafts before seventh | Nominal maximum capacity; verify actual scroll geometry and View All behavior, not assumed fit |
| POP-04 | Seven records in each collection | Maximum-width overflow candidate, final card reachable, keyboard/touch and stop ends |
| POP-05 | Final saved populations 38/13/74; draft population below | Repeated navigation, final partial group, grid multirow, independent toggles, correct IDs/order, lifecycle moves and reload |
| POP-06 | Temporary lock/reopen, completion, archive/unarchive, draft finalize/discard | Collection counts move precisely; no duplicate or stale cards; restore intended final state |

Home combined Current may reach these counts at different times than Hub sections; record actual Home/Hub counts at each relevant checkpoint rather than assuming synchronization of checkpoint counts. For wide coverage measure actual container >=64rem (use sufficiently wide desktop or an appropriate interface mode); phone/tablet portrait and landscape plus Standard/Simple/Automatic as applicable. Verify current/previous Home counts and recent list previews during same execution. Actual scroll increments are library behavior, not assumed page jumps.

### Draft population target (MC-020–023)

Propose 13 retained Garden drafts to meet the same multi-position widest-filmstrip requirement as Planned, using genuinely unfinished future projects, not copies of already saved Gardens. GE-D01 is one of these, not an extra. Candidate distribution: 3 Quick Start, 5 Wizard (one at each stable step), 5 Advanced, including GE-D01. Include untitled-but-changed draft, partially entered invalid input, default/custom identities, Template-derived draft and editor switch/recovery. Do not force pristine unchanged forms into storage. Exact content, valid structural fields and recoverable references assigned in 3E. During authoring establish 0,1,partial,6,7,13 checkpoints; use additional transient drafts that finalize into intended saved Gardens or are discarded for the draft consumption/cancel-confirm tests. Revisit if actual UI width or coverage shows fewer retained drafts sufficient, rather than treating 13 as a universal record quota. Note drafts separate; no Garden drafts counted as Planned.

### Supporting collections: proposed coverage floors, not quotas (MC-015–029)

Counts below are working minimum useful populations or checkpoint patterns to guide 3E. Use the content pool and real seasonal tasks; keep many Gardens without support records. Final exact counts depend on inputs/scenarios. Do not multiply records per Garden mechanically.

| Collection | Proposed populated target / pattern | Coverage |
| --- | --- | --- |
| Tasks | At least 12 outstanding + 6 completed | Empty, one, all complete temporarily early, mixed, drag and up/down within both groups, reverse completion, duplicate associated text, independent items |
| Wish List | At least 12 outstanding + 6 purchased | Same list behavior plus quantity text, optional blanks, URLs, notes and distinct metadata |
| Home list previews | Both kinds 0, 1, 5, 6+ total during authoring | Five newest created, mixed completion; reorder/edit older item without making it newest by creation; link to workspace, not inline checkbox interaction |
| Saved Notes | At least 6 independent and 12 associated across at least 6 Gardens, including one group with 3+ and RB-016 with exactly one | Empty application group, multiple groups, single/multiple Notes, order, duplicate Garden names, filter match by text/name, no result, clear, preference restoration |
| Note drafts | At least 4 retained (new/edit, independent/associated) plus transient save/discard | Hidden at zero, count, expanded/collapsed, filter matches both saved/drafts, contextual highlight and recovered association |
| Templates | At least 6 retained, including duplicate names, ordinary reusable and missing-Location snapshot | Empty chooser/page, single, multiple, sort, select both editors, delete independently; temporary extra template if needed |
| Locations | Home (protected), Community Garden, blank-zone site if useful; temporary site created/deleted for fallback | Default-only before adding locations, multiple locations, rename, deletion protection and optional zone |
| Garden associations | Several Gardens with zero links, one with exactly one Note (RB-016), one with several of each kind, duplicate names and independent records | Correct UUID targeting, refresh, links, deletion unlinks, no fabricated obligatory records |

Notes group headings exist only for Gardens with matching saved Notes; application Notes accordion remains available unless no-results view replaces saved groups, drafts accordion only if matching drafts exist. Filter matches text and Garden name, case-insensitive; does not imply subtitle search. Filtering expands matches without overwriting preferences. Garden groups sorted by name (case-insensitive then name/id); Notes/drafts newest updated first with tie-break ID in workspace. Lists separate collections by completed; reorder preserves positions of other collection in combined sequence. Completed/Purchased accordion conditional on nonzero completed; verify focus when moving items into collapsed group, expansion preference and reverse action. Do not require fabricated error injection or obsolete alpha fixtures. Template/Location lists are ordinary lists, not carousels. Detailed boundary values and counts remain for 3E/3F.

### Verification and limitations

The 125 unique candidate IDs were recounted after adding PL-001–007. Existing lifecycle distribution retained and new states added mathematically. Proposed support/draft counts are not yet prescribed records. No UI execution, fixture authoring, performance benchmark or acceptance result. Actual grid widths, carousel overflow, physical-device behavior, and exact support record counts must be verified during combined authoring. Source-derived population expectations do not prove rendering performance at these counts. No application change, migrations or separate acceptance pass.

## 11. Next work

- 3C.4 creation methods, draft/editor flow allocations; 3C.5 configuration and identity coverage; 3C.6 supporting records; 3C.7 reconcile gaps and superseded examples in content pool.
- 3D/3E exact inputs and record IDs; 3F prescribed manual actions/expected results in MANUAL_ACCEPTANCE.md; 3G combined manual acceptance and UI dataset authoring/capture sample-data.json. Per November 28 developer decision, prescribed scenario execution through the UI satisfies Step 9 manual acceptance; no duplicate comprehensive pass afterward. Incorporate applicable checks into that sequence, record actual outcomes/coverage, resolve blockers and verify capture before closure. No new milestones, no source modifications, no future-feature implementation, no alpha compatibility work.
