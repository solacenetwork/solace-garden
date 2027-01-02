# UI Issues

Observations / Issues / Bugs / Tweaks / Improvements to the UI for triage in milestone 8T and verification before milestone 8U is accepted. Confirmed release blockers must be resolved; optional enhancements and unconfirmed findings require disposition, not automatic implementation. UI Redesign Steps 10 and 9 are accepted and closed as of November 30, 2026; retain outstanding findings for their assigned milestones, without reopening the redesign. Historical acceptance evidence stays in TESTING_NOTES.md and MILESTONE_HISTORY.md. Suggested template:

```
UI-000 — Title
Target milestone: 00
Location: 
Observed: 
Expected: 
Related: 
Priority: 
```

## To Fix	
Confirmed issues with an agreed correction.

### UI-001 — Home logo scrolls to top

**Target milestone:** 8T  
**Location:** Home dashboard, global logo  
**Observed:** After scrolling to Tasks or other previews on `/`, activating the logo does nothing because the destination is already the current route.  
**Expected:** Intentional Home navigation, including same-route logo activation, reveals the top of Home. Preserve ordinary history restoration and keyboard accessibility.  
**Related:** UI-002; [redesign scroll/focus decision](UI_REDESIGN.md).  
**Priority:** Nonblocking

### UI-016 — Search feedback cannot be dismissed after empty submission

**Target milestone:** 8M — Initial Search  
**Location:** Header Search placeholder  
**Observed:** (a) Entering whitespace (e.g. one space) and pressing Go displays an X that clears both input and the “Search isn't available yet.” message. (b) Entering a text query and pressing Go behaves the same way. (c) Leaving the input completely empty and pressing Go displays the message but no X, leaving no apparent way to dismiss the feedback.  
**Expected:** During 8M, handle empty and whitespace-only input deliberately and ensure displayed feedback has an appropriate dismissal or reset path. Verify all three cases and keyboard interaction. No particular implementation is approved.  
**Related:** Step 10B manual acceptance, November 25, 2026; developer clarification supersedes the initial whitespace-only diagnosis.  
**Priority:** Nonblocking; explicitly deferred to 8M.


### UI-019 — Edit Garden identity action overflow on narrow screens

**Target milestone:** 8T  
**Location:** Saved Garden Edit page, Galaxy S22 portrait  
**Observed:** Choose Ring Color and Choose Icon actions extend outside their containing panel on narrow screens; reported during 10C manual acceptance.  
**Expected:** Keep both actions within the usable panel using responsive wrapping/stacking and appropriate touch targets; preserve modal behavior and keyboard focus.  
**Related:** [TESTING_NOTES.md](TESTING_NOTES.md), 10C.  
**Priority:** Nonblocking; explicitly deferred to 8T.


### UI-028 — PWA update notice obscures page controls

**Target milestone:** 8T  
**Location:** Installed PWA, Settings → Manage Backups  
**Observed:** During 8H4D.3 desktop acceptance, the bottom-right notice covered Manage Backups. Even with the window maximized, it overlapped the button’s right edge.  
**Expected:** Keep page controls accessible without maximizing the window or dismissing the notice. Try bottom-left on desktop and tablets where space permits, and bottom-center with margins on phones. Check notice width, navigation access, both interface modes and browser zoom.  
**Related:** UI-029  
**Priority:** Confirmed usability issue

### UI-033 — Left-align skipped or failed photos

**Target milestone:** 8T  
**Location:** Photo import summary drawer, **Skipped or failed photos**  
**Observed:** During INT-03, the bullets lined up but each filename and reason was centered, leaving uneven gaps after the bullets.  
**Expected:** Left-align list entries with consistent spacing after each bullet. Wrapped lines should align with the start of the filename. Keep the surrounding summary layout unchanged.  
**Priority:** Minor visual issue

### UI-034 — Make inline photo errors stand out from helper text

**Target milestone:** 8T  
**Location:** Previous Gardens → Garlic (completed, unlocked) → Edit Garden → Garden Image → Choose photo  
**Observed:** Selecting an oversized JPEG left the thumbnail unchanged. The tester retried several times before noticing “Choose a smaller photo.” Both the error and the Media Library note use `form-text`, so the error looks like routine guidance.  
**Expected:** Show a readable, high-contrast red error near the picker. Use a second cue such as semibold text or an error icon so the message stands out without relying on color alone. Preserve `role="alert"` and keep ordinary guidance visually secondary. Verify on desktop and mobile that the rejection is clear on the first attempt and a valid retry clears the error.  
**Related:** UI-025, [shared photo selection](../src/components/PhotoSelection.jsx)  
**Priority:** Confirmed usability issue

## To Investigate	
Reproducible issues where the cause or solution is unknown.

