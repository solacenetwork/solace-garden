# SOLACE Garden — Manual Coverage Matrix

## Purpose and evidence

Phase 3C of Step 9 preparation. This living matrix connects implemented contracts to the candidate dataset in [MASTER_PLANTING_SCHEDULE.md](MASTER_PLANTING_SCHEDULE.md), the reference content pool in [MANUAL_TEST_DATASET.md](MANUAL_TEST_DATASET.md), and eventual scenarios in [MANUAL_ACCEPTANCE.md](MANUAL_ACCEPTANCE.md). Initial revision: November 28, 2026, **3C.1 data contract inventory complete as a targeted static review; 3C.2 provisional lifecycle distribution prepared; 3C.3 population plan prepared; 3C.4 creation workflow allocation prepared; 3C.5 configuration allocation prepared; 3C.6 supporting record allocation prepared; 3C.7 gap review complete**. Source pinned to [9a4ab9d](https://github.com/solacenetwork/solace-garden/tree/9a4ab9d9ba19ae94447d9683e022a74a978c8e03). The original 118 schedule rows and revised 125 candidate IDs were recounted; no fixture created, tests run, browser behavior independently verified, or production code changed. Candidate mappings are not executed acceptance results. Later 3C steps establish actual distributions and remaining gaps; 3D/3E prescribe inputs, 3F assigns scenario IDs. Use stable MC identifiers below as coverage references, not new roadmap milestones or scenario IDs.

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
- GE-005 may be created directly Archived through Advanced; GE-007 Advanced initially Completed open, then edit embedded Notes and archive; other records should exercise ordinary creation/lifecycle transitions as allocated in 3C.4. Exact temporary destructive scenarios and checkpoint restoration defined later; no need to mutate every record through every transition.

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

## 11. Phase 3C.4 — Creation workflow allocation

Working allocation, November 28, 2026. Sources: [Quick Start and chooser](../src/pages/Gardens/CreateGarden.jsx), [full creation](../src/pages/Gardens/FullGardenCreation.jsx), [dispatcher](../src/pages/Gardens/creationNavigation.js), [Wizard steps](../src/pages/Gardens/gardenWizardSteps.jsx), [lifecycle UI](../src/pages/Gardens/GardenLifecycle.jsx), and MC-010, MC-017–023. Preserve the 125 saved candidates and 3C.3 population checkpoints. Allocation is a proposed authoring route, not a persisted Garden property. Advanced is intentionally the default for bulk manual historical entry (one page, direct status/lock selection); no bulk insertion, storage injection or new production tooling. Exact order/values and objective acceptance actions remain 3D/3F.

| Creation entry | Count | Candidate IDs |
| --- | ---: | --- |
| Quick Start | 6 | PF-001, OR-001, SS-013, RB-036, RB-016, RB-023 |
| Guided Wizard | 12 | RB-032, RB-034, RB-038, RB-037, RB-041, CT-001, CT-008, OR-002, PF-004, GE-009, PL-002, PL-005 |
| From Template → Wizard | 4 | CT-007, OR-003, GE-010, PL-003 |
| From Template → Advanced | 6 | CT-009, CT-010, OR-006, GE-004, PL-004, PL-007 |
| Advanced Form | 97 | All remaining schedule IDs (explicit list below) |

Advanced Form IDs (direct, not From Template): RB-001, RB-002, RB-003, RB-004, RB-005, RB-006, RB-007, RB-008, RB-009, RB-010, RB-011, RB-012, RB-013, RB-014, RB-015, RB-017, RB-018, RB-019, RB-020, RB-021, RB-022, RB-024, RB-025, RB-026, RB-027, RB-028, RB-029, RB-030, RB-031, RB-033, RB-035, RB-039, RB-040, RB-042, RB-043, RB-044, RB-045, RB-046, RB-047, RB-048, RB-049, RB-050, RB-051, RB-052, RB-053, CT-002, CT-003, CT-004, CT-005, CT-006, CT-011, CT-012, CT-013, CT-014, CT-015, CT-016, SS-001, SS-002, SS-003, SS-004, SS-005, SS-006, SS-007, SS-008, SS-009, SS-010, SS-011, SS-012, SS-014, SS-015, SS-016, SS-017, SS-018, SS-019, SS-020, PF-002, PF-003, PF-005, PF-006, OR-004, OR-005, OR-007, OR-008, OR-009, OR-010, OR-011, OR-012, OR-013, GE-001, GE-002, GE-003, GE-005, GE-006, GE-007, GE-008, PL-001, PL-006.

### Quick Start and Wizard anchors

| Candidate | Initial workflow | Additional acceptance action / final state |
| --- | --- | --- |
| PF-001 | Quick Start Active, protected default before custom Locations | Minimal creation, default In-Ground; saved edit adds intended dates/details/types |
| OR-001 | Quick Start Active with identity | Reload/resume changed draft then finalize; saved edit adds details, verify identity persists |
| SS-013 | Quick Start Active | Required name validation; saved edit to intended configuration |
| RB-036 | Quick Start Planned | Saved edit Raised Bed/date; temporary lock/unlock and status change, restore Planned open |
| RB-016 | Quick Start Active | Saved edit dates/type; complete open, preserve sole associated Note later |
| RB-023 | Quick Start Active | Saved edit dates/type and failure description, archive through confirmation; final Archived locked |
| RB-032 | Wizard Active | All five steps, Back/Continue/browser history, complete/reopen/restore Active as in 3C.2 |
| RB-034 | Wizard Active | Complete open, close/reopen as prescribed; final Completed open |
| RB-038 | Wizard Active | Complete with Lock checkbox and optional Garden Notes; final Completed locked |
| RB-037 | Wizard Planned | Date validation (reversed interval then correct), step recovery |
| RB-041 | Wizard Active | Optional Types / dates validation and restore final prescribed fields |
| CT-001 | Wizard Active | Save-as-Template at finalization; complete then lock; template prerequisite for CT-007/009/010 |
| CT-008 | Wizard Active | Identity Number 2/Red, duplicate name; final Active open |
| OR-002 | Wizard Active | Save or create Template from saved Garden before locking; complete/lock |
| PF-004 | Wizard Active | Long/multiline description, continuing blank end; separate grape identity |
| GE-009 | Wizard Active | Custom Community Garden Location; template snapshot then complete/lock |
| PL-002 | Wizard Planned | Continuing blank end, seedling/container plan |
| PL-005 | Wizard Planned | Required identity and native date controls; leave/resume before finish |

Quick Start name/subtitle/icon/color/status only; default Location + In-Ground at creation. All additional fields via saved edit before locking/archive. Wizard ordinary create Planned/Active only and open; lifecycle changes after creation. Do not demand historical status or locking directly in ordinary editors. Advanced direct entry uses assigned final lifecycle except when notes/edit/Template scenario needs open state first. Select Archived forces lock; verify other states and invalid fields with representative records, not all 97 direct records. GE-005 direct Archived; GE-007 initially Completed open then edit embedded Notes and archive (3D revision 950ac55); GE-008 direct Completed open; RB-007 direct Completed locked; CT-013 direct Active open; GE-006 direct Planned. Keep direct Advanced draft recovery and invalid whole-form checks on representative records, e.g. PL-001 (date correction) and GE-006 (reload/resume). Final state from sections 9–10 authoritative.

### Template-driven creation (MC-017–019)

Templates snapshot name/description/location/types only, not subtitle, dates, identity or lifecycle. Every target must receive its own exact remaining fields; adjust inherited fields where target differs. No implied source link on saved Garden. Create prerequisites before targets, including before locking if UI eligibility requires. Source IDs below are candidates; names and exact retained Template records in 3E.

| Source Garden | Target Garden | Entry / purpose |
| --- | --- | --- |
| CT-001 | CT-007 | From Template → Wizard; new dates, identity Number 1/Red, save Active open then lock |
| CT-001 | CT-009, CT-010 | From Template → Advanced; distinct varieties/containers, change name/subtitle and dates as prescribed |
| OR-002 | OR-003 | From Template → Wizard; repeat Shade Garden |
| OR-005 | OR-006 | From Template → Advanced; repeat Front Walkway Petunias |
| GE-009 | GE-010 | From Template → Wizard; repeat Community Garden configuration |
| RB-026 | PL-003 | From Template → Wizard; new broccoli plan, update raised bed subtitle/description |
| RB-052 | PL-004 | From Template → Advanced; new cauliflower plan, future dates |
| GE-002 | GE-004 | From Template → Advanced; repeat portable greenhouse, direct Completed locked/open per final allocation (GE-004 open) |
| OR-002 | PL-007 | From Template → Advanced; shade containers, change plant/name/dates |

Source OR-005 and RB-026 are historical Archived locked; GE-002 Completed locked. Current saved-Garden Template action and repository allow valid locked/archived sources; save after direct creation unless another scenario requires an open state. Verify actual UI. At least six retained Templates from the population plan; exact count driven by these sources, duplicate name and temporary missing-Location scenarios, not capped at six. Use CT-001 save-as-Template during Wizard finalization, RB-052 save-as-Template during Advanced creation (exercise cancel/invalid name then confirm), and saved-Garden action for other sources. Template chooser empty before first snapshot; select from chooser and from Templates workspace where supported. Missing Template direct URL and deleted source after a draft is established are separate cases. Missing Location fallback and stale non-Template Location recovery use temporary UI-created Location/source/template/draft as needed; no new retained saved Garden required solely for this negative path. Review current UI for precise flow and avoid inventing in-form controls.

### Draft and navigation workflow anchors

The current full creation render has no in-form Template switch/apply control or editor-switch button: From Template is selected at chooser or Templates entry, before editing. Earlier audit/legacy wording about applying a template into an already edited draft must not be taken as a current UI requirement; verify current route behavior instead. Wizard/Advanced route owns editor mode and draft ID; targeted direct URL switch on an established Wizard/Advanced draft can test mode persistence if supported, not an advertised switch button. Quick Start is separate and must not be assumed convertible to other editors. No need for new UI to satisfy historic scenarios.

- Retained 13 drafts: 3 Quick Start, 5 Wizard (identity/details/types/dates/options), 5 Advanced (including GE-D01); define exact projects in 3E, retain the 13 target independent from saved records. One Wizard/Advanced draft may be Template-derived, one changed but unnamed, one invalid editable input. Establish actual saved draft before reload, record exact resume route and step.
- Transient drafts: OR-001 (Quick Start resume then consume), RB-037 (Wizard validation/history/resume then consume), GE-006 (Advanced recovery then consume), CT-007 (Template initialization then consume); additionally one discard/cancel-confirm per editor as needed, re-open discarded link to verify unavailable without resurrection. Test untouched direct entry and leave without phantom draft, including Quick Start and full editors; Template-based entry explicitly creates a draft on initialization.
- Keep IDs stable across reload; use valid draft URLs for Wizard history and targeted direct Advanced/Wizard mode switch, verify same fields and no stale snapshot, and restore intended mode/step before checkpoint. Do not force incompatible archived/locked values into ordinary Wizard finalization. Invalid step URL and missing draft link should show recoverable error rather than overwrite fields.
- Preserve field changes and explicit draft-save status before navigation, use browser Back/Forward where appropriate, confirm finalization creates one saved Garden (plus optional one Template) and removes only matching draft. Double-submit protection deterministic automated coverage; no artificial races required. Actual browser/offline behavior verified during combined execution.
- Population ordering: begin with pristine chooser and default-only Location; first Quick Start and Wizard checks before custom Locations where feasible; add Community Garden before GE-009; prerequisite Template sources before targets; pause at POP checkpoints for each Hub group as records reach them. Avoid creating all retained drafts before first saved Garden if that obscures empty/single checks. Exact sequence in 3F, not strict numeric-ID order. Intermediate counts may differ from final because ordinary creation begins open and later transitions.
- 3C.3 supporting record and draft totals remain provisional; no additions to 125 saved candidates, no final data inputs yet. No separate acceptance rerun.

Static verification: all 125 unique schedule IDs assigned exactly once across five entry categories (From Template is a chooser route, not a fourth persisted editor). Final lifecycle remains unchanged; no actual UI operations or tests performed. Direct Advanced assignment favors efficiency; representative ordinary creation covers transitions. Current UI absence of an in-form switch was identified from source; reconcile historical references in 3C.7 and verify remaining route/UI assumptions during scenario execution. No code or fixture changes.

## 12. Phase 3C.5 — Garden configurations and field coverage

Working configuration allocation, November 28, 2026. Source review: [Garden validation](../src/storage/gardenValidation.js), [Location validation](../src/storage/locationValidation.js), [Type validation](../src/storage/gardenTypeValidation.js), [Type selector](../src/components/GardenTypeSelector.jsx), [identity definitions](../src/gardenIdentity.js), [creation identity choices](../src/components/GardenIdentityChoices.jsx), [saved identity editor](../src/components/GardenIdentity.jsx). Extends MC-002–016 and MC-029; no application edits, runtime tests, new saved candidates or changes to dates/lifecycle/creation allocation. Values are provisional until 3D. Do not add an artificial record per combination.

### Locations

| Reference | Name | Zone | Retained use |
| --- | --- | --- | --- |
| LOC-01 | Home | 8a | Rename protected Default, preserve reserved ID; 123 saved candidates |
| LOC-02 | Community Garden | 7b | GE-009/010, synthetic separate site |
| LOC-03 | Greenhouse | blank | Optional geographic configuration example, no retained saved Garden assigned; may be retained for selector/blank-zone coverage without asserting a separate real greenhouse site |
| LOC-T01 | Temporary Garden | 8b | Temporary UI-created site used for Template snapshot and missing-Location draft scenarios, then deleted; no retained saved Garden may reference it |

All saved candidates except GE-009/010 use Home, including portable greenhouses physically at the south side of the house. LOC-03 is a synthetic unused Location option, not a second physical growing site or requirement to reassign the portable greenhouses. Revisit its retention in 3E. Start PF-001 Quick Start before adding custom Locations; first Wizard default-only visibility check before creating LOC-02 where sequencing permits. Rename Default to Home using Settings/Locations; confirm existing references unchanged and deletion unavailable/rejected. Add Community Garden before GE-009. Validate blank/whitespace name, invalid zone 14a and normalize uppercase 8A to 8a through UI where permitted. Test in-use deletion with Community Garden; test temporary Location deletion only after removing/reassigning every saved Garden referencing it, leaving legitimate Template/draft references as planned. Missing ordinary draft Location requires user correction; Template fallback follows existing behavior. Do not inject invalid persisted references.

### Garden Type allocation

Defaults apply to all IDs in each group; explicit overrides included in groups below. Select in displayed intended order for reproducibility, not by guessed hierarchy. Type IDs remain the built-in values in section 3. Quick Start starts In-Ground; update other selections via saved Edit before closing. All eight built-in types covered; zero/single/multiple states retained. RB-041 deliberately has no Type selected despite known physical bed in reference plan (user omitted optional classification); no change to physical schedule. PF-001 retains In-Ground only, RB-016 Raised Bed only, CT-013 Container only, GE-006 Indoor only. These are intentional partial descriptions, not claims that other types are inapplicable.

| Types | Count | Candidate IDs |
| --- | ---: | --- |
| Raised Bed + Outdoor | 54 | RB-001, RB-002, RB-003, RB-004, RB-005, RB-006, RB-007, RB-008, RB-009, RB-010, RB-011, RB-012, RB-013, RB-014, RB-015, RB-017, RB-018, RB-019, RB-020, RB-021, RB-022, RB-023, RB-024, RB-025, RB-026, RB-027, RB-028, RB-029, RB-030, RB-031, RB-032, RB-033, RB-034, RB-035, RB-036, RB-037, RB-038, RB-039, RB-040, RB-042, RB-043, RB-044, RB-045, RB-046, RB-047, RB-048, RB-049, RB-050, RB-051, RB-052, RB-053, PL-003, PL-004, PL-005 |
| Raised Bed | 1 | RB-016 |
| None | 1 | RB-041 |
| Container + Outdoor | 24 | CT-001, CT-002, CT-003, CT-004, CT-005, CT-006, CT-007, CT-008, CT-009, CT-010, CT-011, CT-012, CT-014, CT-015, CT-016, OR-002, OR-003, OR-005, OR-006, OR-010, OR-011, PL-001, PL-002, PL-007 |
| Container | 1 | CT-013 |
| In-Ground + Outdoor | 35 | SS-001, SS-002, SS-003, SS-004, SS-005, SS-006, SS-007, SS-008, SS-009, SS-010, SS-011, SS-012, SS-013, SS-014, SS-015, SS-016, SS-017, SS-018, SS-019, SS-020, PF-002, PF-003, PF-004, PF-005, PF-006, OR-001, OR-004, OR-007, OR-008, OR-009, OR-012, OR-013, GE-009, GE-010, PL-006 |
| In-Ground | 1 | PF-001 |
| Greenhouse | 4 | GE-001, GE-002, GE-003, GE-004 |
| Indoor + Container | 1 | GE-005 |
| Indoor | 1 | GE-006 |
| Hydroponic + Indoor | 1 | GE-007 |
| Indoor + Other | 1 | GE-008 |

Type coverage counts (overlapping selections): Raised Bed 55; Outdoor 113; Container 26; In-Ground 36; Greenhouse 4; Indoor 4; Hydroponic 1; Other 1. 1 unclassified; 8 single; 116 multiple. Test toggling and deselection in RB-041 Wizard, add/remove in saved Edit and verify persistence; no requirement to select all eight contradictory classifications on a retained record. Unknown/duplicate IDs belong to automated validation, not UI injection.

### Garden identity allocations

All unlisted saved candidates and CT-014 retain both null (default leaf-fill and gray #6B7280 render), minimizing authoring effort. Listed null means unset rather than a selected gray palette entry. Palette names/hex and curated icons verified against current source. These choices are illustrative, not required gardening symbolism. All 16 palette colors and all nine numbered icons represented; numbered CT-007/008 deliberately share Red but remain distinct UUIDs; PF-004/005 same Purple, different numbers, same name and status. Other numbered crop choices are deliberate QA variety, not physical bed numbers; consider descriptive subtitles in 3D. Source Template identity never inherited; explicitly choose target badge where listed.

| Candidate | Icon | Ring color |
| --- | --- | --- |
| PF-001 | tree-fill | Forest #287D46 |
| PF-002 | tree-fill | Sage #769B72 |
| PF-003 | droplet-fill | Blue #397CAD |
| PF-004 | 1-circle-fill | Purple #8765B0 |
| PF-005 | 2-circle-fill | Purple #8765B0 |
| PF-006 | tree-fill | Indigo #5668A9 |
| CT-007 | 1-circle-fill | Red #BD4851 |
| CT-008 | 2-circle-fill | Red #BD4851 |
| CT-009 | 3-circle-fill | Red #BD4851 |
| CT-010 | 4-circle-fill | Red #BD4851 |
| CT-011 | null | Lime #91AC35 |
| CT-012 | bucket-fill | null |
| CT-014 | null | null |
| CT-015 | null | Olive #777E38 |
| CT-016 | house-fill | Brown #916C4B |
| OR-001 | flower1 | Gold #C99A27 |
| OR-003 | flower1 | Pink #C67BAD |
| OR-004 | bluesky | Lavender #A38DCD |
| OR-006 | heart-fill | Rose #C36D82 |
| OR-007 | null | Forest #287D46 |
| OR-009 | star-fill | Orange #D77832 |
| OR-011 | flower1 | Terracotta #B85D42 |
| OR-013 | brightness-high-fill | Gold #C99A27 |
| GE-001 | house-fill | Teal #308F91 |
| GE-002 | house-fill | Teal #308F91 |
| GE-003 | house-fill | Teal #308F91 |
| GE-004 | house-fill | Teal #308F91 |
| GE-006 | brightness-high-fill | Custom #527C82 |
| GE-007 | database-fill | Blue #397CAD |
| GE-008 | cloud-fill | Brown #916C4B |
| GE-010 | flag-fill | Sage #769B72 |
| RB-032 | 5-circle-fill | Orange #D77832 |
| RB-033 | 6-circle-fill | Purple #8765B0 |
| RB-035 | 7-circle-fill | Terracotta #B85D42 |
| RB-039 | 8-circle-fill | Red #BD4851 |
| RB-041 | 9-circle-fill | Rose #C36D82 |
| RB-036 | snow2 | Indigo #5668A9 |
| RB-023 | trash2-fill | Brown #916C4B |
| RB-037 | cloud-rain-fill | Teal #308F91 |
| RB-034 | cloud-sun-fill | Gold #C99A27 |
| PL-002 | heart-fill | Red #BD4851 |
| PL-001 | flower1 | Lavender #A38DCD |
| PL-007 | flower1 | Pink #C67BAD |

**Current UI distinction:** Creation accordions offer curated and numbered icons only, plus curated/native custom ring color and independent reset. Free-text custom Bootstrap icon is available in the saved Garden identity dialog, not in creation. Saved dialog currently uses one **Save Identity** action for both fields, not historical separate Save Color/Save Icon buttons. Test custom icon on open GE-006 after creation: enter `bi-leaf-fill` (normalizes to leaf-fill if installed, confirmed default catalog icon), then cancel or reset to assigned brightness-high-fill; use a definitely invalid name `not-a-real-bootstrap-icon` to verify blocked save, correct before saving. A non-curated valid icon may be selected after verifying the installed catalog in 3D (candidate `sunrise`); no unsupported icon is prescribed as retained value. Native color input selects #527C82; if device cannot enter exact hex, record limitation and use suitable supported environment for reference authoring. Invalid arbitrary color strings tested at validator level, not typed into native color picker. Test icon-only CT-012, color-only CT-011/015, both null CT-014, both set OR-001, custom color GE-006; independent reset and cancel in saved editor on open OR-001 or CT-008, restore assigned values. Verify identity across card/detail/draft, reload, locked edit restriction, accordion preference independent across editor visits. Curated selections not exhaustively cross-multiplied. No new identity component required (existing GardenIdentityBadge); richer association selector parked.

### Optional-field and validation coverage

| Case | Candidate / action | Expected checkpoint |
| --- | --- | --- |
| Minimal creation | PF-001 Quick Start, name only plus Active | Initially blank subtitle/description/dates/identity; default Location and In-Ground; then add intended start date/details before final checkpoint |
| Required name | SS-013 Quick Start, RB-032 Wizard, PL-001 Advanced | Blank/whitespace rejected, focus/readable feedback, no saved Garden; correct and finalize |
| Trim / Unicode / long text | PF-004 Wizard multiline description; OR-001 saved edit; one long title/subtitle case assigned in 3D | Preserve internal content, trim outer whitespace, full detail name, card clamp; no invented length limit |
| Duplicate names | CT-007/008 Tomato; PF-004/005 Grape Vines | Separate UUIDs and descriptive subtitles; association selector ambiguity observed not silently fixed |
| Blank subtitle/description | CT-014 Oregano and OR-007 Hedge | At least one retained blank subtitle and description; optional text null on capture |
| Date pairs | RB-016 cross-year; PF-001–006 and PL-002 open end | Schedule start/end as prescribed by default; no automatic lifecycle |
| Both dates blank | PF-001 initial Quick Start | Temporary valid saved state before editing |
| End only / equal dates | RB-041 open saved edit temporarily clear start while keeping end; then set start equal to end; restore original schedule | Both valid, persisted after reload; no lifecycle change |
| Reversed dates | RB-037 Wizard; PL-001 Advanced; one saved edit on RB-041 | Reject end earlier than start, no unintended finalization, restore valid dates |
| Invalid calendar date | Native date control attempt where device permits, e.g. Feb 30 | Cannot save invalid value; if native control prevents entry, record observed behavior; service validator already covers malformed values |
| Garden Notes | RB-038 complete-and-lock dialog, RB-034 saved edit, RB-032 or OR-001 saved edit | Empty, multiline, exactly 1,000 characters and attempt extra character via paste/native max length; independent of associated Notes; exact text in 3D |
| Media fields | Representative each editor | Garden Image disabled; thumbnail/layout remain null; no media input before 8J |
| Locked/Archived | CT-007, RB-038, GE-007 | Edit absent/read-only, no identity edit; unlock/unarchive via lifecycle as already planned |

Schedule dates remain canonical final inputs except any later explicitly approved optional blank choice. Boundary temporary edits use actual UI and restore intended values; do not falsify historical gardening observations, inject malformed records or preserve obsolete alpha data. Use exact strings and field combinations in 3D/3F; no runtime proof of focus, native controls or browser behavior in this review.

### Verification

All 125 schedule IDs assigned Location and Type group once; 43 explicitly listed identity assignments (42 nondefault, one both null); 83 both default overall. Source palette coverage 16/16; numbered icon coverage 9/9. Current UI/source distinction recorded; no application changes or tests executed. Exact final names, descriptions, notes, temporary operation strings and retained Locations/drafts/support records remain 3D/3E.

## 13. Phase 3C.6 — Supporting functionality allocation

November 28, 2026. Working content mapping from [MANUAL_TEST_DATASET.md](MANUAL_TEST_DATASET.md), current Notes/Lists/Templates UI and Garden draft service, MC-013 and MC-017–029. These are proposed retained record themes and stable reference IDs, not final prescribed text or actual gardening history. Exact strings, metadata, ordering, operation sequence and UUID tracking in 3E/3F. No automatic recurrence, due date, harvest, media or plant-group fields. Tasks and Wish List quick-add then edit for association/metadata. Do not fill every Garden with support records. Use reference date September 15, 2026 for narrative consistency; distinguish historical observations from future intentions. No actual record entry now.

### Tasks (24 candidates)

| ID | Task theme | Garden reference | Final completion |
| --- | --- | --- | --- |
| TK-001 | Water containers | CT-007 | Done |
| TK-002 | Water containers | CT-008 | Open |
| TK-003 | Water containers | OR-003 | Open |
| TK-004 | Water containers | — | Done |
| TK-005 | Install tomato cages | CT-008 | Done |
| TK-006 | Inspect lower tomato leaves | CT-008 | Open |
| TK-007 | Check tomato support ties | CT-008 | Open |
| TK-008 | Inspect permanent raised-bed fence | — | Done |
| TK-009 | Repair pea trellis connections | RB-051 | Open |
| TK-010 | Check temporary deer fencing | SS-013 | Open |
| TK-011 | Inspect bird netting | PF-003 | Done |
| TK-012 | Reinforce grape trellis | PF-004 | Open |
| TK-013 | Inspect fig tree fencing | PF-002 | Open |
| TK-014 | Mark elderberry patch boundary | PF-006 | Open |
| TK-015 | Remove elderberry suckers outside boundary | PF-006 | Open |
| TK-016 | Trim around the boxwood hedge | OR-007 | Open |
| TK-017 | Remove spent flowers | OR-001 | Open |
| TK-018 | Inspect hose connections | — | Open |
| TK-019 | Clean gardening tools | — | Done |
| TK-020 | Check garden cart tire pressure | — | Open |
| TK-021 | Prepare frost covers | RB-036 | Open |
| TK-022 | Inspect grow tent lights | GE-006 | Open |
| TK-023 | Order spring seeds | — | Open |
| TK-024 | Prepare pansy containers after petunias finish | PL-001 | Open |

18 outstanding and 6 completed. Repeated Water containers entries deliberately distinct, one locked Garden, one open Garden, one ornamental Garden, one independent. Lock affects Garden editing, not assumed to restrict independent associated records; verify actual behavior. CT-008 has several tasks. Verify association UUID via detail refresh, not ambiguous label alone; if indistinguishable options obstruct assignment, record QA and use a supported temporary status distinction if practical, restoring final state. Do not silently modify selector. Test first item all completed, reopen, reorder both groups, edit/cancel, delete temporary duplicate, focus on collapsed summary and reload persistence. Home previews check newest created (not reorder or edit). Exact final list order follows prescribed creation/reorder sequence in 3E/3F.

### Wish List (24 candidates)

| ID | Item theme | Garden reference | Final purchase | Quantity candidate |
| --- | --- | --- | --- | --- |
| WL-001 | Potting soil | CT-008 | Open | 3 bags |
| WL-002 | Potting soil | OR-003 | Done | 6 bags |
| WL-003 | Tomato stakes | CT-007 | Done | 12 |
| WL-004 | Tomato support clips | CT-008 | Open | 25 |
| WL-005 | Tomato fertilizer | CT-008 | Open | 5 lbs |
| WL-006 | Deer netting | SS-013 | Done | 2 rolls |
| WL-007 | UV-resistant zip ties | PF-002 | Open | 100 |
| WL-008 | Metal T-posts | — | Done | 12 |
| WL-009 | Bird netting | PF-003 | Done | 1 roll |
| WL-010 | Netting clips | PF-004 | Open | 1 pack |
| WL-011 | Garden edging | PF-006 | Open | blank |
| WL-012 | Hardwood mulch | OR-001 | Open | 8 bags |
| WL-013 | Frost fabric | RB-036 | Open | blank |
| WL-014 | Drip hose | — | Open | 50 ft |
| WL-015 | Rubber hose gaskets | — | Done | 12 |
| WL-016 | Gardening gloves | — | Open | 3 pairs |
| WL-017 | Garden hose | — | Open | blank |
| WL-018 | Seed starting trays | GE-006 | Open | 2 |
| WL-019 | Commercial hydroponic system | — | Open | blank |
| WL-020 | Oyster mushroom kit | — | Open | 1 kit |
| WL-021 | Pansy flats | PL-001 | Open | 2 flats |
| WL-022 | Strawberry plants | PL-002 | Open | blank |
| WL-023 | Broccoli seeds | PL-003 | Open | 1 packet |
| WL-024 | Bok choy seeds | PL-005 | Open | 1 packet |

18 unpurchased and 6 purchased. Quantity is text, blanks null; no numeric restriction. WL-001/002 duplicate names with separate associations/states. CT-008 several items. WL-001 full metadata using reserved illustrative HTTPS URL (https://example.com/potting-soil) and original note; WL-017 all optional metadata blank; WL-014 unit text; WL-016 pairs. In 3E prescribe another valid HTTP URL, invalid scheme/host attempt, 200-character item text, 100-character quantity, 1,000-character notes and 2,048-character URL boundary where useful and practical; test exceeding applicable limits via ordinary input, no DOM injection. No claim illustrative links represent real products. Use temporary edit/revert for artificial boundary strings rather than retaining filler. Purchased/Completed same boolean, test independently persisted accordion preferences and correct focus. No pesticide treatment rates or invented purchasing history.

### Saved Notes (29 candidates)

| ID | Note theme (exact text in 3E) | Garden reference |
| --- | --- | --- |
| NT-001 | Crop rotation reminder | — |
| NT-002 | Permanent raised-bed fence inspection | — |
| NT-003 | Soil test follow-up | — |
| NT-004 | Hose gasket repair | — |
| NT-005 | Cart tire slowly losing pressure | — |
| NT-006 | Faded outdoor labels | — |
| NT-007 | Seasonal insect observations | — |
| NT-008 | Winter tool maintenance | — |
| NT-009 | Gifted garlic cloves planted in November | RB-016 |
| NT-010 | First blossoms | CT-007 |
| NT-011 | Watering observations | CT-008 |
| NT-012 | Lower leaves yellowing | CT-008 |
| NT-013 | Comparison with previous tomato variety | CT-008 |
| NT-014 | Blueberry reflective deterrents | PF-003 |
| NT-015 | Blueberry netting observation | PF-003 |
| NT-016 | Grape netting observation | PF-004 |
| NT-017 | Grape trellis maintenance | PF-005 |
| NT-018 | Young figs not fruiting | PF-002 |
| NT-019 | Mockingbird losses | PF-006 |
| NT-020 | Elderberry boundary planning | PF-006 |
| NT-021 | Bee Garden flowering history — multiline | OR-001 |
| NT-022 | Poppies disappeared; cause unknown | OR-001 |
| NT-023 | Mulch and moisture observations | OR-001 |
| NT-024 | Center Island deer damage and replacement history — multiline | OR-004 |
| NT-025 | 2025 impatiens summer color and October grazing | OR-002 |
| NT-026 | Failed squash insect damage | RB-023 |
| NT-027 | DIY hydroponic lettuce roots and harvest | GE-007 |
| NT-028 | Oyster mushroom kit harvest | GE-008 |
| NT-029 | Community Garden plot observation | GE-010 |

8 independent, 21 associated across 15 distinct Gardens. RB-016 exactly NT-009, zero Tasks/Wish List and no extra intermediate Note. OR-001 and CT-008 three Notes each; OR-004 and OR-001 multiline, use original text with Unicode and internal spacing. Historic failed squash/figs/elderberries/poppies preserve uncertainty and do not imply successful harvest. OR-002 October grazing historical 2025, not future relative to reference. Note timestamps actual UI operations, narrative may mention synthetic historical date. No Garden Notes field conflation. Filter by text or Garden name, case-insensitive; exact matched counts prescribed later; filter clear restores accordion preferences. Test independent → associated → independent, edit/cancel, deleted saved Note and its edit draft, missing association recovery. Saved Garden detail links and refresh verify exact references, including locked/archived associations as supported.

### Retained Note drafts (4)

| ID | New/edit | Subject | Association at checkpoint | Theme |
| --- | --- | --- | --- | --- |
| ND-001 | New | none | none | Unfinished spring supply inventory |
| ND-002 | New | none | CT-008 | Unfinished container tomato comparison |
| ND-003 | Edit | NT-004 | none | Additional hose repair details |
| ND-004 | Edit | NT-020 | PF-006 | Additional elderberry boundary notes |

Saved subject remains at original text until explicit Save Note; edit drafts not extra saved Notes. Test reload/resume, contextual highlight, save and discard with transient drafts, association-only change and empty editable text where supported. Temporary missing-Garden recovery: create temporary Garden and associated new Note draft, delete Garden through supported workflow, resume and verify feedback/unlinked recovery; save/discard as prescribed, remove any temporary saved Note. No fabricated stale storage. Retain four above with original saved subjects intact.

### Templates (9 retained candidates)

| ID | Display name candidate | Source | Intended use |
| --- | --- | --- | --- |
| TP-001 | Patio Tomato Container | CT-001 | Wizard save-as; CT-007/009/010 |
| TP-002 | Shade Garden Containers | OR-002 | Saved Garden snapshot; OR-003/PL-007 |
| TP-003 | Front Walkway Containers | OR-005 | Saved snapshot from archived Garden; OR-006 |
| TP-004 | Community Garden Setup | GE-009 | Saved snapshot before lock; GE-010 |
| TP-005 | Cool Weather Raised Bed | RB-026 | Saved snapshot from archived Garden; PL-003 |
| TP-006 | Cool Weather Raised Bed | RB-052 | Advanced save-as; PL-004; duplicate name, distinct suggested crop/UUID |
| TP-007 | Greenhouse Seedlings | GE-002 | Saved snapshot from locked Garden; GE-004 |
| TP-008 | Patio Herbs | CT-014 | Independent snapshot, retained for future reuse |
| TP-009 | Temporary Garden Setup | temporary source Garden at LOC-T01 | Preserve snapshot after source removal and Location deletion; fallback to Home on application |

Seven source dependencies from 3C.4 preserved. TP-008 additional useful herb configuration; TP-009 missing Location intentionally retained; not a dangling finalized Garden reference. Temporary source created via ordinary UI, save Template, remove source (or reassign, then remove for final count), delete Location; confirm snapshot unchanged and fallback UI. Apply via temporary draft, verify Home resolved, discard or finalize a temporary Garden then remove; no added retained Garden. Additional transient Template deletion test: create separate snapshot, establish derived draft, delete Template, verify independent draft fields remain, missing direct source URL handled; discard temporary draft after checks. Existing derived Garden unaffected on deletion, use an extra snapshot from an intended Garden if necessary; avoid deleting retained prerequisites. Actual eligibility and route behavior in 3F. Template names do not identify records; use technical ID display and distinct configuration, no identity inheritance. No in-form switch assumed.

### Garden drafts (13 retained)

| ID | Editor | Resume step | Candidate project / state |
| --- | --- | --- | --- |
| GD-001 | Quick Start | — | Ginger containers, Planned intent |
| GD-002 | Quick Start | — | Globe artichoke trial, name/subtitle only |
| GD-003 | Quick Start | — | Untitled but changed subtitle (future seed trial), no required name yet |
| GD-004 | Wizard | identity | Spring pollinator border, partially entered identity |
| GD-005 | Wizard | details | Future rosemary propagation, incomplete details |
| GD-006 | Wizard | types | Future indoor microgreens, types not finalized |
| GD-007 | Wizard | dates | Future lettuce container trial, reversed dates retained before correction |
| GD-008 | Wizard | options | Future patio herb propagation from TP-008, changed suggested name |
| GD-009 (GE-D01) | Advanced | — | Proposed commercial hydroponic system, not purchased |
| GD-010 | Advanced | — | Future seed-saving plot, partial dates |
| GD-011 | Advanced | — | Future shade fern containers, custom ring color |
| GD-012 | Advanced | — | Future community herb plot, custom Location |
| GD-013 | Advanced | — | Future winter protected greens trial, editor route recovery candidate |

All distinct unfinished projects, not committed physical occupancy or claims of actual plantings. Drafts may omit required fields or contain invalid-but-structural inputs; no finalization until corrected. Wizard steps established by valid navigation through preceding steps, leave invalid dates on dates step; no fabricated invalid step IDs. Quick Start use supported fields only. GD-008 source snapshot may prefill, preserve source ID and own edited values. GD-013 targeted Wizard/Advanced route recovery only if supported, final Advanced; no invented Switch UI. Use 3C.4 transient draft finalization and discard scenarios; retain population checkpoints 0/1/partial/6/7/13. GE-D01 alias not extra record.

### Locations and cleanup

Retain LOC-01 Home, LOC-02 Community Garden, LOC-03 Greenhouse blank zone as unused synthetic selector example. LOC-T01 deleted after snapshot/source cleanup; create another temporary ordinary draft referencing a site before deletion if needed to distinguish fallback from ordinary missing Location validation. No retained saved Garden outside schedule. Separate temporary deletion Garden with one Note, Task and Wish List tests unlinking; verify all three survive independently, then remove temporary support records to return counts. Test deletion cancel first and exact UUID target. Temporary records may serve multiple compatible checks; do not create unnecessary copies. No changes to eight protected Type definitions.

### Expected retained checkpoint (provisional)

| Store/category | Count |
| --- | ---: |
| Gardens | 125 |
| Garden drafts | 13 |
| Note drafts | 4 |
| Templates | 9 |
| Tasks | 24 (18 open / 6 completed) |
| Wish List | 24 (18 open / 6 purchased) |
| Notes | 29 (8 independent / 21 associated) |
| Locations | 3 |
| Garden Types | 8 |
| Total data records | 239 |
| Control configuration | 1 |
| Total including configuration | 240 |

Counts exclude transient records, not a quota. Check saved/draft counts and exact associations during authoring; all temporary operations restore expected final counts. Keep prior automated fixture unchanged. 3E will finalize text/ordering/metadata and adjust counts only for demonstrated requirements; 3F combines acceptance and construction, no duplicate comprehensive run. Static mapping checked references against 125 schedule IDs; no actual UI test or fixture created. Supporting themes and choices are synthetic unless explicitly based on developer observations; dates and purchase/completion examples are not assertions of real history.

## 14. Phase 3C.7 — Gap analysis and reconciliation

November 28, 2026. Reviewed current matrix, [master schedule](MASTER_PLANTING_SCHEDULE.md), [content pool](MANUAL_TEST_DATASET.md), [automated audit](TEST_COVERAGE_AUDIT.md), [manual methodology](MANUAL_ACCEPTANCE.md), [Step 9 requirements](UI_REDESIGN.md), [UI conventions](UI_CONVENTIONS.md), current identity, creation and Template source paths, and [fixture validation](../tests/scripts/fixture-state.mjs). This is planning closure, not acceptance. No runtime execution or new implementation authorized.

### Inventory consistency

Programmatic comparison of schedule IDs against sections 9–12 found 125 distinct saved candidates, each assigned exactly once in lifecycle (including PL additions), creation and Type allocations, with no missing or duplicate assignments. Retained state totals: 39 Active (38 open, 1 locked), 13 Planned open, 45 Completed (11 open, 34 locked), 28 Archived locked. Hub 38/13/74; Home 51/74. Creation entry 6 Quick Start, 12 direct Wizard, 4 Template Wizard, 6 Template Advanced, 97 direct Advanced. Type selections: 1 empty, 8 single, 116 multiple. Identity table has 43 explicitly listed records, one of which (CT-014) has both null; actual allocation is 42 nondefault and 83 both-default. All 16 curated icons, 9 numbered icons and 16 palette colors represented in listed choices. Corrected identity count wording. 125 saved + 13 Garden drafts + 4 Note drafts + 9 Templates + 24 Tasks + 24 Wish List + 29 Notes + 3 Locations + 8 Types = 239 data records, plus 1 control configuration = 240. Counts exclude temporary records. No new population gap requiring retained records.

### Reconciliation and remaining work

| Gap ID | Finding | Disposition |
| --- | --- | --- |
| GAP-01 | Older content pool names, example crops and equipment assumptions conflict with later schedule | Supersede via explicit content-pool reconciliation; use South Side Outdoor Garden, Center Island history, actual past hydroponic/mushroom experience, individual herb records and current matrix assignments |
| GAP-02 | 43 identity table rows incorrectly equated to 43 nondefault badges | Correct to 42 nondefault / 83 default; keep all assignments |
| GAP-03 | Older UI descriptions imply in-form Template selection, editor switch control or separate identity save actions | Current chooser/Template routes and Save Identity dialog authoritative; intentional creation-only curated/numbered icons, custom text entry in saved editor. No missing-feature defect. Direct Wizard/Advanced route switch only targeted if supported |
| GAP-04 | Template sources were proposed to be created open before snapshot even where unnecessary | GardenSaveTemplate action and repository permit snapshot from valid locked/archived Garden; no status restriction in reviewed code. Allow direct historical creation and save afterward, except where ordinary lifecycle or edit test requires open state. Confirm actual UI during scenario |
| GAP-05 | Duplicate association labels may obscure UUID choice | Keep MC-013 observation and parked Combobox; use visible status distinction where feasible for assignment, verify exact Garden detail links, record QA if ambiguous; no production change now |
| GAP-06 | Some field boundary states are only temporary, including blank dates, end-only, equal and reverse dates | Preserve final gardening dates; explicitly test temporary valid saves/reload and rejected input, restore intended values. Exact strings in 3D/3E; invalid native color/date strings inaccessible through normal UI remain automated cases |
| GAP-07 | Non-curated valid icon still not verified against installed catalog | Use known default leaf-fill with bi- prefix for normalization, verify a non-curated candidate locally before prescribing exact retained/test value; no claim installed sunrise verified |
| GAP-08 | TP-009 deliberately references removed Location | Fixture validator emits supported missing-Location Template warning, not fatal; explicitly expect one such warning if no other transient references remain. Never suppress unexpected warnings or accept missing finalized references. Draft invalid form values structurally valid; verify exact fixture on capture |
| GAP-09 | Exact list/Notes ordering and newest Home previews depend on UI operation sequence | Prescribe creation/reorder/edit sequence and expected relative order, not synthetic database timestamps; Note filter match counts in 3E/3F |
| GAP-10 | Shell/responsive/visual/installed-PWA checks cannot be demonstrated by record counts | Add targeted checkpoints during combined authoring, see below; do not require second full dataset construction or claim untested devices passed |
| GAP-11 | Existing automated fixture dependencies and audit limitations | Keep sample-garden.json unchanged; new sample-data.json capture/restore verification with isolated profile. Existing automated baseline accepted by developer; routine coverage expansion deferred V1.5, relevant regressions after changes only. No instrumented coverage claim |
| GAP-12 | Exact dataset inputs not yet prescribed | Proceed to 3D saved Gardens, 3E support records, then 3F combined execution instructions; preserve stable IDs, exact inputs, prerequisites and checkpoint expectations |

### Non-record acceptance checkpoints (integrate into 3F)

| Area | Required scenario coverage | Audit / requirement |
| --- | --- | --- |
| Clean startup and Welcome | First-run Welcome artwork and actions, startup preference, Default-only Location, correct empty states; reload and Settings return | PW001–003; Step 9/10D |
| Shell and navigation | Automatic/Simple/Standard at representative phone, tablet portrait/landscape, desktop; manually selected modes at non-default widths; all four AppDrawer placements through existing supported UI/test surface, Standard overlay, Escape/backdrop, focus entry/return and breakpoint changes; Add New, Search placeholder, contextual links and deep-link errors | PW004–012, VT009, Step 9 |
| Shared visual conventions | PageHeader and long titles, typography/contrast, action hierarchy, focus/invalid feedback, paired fields and Locations alignment, responsive dialog/drawer/accordion and identity colors | PW009–023; deferred 10D checks |
| Creation and editing | Non-disruptive autosave, native picker/keyboard, route/history, valid/invalid draft, save/cancel, no unintended draft from untouched form, lifecycle/dialog and locked state | PW024–039, VT001–006 |
| Contextual workspaces | Notes missing-Garden recovery, filter and preference restoration, lists collapsed focus and reverse completion, drag/keyboard order, exact UUID delete, Settings return | PW040–053, VT007–009 |
| Installed/offline PWA | Supported production-like build and installed startup, offline create/edit/reload persistence, reconnection/update behavior where a real update is available; preserve current data, do not manufacture service worker versions or implement future diagnostics | VT015; Step 9 |
| Capture and closure | Confirm saves, capture dedicated Chromium profile, validate records/expected warning/counts, restore in isolated context, verify sample content and original profile isolation; report actual device/browser coverage and blockers | FD001–011; FU-M01–04 baseline |

Use already accepted focused coverage where applicable, but document actual combined run checks and any unexercised cases. If a placement is only available through an existing dev route, label that evidence separately from production behavior. No new preview or route required. Keep deferred forced-Standard short-height limitation, UI-020, parked selector/refactor and nonblocking visual improvements out of implementation scope unless a new functional/accessibility blocker is confirmed. No new feature work in 8G–8U, no alpha migration. Do not rerun complete acceptance after combined authoring; targeted missing/failed checks within that execution are sufficient.

### Phase 3C exit

All seven 3C planning subdivisions complete. No confirmed new application defect or planning blocker preventing 3D. Remaining issues are explicit prescription/verification tasks, not passed tests. Preserve the 125 saved candidates and 239-data-record working checkpoint; adjust only for demonstrated coverage or meaningful content. For 3D use schedule IDs and fixed dates, matrix lifecycle/creation/location/type/identity assignments, name/subtitle conventions and Garden Notes cases. Produce exact human-enterable inputs (not generated UUIDs/timestamps), distinguish blank/null, and distinguish temporary validation actions from retained data. 3E completes supporting exact records; 3F produces a sequential execution guide with dependency order and audit mappings. 3G is combined authoring/manual acceptance and capture. Step 9 remains open.

## 15. Phase 3D — Exact saved Garden input specification

[MANUAL_GARDEN_INPUTS.md](MANUAL_GARDEN_INPUTS.md) now prescribes all 125 saved Garden records, including exact names, subtitles, descriptions, dates, Location, Types, lifecycle/lock, entry choice, identity and Garden Notes. Start Date is beginning of cultivation; End Date is scheduled termination, not first harvest. Temporary validation strings and restoration instructions are separate. No actual UI entry or testing has occurred. The non-curated icon candidate remains subject to installed-catalog verification in scenario preparation; the known leaf-fill normalization test is prescribed. The working counts and all previous allocations are unchanged. Proceed to 3E supporting record inputs, then 3F dependency-ordered scenarios and combined acceptance/authoring.

## 16. Phase 3E — Exact supporting input specification

[MANUAL_SUPPORTING_INPUTS.md](MANUAL_SUPPORTING_INPUTS.md) prescribes all 114 additional data records: 24 Tasks, 24 Wish List items, 29 Notes, four Note drafts, nine Templates, 13 Garden drafts, three Locations and eight seeded Types. Combined with 125 saved Gardens this remains 239 data records plus one configuration record. The earlier verbal 106 subtotal excluded the eight Types; no retained count changed. Exact text, optional metadata, snapshot values, editor/step fields, temporary boundary inputs, expected list order and Notes filter matches are recorded. Static reference/count and input-length checks completed; no runtime tests. Next 3F prescribes sequential dependency-aware actions and expected outcomes, including targeted non-record checks, temporary cleanup and fixture capture.

## 17. Phase 3F — Sequential Manual Testing Scenarios

[MANUAL_ACCEPTANCE.md](MANUAL_ACCEPTANCE.md), section 6, now prescribes 15 stable scenarios 9-01–9-15, dependency-ordered saved-Garden batches, POP checkpoints, supporting record creation, temporary cleanup, targeted shell/device/PWA checks and capture/isolated restore. G/S exact input documents are normative. Seven embedded Garden Notes retained per 3D revision 950ac55: GE-007 Advanced initially Completed open, edit Notes then archive; GE-005 remains direct Archived example. All 125 saved Garden IDs allocated exactly once across 9-04–08; final counts unchanged. No runtime acceptance executed. The next activity is 3G combined authoring and manual acceptance, not a separate acceptance pass.

## 18. Next work

- 3G combined manual acceptance and UI dataset authoring/capture sample-data.json. Per November 28 developer decision, prescribed scenario execution through the UI satisfies Step 9 manual acceptance; no duplicate comprehensive pass afterward. Incorporate applicable checks into that sequence, record actual outcomes/coverage, resolve blockers and verify capture before closure. No new milestones, no source modifications, no future-feature implementation, no alpha compatibility work.
