# SOLACE Garden — Manual Testing Scenarios

## Purpose and status

This living specification establishes the repeatable manual acceptance and regression testing process for SOLACE Garden. UI Redesign Step 9 is its first comprehensive execution; subsequent milestones extend it as product requirements evolve.

This specification defines the testing foundation and the prescribed Step 9 execution sequence. Exact dataset inputs are linked in section 6. Its first execution was accepted November 30, 2026; see closure below. Retain the prescribed scenarios as reusable specifications, not outstanding Step 9 work.

**Current testing policy:** Reuse the accepted fixture for populated regression checks. Manually create representative records when testing new creation workflows; expand disposable development fixtures programmatically where useful, validating the current contract and exact associations. Record UI interactions separately from generated records and static checks. Do not repeat an entire acceptance cycle merely to rebuild a fixture. Test relevant changes and actual blockers, and retain later release gates. The historical Step 9 execution decisions are preserved in [the original scenario revision](https://github.com/solacenetwork/solace-garden/blob/54bc163419db5baa0fdfd0fc7cb05676f8beac63/docs/MANUAL_ACCEPTANCE.md) and TESTING_NOTES.md.

**Closure — November 30, 2026 (developer acceptance):** UI Redesign Step 9 and the umbrella redesign are complete. Scenarios 9-01–13 and CP-01–13 accepted through targeted UI checks and validated fixture expansion. The developer explicitly accepted prior successful phone/tablet/installed-PWA testing in lieu of another dedicated 9-14 device pass, and waived the remaining redundant 9-15 capture/isolated mutate-and-restore cycle; no fresh device matrix or isolated repeat is claimed. The committed [sample-data.json](../tests/fixtures/sample-data.json) at [6dd09d0](https://github.com/solacenetwork/solace-garden/commit/6dd09d0968095a34c6ae81e56e15f94409ca5b9d) was restored and accepted, and final static comparison against G/S inputs found zero audited value/reference mismatches (239 data records, one control record, unique data IDs, one origin, zero cookies, intentional TP-009 missing Location). Existing automated sample-garden.json remains unchanged. Actual prior runtime evidence and deviations: [TESTING_NOTES.md](TESTING_NOTES.md). Nonblocking issues remain in [UI_ISSUES.md](UI_ISSUES.md) and [PARKING_LOT.md](PARKING_LOT.md); no known blocking defect reported. Resume GARDEN-V1-8G; later feature and release acceptance gates remain in force.

## Alpha Testing Efficiency Policy

For routine alpha milestones, aim for **3–5 high-level checks in 5–10 minutes total**. Use fewer when sufficient. Exercise a representative workflow, judge appearance and usability, and check the most important adjacent behavior. Count the actual work, including substeps. Treat the detailed scenarios below as a reference for selecting checks.

Use automated tests for repeatable logic, validation, error paths and regressions. Keep production behavior covered independently of developer tools. Verify diagnostic-only behavior separately when relevant. Follow the [testing responsibilities](../AGENTS.md#testing-responsibilities) for who runs each suite.

Accept a brief pass report for routine checks. Request screenshots for visual review and logs for specific investigations. Reuse existing evidence and avoid repeating passed checks unless a relevant change or failure warrants it. Record issues discovered during ordinary use and prioritize by impact.

**Test lifecycle.** During milestone cleanup, review tests for the affected features and tools. Keep coverage for current behavior, meaningful regressions and operational safeguards. When retiring a feature or promoting a prototype, remove obsolete checks and consolidate overlaps while preserving distinct failure cases. Keep one-time experiment tests only when they still protect something in use. Judge changes by the risks covered and maintenance cost. There is no target test count.

Expand testing selectively for data loss risks, backup or recovery failures, reproducible device issues and significant architectural changes. Focus on the risk and stop once the evidence resolves it. Preserve operational data integrity and the broader beta and release-candidate checks.

## 1. Testing methodology

SOLACE Garden adopts a lightweight **Scenario-Based Regression Testing process with standardized test datasets and requirements traceability**.

The guiding principles are reproducibility, traceability and continuity. Equivalent starting conditions, inputs, actions and expected results enable apples-to-apples comparisons across browsers, physical devices, interface modes and application versions.

### Seven-stage process

| Stage | Activity | Responsibility |
| --- | --- | --- |
| 1 | Product requirements | Establish intended behavior using [GOALS.md](GOALS.md), [TECH_SPEC.md](TECH_SPEC.md) and approved [UI conventions](UI_CONVENTIONS.md). |
| 2 | Define testing scenarios | Translate requirements into repeatable Manual Testing Scenarios in this document, with stable identifiers and objective acceptance criteria. |
| 3 | Establish standardized datasets | Define meaningful named records, prescribed inputs and dataset checkpoints. |
| 4 | Map existing automated coverage | Cross-reference scenario requirements against Vitest and Playwright tests; identify covered behavior and gaps. |
| 5 | Execute manual acceptance | Run the scenarios across applicable browsers, physical devices and interface modes. |
| 6 | Identify defects and coverage gaps | Record reproducible observations, expected versus actual behavior, and missing regression protection. |
| 7 | Correct, retest and preserve | Resolve confirmed defects, verify corrections, retain appropriate regression tests and preserve portable fixtures when supported. |

This is a continuous improvement process, not a one-time checklist. Existing automated tests inform manual scenario design, while the scenarios reveal gaps in automated coverage. Intended product behavior, not the existing tests alone, determines acceptance requirements.

## 2. Complementary testing methods

| Method | Purpose | Mechanism |
| --- | --- | --- |
| Unit and component testing | Verify individual components, business logic, validation and data integrity. | Vitest, including service and storage integration tests. |
| End-to-end testing | Verify repeatable integrated application workflows in a browser. | Playwright. |
| Manual scenario-based testing | Verify consistent behavior across browsers, physical devices and interface modes, including visual and native-control behavior. | This specification. |
| Exploratory testing | Discover unexpected behavior, edge cases and usability problems. | Human investigation and SOLACE QA observations. |

These approaches complement rather than replace one another. Deterministic business rules, transaction rollback and failure handling are generally best tested in Vitest; browser workflows belong in Playwright when suitable. Physical touch interactions, native controls, visual consistency and actual installed PWA behavior require appropriate manual verification.

Structured manual testing follows prescribed conditions, inputs, actions and expected results. Exploratory testing allows the tester to adapt actions as findings emerge. A reproducible exploratory finding may become a permanent manual scenario and, where appropriate, an automated regression test.

## 3. Scenario and dataset conventions

Each major testing step contains four essential elements:

| Element | Purpose |
| --- | --- |
| Prescribed input | Exact, reproducible sample values, including names, text, dates and selections. |
| Test actions | Ordered, specific interactions to perform. |
| Expected results | Objective acceptance criteria for the actions. |
| Dataset checkpoint | Expected records, counts, values, associations and states before proceeding. |

Each scenario also identifies its starting conditions, applicable environment constraints and stable identifier (for example, `3B-01`). Identifiers are assigned when scenarios are defined and retained for references in QA observations, testing history and automated coverage mappings.

Building the standardized dataset is itself a functional test. Use meaningful gardening records and intentionally chosen boundaries, including duplicate names, missing required values, long text and valid optional blanks. Use fixed dates, exact palette names and custom hexadecimal colors where reproducibility matters. Distinguish identically named records by identity and verify that navigation and associations target the correct independent records.

Scenarios may build on prior dataset checkpoints. Do not silently substitute a different dataset or continue from an invalid checkpoint; record deviations and restore or recreate the required conditions as appropriate. Automated fixtures and manual datasets need not be identical. Portable checkpoint backups can be introduced when Backup & Restore is implemented under 8H; this does not advance that milestone.

## 4. Coverage traceability and findings

Cross-reference each scenario with the relevant product requirement and existing automated test files or cases where applicable. Distinguish:

- **Vitest gap:** business logic, component behavior, validation or data integrity needs additional automated coverage.
- **Playwright gap:** an integrated browser workflow needs additional regression coverage.
- **Manual-only scenario:** visual appearance, native controls or physical-device interaction is best verified manually.
- **Already covered:** existing tests provide sufficient regression protection for the intended guarantee.

Coverage may be complementary across layers. A missing browser test does not automatically imply missing functional protection. Passing automated tests do not establish that every manual acceptance criterion is met.

Record the application version, browser/platform, device or viewport, interface mode, scenario ID and actual result for acceptance runs. Use SOLACE QA to collect unexpected observations with reproducible steps and supporting evidence. Observations are not automatically confirmed defects or roadmap items. Distinguish application defects, browser/platform compatibility issues, usability findings and coverage gaps during review.

Resolve acceptance-blocking functional risks before closing the relevant milestone. Evaluate important regression improvements individually; preserve routine automated coverage expansion for the planned V1.5 testing milestone rather than automatically adding tests for every gap.

## 5. Documentation responsibilities and evolution

This document is the reusable testing specification, not the historical execution log. Record verification history in [TESTING_NOTES.md](TESTING_NOTES.md), confirmed UI issues and improvements in [UI_ISSUES.md](UI_ISSUES.md), and approved UI implementation patterns in [UI_CONVENTIONS.md](UI_CONVENTIONS.md). Maintain browser/platform-specific findings in BROWSER_COMPATIBILITY.md when that document is established. SOLACE QA preserves acceptance observations and evidence.

Extend the scenarios as subsequent features are implemented. Step 9 establishes the foundation; 8H can enable portable checkpoints; later feature milestones extend the scenarios; 8T and 8U can reuse the mature specification for usability and release acceptance; V1.5 can use accumulated coverage gaps to guide regression hardening. The existing [roadmap](ROADMAP.md) governs milestone scope and order.

During alpha, use isolated, disposable Garden test data and the current intended data contract. Do not introduce migrations or legacy compatibility solely to preserve obsolete alpha test records. Operational data integrity, including valid draft recovery and atomic operations, remains required. QA evidence is not disposable Garden test data. After public release, preserve real user data through deliberately planned migrations and recovery mechanisms.

### Periodic Dataset and Scenario Review Policy

Review the manual testing scenarios and standardized datasets at meaningful development milestones, particularly after substantial changes to persisted fields, data contracts or application workflows.

- Review existing records and scenarios before adding new ones.
- Revise, replace or remove obsolete and redundant sample data when it no longer represents the intended application.
- Represent newly implemented features and meaningful boundary cases without duplicating scenarios that already provide the needed coverage.
- Keep automated fixtures and manual testing datasets aligned with current intended contracts while allowing them to serve different testing purposes.
- Preserve stable scenario identifiers and historical testing results as scenarios evolve. Do not rewrite prior execution history.
- During alpha development, rebuild fixtures when appropriate rather than adding backward compatibility solely to preserve obsolete test records.

Record the dataset revision used for each acceptance run. A dataset review does not itself authorize changing historical results, production data contracts or the automated fixture consumed by existing tests.

The accepted standardized reference dataset is [sample-data.json](../tests/fixtures/sample-data.json), 240 payload records including one unfinished Garlic edit, plus the Garden collection, main configuration, registry entry and independent Media identity. The Media data store is empty. See [tests/README.md](../tests/README.md) for capture/restore commands. The superseded `sample-garden.json` remains temporarily only for developer archival after consolidation acceptance. These are development browser-storage fixtures, not application SGA backups. Use separate disposable records for destructive checks and retain the committed baseline.

## 6. Manual Testing Scenarios — Step 9 (3F)

**Status:** Historical prescribed Step 9 sequence, accepted November 30, 2026; reusable as a source of targeted regression scenarios. Do not rerun the authoring sequence against an already populated fixture or interpret unchecked historical steps as outstanding work. Actual execution and waivers are in TESTING_NOTES.md. Use [exact Garden inputs](MANUAL_GARDEN_INPUTS.md) (G), [exact supporting inputs](MANUAL_SUPPORTING_INPUTS.md) (S), [historical coverage matrix](https://github.com/solacenetwork/solace-garden/blob/54bc163419db5baa0fdfd0fc7cb05676f8beac63/docs/MANUAL_COVERAGE_MATRIX.md) (MC, POP, GAP), and [automated audit](TEST_COVERAGE_AUDIT.md) (PW/VT/FD). Those input tables are normative, including embedded Garden Notes revision 950ac55; do not enter planning reference IDs as names or invent UUIDs. G/S values take precedence over historical brainstorming. Record actual app commit, environment, scenario/substep, outcome (pass/fail/not exercised/blocked), observed counts and QA observation ID; execution history separate. Current fixture is not a portable backup. No premature 8H or future feature work.

### 6.1 Execution setup and reusable procedures

Use local Vite at http://localhost:5173, dedicated Chromium authoring profile only. From repository root in separate terminals start `npm run dev` (verify exact origin) and `node tests/scripts/capture-fixture.mjs sample-data.json --profile sample-data`. Use an unused named profile if sample-data already contains unrelated records; record actual profile. Do not press Enter in capture terminal until 9-15. Keep authoring session open; never clear its storage mid-run. If interrupted, preserve profile and resume at verified checkpoint, using unused name only for a deliberate restart. Existing sample-garden.json and personal browser data untouched. For physical-device/installed-PWA checks use separate disposable data at that origin; no assumed cross-origin/device transfer. Use 3G instructions below for those targeted checks, not reentering 125 records. No device availability or app runtime result assumed.

**Record ledger:** Maintain local run ledger mapping G/S reference IDs to actual record detail/draft URLs or observed UUID where obtainable, and final state, especially duplicate labels. Do not add a record simply because navigation appears stale: refresh and check before retry. For ambiguous association selector use exact visible status/Location distinction if available; if still identical, temporarily move intended open Garden to a distinct supported status while preserving other fields, select it, verify association through detail, restore status. If ambiguous even then, log QA and stop dependent checkpoint rather than guess. This is workaround for testing, not a production fix. Actual timestamps from UI. Record expected and actual counts separately. No raw storage edits, production import feature or obsolete-schema injection. Approved development-only population through validated services is permitted from 9-08 onward, subject to the safeguards below.

**Development-only population safeguards (9-08 onward):** Before implementation, inspect current service/repository contracts and fixture utilities. Use an explicitly invoked local-development-only utility, not a shipped production import feature or exposed general-purpose write API. Reuse authoritative Garden creation and lifecycle validation, system-generated UUIDs/timestamps, and existing reference/transaction rules. Derive exact inputs from G/S, with checked reference-ID-to-UUID mappings; do not match ambiguous names, invent IDs, bypass validators or seed future stores. Preflight the intended origin/profile, expected checkpoint, exact retained records and batch inputs; produce a dry-run report before writes. Protect the accepted dataset with a verified isolated checkpoint copy (not a production SGA backup); do not reset or overwrite it. Design safe retry/partial-failure handling with explicit batch progress, validation and readback; avoid duplicates and report mismatch/ambiguity rather than guessing. Verify counts, all prescribed values, lifecycle states, associations and unchanged accepted records after writes; retain actual ID mapping for dependent scenarios. Use representative UI checks for populated cards and behavior; exact-value comparison is not a substitute for distinct UI workflows. No dependency, schema, migration or compatibility change solely for disposable alpha data. Utility implementation and testing are separate work before 9-08; no mechanism or runtime result assumed here.

**Reusable saved Garden procedure (G):** Open Gardens → Add/Create Garden, choose allocated editor; for Template use designated source and editor after prerequisite exists. Enter exact name, subtitle, identity and all supported fields from G, including blank values and exact description. For Wizard advance Identity → Details → Types → Dates → Options; ensure fields persist between steps. Quick Start creates name/subtitle/identity/status only; open saved Edit and add remaining values before lock/archive. Advanced directly select final status/lock except explicit special workflow below. Ordinary editor creates Active or Planned open; use lifecycle Status → Update Status for completion, select Lock Garden after marking it Completed if prescribed, or Lock Garden separately; archive via confirmed dialog. Use embedded Garden Notes table in G; archive has no Notes prompt. Wait for operation success, verify saved detail values, date/status independent, correct card membership, one new Garden, matching draft consumed, no extra Template unless requested. If source snapshot required, save exact Template name from S at specified point. Record detail URL and tick each ID. For ordinary creation of historical Gardens, use Active then transition to prescribed final state. Don't duplicate creation for later verification.

**Population procedure (POP-00–06):** For manually exercised workflows, at first occurrence of 0, 1, 2–5, 6, 7 and final counts of each Hub section and Drafts, inspect that collection before continuing. Also inspect Home combined Current/Previous when crossing those counts. Note actual container width and card fit (not fixed count of full visible cards). At narrow and wide (>=64rem carousel container, not viewport) widths, verify arrows only with overflow, repeated next/previous, reachable last card, stops at ends, keyboard and touch where available, no clipped inaccessible cards. Saved sections View All/Collapse independent when overflowing/expanded; Drafts View All even at one links to /gardens/drafts; Home links to Gardens rather than inline expansion. At full population inspect multirow grid, reload and last-card detail, correct updated-time ordering. During state transitions assert one membership move, unchanged total; transient counts may differ from final. Record actual counts when test runs, including when exact six does or does not overflow. Restore current authoring layout after checks. For programmatic batches, use staged population or targeted isolated samples where a threshold has not already been exercised; do not repeat passed threshold checks solely because more records are added. Verify final populated collections and record any threshold not actually exercised.

**Visual/interaction procedure:** Throughout, compare PageHeader alignment, breadcrumbs, typography, semantic buttons, contrast, disabled/error styles, focus and readable feedback; verify narrow paired fields, lifecycle select/checkbox, Locations alignment, drawer/dialog/accordion scrolling and identity ring colors. Check native date/color pickers and keyboard where available. Don't require visual perfection or new UI. If an unexpected result occurs, save QA evidence with scenario ID, reproduce safely and stop dependent work if data integrity at risk; nonblockers may be documented and deferred. No speculative failure injection.

### 9-01 — Clean initialization and empty workspaces

Start: unused authoring profile, default origin, no records. Inputs: no created records. MC-001, MC-015–016, MC-029; PW001–003, FD007–009.

1. Launch capture utility as above, verify app ready, not storage recovery. Observe Welcome artwork, readable content and startup action. Proceed to Home; inspect empty Home previews, Gardens Hub Current/Planned/Previous/Drafts, Templates, Tasks, Wish List, Notes, Locations and Garden creation chooser. Check all four creation choices, empty Template chooser and disabled/not-available action where shown; no phantom records. Drafts direct route /gardens/drafts empty.
2. Open each direct editor without meaningful edits, focus fields, navigate out; Wizard can advance only if valid, do not create record merely to navigate. Reopen Hub; no Garden draft persisted. Open New Note unchanged, leave, no Note draft. Verify Settings default Automatic and Welcome preference behavior through available Welcome controls; turn off startup display and reload, confirm explicit Welcome navigation still works. Restore chosen default (Automatic, show Welcome off for authoring) and record.
3. Inspect Locations: one protected Default, eight system Types in the Advanced Form selector (open Advanced Form without changing any fields, inspect Types, then leave without creating a draft). Do not use Guided Wizard for this check: reaching Types on step 3 requires a Name, which would establish a draft; no other locations. Verify protected deletion unavailable/rejected.

Checkpoint CP-01: Gardens/drafts/Notes/lists/Templates all zero; Locations 1, Types 8, config 1. No actual persisted test record required.

### 9-02 — Shell navigation and responsive checks

Start: CP-01; repeat populated checkpoints later, not full duplicate run. MC-029; PW004–012, VT009, Step 9/10D.

1. Resize to representative widths 390×844, 768×1024, 1024×768, 1440×900 CSS px (actual device sizes may differ; record). Automatic uses Simple below 768 and Standard from 768; verify phone Standard navigation strip, medium iconbar 60px and desktop sidebar 300px. Manually select Simple at desktop and Standard at phone through Settings; refresh and verify persistence, restore Automatic. Simple Home cards and shared dashboard; Standard direct Gardens/Journal/Gallery/Plants navigation, Templates contextual Gardens action. Placeholders remain placeholders.
2. Use logo Home, More, Add New, Search controls at desktop/phone, verify supported routes, no unsupported search results. Open Settings from Gardens and Notes, Close returns respective workspace; from Settings Manage Locations then Back returns Settings with origin preserved; direct /settings?ref=invalid returns Home on Close. Check direct /locations?ref=gardens returns Gardens. Navigate using Back/Forward.
3. Open Standard navigation Drawer at phone and medium; Tab/Shift+Tab, Escape, backdrop, close controls, focus returns to visible trigger. Open then resize across breakpoint; no stuck overlay or background scroll lock; correct visible focus fallback. Test other AppDrawer placements through existing consumers or existing dev test surface if available (record which; do not invent production route). If unavailable, record not exercised and review accepted component coverage. Check PageHeader layout and short-height scrolling without reopening deferred forced-Standard issue unless blocker.
4. Direct /gardens/new?type=wizard routes to Wizard; /gardens/new?type=invalid displays chooser/error recovery; /gardens/not-a-valid-id displays not found. No phantom draft from untouched navigation. Restore Automatic.

Checkpoint CP-02 unchanged CP-01; preferences only.

### 9-03 — First Location setup and validation

Start CP-02. MC-015–016, PW030–035.
1. Rename protected Default to Home (LOC-01), zone 8a via Locations. Try empty/three spaces name; invalid 14a if field permits; uppercase 8A normalization if native input permits; correct. Verify one Location, protected identity unchanged, cannot delete.
2. Defer LOC-02/03 until after first Wizard default-only check in 9-05. Temporary LOC-T01 later. Check Locations return links from Hub and Settings.
Checkpoint CP-03: still 1 Location, 8 Types; no Garden.

### 9-04 — Quick Start, initial records and embedded Notes

Start CP-03. G IDs in exact order: PF-001, OR-001, SS-013, RB-036, RB-016, RB-023. MC-002–014, MC-020–021, PW013–029, PW036–039, VT004–005.

1. PF-001 name-only Apple Trees, Active, defaults; save, verify dates/subtitle/description blank, In-Ground and Home, Current single. Edit to exact G values, add tree/Forest identity via supported saved editor, reload. No associated records.
2. OR-001: enter exact Quick Start identity, toggle Icon/Ring Color independently, leave after saved draft status; record URL, reload/resume; confirm same values and no duplicate. Finalize, saved Edit remaining G fields and embedded Notes. Test long title/subtitle from G, restore; test saved identity cancel, independent reset, reload and restore exact icon/color. Creation accordion preference across editor visits.
3. SS-013: attempt blank/three spaces name; cannot finalize, correct to G; save Active, Edit remaining fields. RB-036: create Planned, Edit dates/types; Lock with blank Notes → Previous; Unlock → Planned; select Active/Update Status → Current, select Planned/Update Status → Planned. Restore exact G.
4. RB-016: Active Quick Start, edit G, complete without locking, verify Previous even open. Do not create associated records yet. RB-023: create Active, Edit exact fields and embedded Notes, Archive cancel then confirm (no Notes prompt); Archived read-only and Notes preserved.
5. Follow POP procedure at each relevant population. Test missing/consumed Quick Start URL using OR-001 saved draft URL; no resurrection.

Checkpoint CP-04: 6 saved (Current 3, Planned 1, Previous 2; Home Current 4), no retained drafts/Templates; 2 embedded Notes (OR-001, RB-023). Location 1.

### 9-05 — Wizard, Locations and first Templates

Start CP-04. G IDs in exact order: RB-032, RB-034, RB-037, RB-038, RB-041, PF-004, CT-001, CT-008, OR-002, GE-009, PL-002, PL-005. MC-002–023; PW024–039, VT002–006.

1. RB-032: blank/whitespace name validation; use G fields, default-only Details Location behavior, Back/Continue and browser history, ensure draft URL stable and no lost values. Finish Active. Complete without lock, verify Previous; Lock blank, Unlock, set Active and verify Current. Temporarily test 1,000-character embedded Notes input and extra character per G, save/reload, clear. Restore final.
2. Now add LOC-02 Community Garden zone 7b and LOC-03 Greenhouse blank zone. Verify selector displays all three and Home remains default. RB-034: create Active, complete open, test multiline Garden Notes in G via saved Edit, reload and clear; lock/unlock with no retained Notes, restore Completed open. RB-037: on Dates enter reversed G test values, Continue rejects, leave/reload and recover same step/values; correct and finalize Planned. RB-038: create Active, select Completed and Lock checkbox, Update Status opens Lock dialog; enter exact embedded Notes, confirm Completed locked, reload and verify read-only. Unlock/relock preserving Notes if needed, restore.
3. RB-041: deselect Types; finish Active with none. Saved Edit temporary end-only, equal, reversed dates as G; valid states persist, invalid rejected, restore. Add/remove Type then restore none. PF-004: exact multiline description with outer spaces, normalize and preserve internal lines, end blank; save. Confirm no harvest record implied.
4. CT-001: Wizard Save as Template checked; finalization dialog enter TP-001 exact name. Cancel/blank validation if supported, correct; one Garden and one Template, draft consumed. Complete then Lock with exact embedded Notes. CT-008: Wizard Number 2/Red, Active open, verify icon and saved identity behavior. OR-002: create Active, snapshot TP-002 from saved detail, complete then Lock with exact Notes. GE-009: custom Community Garden, save TP-004, complete/lock blank Notes. Attempt delete Community Garden, must fail/unavailable; references unchanged. PL-002 and PL-005: Planned, G values; PL-002 blank end; PL-005 leave/resume before finalization.
5. Verify Templates workspace and first Template chooser populated, exact snapshot config (S), no dates/identity/embedded Notes/associations inherited. POP checkpoints as counts grow; no unexpected drafts.

Checkpoint CP-05: 18 saved (7/4/7; Home Current 11), 3 Locations, 3 Templates (TP-001/002/004), 5 embedded Notes, no retained drafts.

### 9-06 — Advanced representative workflows and remaining Template sources

Start CP-05. G IDs: GE-005, GE-006, GE-007, GE-008, RB-007, PL-001, RB-026, RB-052, OR-005, GE-002, CT-014. MC-002–023; PW018–039, VT001–006.

1. GE-005 directly Archived, lock forced, read-only. GE-006 Planned, custom #527C82, leave/reload draft then resume and finalize; saved custom icon invalid name blocked, valid bi-leaf-fill normalization, save/reload then restore brightness-high-fill. Verify non-curated sunrise against installed catalog if available (not required retained value); otherwise log not exercised. GE-007 exception: Advanced create Completed open, saved Edit exact embedded Notes, Archive confirm, read-only; optionally unarchive → Completed open, notes survive, rearchive. GE-008 direct Completed open; RB-007 direct Completed locked, unlock then Lock with blank Notes; restore.
2. PL-001 Advanced reversed dates per G then correct, required name validation, Planned. RB-026 directly Completed locked; save TP-005 from detail. RB-052 Active with Save as Template, cancel/blank name then confirm TP-006; verify duplicate display names with distinct suggested names and IDs. OR-005 directly Archived, save TP-003. GE-002 Completed locked, save TP-007. CT-014 Active with blank subtitle/description/default identity, save TP-008. Locked/archived Template eligibility verified by actual UI; if unavailable, use supported unlock/unarchive then restore, record deviation.
3. At Planned count 6 and appropriate Current/Previous crossings, run POP. Compare Template snapshot values to S, particularly TP-005/006; source identity and Notes excluded. Check Cover Photo starts empty and Template snapshots exclude Media references.

Checkpoint CP-06: 29 saved (9/6/14; Home Current 15), 8 Templates TP-001–008, 6 embedded Notes, 3 Locations, no retained drafts.

### 9-07 — Template-driven Gardens and embedded Notes lifecycle

Start CP-06. Focus manual checks on distinct inheritance, entry routes, recovery, lifecycle and source-deletion behavior; complete the ten prescribed target records without repeating identical full checklists. Creation-form icon/color remain unselected when null; saved cards render default identity. G IDs: CT-007, OR-003, GE-010, PL-003, CT-009, CT-010, OR-006, GE-004, PL-004, PL-007. MC-010–023; PW030–039, VT002/006.
1. Use From Template chooser for CT-007 (TP-001, Wizard), verify snapshot initializes independent draft; exact target fields, dates/identity not copied. Leave/reload, resume same source/draft; finalize. Lock dialog type temporary text then Cancel, confirm no change; lock with G Notes, verify Active locked → Previous. Unlock preserves Notes and Active; Lock dialog prepopulated, confirm again with exact Notes. Check direct edit route read-only. 
2. OR-003 TP-002 Wizard; GE-010 TP-004 Wizard; PL-003 TP-005 Wizard; use Templates workspace direct Wizard link for at least one. Verify new fields match G, no inherited embedded Notes. CT-009/010 TP-001 Advanced; OR-006 TP-003 Advanced; GE-004 TP-007 Advanced; PL-004 TP-006 Advanced; PL-007 TP-002 Advanced. Use direct Advanced link from Templates for at least one. Correct all inherited description/name/Types where target differs. Each consumes only its draft.
3. Save disposable Template from CT-007 after embedded Notes exist, display name Temporary Template Deletion Test; apply to a temporary draft, confirm no embedded Notes in creation, optionally finalize a temporary Garden to verify blank Notes; retain a separate derived draft for source-deletion test. Delete Template cancel then confirm, verify source and derived Garden unchanged, independent established draft recoverable, old direct Template link shows unavailable; discard draft and delete any temporary Garden. No retained records added.
4. POP Planned 7 and subsequent overflow; compare CT-007/008 same name distinct detail UUID and status/lock. Source TP-001 unaffected by target edits.

Checkpoint CP-07: 39 saved (14/9/16; Home Current 23), 8 retained Templates, 7 embedded Notes, no retained drafts, Locations 3.

### 9-08 — Remaining historical and seasonal Gardens

Start CP-07. MC-002–016; PW013–023, PW036–039, FD003–006. Populate the following 86 exact G rows using the approved development-only utility through existing validated services, preserving the prescribed final states and reference order. Verify each row by readback; no claim of manual Advanced Form execution for generated rows. Perform any outstanding POP checks with staged batches/targeted samples. No save-as-Template unless prescribed earlier.

- RB (42): RB-001, RB-002, RB-003, RB-004, RB-005, RB-006, RB-008, RB-009, RB-010, RB-011, RB-012, RB-013, RB-014, RB-015, RB-017, RB-018, RB-019, RB-020, RB-021, RB-022, RB-024, RB-025, RB-027, RB-028, RB-029, RB-030, RB-031, RB-033, RB-035, RB-039, RB-040, RB-042, RB-043, RB-044, RB-045, RB-046, RB-047, RB-048, RB-049, RB-050, RB-051, RB-053.
- CT (10): CT-002, CT-003, CT-004, CT-005, CT-006, CT-011, CT-012, CT-013, CT-015, CT-016.
- SS (19): SS-001, SS-002, SS-003, SS-004, SS-005, SS-006, SS-007, SS-008, SS-009, SS-010, SS-011, SS-012, SS-014, SS-015, SS-016, SS-017, SS-018, SS-019, SS-020.
- PF (4): PF-002, PF-003, PF-005, PF-006.
- OR (8): OR-004, OR-007, OR-008, OR-009, OR-010, OR-011, OR-012, OR-013.
- GE (2): GE-001, GE-003.
- PL (1): PL-006.

After RB-001, unarchive → Completed open, rearchive; verify exact unchanged dates and fields. Inspect CT-012 icon-only, CT-011 color-only, CT-015 color-only, PF-005 same-name grape trellis, OR-007 blank description/subtitle, all palette/number examples. Verify full 125 membership and newest updated order (actual operations, not reference dates). No new data for unused features. 

Checkpoint CP-08: 125 saved (38 Current, 13 Planned, 74 Previous; Home 51/74), 39 Active (1 locked), 13 Planned open, 45 Completed (34 locked), 28 Archived locked; 7 embedded Notes; 8 Templates; 3 Locations; zero retained Garden drafts.

**November 30 execution refinement (after accepted CP-08):** Use captured current-format Playwright JSON as the development-only population baseline. Capture representative UI-authored records, inspect the current source contracts and actual record shapes, expand repetitive records against exact G/S inputs, verify IDs, values, associations, ordering and unrelated stores, then restore and inspect the result. Preserve the prior checkpoint and existing automated fixture. For named authoring profile `solacegarden`, capture with `node tests/scripts/capture-fixture.mjs sample-data.json --profile solacegarden`; after generated fixture changes, use named restore dry run followed by explicit `--force` with the profile closed. No production import, backup or schema changes. Reuse accepted manual/automated evidence where it covers the same behavior; focus remaining manual work on distinct gaps and integration, recording actual coverage and skipped repetitions separately. Generated records do not establish UI acceptance. Do not waive unresolved blockers or assume device tests passed.

### 9-09 — Retained Garden drafts, editor recovery and discard

Start CP-08; S GD-001–013, TP-008 available. MC-020–023; PW013–029, VT004–006, FD003–006.
1. Author representative GD-001, GD-003, GD-007, GD-008, GD-012 and GD-013 in ID order using S exact fields, no finalization. Capture these as the baseline; populate remaining GD records programmatically only if current draft contracts can be verified, otherwise author them in UI. Preserve existing UUIDs and actual timestamps; record actual ordering and inspect representative generated drafts after restore. Quick Start GD-003 has blank name but changed subtitle; verify Untitled Garden card. Wizard GD-004–008 retain identity/details/types/dates/options respectively; GD-007 invalid reverse dates leave without Continue; GD-008 from TP-008. For UI-authored drafts, confirm saved feedback before leaving and exact route/step on reload. Verify generated step and editor fields against the ledger; sample recovery in the previously unexercised steps where necessary. GD-009–013 Advanced; GD-012 custom Location. GD-013 use same draft UUID on Wizard and Advanced URLs only if supported; verify no stale overwrite, restore Advanced and exact S fields.
2. Reuse accepted carousel evidence; check draft-specific first and final collection behavior and other thresholds only where distinct coverage is missing; record unexercised thresholds, Drafts View All link even single, dedicated grid all drafts. Verify draft-only ribbons and latest updated order; if resuming changes timestamp, observe actual order rather than assume original sequence. Use physical touch on separate device data in 9-14.
3. Where not already covered by accepted evidence, for each editor create separate changed temporary draft named Temporary Quick Start Discard / Temporary Wizard Discard / Temporary Advanced Discard. Cancel discard once then confirm (use Hub, dedicated Drafts grid, editor respectively). Reload old URL unavailable; no resurrection or effect on retained 13. Leave untouched editor again; no phantom. Existing successful finalization already tested in 9-04–07.
Checkpoint CP-09: 125 saved, 13 Garden drafts (3/5/5), 8 Templates, no extra saved record.

### 9-10 — Missing Location fallback and temporary Garden deletion

Start CP-09. MC-013, MC-015, MC-017–023; PW030–039, VT003/006, FD011.
1. Create LOC-T01 and exact temporary source Garden from S, save TP-009. While source exists attempt Location deletion blocked. Create ordinary Advanced draft named Temporary Missing Location Draft referencing LOC-T01; leave saved. Remove temporary source Garden (cancel then confirm), delete LOC-T01. Verify TP-009 snapshot original Location unchanged and fallback shown; apply via Wizard or Advanced, verify Home selected and fallback feedback, discard. Resume ordinary missing-Location draft; cannot finalize until available Location selected (observe current feedback); choose Home, discard. Retain TP-009 only.
2. Create temporary Advanced Garden Name Temporary Association Cleanup, Home, In-Ground, Planned open, all other fields blank; saved Edit embedded Notes = Temporary embedded text. Create associated saved Note = Temporary linked Note, Task = Temporary linked Task, Wish List = Temporary linked supply (optional blanks). Establish separate new Note draft text Temporary missing Garden draft associated to same Garden. Cancel permanent Garden deletion first; all remain. Confirm deletion; Garden and embedded Notes removed, three saved independent records remain with no association. Reload old Garden URL not found. Resume Note draft, missing-Garden feedback and No Garden selection; save as independent temporary Note, then delete both temporary Notes, Task and Wish List through normal confirmation. Verify exact UUIDs and counts, no retained deletion.
Checkpoint CP-10: 125 saved, 13 Garden drafts, 9 Templates incl TP-009, 3 Locations, no saved Notes/list items/Note drafts. One expected Template missing Location warning later.

### 9-11 — Tasks and Wish List

Start CP-10. MC-013, MC-026–029; PW047–053, VT008, FD011. S exact values and ordering. Manually execute distinct workflows below, including first/5/6 checkpoints, duplicate associations, metadata/boundaries, order/focus and cancellation. Repetitive remaining entries may be populated by validated expansion of captured JSON after relevant UI checks, maintaining exact S insertion/order and association IDs; identify manually exercised versus generated records in the execution log.
1. Tasks: create TK-001 first, associate exact CT-007, complete with accordion collapsed; all-completed state and visible summary focus/expansion per current UI, reopen then restore completed. Create TK-002–006 in order, test Home at 5 and 6 (newest 5 only, includes completed). Continue TK-007–024. For each quick-add then edit association, set completion. Verify repeated Water containers distinct, association by exact Garden detail. Use temporary status distinction per ledger if labels ambiguous. Check locked Garden association independent of edit lock.
2. Wish List: create WL-001, full metadata, temporarily purchase/unpurchase for all-purchased state; restore open. WL-002–006 in order; same Home 5→6 check. Continue WL-007–024. Verify arbitrary text quantity, blank/null fields, HTTP/HTTPS examples, repeated potting soil separately associated. No external link navigation required.
3. Both kinds: blank/three spaces quick-add rejected; edit/cancel, reassign then restore; use S exact boundary strings on TK-018/WL-001, attempt extra character, restore. Invalid URL scheme/host reject or native block; valid values persist. Drag reorder first two outstanding and first two completed/purchased, verify after reload, reverse; repeat using keyboard Move Up/Down controls, restore expected S order. Toggle completion/reverse, verify other group order unchanged. Collapse each accordion independently, reload and verify preference. Create temporary duplicate Water containers and Potting soil, cancel deletion then confirm only temporary UUID gone; retained duplicates intact. Verify final newest-five Home previews unaffected by editing/reordering older items.
Checkpoint CP-11: 24 Tasks (18/6), 24 Wish List (18/6), exact S order and associations, 125 Gardens, 13 Garden drafts, 9 Templates, no Notes yet.

### 9-12 — Saved Notes and retained Note drafts

Start CP-11. MC-013, MC-022–025, MC-029; PW040–046, VT007, FD003–006. Manually exercise distinct Note creation/edit/association/filter/draft and deletion workflows below; repetitive saved Notes may be populated by validated expansion of captured JSON, preserving exact S values, ID mappings and ordering. Retained drafts and recovery checks remain targeted manual workflows. Record actual coverage separately.
1. Create NT-001–029 in increasing ID order from S, exact text and association; verify first independent and first associated group, multiple groups, multiline text and internal blank lines, duplicate Garden names by actual detail link. For temporary edit/cancel/association-only change tests use disposable Note or perform before final save of that retained Note, preserving expected order; verify saved text not overwritten by draft before explicit save. Blank Note cannot finalize; draft may persist if meaningful change. Note editor Back to Notes, context highlight/recovery.
2. GD counts unaffected. Create ND-001–004 in increasing ID order, wait draft saved and Back to Notes; new/edit and association states from S. Reopen each, verify exact text, saved subjects NT-004/020 unchanged; avoid saving retained drafts. Verify draft accordion conditional, newest updated first, contextual highlight. Create temporary new draft and save (consumed), temporary edit draft discard restores original saved text; delete disposable saved Note with established edit draft and verify both removed. No temporary records left.
3. Use exact filter table S, including case-insensitive Garden name, text, draft-only, no results and whitespace. Compare exact IDs not just counts; expand/collapse independent and Garden groups, filter auto expansion does not overwrite preference, clear restores. Reload preference; check Notes groups by name, same-name grapes separate, within group newest updated. Verify RB-016 sole Note NT-009, no Tasks/Wish List. OR-001 embedded Notes independent of NT-021–023; temporarily edit embedded Notes then restore, verify separate text unchanged; edit associated Note via draft then discard, embedded unchanged. 
Checkpoint CP-12: 29 saved Notes (8 independent,21 linked to 15 Gardens), 4 Note drafts, 24/24 lists, 125/13 Gardens/drafts, 9 Templates, 3 Locations, 8 Types. All temporary records cleaned.

### 9-13 — Populated integrated checks and final authoring state

Start CP-12. MC-001–029, POP-05/06, PW001–053, FD001–011. Verify final counts and actual populated navigation, responsive widths from 9-02, carousel repeated scroll and grid, last-card/deep-link detail, independent expansion, Home newest five previews, Templates contextual entry, all seven embedded Notes, exact associations and retained draft step values. Review visual procedure during normal navigation. Select Automatic, clear Notes filter, collapse identity palettes/list completed accordions if desired (record actual final prefs; no exact preference fixture mandate), confirm saved statuses and no temporary record. Verify no duplicate IDs, no unexpected missing fields, no new draft by untouched navigation. Compare final G/S ledger; any mismatch is corrected in the fixture or through supported UI as appropriate, and dependent checks repeated. Do not mark all record fields passed solely because counts match.
Checkpoint CP-13: 239 data records + configuration, Home 51/74, Hub 38/13/74 and Drafts13, all expected states. Intermediate captures are permitted; final capture is in 9-15.

### 9-14 — Targeted physical device and installed-PWA checks

Start: authoring profile preserved CP-13; separate isolated browser/device origin, never use its data for fixture. MC-029; PW004–012, PW018–029, PW040–053, VT015, Step 9/10D. Record actual device/browser/version/origin, installed mode vs browser. Prefer phone and tablet portrait/landscape, desktop installed production-like build; use available actual deployment or supported HTTPS/localhost origin, not plain HTTP LAN for install claims. Build/serve using repository documented commands (do not deploy without user decision). 
1. Use Automatic and manually forced Standard/Simple, native touch swipe and keyboard, dialog/drawer scrolling, focus and native date/color input. For small independent sample create seven Planned Quick Start Gardens named Device Planned 1 through Device Planned 7 (Home default, no other fields); verify swipe first→last→first, View All and grid. Create one Wizard draft named Device Draft, leave at Dates with Start 2027-03-01, no end, then reload/resume; edit using touch, confirm keyboard not disrupted by autosave. Use one independent Note = Device offline note and Task = Device offline task, check touch/keyboard, focus and persistence. These are disposable device records, not G/S.
2. For installed PWA, start online, verify successful install/standalone launch and service worker control via supported browser UI/tools. Disconnect network after app loaded, create/modify Device offline note and task (if already present, append ' — offline' / toggle complete), reload/close and reopen, confirm persisted data and routes accessible. Reconnect and confirm same records. If real new build/update available, follow existing update behavior and verify no data loss; otherwise record update not exercised and prior baseline separately. No fabricated update, new diagnostics, cloud sync or portable backup. Verify no assumption data shared across origins. 
3. Record actual pass/fail/not exercised per device; unavailable placement/device/update is coverage limitation, not assumed pass. Correct blockers before closure or explicitly defer nonblocking gap with developer approval. Return to authoring CP-13 unchanged.
Checkpoint CP-14 authoring unchanged; device evidence independent. No duplicate full authoring pass.

### 9-15 — Capture, isolated restore and closure evidence

Start CP-13/14; MC-001, FD001–011, FU-M01–04. 
1. Confirm all pending autosaves complete, leave editors, verify ledger and no temporary records. Press Enter in capture terminal after pending autosaves complete; intermediate captures do not replace final verification. Expect one origin localhost5173, zero cookies, current active pointer, 239 data records plus config, expected one warning TP-009 missing Location; unexpected warnings or fatal errors investigate before acceptance. Verify saved file tests/fixtures/sample-data.json; existing sample-garden.json unchanged. If capture fails, preserve profile and rerun after correction, don't clear data.
2. Run `node tests/scripts/restore-fixture.mjs sample-data.json` with Vite running; verify isolated context, pointer and counts. Inspect representative exact fields and associations (CT-007/008, PF-004/005, RB-016, GE-007 embedded Notes, OR-001 embedded + separate Notes, TP-009 fallback, GD-003/007/008, ND-003/004, list order and Home preview). Compare actual fixture JSON with G/S ledger for exact retained values/IDs where practical; restore utility checks structure/references/counts, not exhaustive semantic field equality. Change one disposable restored record only, close via Enter; restore again and verify original fixture and authoring profile unchanged. No portable backup claim.
3. Record run evidence and deviations in TESTING_NOTES.md after execution; review SOLACE QA export/checksums/observations, resolve blockers and focused retests, record actual device/update coverage. Prior developer baseline 727 Vitest/57 Playwright/build accepted; rerun affected tests/build if implementation changes or baseline no longer valid. Separate fixture transition approval required before changing existing automated fixture. Synchronize GitHub docs and Monday milestone only after developer acceptance. Step 9 not closed by authoring this specification.

### 6.2 Saved Garden checkpoint table

After each batch all its temporary lifecycle changes restored. Current/Planned/Previous columns are Hub membership, Home Previous equals Hub Previous. Drafts excluded.

| Scenario | New saved | Cumulative saved | Hub Current | Hub Planned | Hub Previous | Home Current |
| --- | --- | --- | --- | --- | --- | --- |
| 9-04 | 6 | 6 | 3 | 1 | 2 | 4 |
| 9-05 | 12 | 18 | 7 | 4 | 7 | 11 |
| 9-06 | 11 | 29 | 9 | 6 | 14 | 15 |
| 9-07 | 10 | 39 | 14 | 9 | 16 | 23 |
| 9-08 | 86 | 125 | 38 | 13 | 74 | 51 |

### 6.3 Traceability and execution disposition

| Scenario | Matrix / requirements | Audit coverage / manual complement |
| --- | --- | --- |
| 9-01–03 | MC-001,015–016,029; POP-00 | PW001–012, PW030–035; VT009; clean startup, navigation, native/responsive |
| 9-04–08 | MC-002–023; POP-01–06; GAP-02–07 | PW013–039; VT001–006; integrated creation, Templates, lifecycle, identities |
| 9-09–10 | MC-013,015,017–025; POP drafts; GAP-08 | PW013–039; VT003–007; recovery, deletion, fallback |
| 9-11–12 | MC-013,022–029; GAP-09 | PW040–053; VT007–009; Notes/list association, filter/order, focus |
| 9-13–14 | MC-001–029; GAP-10; Step 9/10D | PW001–053; VT009/015; visual/physical/installed-PWA |
| 9-15 | MC-001; GAP-11; FD001–011 | FU-M01–04; existing automated baseline; capture/restore isolation |

The audit IDs map to grouped evidence in TEST_COVERAGE_AUDIT.md, not newly measured coverage. Deterministic rollback/concurrency/failure injection retained in existing automated tests; no manual destructive storage simulation. VT010 obsolete-alpha compatibility review remains separate if relevant; VT013–014 instrumented coverage/file-count discrepancy not blockers. Existing forced-Standard short-height issue, UI-020, association Combobox and future features remain deferred. For each scenario mark actual results in run log, not this reusable specification. 3F static validation: all 125 G IDs allocated exactly once across 9-04–08, correct entry methods and prerequisite sources before targets; checkpoints calculated from final status allocations. No execution occurred. 



## 7. Reference dataset evolution for future feature milestones

The accepted G/S inputs and fixture supersede the intermediate content pool, planting schedule and coverage allocations. Their detailed original research remains available at the pinned pre-archive revision: [content pool](https://github.com/solacenetwork/solace-garden/blob/54bc163419db5baa0fdfd0fc7cb05676f8beac63/docs/MANUAL_TEST_DATASET.md), [planting schedule](https://github.com/solacenetwork/solace-garden/blob/54bc163419db5baa0fdfd0fc7cb05676f8beac63/docs/MASTER_PLANTING_SCHEDULE.md), [coverage matrix](https://github.com/solacenetwork/solace-garden/blob/54bc163419db5baa0fdfd0fc7cb05676f8beac63/docs/MANUAL_COVERAGE_MATRIX.md). MC/POP/GAP identifiers are historical traceability references, not new tasks or current requirements.

Use the following as scenario-planning inputs, not approved new fields or a requirement to populate all examples:

- **8H/8N:** Existing 239-record fixture provides representative current-data backup coverage, including all three Garden draft editors, new/edit Note drafts, duplicate labels, multiline text, optional blanks, and intentionally stale TP-009 Location. Extend archive validation and restoration with each new persistent feature; browser fixture tooling is not production SGA import/export.
- **8J:** Use representative images, including a potential garlic harvest photo for RB-016, plus realistic media reference/reuse/delete cases. Keep the original sparse garlic history (one associated Note, zero Tasks/Wish List) rather than inventing maintenance activity.
- **8K/8L:** Draw Journal and Calendar examples from recurring seasonal maintenance, permanent versus seasonal fencing, ripening-stage netting, seed starting, transplanting and frost protection. Include sparse/as-needed observations as well as frequent records. Recurrence is not an instruction to automatically generate events.
- **8O:** Distinguish reference species/variety, recommended propagation, maturity intervals and typical characteristics from actual observations of a particular planting. Evaluate the existing plants.json contract first; do not presume missing reference fields are available.
- **8P/8Q:** Represent direct sowing, greenhouse starts followed by hardening/potting/transplanting, repeated varieties, overlapping phases, perennials that return from dormancy, young nonfruiting figs, and ornamentals whose desired outcome is flowering. Preserve manual phase control and zero-harvest cases; do not infer actual stage/harvest from reference maturity dates. Reassess the current one-Garden-per-planting stress dataset when Plant Groups become available; stable growing spaces may contain successive/overlapping groups.
- **Reference environment:** Synthetic 2025–2026 Piedmont Triad zone 8a cultivation, carry-in/out across years, fixed April 15/October 15 frost assumptions, cool October–March and warm February–September overlap. Three 8×4 ft beds, container herbs/tomatoes, hypothetical larger in-ground plot, perennial fruit, ornamentals, greenhouse, indoor, hydroponic and mushroom examples. The historical schedule retains seed-start, bed-entry, first-harvest estimates and termination dates separately. These are synthetic QA inputs, not horticultural advice or actual measurements. Source research: [NC State Extension central NC planting calendar](https://content.ces.ncsu.edu/central-north-carolina-planting-calendar-for-annual-vegetables-fruits-and-herbs) and [Piedmont planting dates](https://growingsmallfarms.ces.ncsu.edu/growingsmallfarms-peregrineplantdates/); prior research checked November 28, not newly verified here. Consult the pinned detailed schedule when scoping future exact inputs; do not use its candidate dates to overwrite accepted G values.

Review the relevant subset when each milestone is scoped, then prescribe exact new inputs and update the fixture only after the corresponding contract exists. Do not rebuild the entire dataset or rerun unrelated device checks for every feature.

## 8J4E Cover Photo browser acceptance

- In Quick Start, Wizard, Advanced and template-based creation, open Cover Photo → Choose Photo. In Choose a cover, select an existing photo and confirm with Use photo, wait for draft save, reload and resume. Verify independent disclosure preferences, badge, draft card and saved Hub card. Compare header heights before and after selection. Check **Choose photo** and **Photo selected** when collapsed. Expand and try portrait and landscape photos. Verify the entire image appears to the right of all actions on desktop and centered below them on a phone. Check keyboard navigation and camera cancellation.
- Check Replace Photo preselects the current cover. Upload several photos, select another, then press Escape. Check focus returns to Replace Photo, the cover stays unchanged and the imports remain in Gallery. Try an unsupported file and a failed replacement. Check feedback and the prior preview. Reimport the same photo and confirm verified ID reuse. Test offline after the application is cached.
- Edit the photo and details together. Confirm Cancel leaves the saved Garden unchanged and the import available. Save a replacement, then remove and save. Verify the section illustration returns and both photos remain. Check locked and archived Gardens, deleted metadata and missing photo binaries.

## 8J2D.2.1 Garden Details

Check a landscape and a portrait photo on desktop and phone. Verify the image fits without distortion to the left of the facts on desktop and stacks above them on mobile. Compare the fallback with the Hub for absent, deleted and unavailable images. Check long names, wrapped and absent subtitles, badge centering, locked and archived records, and the absence of photo controls on Details. Verify Edit Garden changes appear after saving and Cancel preserves the previous identity.

## 8J2D.2.2 Photo selection

Check that only buttons appear, without native filename text. Use keyboard activation and verify phone stacking and desktop wrapping. On a capture-capable phone, use Take Photo twice without removing the first photo, then replace through Upload and Use photo and switch back to the camera. Check the thumbnail after each import. Cancel each method and try a broken file with a photo already selected. Confirm the prior photo remains. Remove Photo should restore Choose Photo and keyboard focus. Verify draft recovery, Edit Garden Cancel, retained library photos and disabled controls on locked Gardens.

## 8J2D.2.8 Build selection and developer tools

Allow 5–10 minutes with prepared builds. Check the running build ID after switching, accepting any pending PWA update.

1. In normal production, confirm About has no developer link or badge. Take a Garden photo and reload an unfinished edit to check draft recovery.
2. In diagnostic production, follow About → Developer Tools at phone width. Check both badges, the three tools, return links and browser or installed status. After the worker takes control, go offline and reopen the index and WebP bench.
3. Start camera recording explicitly, try capture, then stop and inspect the local report. Confirm it excludes images and user content.
4. In development, check the additional previews and archive bench appear and return to the index.

## 8J2D.2.4 Android camera diagnostics (temporary)

Use one Vivaldi tab on the Galaxy S22 with the HTTPS diagnostic build. No developer tools, cable or console are needed.

1. Open `/dev/camera` on the Garden site. Tap **Clear Log**, **Start Recording**, then **Go to Garden Hub**. Check that the recording indicator follows you.
2. Edit an unlocked test Garden with an existing photo. Change the subtitle without saving. For the native trace, block browser camera permission, tap **Take Photo** and choose **Use Device Camera** where available. Capture and accept.
3. Before navigating away, note whether the subtitle and thumbnail changed and whether an error appeared. Wait for processing to finish. Tap **Stop & View Log**. This leaves the editor, so use disposable edits. If the browser restarted, reopen the same site's `/dev/camera` and tap **Stop Recording** if needed.
4. Tap **Copy JSON** or **Download JSON**. Keep the result with your observations and browser version. If a storage warning appears, export before leaving the page. Clear the log after keeping a copy.
5. Repeat separately with camera cancellation, **Replace Photo**, and **Remove Photo** followed by **Take Photo**. Use a fresh log each time. Imported photos remain in the library even without Save Changes.

To verify persistence separately, start recording, reload, restart the browser and reopen the route. Check for different instance labels, stop recording and reload again. Confirm the log remains and recording stays off.

## 8J2D.2.6 In-app capture (Android)

Use one Vivaldi tab on the Galaxy S22 over HTTPS. No DevTools required.

1. At `/dev/camera`, clear the log, start recording and tap **Test in-app capture**. Confirm `/dev/capture` opens without a permission prompt. Tap **Open Camera**, deny access, check the explanation, then allow camera access in site settings and retry.
2. Confirm a fullscreen live preview, preferably rear-facing, without launching the Android camera app. Photograph an upright object with text. Tap **Capture Photo** and check that the tracks stop and the Android camera indicator clears after any system delay.
3. Tap **Retake**, rotate to landscape and capture again. Tap **Use Photo**. Check orientation, proportions and framing in both images. Note frame and output dimensions, byte counts and processing time before leaving. Repeat in portrait.
4. Reopen and test **Cancel**, header Close, Android Back and navigating away while live. Check camera release each time. Reopen the route and confirm no photo persists after leaving.
5. Tap **Stop & View Log**. Compare capture-live, capture-stopped (closed=true), capture-frame and capture-ready with visibility, pagehide and startup events. Report any unexpected app switch, restart, interruption or lingering camera use. Export JSON with browser version and observations, then clear the log.

## 8J2D.2.7 Production Cover Photo camera

Use the HTTPS production build on the Galaxy S22 in Vivaldi and in the installed app. Repeat on other supported phones and a desktop webcam. Record device, browser, build and mode. Use disposable Gardens and compare library counts before and after each test.

1. In Quick Start, Wizard, Advanced and template creation, change another field and open Cover Photo. Confirm permission is requested only on **Take Photo**. Allow it and verify the preferred rear camera where available. Check portrait and landscape, including rotation while live. On desktop check centering and the 800 px limit.
2. Frame text and all four corners of an object. **Capture Photo** should clear the camera indicator after any system delay and show processing followed by the full upright frame. Check proportions, reachable controls without scrolling, keyboard focus, screen reader feedback and absence of diagnostics. **Retake** and **Cancel** must leave library counts and the prior selection unchanged.
3. **Use Photo** once. Confirm one import, thumbnail and autosave. Reload and resume the draft with the other field intact. Replace directly with another capture. Check the retained first photo. Repeat offline after caching the app.
4. In Edit Garden, replace a saved image with other edits pending. Check draft recovery, **Cancel** restoring the saved Garden with imports retained, then **Save Changes** updating the Hub and detail. Confirm a duplicate file reuses its ID. Check locked and read-only Gardens cannot launch capture or change the selection.
5. Deny permission, retry after granting it, and test camera unavailable or busy. Check native capture where offered and file selection, both cancellation and success. Test a failed replacement at the photo limit. Verify errors are announced, controls recover and prior selections survive.
6. Test Cancel, Close, Back or Escape, task switching, locking, navigation and interrupted video. Include dismissal during permission and processing. Confirm no late import or lingering camera indicator and successful reopening. Use the temporary recorder and isolated prototype above to investigate restarts or hardware release delays.