### UI-002 — Application-wide navigation scroll and focus

**Target milestone:** 8T  
**Location:** Wizard, Home and all V1 screens  
**Observed:** Vivaldi Mobile Back/Forward correctly restores Wizard step, URL and draft but scrolls to/focuses Continue at the bottom. Home same-route activation is another confirmed symptom (UI-001).  
**Expected:** Audit actual scroll containers, sticky headers, history events and focus timing. Reveal active Wizard step heading/stepper after history navigation, preserve useful ordinary Back/Forward position, reveal validation fields, preserve local accordion/content position and restore dialog/drawer focus without unnecessary scroll. No blanket scroll-to-top on every render or route change. Respect deep links, drafts, keyboard access and reduced motion; verify desktop, mobile including Vivaldi, PWA and both modes. Document shared convention and focused regression coverage.  
**Additional Step 9 observation (November 29, 2026):** Returning from a Planned Garden detail via All Gardens requires scrolling back to the Planned section each time. Consider section anchors as proposed by the developer, or context-aware restoration of section/scroll position and relevant expanded/carousel state; coordinate with the shared navigation audit rather than approving a particular implementation. SOLACE QA report 959c4e26-71a6-46cb-9cc8-40467eec2ba9.  
**Related:** UI-001; [UI_REDESIGN.md](UI_REDESIGN.md), former item 18.  
**Priority:** Nonblocking


### UI-003 — Responsive drawer lateral whitespace

**Target milestone:** 8T  
**Location:** Standard Mode responsive navigation drawer  
**Observed:** A narrow blank lateral strip was reported in screenshot 1.extra-space-side-drawer.png. Step 10B inspection reported zero Bootstrap inset and intentional safe-area padding; no safe correction identified.  
**Expected:** Reproduce device/viewport case and inspect actual drawer layout; correct only unintended whitespace, preserving safe areas and global scrollbar stability. Avoid arbitrary offsets.  
**Related:** [10B implementation](https://github.com/solacenetwork/solace-garden/commit/d308030cbcb9e812d89f92c23088a5456a59f877); redesign item 24.  
**Priority:** Nonblocking


### UI-004 — Brief loading flash on creation-form switches

**Target milestone:** 8T  
**Location:** Quick Start, Wizard, Advanced  
**Observed:** A brief loading screen appears on switching creation modes. 10A.1 inspection found fresh/persisted draft route transitions legitimately fetch draft/reference data.  
**Expected:** Review perceived transition quality if still noticeable in final V1; preserve genuine loading/error states and draft recovery, no artificial delays or hiding errors.  
**Related:** [10A.1](https://github.com/solacenetwork/solace-garden/commit/344f0065a31c5497c3704f72f86f0035961b0118).  
**Priority:** Nonblocking



### UI-024 — Garden date input year boundaries

**Target milestone:** 8T  
**Location:** Guided Wizard Dates; review Advanced Form and saved Edit Garden too.  
**Observed:** SOLACE QA screenshot on November 29, 2026 shows native End Date input accepting year 25222. Successful finalization with this value was not reported. Shared Garden validation requires four-digit YYYY-MM-DD; Wizard uses that validation, but its native date inputs have no max attribute.  
**Expected:** Verify rejection before finalization and consistent visible feedback across editors. Evaluate native date constraints (candidate max 9999-12-31) and browser behavior; do not assume max prevents typing extra digits. Preserve optional dates, valid draft recovery and existing date-order validation. No implementation approved.  
**Related:** SOLACE QA report 13832071-f1ed-4e76-ae91-547bd0e92e3a; [Garden validation](../src/storage/gardenValidation.js); [Wizard fields](../src/pages/Gardens/gardenWizardSteps.jsx).  
**Priority:** Nonblocking input UX investigation unless invalid dates can be finalized.

## Unconfirmed	
Intermittent observations that haven't been reliably reproduced.

### UI-006 — Unmapped Wizard validation feedback

**Target milestone:** 8T  
**Location:** Garden Wizard finalization  
**Observed:** Static review noted an unexpected unmapped error field might leave a pending feedback request; no reproduced defect reported.  
**Expected:** Verify fallback feedback and focus handling; correct only if necessary, preserving draft integrity.  
**Related:** [TESTING_NOTES.md](TESTING_NOTES.md), 8B3.  
**Priority:** Nonblocking


### UI-007 — Retry busy-state edge case

**Target milestone:** 8T  
**Location:** Geographic Locations / secondary pages  
**Observed:** 8B7 review noted a Retry control busy-state edge case; no reproduced failure recorded.  
**Expected:** Reproduce and verify Retry remains appropriately guarded and accessible.  
**Related:** [TESTING_NOTES.md](TESTING_NOTES.md), 8B7.  
**Priority:** Nonblocking


### UI-008 — More-menu route-transition focus

**Target milestone:** 8T  
**Location:** Global More menu  
**Observed:** 8B7 review noted potential route-transition focus issue; not reproduced.  
**Expected:** Investigate if reproduced, coordinate with UI-002.  
**Related:** [TESTING_NOTES.md](TESTING_NOTES.md), 8B7.  
**Priority:** Nonblocking


### UI-009 — Rapid leave-and-return during list write

**Target milestone:** 8T  
**Location:** Tasks and Wish List  
**Observed:** Static review suggested a rapid leave-and-return during a pending write might temporarily display stale data; not reproduced.  
**Expected:** Verify if reproduced; preserve authoritative list state, operation guards and persistence.  
**Related:** [TESTING_NOTES.md](TESTING_NOTES.md), 8B6.  
**Priority:** Nonblocking


### UI-010 — Template fallback semantics and duplicate-name links

**Target milestone:** 8T  
**Location:** Templates  
**Observed:** 8B4 review suggested moving fallback explanation inside associated definition-list dd and explicitly verifying independent creation URLs for duplicate names; no reproduced functional defect recorded.  
**Expected:** Review semantic association and verify UUID-based destinations remain independent.  
**Related:** [TESTING_NOTES.md](TESTING_NOTES.md), 8B4.  
**Priority:** Nonblocking

## Enhancements	
Optional UI-specific improvements to otherwise functional UI. Non-UI stuff belongs in PARKING_LOT.md instead.

### UI-011 — Final palette and typography trials

**Target milestone:** 8T  
**Location:** Application-wide visual design  
**Observed:** Original Garden and Natural Earth candidates and custom-font research remain deferred; Step 10 uses Bootstrap baseline typography and practical semantic states.  
**Expected:** Compare candidates against implemented UI in temporary development-only previews, including contrast, outdoor legibility, responsive layouts and interactive states. Self-host approved licensed fonts if selected; no production CDN dependency. V1 light-only; no theme switcher.  
**Related:** [UI_CONVENTIONS.md](UI_CONVENTIONS.md), theme and typography research.  
**Priority:** Nonblocking


### UI-012 — CSS organization and theme readiness

**Target milestone:** 8T  
**Location:** Shared and page stylesheets  
**Observed:** Earlier audit found parallel Garden/Bootstrap tokens and inconsistent states; Step 10D may resolve some findings.  
**Expected:** Re-audit final V1 after Step 10D and remaining features; consolidate only justified semantic tokens and CSS organization. Preserve intentional identity colors and Welcome overlays; no theme engine or selectable themes in V1.  
**Related:** [UI_CONVENTIONS.md](UI_CONVENTIONS.md), Theme Architecture.  
**Priority:** Nonblocking


### UI-013 — Draft versus saved Garden visual treatment

**Target milestone:** 8T  
**Location:** Garden cards and editors  
**Observed:** Warm earth tones for drafts and green for saved editing were proposed; no palette approved.  
**Expected:** Evaluate subtle visual distinction with explicit labels, never color alone, subject to final palette review and any treatment already implemented in Step 10D.  
**Related:** UI-011; [UI_REDESIGN.md](UI_REDESIGN.md), item 10.  
**Priority:** Nonblocking


### UI-014 — Navigation on short landscape viewports

**Target milestone:** 8T review candidate only; implementation unassigned  
**Location:** Manually selected Standard Mode on landscape phones  
**Observed:** Drawer header/footer leave room for only one or two destinations. Automatic/Simple Mode already offers an alternative.  
**Expected:** Optional review of height-sensitive fullscreen dialog, possibly multi-column with single close control. Preserve existing navigation and focus semantics; no threshold or implementation approved. Explicitly not a V1 blocker; may remain deferred beyond 8U.  
**Related:** [PARKING_LOT.md](PARKING_LOT.md), former short-landscape entry; https://getbootstrap.com/docs/6.0/components/dialog/#fullscreen-dialog  
**Priority:** Optional; not a release blocker

### UI-017 — Custom icon selection consistency

**Target milestone:** 8T  
**Location:** Shared Visual Identity section in Garden creation and Edit Garden<br>
**Observed:** Edit Garden accepts custom Bootstrap icon names. Quick Start, Guided Wizard and Advanced Form offer curated icons only.<br>
**Expected:** Evaluate consistent custom icon selection across identity surfaces, preserving validation and draft persistence; implementation not yet approved.  
**Related:** [TESTING_NOTES.md](TESTING_NOTES.md), 10C.  
**Priority:** Nonblocking enhancement

### UI-018 — Advanced creation breadcrumb wrapping

**Target milestone:** 8T  
**Location:** Advanced Garden creation, narrow mobile portrait  
**Observed:** Breadcrumb wraps onto a second line. Navigation remains functional.  
**Expected:** Review compact breadcrumb presentation without clipping or removing navigation semantics. Wrapping is acceptable if needed for accessibility.  
**Related:** [TESTING_NOTES.md](TESTING_NOTES.md), 10C.  
**Priority:** Nonblocking enhancement

### UI-020 — PageHeader action grouping and responsive layout

**Target milestone:** 8T  
**Location:** Shared PageHeader; observed on Gardens Hub desktop during 10D review  
**Observed:** Locations, Templates and Create Garden stack vertically at the right of the heading despite ample apparent horizontal space. The action cluster increases header height and pushes content down. The developer accepted the new button/form visual treatment; action grouping is a nonblocking refinement.  
**Expected:** Reassess shared PageHeader action allocation, grouping and responsive wrapping across workspaces before final polish. Prefer compact, coherent grouping where space permits, with intentional stacking on narrow screens. Preserve primary/secondary hierarchy, long-title wrapping, the shared alignment anchor, accessible focus/order and touch targets; do not force a single row or assume a specific CSS fix before inspection.  
**Related:** [UI_REDESIGN.md](UI_REDESIGN.md), 10A/10A.1 and 10D; developer desktop screenshot November 26, 2026.  
**Priority:** Nonblocking enhancement; no implementation approved in 10D or Step 9.

### UI-021 — Home dashboard Garden identity badges

**Target milestone:** 8T review, or an earlier approved Home dashboard revision  
**Location:** Home dashboard, Current and Previous Garden cards (Simple and Standard modes)  
**Observed:** During Step 9 scenario 9-04C on November 28, 2026, the developer confirmed that all Home Garden cards display the same tree illustration while Garden Hub cards display their individual identity badges. Source review confirms [GardenPreviewCard.jsx](../src/pages/Home/GardenPreviewCard.jsx) renders a hardcoded `bi-tree` visual and does not render the shared identity badge. [HomeDashboard.jsx](../src/pages/Home/HomeDashboard.jsx) already uses the shared CardCarousel for both Garden collections; carousel adoption is not missing. Garden identity persists correctly and is displayed on the Hub/detail surfaces.  
**Expected:** When revisiting the Home dashboard, incorporate the existing [GardenIdentityBadge](../src/components/GardenIdentity.jsx) for saved icon and ring color, including neutral defaults, consistent with the Garden Hub conventions. Retain appropriate illustration/preview treatment, responsive card layout, accessible names, UUID links, lifecycle grouping and existing carousel behavior. Consider shared presentation where useful without imposing an identical card layout or duplicating badge logic. No persisted-field, schema or data migration changes required. The dashboard may evolve as features are added; address this during an appropriate approved dashboard revision, otherwise review at 8T.  
**Related:** [UI_REDESIGN.md](UI_REDESIGN.md), Steps 5, 6.5 and 10C; [MANUAL_ACCEPTANCE.md](MANUAL_ACCEPTANCE.md), 9-04C.  
**Priority:** Nonblocking enhancement; does not invalidate 9-04C or block Step 9. No implementation authorized now.

### UI-022 — Should locking a Planned or Active Garden move it to Previous?

**Target milestone:** Future lifecycle/UX discussion; review candidate for 8T (no implementation assigned)  
**Location:** Garden lifecycle controls, Gardens Hub and Home dashboard  
**Observed:** During Step 9 scenario 9-04D on November 28, 2026, locking a Planned Garden correctly moved it to Previous Gardens under the current contract; unlocking restored it to Planned. The developer questioned whether this is still logically appropriate now that the original Close/Close Garden terminology has been replaced with Lock/Lock Garden. Source review confirms [Garden Hub grouping](../src/pages/Gardens/viewModel.js) and [Home dashboard grouping](../src/pages/Home/dashboardData.js) classify any locked Garden as Previous, regardless of lifecycle status. The same semantic question extends to Active Gardens.  
**Open question:** Does Lock represent the end of a cultivation activity (as Close originally suggested), protection against editing independently of lifecycle status, or another intent? Does a Planned Garden belong under Previous merely because its configuration is locked? Discuss user expectations, collection labels/membership, and the relationship between status and lock before choosing a resolution. Consider both Hub and Home, lifecycle controls, related workflows, and implications for requirements, tests and dataset checkpoints. No new status, grouping rule, field rename, or data migration is proposed or approved here.  
**Related:** [MANUAL_ACCEPTANCE.md](MANUAL_ACCEPTANCE.md), 9-04D; [MANUAL_COVERAGE_MATRIX.md](MANUAL_COVERAGE_MATRIX.md), lifecycle/grouping; [UI_REDESIGN.md](UI_REDESIGN.md), 10C Lock/Unlock terminology.  
**Priority:** Nonblocking open design question, not a confirmed functional defect. Existing behavior remains authoritative for Step 9; 9-04D passed.

### UI-025 — Standardize application-wide alerts and feedback

**Target milestones:** 8H4C.1–8H4C.2 and 8T, with final verification in 8U  
**Location:** Templates (`/templates`); application-wide feedback audit.  
**Observed:** SOLACE QA report submitted November 29, 2026 documents the successful deletion of Temporary Template Deletion Test. The screenshot shows a white, green-bordered feedback container immediately above the first Template card, reading “Template ‘Temporary Template Deletion Test’ was permanently deleted. Existing Gardens were not changed.” There is no visible dismissal control or status icon, and the presentation does not resemble the standard Bootstrap alert treatment. Deletion itself succeeded; no data loss or functional failure reported.  
**Expected:** Review application-wide feedback presentation and establish consistent Bootstrap 6 alert conventions for placement, spacing, size, semantic colors, icons, wording and dismissal. Apply the [shared alert conventions](UI_CONVENTIONS.md#shared-alerts-and-flash-messages) where appropriate. Distinguish successful operations from warnings and errors, preserve meaningful inline validation and recovery messages, provide accessible announcements and keyboard-operable dismissal where appropriate, and avoid dismissing critical information prematurely.  
**Related:** SOLACE QA report f77b195e-f63b-4414-9c4f-a58c28ffca34, export `qa-reports-2026-11-29-002.zip` (one report, one screenshot; both manifest SHA-256 checks verified); SOLACE Garden 0.0.3-alpha, desktop Linux Chromium 159.0.8154.6, Standard Mode, reported viewport 1908 × 922. [UI_CONVENTIONS.md](UI_CONVENTIONS.md); [Templates page](../src/pages/Templates/index.jsx).  
**Priority:** Partially implemented, audit open. The developer accepted 8H4C.1 shared Preact Alert and destination-specific flash delivery after passing Vitest and Playwright suites. 8H4C.2 integrated restoration feedback in Backup & Restore and Settings. Keep the Templates example and application-wide audit and adoption in 8T. Verify offline delivery in 8U. Does not invalidate the accepted Template deletion workflow or block Step 9.

### UI-026 — Ambiguous Garden association options

**Target milestone:** Unassigned; future usability review (candidate for 8T, not a committed implementation).  
**Location:** Shared GardenAssociationSelector in Notes, Tasks and Wish List.  
**Observed:** During 9-11, the populated native select made duplicate-name Gardens with identical status and Location difficult or impossible to distinguish visually. The prescribed fixture associations were therefore assigned by UUID during development-only fixture population rather than claiming successful manual selection of each target.  
**Expected:** Distinguishable human-readable labels, including subtitle where present; preserve stable UUID values and optional No Garden selection. Evaluate a searchable rich selector separately rather than changing storage or introducing a dependency during unrelated feature work.  
**Related:** [PARKING_LOT.md](PARKING_LOT.md), searchable Garden association selector prototype; [TESTING_NOTES.md](TESTING_NOTES.md), CP-11.  
**Priority:** Nonblocking usability observation; no wrong-association defect demonstrated.

### UI-029 — Evaluate a narrower desktop sidebar

**Target milestone:** 8T  
**Location:** Desktop Standard Mode  
**Observed:** The 300px sidebar leaves unused space beside navigation labels.  
**Expected:** Compare 225px, 240px and 250px, starting at 240px. Choose a width after checking workspace gains, nested navigation, longer labels, zoom and update notice placement. Preserve collapsed tablet navigation and Simple Mode.  
**Related:** UI-028  
**Priority:** Optional enhancement

### UI-030 — Unchecked checkbox appears solid green

**Target milestone:** 8T  
**Location:** Recovery screen → Confirm Factory Reset  
**Observed:** The unchecked acknowledgment checkbox appears solid green, which can make it look selected.  
**Expected:** Make the checked and unchecked states easy to distinguish. Consider an empty outline for the unchecked state.  
**Related:** 8H5D manual acceptance, ER-06 (acknowledgment behavior passed)  
**Priority:** Optional visual refinement

### UI-031 — Clarify photo import summary actions

**Target milestone:** 8T  
**Location:** Photo import details drawer after an import ends  
**Observed:** “Close” and “Dismiss” sound interchangeable, but only “Dismiss” clears the summary.  
**Expected:** Remove the footer “Close” button. Keep the upper-right X to close the drawer and retain the summary. Rename “Dismiss” to “Clear Summary” as the sole footer action. It clears the summary and closes the drawer without affecting imported photos.  
**Scope update from GA-02:** The shared Add to Gardens report has the same Close/Dismiss ambiguity. Review both reports together. See UI-041 for sidebar discoverability.  
**Related:** GARDEN-V1-8J3A.1 mobile acceptance  
**Priority:** Nonblocking enhancement.

### UI-032 — Clarify why the Gallery year can differ from the file date

**Target milestone:** 8T  
**Location:** Gallery year headings and single-photo Details  
**Observed:** Details can show the file modification date as **Photo date (file)**. When no capture date or manual correction is available, Gallery uses the local import date for Photo date sorting and year grouping. A file modified in 2021 and imported in 2026 can therefore appear under 2026 while Details shows 2021.  
**Expected:** Distinguish the file modification date from the date used to sort and group the photo. Make it clear when Gallery uses the import date as a fallback.  
**Proposed help:** Place a question-mark button (`bi-question-circle`) beside the Gallery sort and year controls. Give it the accessible name “How are photos organized?” and open a Bootstrap popover on click, tap or keyboard activation.

> **How are photos organized?**
>
> **Photo date** uses the date the photo was taken. If that date is unknown, Garden uses the import date.
>
> **Import date** uses the date the photo was added to Garden.
>
> The year filter follows your selected date option.

**Related:** GARDEN-V1-8J3C and the [Parking Lot proposal for contextual Wizard field help and external FAQ links](PARKING_LOT.md#future-wizard-ux-and-diagnostics-refinements-post-v1-candidates).  
**Priority:** Nonblocking enhancement.

### UI-035 — Gardens Hub carousel navigation and text selection

**Target milestone:** 8T  
**Priority:** Nonblocking usability review.

**Observed in desktop Vivaldi, December 31, 2026.** Advancing one card at a time encourages repeated clicks on long rows. With 39 cards and six visible, reaching the end takes 33 clicks. Rapidly clicking the Draft Gardens right arrow through the end intermittently selected the **Current Gardens** heading as the arrow became disabled. The screenshot shows text selection. A keyboard focus change and the cause remain unconfirmed.

**Keyboard navigation (separate observation).** Click the Draft Gardens right arrow once, then use ArrowRight to reach the end. Use ArrowLeft to move back several cards and ArrowRight to advance again. In `carousel-nav.webm` (about 7.7–8.9 seconds), the left button retains its focus ring while the carousel advances toward the last card. The ring can read as a direction cue.

**Touch navigation decision for 8T.** Use [Swiper Free Mode](https://swiperjs.com/swiper-api#free-mode) for momentum scrolling. Avoid custom gesture physics. On phones and tablets, verify that slow drags allow precise positioning and fast flicks coast across several cards. A touch during motion should stop the strip without opening a card. A subsequent tap should open it. Preserve vertical page scrolling, viewport-aware thumbnail loading, arrow-button paging and keyboard access. Test announcements with NVDA on Windows 11.

**Preferred keyboard flow for 8T review.** Tab into the carousel without first clicking an arrow. Show focus on the active card. Left and Right Arrow move focus one card at a time, scrolling the focused card into view. Enter on the card opens that Garden or resumes that draft. Keep secondary actions such as **Discard** separately reachable by keyboard and allow Tab and Shift+Tab to leave the carousel without traversing every card. Evaluate paging with the arrow buttons separately from keyboard movement between cards.

**8T screen reader acceptance.** Verify with a screen reader that entering the carousel identifies the section and moving between cards conveys each card’s name, purpose and position in the collection (for example, “Tomato, 2 of 39”). When paging leaves focus on a control, check that users hear the new visible range (for example, “Current Gardens, items 7 through 12 of 39”). Verify that controls communicate their purpose and unavailable state at either end. Prefer native focus announcements. Use a polite ARIA live region for changes that would otherwise go unannounced. Check rapid navigation for duplicate or stale announcements.

During 8T, check focus at both ends and after reversing direction. Verify which button Enter or Space activates. Preserve visible, predictable keyboard focus and evaluate separate feedback for movement if needed.

**Review proposal.** Try moving both arrows by the number of fully visible cards at the current desktop or tablet width. Stop at the last full view without leaving empty space. The 39-card example would take six clicks. Preserve touch swiping, keyboard access and **View All**. Check that the controls clearly belong to their own row.

**Verify.** Compare slow and rapid clicks at the end of the row. Check selection and keyboard focus separately. Keep intentional text selection available.

See the [8T design review](UI_CONVENTIONS.md#independent-design-review-8t-candidate).

---

### UI-036 — Simplify the Media Library picker Upload tab on phones

**Target milestone:** 8T  
**Priority:** Nonblocking enhancement.

**Observed during MU-02 in Chrome on Android 16.** The large dashed drop zone and “Drop photos here” heading take up much of the phone screen. The two actions a gardener needs are **Choose Photos** and **Take Photo**.

**Proposed change.** On phones, replace the drop zone with a compact **Add photos** section. Remove the dashed border, drop icon and extra spacing. Keep both actions prominent where camera capture is supported. Preserve the supported formats, duplicate handling and cancellation guidance. Retain desktop drag-and-drop.

**Verify.** On a phone, check that file selection and camera capture remain easy to reach and that import feedback fits without horizontal scrolling. Confirm desktop drag-and-drop still works.

---

### UI-037 — Check Garden eligibility early and preserve photo selections on save failure

**Target milestone:** 8T  
**Priority:** Nonblocking usability improvement.

**Observed during 8J4D.1 code review.** Garden Details closes the picker before saving associations. If saving fails, the gardener must repeat the selection.

**Proposed change.** Before opening Add Photos, check for known blockers and explain any that prevent adding photos. Preserve existing locked and archived restrictions. Revalidate when saving. If the save fails, keep the pending selection available, explain what went wrong and let the gardener retry, adjust the selection or cancel.

**Verify.** A known blocker prevents wasted selection work. Simulate a failed save after selecting photos across years, then retry without reselecting. Confirm each association is saved once and the cover stays unchanged.

---

### UI-038 — Explain bulk import problems before importing photos

**Target milestone:** 8T  
**Priority:** Nonblocking usability improvement.  
**Related:** [UI-037](#ui-037--check-garden-eligibility-early-and-preserve-photo-selections-on-save-failure)

**Observed on Android.** Only six of 100 selected files imported. The cause was unclear. Gardeners need to know which files were affected, why and what they can do next.

**Proposed change.** In Gallery and the Media Library picker, check for detectable problems before processing a batch. Proceed automatically when all files pass. Otherwise pause before importing anything and show the total selected, the eligible count and the counts by reason. Expandable details should list affected filenames, known formats and practical next steps. Distinguish unsupported formats from unreadable files. Avoid guessing at permission or storage problems.

Offer **Import 94 photos** (using the actual eligible count) with a clear explanation that the listed files will be skipped, **Choose different files** and **Cancel**. Preserve eligible selections where possible. If none qualify, disable import and explain how to choose supported files.

**Verify.** Test valid, mixed and entirely ineligible batches. Include an S22 Motion Photo, HEIC and MP4 examples and an unreadable file. Base eligibility on the actual file. Confirm cancellation before import writes nothing. Keep progress and final results visible, distinguishing files skipped up front from later read, decode or save failures. Preserve successful imports and allow retry of failed files where browser access permits.

---

### UI-039 — Revisit explicit scrolling interaction coverage

**Target milestone:** 8T  
**Priority:** Nonblocking test coverage review.

[Commit a84d1f5](https://github.com/solacenetwork/solace-garden/commit/a84d1f5378bae119cd5c0aaa7a661fb7c29761b4) switched the viewport tests to programmatic scrolling. They still check visibility and hit testing, but can pass even if the page blocks mouse-wheel input.

**Verify.** Keep the existing layout checks. Review separate coverage for reaching and using bottom controls with the mouse wheel in Simple and Standard layouts on a short desktop viewport. Check keyboard and touch scrolling during accessibility and mobile review.

---

### UI-040 — Review “Clear Garden filter” wording in Gallery

**Target milestone:** 8T  
**Priority:** Nonblocking copy review.

**Observed during GV-03.** The link works as expected. “Garden” can mean the app, a garden in general or the specific Garden being viewed. “Clear Garden filter” leaves readers asking which Garden it refers to. Review whether the link clearly communicates that it shows the full photo library.

**Candidate labels.** “Clear local filter” and “View entire Gallery”. Final wording TBD.

---

### UI-041 — Make completion reports easier to notice

**Target milestone:** 8T  
**Priority:** Nonblocking usability review.

**Observed during GA-02.** After Add to Gardens closed, the tester missed the desktop sidebar report even while looking for confirmation. They opened Garden Details to check whether the photos had been added.

**Proposed for 8T.** When Add to Gardens succeeds, use the [shared Alert](UI_CONVENTIONS.md#shared-alerts-and-flash-messages) at the top of Gallery, above the grid. Show a green success alert with a checkmark and plain-language confirmation such as “Photos added to 2 Gardens.” Keep the detailed sidebar report available. If all links already exist, explain that no changes were needed.

**Verify.** Check that the confirmation is visible when the dialog closes, including when the gardener has scrolled down, and announced once without moving keyboard focus. Review alongside UI-025 (application-wide feedback) and UI-031 (summary actions).

---

### UI-042 — Distinguish clearing a primary map from unlinking it

**Target milestone:** 8T  
**Priority:** Nonblocking copy review.

**Observed during GM-02 Part B.** The labels “Clear Primary Map” and “Unlink Map” make it hard to predict whether the map will stay in this Garden.

- Clearing the primary designation keeps the map in this Garden.
- Unlinking removes the map from this Garden and clears its primary designation here if applicable. The map remains in the library and in any other Gardens that use it.

Review both labels together. Final wording TBD.

---

## Resolved	
Completed corrections with commit references and verification results.

### UI-027 — Garden Hub placeholder images missing offline

**Target milestone:** 8H4D.2, brought forward from 8T.
**Location:** Gardens Hub, installed production PWA, offline.  
**Observed:** During 8G-D3.3 manual acceptance on December 1, 2026, Garden cards displayed broken image placeholders while offline. Garden records, identity icons/ring colors and the application shell remained visible. All 12 offline/recovery acceptance checks passed.  
**Expected:** Built-in Garden card placeholder images remain available offline. Audit actual image URLs against generated Workbox precache entries, including built-in UI assets introduced during the redesign; verify asset paths and provide graceful missing-image fallback. Add focused regression coverage and retest offline cold start in the installed PWA. Keep PlantDB and user-uploaded media caching separate; do not indiscriminately precache all images.  
**Related:** 8G-D3-F01; developer screenshot December 1, 2026, 22:05 local time; [PWA configuration](../vite.config.js). The four Garden SVGs were missing from the precache.
**Implemented in 8H4D.2.** Workbox explicitly includes all four SVGs. Failed decorative images give way to a Bootstrap flower icon in the existing card area. Card labels, identity, lock state and controls remain independent. The Welcome carousel still uses all four older JPEGs. Production artifact verification covers both sets.

**Resolved December 16, 2026.** The developer verified offline Garden Hub illustrations and Bootstrap Icons in the installed Chrome PWA on Linux desktop, Galaxy S22 and Samsung SM-T397U. See [8H4 acceptance](TESTING_NOTES.md#8h4-developer-acceptance).

### UI-023 — Missing feedback when deleting an in-use Location

**Target milestone:** Resolved during Step 9 (November 29, 2026).  
**Location:** Geographic Locations, `/locations?ref=gardens`  
**Observed:** During 9-05K, Delete on Community Garden produced no visible response. The Location remained. The same symptom occurred when discarding Template-derived Garden drafts during 9-06H.  
**Resolution:** Playwright automatically dismissed native confirmations in the fixture-authoring context. The developer reproduced this with a harmless console confirmation returning false without a dialog. Capture utility commit [c558952](https://github.com/solacenetwork/solace-garden/commit/c5589529eea37f3bd3ab23601e132d60f1eae930) registers a context-wide dialog listener without automatically accepting or dismissing dialogs. Developer confirmed manual OK/Cancel checks passed in the existing persistent Chromium profile, and retested Location deletion: “This Location is used by a Garden and cannot be deleted until every Garden is reassigned.” Both unwanted Template-derived drafts also discarded successfully. No production code or schema changes; no application regression established.  
**Related:** SOLACE QA report 48e877db-e2de-4b49-8321-a5c72f9a7b20; 9-05K; 9-06H; [TESTING_NOTES.md](TESTING_NOTES.md).  
**Priority:** Resolved — testing-environment correction, no 8T implementation required.

### UI-015 — Long Garden card and detail titles

**Target milestone:** 10A.1 (accepted)  
**Location:** Garden filmstrips, grids, details  
**Observed:** Long names distorted card heights and overlapped detail actions.  
**Expected:** Resolved: three-line card title/two-line subtitle clamp, full wrapping detail title, isolated badge typography. No stored-name limits introduced. Developer manual acceptance, Vitest 726/726, Playwright 57/57 and build passed.  
**Related:** [344f006](https://github.com/solacenetwork/solace-garden/commit/344f0065a31c5497c3704f72f86f0035961b0118); [TESTING_NOTES.md](TESTING_NOTES.md).  
**Priority:** Resolved

### UI-005 — About project website destination

**Target milestone:** Corrected during Step 10B acceptance  
**Location:** About and package author metadata  
**Observed:** The previous URL pointed to solacenetwork.com, which the developer does not own.  
**Expected:** Link to https://solace.network. The developer also owns solacenetwork.org.  
**Related:** Resolved in [a08002b](https://github.com/solacenetwork/solace-garden/commit/a08002b87f42d71701127eb28d13518215f2e08e); About link, author metadata and corresponding Vitest expectation corrected. Package and lockfile bumped to 0.0.3-alpha. Source changes reviewed; developer confirmed manual About link acceptance; post-change automated results not separately reported.  
**Priority:** Resolved; manual verification passed.
