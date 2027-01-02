# SOLACE Garden — Testing Notes

**Status:** Step 9 and UI Redesign accepted November 30, 2026; V1-8G accepted December 1, 2026.  
**Current evidence:** 902 Vitest across 83 files (Codex D2), production build passed; last developer-confirmed Playwright baseline 57/57 at D1. Final D2 Playwright rerun not separately reported. Production manual acceptance passed with manual hosting deployment workaround.

**Historical checkpoints:** The previous detailed opening progress log is preserved in [the pre-consolidation revision](https://github.com/solacenetwork/solace-garden/blob/54bc163419db5baa0fdfd0fc7cb05676f8beac63/docs/TESTING_NOTES.md). Earlier partial and intermittent runs remain historical evidence, not current pending gates.

**Quick command reference:** [tests/README.md](../tests/README.md).  
**Related docs:** [UI_CONVENTIONS.md](UI_CONVENTIONS.md), [UI_ISSUES.md](UI_ISSUES.md), [ROADMAP.md](ROADMAP.md).

**January 1, 2027.** See [8J4 acceptance through Cover Photo](#8j4-acceptance-through-cover-photo) for the latest media checks.

## 1. Purpose

The developer runs routine Playwright checks locally by default to conserve Codex usage. Codex or Copilot may run Playwright when needed to repair tests or investigate defects. Start with affected specs and run the full suite when justified.

The suite is a development tool, not a replacement for manual UI acceptance. A green run establishes only the behavior and environments actually tested.

### Playwright interaction coverage

Functional tests should follow ordinary user workflows. Click buttons and links, type into fields and scroll as needed. Use touch interactions for mobile workflows. Keep keyboard checks when the feature depends on them, such as shortcuts. A functional test does not need to repeat every step by keyboard or wait for an accessibility run.

**8T plan.** Add a separately runnable Playwright accessibility group. Start with keyboard-only navigation, tab order, visible focus, dialog focus containment and restoration, accessible names, roles and states. Include the Cover Photo flow from opening the picker with Enter through returning focus after cancellation. Check live region updates in automation and verify what users actually hear with NVDA and Android TalkBack. Evaluate axe-core for automated scans.

Keep the groups independently selectable for local runs and future GitHub Actions. Preserve existing keyboard regression coverage when reorganizing tests.

## 2. Accepted baseline — November 16, 2026

The developer ran `npm run test:e2e` on `oakisland`: **57 passed (49.6s)**.

| Group | Spec | Cases | Assertions covered |
| --- | --- | ---: | --- |
| Smoke | `tests/e2e/smoke/populated-fixture.spec.mjs` | 1 | Garden initializes with restored IndexedDB fixture; expected stores contain records |
| Smoke | `tests/e2e/smoke/populated-navigation.spec.mjs` | 4 | Populated Gardens, Tasks, Wish List, and saved Notes routes display content |
| Layout | `tests/e2e/layout/viewport-scrolling.spec.mjs` | 40 | Last Garden/List/Note-list control reachable via wheel scroll across four routes, five viewports, both modes |
| Notes | `tests/e2e/notes/editor-accessibility.spec.mjs` | 8 | Existing nonempty Note draft: Save reachable via incremental wheel scrolling; native Tab order/focus visibility and enabled Save button, two viewports in both modes |
| Lists | `tests/e2e/lists/delete.spec.mjs` | 4 | Task and Wish List deletion: confirm, cancel, and persisted result after reload |
| **Total** | | **57** | All passed on the desktop test machine |

These are **real reported acceptance results**, not claims that the tests ran here or on the affected laptop.

### Later suite consolidation and November 21 full run

After the November 16 baseline, redundant viewport/Note-editor permutations were reduced and Garden Identity cases were added; the earlier `tests/README.md` records a **21-test snapshot** at that stage. That number is also historical, not a verified total after the latest changes. The currently tracked specs additionally include `tests/e2e/gardens/gardens-hub.spec.mjs`, `garden-identity.spec.mjs`, and the November 21 `quick-start.spec.mjs`.

**November 21 Copilot browser-test work:** [Commit `16d1080`](https://github.com/solacenetwork/solace-garden/commit/16d1080a10700a4d8dcd2d6a8a55ead78fe4fda9) updated the Gardens smoke assertions for current lifecycle headings/navigation and the Gardens Hub expanded-collection expectation, and added an isolated Quick Start workflow covering chooser → form → create → detail → reload → Gardens listing. No application or fixture changes were reported.

The previously reported Garden Hub focus-restoration failure was reproduced and fixed by synchronizing carousel lifecycle cleanup with unmount. The layout reachability test targets the last Previous Garden card when View All is correctly absent because the collection fits, and still checks View All when overflow exposes that control.

The isolated `tests/e2e/notes/notes-persistence.spec.mjs` verifies Note creation and reload/reopen, edit and reload persistence, and cancellation/confirmation of recoverable-draft discard without overwriting the saved Note.

The isolated `tests/e2e/lists/workflows.spec.mjs` verifies Task create/complete/edit persistence, Wish List optional fields/purchase/edit persistence, and moving items with accessible ordering controls. Both list tests confirm a new item appears first without changing the order that was manually established before adding it. The initial browser run exposed that list creation appended items; the repository now prepends atomically while retaining existing order.

The isolated `tests/e2e/gardens/templates.spec.mjs` verifies saving a Garden as a named Template, management-page persistence and confirmed deletion without changing its source Garden; applying and editing a saved Template to create an independent Garden that persists after reload; and applying a Template after its custom Location is deleted, including the Default Location fallback and explanation. The fallback case extends an in-memory copy of the synthetic fixture; the committed fixture is unchanged. The tests use the current Advanced creation controls and do not depend on Wizard steps.

**November 21 verification:** Garden Templates: **3 passed**; Lists group (including existing delete tests): **8 passed**; list service tests: **13 passed**; Notes persistence: **3 passed**; Notes group (including editor accessibility): **4 passed**; full Playwright suite: **39 passed**. The committed sample fixture was not modified.

The isolated `tests/e2e/gardens/lifecycle-deletion.spec.mjs` verifies Planned → Active → Completed transitions, persistence after reload, closing and reopening a Garden, archiving and unarchiving, and the absence of the Edit Garden action while locked. Its deletion workflow covers cancel and confirmation, checks that only the target Garden is removed, and verifies that associated Notes, Tasks, and Wish List items survive with cleared `gardenId` values after reload.

**November 22 verification:** Garden lifecycle/deletion: **2 passed**; full Playwright suite: **41 passed**. Tests use isolated contexts based on the synthetic fixture; the committed fixture was not modified.

The isolated `tests/e2e/navigation/shell-navigation.spec.mjs` verifies Simple Mode navigation cards at desktop and mobile widths, Standard Mode workspace and global-tool navigation, Help/About/Settings through More, browser Back/Forward, Garden and Note deep links, and interface-mode switching without losing the current route or saved Notes. Keyboard coverage exercises logo activation, Tab navigation, More-menu Enter/Space/Escape behavior, and Navigation Drawer focus and Escape dismissal at phone and medium widths.

**November 22 verification:** shell navigation: **4 passed**; complete Playwright suite: **45 passed**. Tests use isolated contexts based on the synthetic fixture; the committed fixture was not modified. The navigation cases exercise representative viewport sizes rather than every breakpoint or browser.

## 3. Running focused test groups

| Purpose | Command |
| --- | --- |
| Smoke tests | `npm run test:e2e:smoke` |
| Shell navigation and keyboard behavior | `npx playwright test tests/e2e/navigation/shell-navigation.spec.mjs` |
| Quick Start creation | `npx playwright test tests/e2e/gardens/quick-start.spec.mjs` |
| Garden Templates | `npx playwright test tests/e2e/gardens/templates.spec.mjs` |
| Garden lifecycle/deletion | `npx playwright test tests/e2e/gardens/lifecycle-deletion.spec.mjs` |
| Gardens Hub / focus regression | `npx playwright test tests/e2e/gardens/gardens-hub.spec.mjs` |
| Garden Identity | `npx playwright test tests/e2e/gardens/garden-identity.spec.mjs` |
| Scrolling/layout | `npm run test:e2e:layout` |
| Note editor | `npm run test:e2e:notes` |
| Tasks and Wish List | `npm run test:e2e:lists` |
| Task/Wish List workflows | `npx playwright test tests/e2e/lists/workflows.spec.mjs` |
| Delete regression | `npm run test:e2e:delete` |
| Entire browser suite | `npm run test:e2e` |
| HTML report | `npm run test:e2e:report` |
| Separate Vitest unit suite | `npm test` |

Playwright supports narrower filtering without extra scripts:

```bash
npx playwright test tests/e2e/lists/delete.spec.mjs --grep "/tasks"
npx playwright test tests/e2e/layout/ --grep "standard"
npx playwright test tests/e2e/layout/ --grep "1366x768"
```

**Working practice:** Run the relevant feature tests while developing, smoke checks after ordinary integration changes, and the full suite at milestone acceptance and before significant releases. Avoid paying the cost of every test after every small code change.

## 4. Suite layout

```text
tests/
├── e2e/
│   ├── smoke/
│   │   ├── populated-fixture.spec.mjs
│   │   └── populated-navigation.spec.mjs
│   ├── gardens/
│   │   ├── gardens-hub.spec.mjs
│   │   ├── garden-identity.spec.mjs
│   │   ├── lifecycle-deletion.spec.mjs
│   │   ├── quick-start.spec.mjs
│   │   └── templates.spec.mjs
│   ├── layout/
│   │   └── viewport-scrolling.spec.mjs
│   ├── notes/
│   │   ├── editor-accessibility.spec.mjs
│   │   └── notes-persistence.spec.mjs
│   ├── navigation/
│   │   └── shell-navigation.spec.mjs
│   └── lists/
│       ├── delete.spec.mjs
│       └── workflows.spec.mjs
├── fixtures/
│   ├── sample-data.json
│   └── sample-garden.json (superseded; retained temporarily for archival)
├── scripts/
│   ├── capture-fixture.mjs
│   └── restore-fixture.mjs
└── README.md
```

Organize new tests by **feature/function** rather than project milestone. Add directories when needed, not empty directories in anticipation. Prefer accessible roles/names and stable selectors. Name tests by what they verify. An element merely existing in the DOM does not establish that it can be scrolled into view, focused, activated, or persisted.

## 5. Fixture and execution conventions

- `playwright.config.mjs` uses Playwright-managed Chromium (`@playwright/test` pinned at **1.65.1**), one worker, 30-second test timeout and 90-second browser launch allowance. Vite is started or reused at `http://localhost:5173`.
- Populated tests load `tests/fixtures/sample-data.json` into **separate nonpersistent browser contexts**. Even deletion tests must never change the committed fixture or the persistent fixture-authoring browser profile.
- **Edit Garden interruption checks (8J2D.2.5).** The Garlic Garden has pending notes and Visual Identity changes in both populated fixtures. Verify recovery after navigation, reload, application restart and SGA restore. Check that only the 13 creation drafts appear in Draft Gardens. On Android, enable camera diagnostics, edit the subtitle and immediately launch each native picker. Try cancellation and a successful selection. Reopen after interruption and compare the last completed draft write with the recovered form. Check Save Changes, Cancel and full reversion separately. Confirm that Cancel leaves the imported photo available. Diagnostic events include `draft-checkpoint`, `draft-saved`, `draft-error`, `draft-recovered`, `draft-locked`, `draft-conflict`, `draft-cleared` and `draft-discarded`. Inspect the log for event names and flags only, with no record IDs, field values or file details.
- **8J2D.2.5 fixture validation.** The canonical localhost snapshot has native control version 20, Garden version 40 and Media version 10. The three new Garden stores start empty. The binary fixture `octet.sga` contains the same canonical Garden dataset with eleven payloads and one manifest. Its 240 payload records, Garden collection identity, localStorage and single stale Template Location warning are preserved. The registry points to the active Garden and an independently identified Media database with empty `mediaData`. There are no cookies. [Fixture tests](../tests/scripts/fixture-state.test.js) validate the serialized schema and run ordinary storage startup against fake IndexedDB. Browser acceptance remains separate.
- Run `node tests/scripts/capture-fixture.mjs` to author and recapture data using the dedicated Chromium profile. Run `node tests/scripts/restore-fixture.mjs` to inspect a temporary restored session. Review changed test data before committing; don't use real private user data in test snapshots.
- HTML reports live under `playwright-report/`, with test artifacts under `test-results/`; both are ignored by Git. Failed tests retain screenshots/traces, and certain layout failures attach JSON diagnostics.
- During alpha development, obsolete synthetic data may be regenerated when the current data contract changes. **Do not add migrations, legacy defaults or compatibility code just to preserve obsolete alpha fixtures.** Normal draft/autosave and transactional integrity still matter.

## 6. Laptop-specific defects — investigation open

**Reported November 16, 2026:** In regular Chromium on an older LMDE laptop, with **Standard Mode** selected and normal browser zoom:

1. On the **new Note editor** (not just the Notes list), controls at the bottom, including Save, were below the accessible scroll area. Tabbing/Enter did not apparently resolve this; whether the button actually received focus was unclear. Zooming Chromium out to about **50%** made the controls visible and clickable.
2. Tasks displayed a bottom card clipped below the visible area. A small exposed part could be grabbed and dragged upward, but normal scrolling did not reveal the rest. Similar behavior was reported on Gardens and Wish List.
3. Task and Wish List **Delete** controls appeared unresponsive during manual laptop testing.

**Displays:** Desktop **1920×1080 @ 60 Hz**; laptop **1366×768 @ 60 Hz**, both 16:9. Physical resolution is not necessarily the browser's actual CSS viewport.

**Evidence to date:** All 40 layout tests, eight Note editor tests and four deletion tests passed on `oakisland`. This does **not** prove the original laptop defects are fixed, because Playwright Chromium on the desktop does not reproduce every laptop/browser-profile/input condition.

**Next investigation:** Run the focused tests on the laptop itself and reproduce manually at 100% zoom in Standard Mode. Record:

```javascript
({
  viewport: [window.innerWidth, window.innerHeight],
  screen: [screen.width, screen.height],
  devicePixelRatio: window.devicePixelRatio,
  activeElement: document.activeElement?.outerHTML?.slice(0, 300),
  mode: document.querySelector('.app-shell')?.dataset.interfaceMode
})
```

Also compare browser version, extensions/profile, window state and touchpad/mouse input. If a defect is reproducible, preserve the failing condition in a focused test **before** sending a targeted fix to Codex where practical. Do not mark the laptop reports resolved solely from passing desktop tests.

## 7. Known coverage gaps and next candidate tests

- Navigation testing across all application routes, browser engines, and responsive breakpoints remains incomplete.
- The focused Gardens Hub spec checks ordered sections, lifecycle classification, Draft isolation and resume links, Garden card destinations, and header/Standard navigation routes. Run it with `npx playwright test tests/e2e/gardens/gardens-hub.spec.mjs`.
- Task/Wish List create, edit, complete/purchase, manual reorder, reload persistence, and top insertion without disturbing existing order are covered by `tests/e2e/lists/workflows.spec.mjs`; deletion confirmation/persistence is covered separately.
- Note create/edit/reload persistence and recoverable-draft discard protection are covered by `tests/e2e/notes/notes-persistence.spec.mjs`; the editor accessibility test deliberately **does not click Save**. Note deletion confirmation and persistence remain uncovered.
- **Quick Start create/reload is covered** by the focused November 21 spec. **Wizard 8A5 browser coverage was added November 23** in `tests/e2e/gardens/wizard-finalization.spec.mjs` (four isolated-context tests): five-step rendering; required name/invalid-date focus; validation-free Back and browser history; draft autosave/reload with icon/color/type/date preservation; whole-Garden final validation returning to Identity; Save-as-Template dialog cancel/confirm; IndexedDB assertions for Garden/Template creation and draft consumption. More comprehensive Template chooser/prefill tests belong to 8A6.
- **8A8 accepted browser coverage:** `tests/e2e/gardens/advanced-creation.spec.mjs` tests Advanced Completed/open, Archived/Locked, Active/Locked creation and actual IndexedDB persistence; draft autosave/reload/resume; Save as Template cancellation and atomic creation; Wizard/Advanced lifecycle and editor isolation; and simultaneous visibility/order of the five Advanced form sections. The new/updated selectors also align with the `Geographic Location` label, and the Gardens Hub fixture includes the current required `isClosed` draft field.
- Garden Template save/reload/delete, Advanced application and editing, independent creation/reload, and deleted-Location fallback are covered by `tests/e2e/gardens/templates.spec.mjs`. Garden lifecycle transitions, lock/unlock behavior, and Garden deletion/association cleanup are covered by `tests/e2e/gardens/lifecycle-deletion.spec.mjs`. Wizard 8A5 draft recovery, finalization and navigation are now covered by the new isolated-context E2E spec; Template chooser/prefill Advanced flow and missing-Location fallback are now covered by updated E2E tests (8A6). Broader lifecycle and association workflows across interface modes, mobile layouts, and installed offline PWA remain outside this focused suite.
- Shell navigation and accessible More/Drawer interactions are covered by `tests/e2e/navigation/shell-navigation.spec.mjs`. Coverage uses representative desktop, phone, and medium viewports; other browsers and fine-grained responsive breakpoints are not covered.
- Offline/PWA startup, caching and update flows; practical testing on real devices.

These are candidates, **not implemented tests**. Add them incrementally as requirements stabilize and their regression value justifies maintenance.

**Real-device limitation found during 8A5 manual acceptance (November 23):** On Vivaldi Mobile, browser Back/Forward retains the correct Wizard step and draft data but scrolls to the page bottom and highlights/focuses Continue. This did not block functional acceptance; vertical scroll/focus-restoration polish is tracked in [UI_ISSUES.md](UI_ISSUES.md), UI-002. Chromium Playwright passing does not prove this mobile-browser usability behavior is fixed.

## 8A6 acceptance — November 23, 2026

**8A6 acceptance (November 23, 2026):** The gardener accepted desktop and phone workflows for scratch and Template-prefilled Wizard/Advanced creation, edited-draft reload, and the Gardens → Templates breadcrumb. Implementation: routing tests [`74d65fc`](https://github.com/solacenetwork/solace-garden/commit/74d65fcfabe48592885b79cbc6beedbc4d4d50bc), atomic initial prefill [`959220d`](https://github.com/solacenetwork/solace-garden/commit/959220d53933591e3f7b71d6375b8d00e3ce7ed1), editor cleanup/breadcrumb [`526ae30`](https://github.com/solacenetwork/solace-garden/commit/526ae301767c74e5d04cc8d12e1c34c0dd79f880), and updated E2E selectors [`584a9a9`](https://github.com/solacenetwork/solace-garden/commit/584a9a95211df2f562e7e17e705607360e92759d). Codex reported focused Vitest 43/43 (B) and 37/37 (C); Copilot reported full Playwright 49/49; developer confirmed `npm run build` succeeded. **Next: 8A7** Advanced form grouping and hiding editor switching (preserving underlying draft/mode functionality).

## 8. Keeping this document useful

When a test is added or its behavior changes:

1. Document its purpose and important limitations here; keep `tests/README.md` concise and command-focused.
2. Update the inventory and counts after a verified full run, distinguishing reported test results from unexecuted changes.
3. Add npm shortcuts only for frequently used groups; file paths and `--grep` already support narrower selection.
4. Preserve failure evidence in Codex handoffs and distinguish test failures, inspected code changes, and manual acceptance.
5. Prioritize **reliable, selective local execution** over test count. The goal is to save development time and Codex tokens, not to create a second large project maintaining tests.

## Planned incremental ZIP verification (November 24, 2026)

8H1–8H4 introduce the isolated backup test bench, shared archive definition, validator/sandbox round trip, UX prototype and production current-data backup/restore. Verify read-only source snapshot, sandbox isolation, manifest/record/reference validation, empty and populated datasets, stable IDs, invalid archive/failed writes, staging/pointer rollback and offline laptop/phone transfer. Prototype cannot switch real active pointers. Preserve existing synthetic direct IndexedDB Playwright fixture path independently of ZIP; add synthetic ZIP fixtures for dedicated restore and portability coverage. In 8J–8L and 8O–8Q, each new persistent dataset requires tested backup/validation/restore coverage. 8N integrates corruption, quota, interruption, rollback and realistic mobile/media stress checks; 8U is final offline readiness. No obsolete-alpha fixture/backup migration requirement. No implementation or execution claimed by this planning note.

**Post-8B4 Playwright maintenance (November 24, 2026):** [`d100e0b`](https://github.com/solacenetwork/solace-garden/commit/d100e0b99a7e378cebbf5cc63b772983b77f7b78) updates only `advanced-creation.spec.mjs` and `wizard-finalization.spec.mjs`. Six obsolete expectations after 8B1/8B3 were corrected: assert fresh routes and no new untouched draft, wait for persisted status and UUID-bearing route before ID extraction, and expect the sole-Default Location selector to be hidden. Copilot reported focused 11/11, full Playwright 56/56 and diff check passed; developer confirmed production build passed. No production defects identified or application changes. Code review observation for integrated acceptance: the earlier-step validation case now correctly checks an untouched form creates no draft, but its existing title still says ‘without losing the draft’; add a separate established-draft validation/preservation assertion and clarify the title when reviewing coverage. Tests not independently rerun by documentation editor. 8B4 acceptance unchanged; next 8B5.

**8B5-A accepted November 24, 2026.** Implementation [`dc170cb`](https://github.com/solacenetwork/solace-garden/commit/dc170cb21e784a355ed1d8cdbe2b852699bc84be). Native independent Bootstrap 6 details/summary accordions group saved Notes by stable Garden UUID across lifecycle statuses; application-level Notes defaults open, Garden groups default closed, live text/name filtering reveals matches without overwriting local expansion preferences. Separate unfinished drafts retain resume links. Codex reported focused Vitest 11/11, related Notes 30/30, full Vitest 656/656 (68 files), production PWA build and diff check passed. Developer confirmed all 13 manual checks passed, including a separate device with an empty collection. Actual commit reviewed; automated tests not independently rerun; Playwright not run. No domain data contract or schema changes. **Next: 8B5-B** (Note editor/draft recovery and autosave consistency, plus approved compact drafts refinement).

**8B5-B accepted November 24, 2026.** Implementation [`4403723`](https://github.com/solacenetwork/solace-garden/commit/4403723ea4a79a1a1e33c1ee4ebf3fdea2062227); corrective implementation [`716e0e7`](https://github.com/solacenetwork/solace-garden/commit/716e0e7fdba2e52d627ab18a370fd2d2c584dcab). Note drafts now recover text and required nullable `gardenId`; obsolete text-only alpha drafts are disposable, without migration or schema-version change. Fresh creation stays on `/notes/new` until successful meaningful persistence; URL replacement does not remount. Back to Notes verifies persisted snapshot and passes one-shot exact draft UUID context to the compact independent drafts accordion. Explicit expansion preference is retained separately from contextual/filter expansion. Save/discard and error recovery preserve current data; explicit validation reveals feedback. Corrective work restores the shared Garden selector to its prior behavior, recovers a missing draft Garden to No Garden with explanatory feedback and persistence, locks both fields during busy operations, and lets explicit accordion interaction supersede contextual expansion. Codex reported 91/91 focused tests across 12 files, 34/34 final editor/component edge-case tests, production PWA build and diff check passed for the initial implementation. Codex hit its five-hour limit during corrective verification; developer committed the changes, ran 78/78 focused Vitest tests across 10 files and confirmed committed diff check passed. Developer confirmed initial manual checks and all corrective acceptance checks passed. Actual implementation and corrective commits reviewed; tests not independently rerun by documentation editor. Full Vitest, Playwright and production build against corrective commit deferred to integration. **8B5 complete; next 8B6 — Tasks and Wish List consistency.**

**Post-8B5 Playwright maintenance (November 24, 2026):** [`097a133`](https://github.com/solacenetwork/solace-garden/commit/097a133d4420df877109f34e6adcd1a3fdf04f3e) resolves nine failures in the 56-test suite after the accepted Notes redesign. Three seeded Note drafts in `sample-garden.json` lacked the now-required nullable `gardenId`, preventing Notes initialization; fixtures were corrected to `gardenId: null`, without production compatibility code. Five specs now use UUID-scoped accordion locators and explicit expansion when needed, preserving visibility, scrolling, navigation, deletion and persistence checks. Note persistence tests additionally verify untouched fresh creation, first meaningful persistence and UUID route, draft consumption on Save, exact-draft contextual highlighting/resume, and draft removal on confirmed discard. The editor accessibility spec required no changes after fixture correction. Copilot reported focused 16/16, full Playwright 56/56 and diff checks passed; actual commit reviewed, tests not independently rerun. No production changes or defects identified. Full Vitest and production build on the final corrective implementation remain deferred to integration. 8B5 acceptance unchanged.

**Bootstrap 6 Alpha 2 upgrade accepted (November 24, 2026):** The exact dependency pin advanced from `6.0.0-alpha.1` to `6.0.0-alpha.2` in [`4239625`](https://github.com/solacenetwork/solace-garden/commit/42396256e15b84cdb716a8ca747042e0d8456e6b); the developer reported only package.json and package-lock.json changed. Full Vitest **679/679 across 71 files** and production build passed. Initial full Playwright **55/56**; the Standard phone/medium navigation Drawer bounding-box test measured a negative X during opening, reproduced in all three isolated attempts. Test-only correction [`ad02a5c`](https://github.com/solacenetwork/solace-garden/commit/ad02a5ccb914123a2f41202d2019b50de197b01e) polls the computed transform until `none` before measuring the open Drawer, preserving viewport containment, keyboard and focus assertions without fixed sleeps. Developer reported **3/3 repeated focused passes, 56/56 full Playwright (2.2 minutes), and manual acceptance passed**. Actual correction reviewed; commands not independently rerun by the documentation editor. Results support premature transition measurement rather than a confirmed production defect; no production source changes required. Alpha.2 is the accepted development baseline, not a new feature milestone or production-release acceptance. Broader responsive/offline verification and revalidation of CSS tokens/utilities remain in Steps 9 and 10.

**8B7 accepted November 25, 2026.** Implementation [`55b42b1`](https://github.com/solacenetwork/solace-garden/commit/55b42b11fc88dbf45057ef6ddea474e489037f69). Help has provisional Getting Started, Documentation and Support sections; About is wired to its dedicated branded view; Settings uses Automatic, Simple Mode and Standard Mode; Harvest has a nonfunctional contextual placeholder with Back to Gardens. Geographic Locations provides validated Settings/Gardens return references, preserving nested Settings origin through refresh (`ref=settings&settingsRef=notes`, for example); direct or invalid origin returns to Settings. Field-scoped validation, local focus handling and persistence busy guards were added without changing domain/storage rules. Welcome and global route focus remain unchanged. Codex reported focused Vitest **180/180 (11 files)** and full **693/693 (74 files)** before weekly quota exhaustion interrupted its final report; the actual committed implementation was reviewed. Developer confirmed desktop browser and phone manual acceptance passed. Production build and committed diff-check results for this slice were not supplied; Playwright was not reported run after 8B7. Retain these checks for integration; no independent rerun claimed. Nonblocking review notes: confirm About project URL (`solacenetwork.com` versus `solace.network`), Retry control busy-state edge case, and investigate More-menu route-transition focus only if reproduced. No dependency or schema changes. **8B7 closed; next 8B8, then 8B6, then 8B9.**

**8B8 accepted November 25, 2026.** Implementation [`0be9ef5`](https://github.com/solacenetwork/solace-garden/commit/0be9ef5a0cac7de9a2bd22d59e8106060b29863d), merged into main at [`e3c0f82`](https://github.com/solacenetwork/solace-garden/commit/e3c0f8227729b84f420d8277a8693ad1e5eded48). ChatGPT prepared the isolated implementation branch without Codex or Copilot. The dedicated `/search` view accurately states that global Search is not yet available, provides Back to Home, and ignores arbitrary query input. Route metadata and registration were updated; existing responsive navbar Search submission, focus and dismissal behavior remains unchanged. Three new placeholder Vitest tests and strengthened existing HeaderSearch safety assertions cover the interim contract. Developer reported all Vitest tests and all nine manual acceptance checks passed, merged the PR and synchronized the local repository. Exact test count, explicit build output and post-change Playwright/diff-check results were not supplied; retain those checks for integration. No independent test execution claimed. No dependency, storage, schema, global CSS or production navbar component changes. Search engine and query-to-results workflow remain 8M; approved navbar wording, Go button and ordering refinements remain Step 10. **8B8 closed; next 8B6, then 8B9.**

**8B6 accepted November 25, 2026.** Copilot implementation [`2e0c43c`](https://github.com/solacenetwork/solace-garden/commit/2e0c43cd5b8395d7258a4acaba409d6d5a53fd37) and corrective implementation [`65885be`](https://github.com/solacenetwork/solace-garden/commit/65885be8eaf3d105ece7788143b0048ff829b3b5). Tasks and Wish List retain separate routes and shared implementation, with compact outstanding rows and independent default-collapsed Completed/Purchased accordions whose explicit expansion preferences persist locally. Completion/reopening preserves underlying `sortOrder`; drag and accessible up/down ordering are collection-local and reconstruct the complete ID sequence while preserving the other collection's relative order. Quick Add and explicit inline editing remain unchanged in scope. Corrections add per-kind operation guards, route-epoch/unmount checks, SortableJS teardown and DOM restoration, recoverable loading errors, field-specific validation/reveal, visible focus targets and unsuccessful deletion handling. Copilot reported initial focused 14/14 and full 703/703 Vitest, then corrective focused **35/35**, full **722/722 (76 files)**, production build and diff check passed. Developer confirmed all 33 manual acceptance checks passed, including desktop/phone, persistent ordering/preferences and keyboard focus transfer to the collapsed summary and reopened checkbox. Actual commits reviewed; automated tests not independently rerun by documentation editor. Playwright deferred to 8B9. Quantity intentionally remains optional free-form text (e.g. `3 bags`, `10 lbs`, `2 packets`); explain this in future user documentation rather than restrict to numbers. No schema, dependency or stored-record contract changes. Expanded/contextual creation remains a V2 Parking Lot candidate. Nonblocking static review observation: a rapid leave-and-return while an earlier write is pending might temporarily display stale data; investigate if reproduced. **8B6 closed; next 8B9 integrated acceptance.**

**8B9 and umbrella Step 8B accepted November 25, 2026.** Test-only Playwright maintenance [`8310ad4`](https://github.com/solacenetwork/solace-garden/commit/8310ad4b3c921058c99b6bae7f595b852b50bf9f) updated six specs for contextual Locations URLs, completed/purchased accordions, stable record IDs, collection-local ordering, branded About heading and real wheel scrolling below the sticky header from a verified top position. Added established Wizard draft preservation regression coverage. Copilot reported focused 20/20, full 57/57 and diff check passed; actual commit reviewed. Developer independently reran full Playwright **57/57** and Vitest **722/722 (76 files)**, and confirmed production build and HTTPS deployment. Existing desktop Chrome installed PWA updated without uninstalling or clearing storage: initial `registration.update()` rejected with HTTP 401 while directory password protection was enabled; after developer removed it, replacement worker installed and waited, then naturally activated on closing and reopening the PWA (#68 received Nov 23 → #72 received Nov 25). Developer confirmed updated pages and retained existing records; offline Garden creation, Template application, Notes, Tasks, Wish List, Garden associations, draft creation/recovery/continued editing and lifecycle status changes passed. An existing Update available notification was observed briefly; its interactive behavior was not tested and remains for 8S. Build identity/freshness diagnostics remain 8G. Developer chose to leave directory authentication off for alpha testing; treat deployment as publicly accessible and serve only intended public assets. No production defects reproduced by Playwright maintenance. No independent execution by documentation editor. Comprehensive responsive/device/keyboard/PWA matrix remains Step 9; scrollbar stability remains Step 10. **8B closed; subsequent execution reordered to Step 10 before Step 9.**

**Step 10A implementation and manual review (November 25, 2026):** [`a2e5d77`](https://github.com/solacenetwork/solace-garden/commit/a2e5d7747c71131bcd886861fd02076162032fda). Copilot reported focused 136/136, full 726/726 (77 files), production build and diff check passed. Developer independently ran Playwright 57/57 (2.5m). Manual scrollbar and shared header alignment checks passed; remaining checks passed apart from long-title layout and reported visual observations: detail title overlaps actions, oversized card title stretches filmstrip, inherited H1 sizing distorts identity badge, narrow Close action moves left, brief loading flash switching creation forms. Corrective batches in UI_REDESIGN.md; short landscape Standard drawer parked. 10A not closed. No independent automated execution by documentation editor.

**10A and 10A.1 accepted November 25, 2026.** Initial shared PageHeader/workspace implementation [`a2e5d77`](https://github.com/solacenetwork/solace-garden/commit/a2e5d7747c71131bcd886861fd02076162032fda) and corrective implementation [`344f006`](https://github.com/solacenetwork/solace-garden/commit/344f0065a31c5497c3704f72f86f0035961b0118). Root `scrollbar-gutter: stable`, shared 72rem workspace anchor and independent body constraints passed manual acceptance. Corrections provide wrapping nonoverlapping full detail titles, top-aligned leading visuals, isolated badge typography, three-line card title/two-line subtitle clamping with underlying values retained, right-aligned wrapping header actions, accessible responsive Settings Close label and Search leading-icon cleanup. Developer confirmed all remaining manual tests passed, independently ran **726/726 Vitest**, successful production build and **57/57 Playwright (2.6m)** after corrections. Copilot reported diff check passed; no test files changed in corrective commit and no automated suites/build run by Copilot as requested. Actual changes reviewed; documentation editor did not independently run tests. Brief creation-route loading flash investigated as legitimate draft/reference retrieval and left intact; defer further polish to 8T if needed. Short landscape manually selected Standard drawer remains parked. No dependency/storage changes. Copilot reported usage by developer increased from 85% to 88%, leaving 12%. **10A closed; next 10B navigation/dashboard.**

**10B accepted November 25, 2026 (manual acceptance with explicit deferral).** Navigation/dashboard implementation [`d308030`](https://github.com/solacenetwork/solace-garden/commit/d308030cbcb9e812d89f92c23088a5456a59f877) standardized header control order, Search placeholder/Go, responsive Standard navigation controls, Calendar information trigger, and Home Tasks/Wish List preview presentation with scoped stretched links. Developer updated three Vitest assertions in [`29e694a`](https://github.com/solacenetwork/solace-garden/commit/29e694a5f1509331f1256f3b916f8b1816330d55), reported 726/726 Vitest and successful production build. Initial Playwright 55/57; developer corrected tab order assertion and ambiguous drawer close-button locator, then reported focused navigation spec 4/4. Full rerun was started; developer subsequently indicated only manual testing remained, but exact final full-suite output was not supplied. About URL and package version corrected in [`a08002b`](https://github.com/solacenetwork/solace-garden/commit/a08002b87f42d71701127eb28d13518215f2e08e), version 0.0.3-alpha; post-change automated results not separately reported. Developer confirmed manual acceptance including keyboard activation of View all links and About link, with empty Search submission feedback dismissal (whitespace and text submissions do show a clear control) explicitly deferred to 8M (UI-016 in UI_ISSUES.md). Drawer lateral whitespace remains deferred to UI-003. Actual implementation reviewed; no independent automated execution by documentation editor. No dependency or storage-contract changes. Copilot allowance remaining last reported 10%. **10B closed; next 10C Garden UI.**

**10C accepted November 26, 2026.** Initial implementation [`c5ff2c2`](https://github.com/solacenetwork/solace-garden/commit/c5ff2c285332cafd4b1ff30ca8cf07a4edd245f4), corrective passes 10C.1 [`cece437`](https://github.com/solacenetwork/solace-garden/commit/cece4374cfb5dd7bd7d71956b083faa6456a5029) and 10C.2 [`2676233`](https://github.com/solacenetwork/solace-garden/commit/26762339c028db29aa7cfc4b3fdee1e7bbf249e4), test-only Playwright maintenance 10C.3 [`516e8b6`](https://github.com/solacenetwork/solace-garden/commit/516e8b6affdbbdc584efb8d91ba7f6cf35a0f12e), manual acceptance corrections 10C.4 [`31fa95a`](https://github.com/solacenetwork/solace-garden/commit/31fa95a6bbdd1e9416617b72aa4e03da3457517d) and badge clipping correction 10C.4.1 [`4513304`](https://github.com/solacenetwork/solace-garden/commit/451330473ca3164edfb04f0cf31ec13800494e2f). Garden cards use 40px circular identity badges with -6px top/right offsets outside the clipped artwork, neutral fallback identity, a separate conditional Locked indicator and draft-only editor ribbons. Draft cards retain separate accessible resume/discard actions with visible Discard label and shared guidance; dedicated Drafts uses Gardens → Drafts breadcrumbs instead of All Gardens. Creation forms use independent rounded native Icon/Ring Color disclosures, readable selection previews and chevrons, default collapsed and shared localStorage expansion preferences; selected values remain in existing Garden/draft fields. Native color selection preserves pending values when entering Custom, supports recovery of non-palette draft colors, and preserves modal independent resets and unified Save/Cancel. User-facing Lock/Unlock wording does not rename isClosed or alter lifecycle status. Advanced narrow-screen overflow corrected at its grid sizing constraints; Additional Options spacing refined. Template identity inheritance is intentionally excluded by the current TECH_SPEC.md contract; the D8 observation was reclassified not applicable, not a defect or approved contract expansion. An open native picker consumes the first outside click for dismissal before Reset Color can be activated; expected native behavior. Developer confirmed desktop and Galaxy S22 manual acceptance after corrections, including badge visual retest, and final full Vitest **727/727**, production build and full Playwright **57/57** passed. Earlier 726/726 baseline restored through developer test maintenance; initial Playwright 42/57 included obsolete selectors and one browser-context timeout on older laptop; Copilot focused 27/27 and developer full 57/57 before 10C.4. Codex focused 56/56 and final 27/27; diff checks reported passed. Actual commits reviewed; documentation editor did not independently execute tests. No domain/storage contract, schema or dependency changes. Deferred to 8T: custom icon choice consistency, narrow Advanced breadcrumb wrapping and Edit Garden identity action overflow (UI-017–UI-019). **10C closed; next 10D shared visual consistency, then Step 9 integrated acceptance.**

**10D and umbrella Step 10 closed November 26, 2026 (implementation and automated acceptance; comprehensive manual acceptance carried into Step 9 by developer decision).** Implementation [`c52e671`](https://github.com/solacenetwork/solace-garden/commit/c52e6715455d05cfed28016146b81796f316312e) bridges existing Garden semantic tokens into Bootstrap 6 alpha.2, standardizes button/link states and system typography, corrects competing invalid-field focus colors and feedback spacing, top-aligns paired fields, styles missing-Garden Note recovery information with an icon cue, corrects lifecycle select/checkbox markup and Template-name invalid styling, and records reusable conventions in UI_CONVENTIONS.md. Codex reported focused Vitest 22/22 across three files and clean diff check; no full suites, build or browser automation run by Codex as requested. Actual commit reviewed. Developer reported all final automated acceptance commands passed (full Vitest, production build and Playwright; expected unchanged counts 727 and 57 respectively, exact final output not separately supplied). Developer's preliminary desktop inspection approved improved buttons/forms and identified PageHeader action clustering, recorded as nonblocking UI-020 for 8T in [`d63f926`](https://github.com/solacenetwork/solace-garden/commit/d63f9266f68b3d51cc7678dff895e30f41e1baf4). No comprehensive 10D manual checklist was executed or claimed passed; its visual/form/lifecycle checks are explicitly part of Step 9, alongside the full responsive, keyboard, workflow and installed-PWA matrix. No independent automated execution by documentation editor. No dependency, schema or domain contract changes. **Next: Step 9 integrated acceptance.** Resolve functional/accessibility blockers there; defer nonblocking visual refinements to 8T. Original feature 8G remains gated on Step 9.


## Step 9 preparation — fixture utilities and coverage audit

**November 28, 2026:** Developer confirmed FU-M01 through FU-M04 passed (clean profile capture, populated capture, restoration and isolation). Fixture modernization and follow-up validation refinements are accepted. Temporary `tests/fixtures/review.json` is ignored by Git. See [TEST_COVERAGE_AUDIT.md](TEST_COVERAGE_AUDIT.md) for consolidated Playwright, Vitest and fixture findings, implementation commits, limitations and dispositions. The existing automated fixture remains unchanged; the new standardized reference dataset and manual scenarios are next. No independent runtime execution by documentation editor and no Step 9 closure or 8H advancement.

## Step 9 execution — fixture-authoring native confirmation correction

**November 29, 2026, during 9-06H:** SOLACE QA export `qa-reports-2026-11-29-001.zip` contained four observations. Navigation position and native date input year boundaries remain deferred (UI-002 and UI-024). In-use Location deletion (9-05K/UI-023) and Template-derived Garden draft discard (9-06H) appeared to do nothing, with no visible confirmation or console error. Source inspection found native confirmation before deletion in both workflows and no Template-specific restriction in draft removal. The developer reproduced the environment problem using `window.confirm('SOLACE QA confirmation test')`, which returned false without presenting a dialog in Playwright-launched Chromium.

Capture utility correction [c558952](https://github.com/solacenetwork/solace-garden/commit/c5589529eea37f3bd3ab23601e132d60f1eae930) registers a context-wide dialog listener without automatically accepting or dismissing dialogs. Developer shut down cleanly, pulled the change, restarted with the same persistent sample-data profile and confirmed manual OK/Cancel checks passed. Retest of Community Garden deletion displayed “This Location is used by a Garden and cannot be deleted until every Garden is reassigned.” Both unwanted Template-derived drafts discarded successfully. These two QA findings are resolved as fixture-authoring environment issues, not demonstrated application defects. Immediate creation of independent Template-derived drafts remains intended behavior. No production code, schema, dependency or stored-data contract changes; no reset or manual database manipulation. No independent runtime execution by documentation editor.

Earlier acceptance actions using native confirmation require reconciliation: a cancellation-only result before the correction does not prove a dialog appeared, and a purported confirmed destructive action needs its actual outcome verified. Do not invalidate unrelated passed checks or recreate retained Gardens solely for this review. Review earlier relevant actions, use disposable records where a targeted destructive retest is needed, and preserve the current dataset. 9-06H final record/configuration checkpoint still requires confirmation before acceptance resumes at 9-06I. Step 9 remains open.

## Step 9 execution — persistent fixture workflow acceptance

**November 29, 2026:** Developer approved direct expansion of the serialized development fixture instead of a separate population utility. CP-07 capture committed in [1e46c15](https://github.com/solacenetwork/solace-garden/commit/1e46c15240ba25c5baf978de95c4ae1e648fa3d4); `tests/fixtures/cp-07.json` preserves the original 39 Gardens. Expanded `sample-data.json` in [366556f](https://github.com/solacenetwork/solace-garden/commit/366556f80bac4b1615b91df8a7d0d8fb8569afe9) corrects four dates, two descriptions and three Type-array orders with developer approval, preserves original UUIDs and timestamps, and adds 86 prescribed Gardens using synthetic UUID-v4-format IDs and ordered audit timestamps. Static exact-value audit matched all 125 Garden configurations; other stores and original CP-07 and automated sample-garden.json fixtures unchanged at that commit. Developer successfully validated/restored 125 Gardens (13 Planned, 39 Active, 45 Completed, 28 Archived; 62 open, 63 locked), 8 Templates, 3 Locations, 8 Types, zero drafts/Notes/list items. RB-001 unarchive/rearchive and populated filmstrip/View All/Collapse checks passed. Developer accepted 9-07K, CP-07 and CP-08; remaining repetitive Garden checks not re-executed. Step 9 remains open at 9-09.

Fixture tooling changes: [36ad6e1](https://github.com/solacenetwork/solace-garden/commit/36ad6e1bbac98850a3d8f23717a6e9371cb17986) shared parser and waitForEnter cleanup; [a975051](https://github.com/solacenetwork/solace-garden/commit/a975051b4849863eb806351b24f33f782225e8e9) capture stdin cleanup; [79ca245](https://github.com/solacenetwork/solace-garden/commit/79ca2457088e67599d106af74c20b0947df9939a) optional persistent restore using Playwright setStorageState, dry run by default for named profiles, explicit --force, destination and lock checks, disposable trial and strict active-pointer/count verification. [5e41572](https://github.com/solacenetwork/solace-garden/commit/5e41572eaddb7baf0bd007981752771d3f1e7d47) documents behavior and limitations. Ongoing profile: `tests/.chrome-fixture-profiles/solacegarden/`. Commands and usage in [tests/README.md](../tests/README.md).

| Manual test | Result and evidence |
| --- | --- |
| FR-01 | PASS: new named profile dry run reports absent destination and no changes; shell prompt returned. |
| FR-02 | PASS: forced restore into new solacegarden profile; disposable trial and persistent restoration both report matching active pointer and counts; Chromium closes. |
| FR-03 | PASS: capture reopens persistent profile and reports all 125 Gardens and unchanged supporting counts after browser restart. |
| FR-04 | PASS: existing named profile dry run reports present destination and no changes. |
| FR-05 | PASS: --force against running capture profile aborts on Chromium lock marker; subsequent capture succeeds with expected counts. |
| FR-06 | PASS: developer explicitly confirmed both capture and isolated restore exit cleanly after Enter without Ctrl+C. |

These are developer-reported local runtime results, not independently executed automated tests. Forced replacement of an existing unlocked profile, invalid fixture rejection and symlink rejection were not separately exercised in FR-01–FR-06. Persistent replacement is not transactional; source fixture is preserved. No production code, schema, dependency, migration or ZIP Backup & Restore changes; no Codex used for these tooling changes. Continue from the existing solacegarden authoring profile at 9-09; do not restore unnecessarily.


## Step 9 closure — November 30, 2026

**Closure — November 30, 2026 (developer acceptance):** UI Redesign Step 9 and the umbrella redesign are complete. Scenarios 9-01–13 and CP-01–13 accepted through targeted UI checks and validated fixture expansion. The developer explicitly accepted prior successful phone/tablet/installed-PWA testing in lieu of another dedicated 9-14 device pass, and waived the remaining redundant 9-15 capture/isolated mutate-and-restore cycle; no fresh device matrix or isolated repeat is claimed. The committed [sample-data.json](../tests/fixtures/sample-data.json) at [6dd09d0](https://github.com/solacenetwork/solace-garden/commit/6dd09d0968095a34c6ae81e56e15f94409ca5b9d) was restored and accepted, and final static comparison against G/S inputs found zero audited value/reference mismatches (239 data records, one control record, unique data IDs, one origin, zero cookies, intentional TP-009 missing Location). Existing automated sample-garden.json remains unchanged. Actual prior runtime evidence and deviations: the checkpoint table below. Nonblocking issues remain in [UI_ISSUES.md](UI_ISSUES.md) and [PARKING_LOT.md](PARKING_LOT.md); no known blocking defect reported. Resume GARDEN-V1-8G; later feature and release acceptance gates remain in force.

| Checkpoint | Accepted execution evidence |
| --- | --- |
| CP-01–08 | Startup, navigation, Locations, Garden creation/lifecycle, Template workflows, 125 Gardens and populated collections accepted Nov 28–29. See preceding evidence. |
| CP-09 | Six UI-authored Garden drafts ([e81a7ec](https://github.com/solacenetwork/solace-garden/commit/e81a7ec24fe05220fd33de2ba356b994f753f482)); seven generated ([03a06ab](https://github.com/solacenetwork/solace-garden/commit/03a06abbf1dfe6e8bfc92832f6433018a2e0e78e)). Laptop capture and desktop restore successful. Blank-name, invalid dates, Template-derived and Advanced drafts recovered; generated Types step verified. Community Herb Plot Location initially Home, corrected through UI and recovery verified; developer attributed to entry oversight. Cross-editor and duplicate discard checks reused earlier coverage. |
| CP-10 | 9-10A/B all developer-confirmed: missing Location Template fallback and ordinary draft recovery; Garden deletion preserves independent associated Notes/Tasks/Wish List and missing-Garden Note draft recovery. Temporary records cleaned; TP-009 retained. |
| CP-11 | Six Tasks and six Wish List items captured ([d7c5050](https://github.com/solacenetwork/solace-garden/commit/d7c50505ab37e0ee9cd2852f6de95d0ac25bb052)); duplicate-name selector ambiguity prevented reliable manual association selection. Generated 36 items and assigned exact UUID associations; corrected TK-002/004 completion states, preserving IDs/timestamps ([cfc802b](https://github.com/solacenetwork/solace-garden/commit/cfc802bf11e9745d4959859b166fb3e5bdac22b5)). Developer accepted 18/6 split per kind, duplicate Potting soil metadata and both newest-five Home previews. No claim of manual verification of every association or repeated boundary/reorder tests. Existing searchable selector prototype in PARKING_LOT.md remains relevant. |
| CP-12 | Four saved Notes and two drafts captured ([1642d9f](https://github.com/solacenetwork/solace-garden/commit/1642d9f1d82eba13c2afb22cdcfbb5b07c1baa3d)); generated 25 Notes and two drafts, associated exact IDs, removed two trailing draft spaces, preserved actual timestamps (therefore not strict reference-ID ordering). Developer accepted restore, four drafts, elderberry edit recovery/original unchanged and seven filter count checks. No claim of every prescribed filter ID or temporary edit/discard check manually re-executed. |
| CP-13 | Garlic sole associated Note and no list items; Bee Garden embedded Note plus three independent Notes; Automatic mode, cleared filter, populated workspaces, no unexpected temporary records, Home return all passed by developer. Final local preference changes not recaptured; committed fixture is CP-12 population baseline. |
| 9-14 | Dedicated repeat waived by developer: prior successful phone/tablet/PWA testing accepted. No fresh platform-specific results or update test claimed. |
| 9-15 | Final committed fixture static ledger audit: all 125 Garden configurations, nine Template configurations, 13 Garden drafts, 48 lists including ordering, 29 Notes and four Note drafts match prescribed fields and references; 3 Locations and 8 Types present; 239 unique data IDs, 1 control record, active pointer resolves, one origin, zero cookies, one expected missing Template Location. Automated sample-garden.json blob unchanged from e81a7ec. Prior named restoration and isolated utility acceptance retained; developer waived new final recapture and isolation repetition. |

Baseline: developer-reported Nov 26 full Vitest, Playwright and build passed (expected 727/57); no new full suite executed for this documentation/fixture-only closeout. QA observations UI-002, UI-021, UI-022, UI-024, UI-025 and UI-026 remain nonblocking; UI-023 resolved in fixture tooling. No claim of exhaustive bug discovery or final release readiness. No production code, schema, dependencies or migration changes. Monday UI-9 Done and V1-8G In Process confirmed November 30.


## Documentation consolidation — November 30, 2026

Exact retained inputs remain in MANUAL_GARDEN_INPUTS.md and MANUAL_SUPPORTING_INPUTS.md; reusable scenarios and future dataset evolution are in MANUAL_ACCEPTANCE.md. The intermediate [coverage matrix](https://github.com/solacenetwork/solace-garden/blob/54bc163419db5baa0fdfd0fc7cb05676f8beac63/docs/MANUAL_COVERAGE_MATRIX.md), [content pool](https://github.com/solacenetwork/solace-garden/blob/54bc163419db5baa0fdfd0fc7cb05676f8beac63/docs/MANUAL_TEST_DATASET.md) and [planting schedule](https://github.com/solacenetwork/solace-garden/blob/54bc163419db5baa0fdfd0fc7cb05676f8beac63/docs/MASTER_PLANTING_SCHEDULE.md) are historical planning evidence, not active requirements. Preserve their stable reference IDs for traceability. Existing automated audit remains available in TEST_COVERAGE_AUDIT.md for targeted regression maintenance. UI-026 retains the confirmed selector usability observation; no new tests, fixture mutations, application changes or production backup implementation were performed during this cleanup.

## Populated fixture consolidation — November 30, 2026

Populated Playwright coverage, the Garden draft fixture-contract Vitest and the capture/restore utility default now use the accepted `tests/fixtures/sample-data.json`. The before/after inventory remains 57 Playwright tests in 15 spec files, so no regression case was removed. The untouched pre-change baseline passed 57/57 in 3.6 minutes; the final consolidated suite passed 57/57 in 3.3 minutes. Full Vitest passed 727/727 and the production build succeeded.

Stable UUID selections replace ambiguous name-first fixture lookup: Rutabagas for lifecycle progression; the locked Early Girl Tomato with associated Note, Task and Wish List item for isolated archived deletion; The Bee Garden and an independent saved Note for navigation; and the independent Spring supply inventory draft for Note editor accessibility. Template coverage uses The Bee Garden for save/delete, TP-001 for accepted Template application and TP-009 for the intentional missing-Location fallback. Specialized lifecycle, identity, collection-classification and TP-009 pre-deletion states are created only in each test's cloned browser context. List accordion preferences are initialized per context, and Notes layout targets the actual final Garden accordion control instead of assuming independent Notes are page-last.

The utility still accepts explicit fixture filenames, named profiles, dry runs and forced persistent replacement with the existing validation and safeguards. Default fixture validation reports the accepted 125 Gardens, 48 list items, 29 Notes, 3 Locations, 8 Types, 9 Templates and 18 drafts, plus only the expected TP-009 warning. The superseded `sample-garden.json` is no longer consumed by active tests or utilities and is safe for the developer to archive after review.


## 8G-D2 — Deployment preparation implementation (December 1, 2026)

Implemented `npm run deploy`, `--dry-run` and `--help` with fixed sibling paths,
shared production metadata validation, clean current-source eligibility, exact
GitHub destination identity/cleanliness checks (including ignored files), empty
clone support, conservative traversal, staged copies and verified recovery,
and final SHA-256 inventory comparison. See [deployment guide](DEPLOYMENT.md).
No UI convention, dependency, database, About, PWA update or Apache behavior
change. Browser freshness validation retains its existing contract/exports.

Codex verification using installed Node 24.11.0: focused deployment/build metadata/
freshness Vitest **141/141 across 3 files** (deployment utility **79 tests**);
full Vitest **902/902 across 83 files**; production build including PWA generation
passed; `git diff --check` passed. The host default Node 20 produced a Vitest
reporter error; final verification used Node 24. Git subprocess tests required
sandbox escalation and used only disposable temporary repositories. Disposable
normal/dry-run CLI checks succeeded, including nonzero validation failure status.
The verification build records `gitDirty: true` while implementation is uncommitted
and is not a deployable accepted artifact.

Playwright was not run by Codex and existing developer-reported 57/57 acceptance
is not claimed as fresh E2E evidence. The actual deployment repository and
Hostinger website were not modified. Developer D2 local acceptance and initial
manual publication remain pending; Hostinger configuration and deployed/offline/
recovery acceptance remain D3. Umbrella 8G remains in process.


## 8G — Final acceptance

**8G closure — December 1, 2026 (developer local date; final build December 2 UTC).** Developer accepted all seven slices, A/A2/B/C/D1/D2/D3, with manual hPanel deployment as the accepted hosting workflow for now. Automatic deployment was triggered but failed; hosting troubleshooting is outside this application milestone by developer decision. No claim of successful automatic deployment.

Implementation: [A](https://github.com/solacenetwork/solace-garden/commit/751e03fb6dd2b7e3fa6538d9f6dff6e9de59790f), [A2](https://github.com/solacenetwork/solace-garden/commit/a0d5890eddcecf2d975bd4e4a7770edcfaa4b961), [B](https://github.com/solacenetwork/solace-garden/commit/83a310e8154cebd92d3e08762b9fb9f9f1767f56), [C](https://github.com/solacenetwork/solace-garden/commit/5635c38ddda0884d2b8c44e83b81b5ad0e045830), D1 cleanup (bb9d405, e473754, 3a98e81, b9037cd), [D2](https://github.com/solacenetwork/solace-garden/commit/bac40f6e8ecddb322bfec17cd8fe40d847174f8e). Build identity, Git provenance, independent read-only diagnostics, cancellable freshness checks, copy/refresh UI, Apache configuration, and validated SHA-256 artifact synchronization accepted. Initial empty deployment repository and subsequent replacement/removal, dirty destination refusal, dry-run and manual publication accepted. Source-to-artifact-to-server traceability demonstrated.

Automated evidence: Codex reported A2 744/744 Vitest, B 795/795, C 823/823, D2 focused 141/141 and full 902/902 across 83 files, production build and diff check passed. Developer confirmed D1 acceptance (823 Vitest, 57 Playwright); no separate final D2 Playwright result supplied, and no independent rerun by documentation editor. Do not claim a fresh 902/57 combined run.

Production acceptance: private deployment repository connected to public garden.solace.network; initial and subsequent manual hPanel deployment verified. HTTP 200 with no-store for build-info.json and no-cache for sw.js, index.html and /about; direct SPA route verified. Installed PWA updated without uninstalling or clearing storage; offline/recovery 12/12 (also closes deferred C.4), Older build running, consent-based activation, Git revert rollback, Newer build running, IndexedDB preservation 5/5, and final restoration Current all passed. No new cross-device matrix claimed.

Deployment artifacts (same clean source bac40f6e8ecddb322bfec17cd8fe40d847174f8e, version 0.0.3-alpha): build 1 20261202-021824-937ac961; build 2 20261202-022824-122fd6ff; build 3 20261202-031411-a9317380. Build 3 was restored after rolling back to build 2; final server JSON and installed About diagnostics matched, worker active/controlling, waiting/installing No, checked 2026-12-02 03:39:08.287 UTC. UI-027 (8G-D3-F01, offline Garden Hub placeholders) remains nonblocking and deferred to 8T review; see UI_ISSUES.md. No application issue entry for hosting failure per developer. Next: 8H Backup & Restore Foundation; later release gates unchanged.


## 8H1A.1 — ZIP library feasibility benchmark

**December 2, 2026 — selection accepted; prototype implementation pending.** The read-only 8H1A source audit established seven persistent stores, 239 canonical fixture records, reusable schema factory and shared validation opportunities. The follow-up benchmark compared JSZip 3.10.2 with exact `@zip.js/zip.js` 2.25.1 (BSD-3-Clause, no transitive dependencies). [Dependency installation commit](https://github.com/solacenetwork/solace-garden/commit/8f2fc7bf8d1cd5d834baaec0b1fb8fb68309fe3a). Select zip.js native core with workers disabled initially; see [TECH_SPEC.md §7](TECH_SPEC.md#7-backup-and-restore-confirmed-v1-policy-implementation-pending). Developer will remove JSZip separately.

**Method:** developer's older laptop, Node 24.16.0, one warm-up plus five measured iterations, identical compact UTF-8 payloads, DEFLATE level 6; separate Vite 8.3.5/Chromium 159 temporary browser harnesses. Timings are medians in milliseconds, not mobile or modern-machine predictions. JSZip extract/CRC workflow includes a second load for CRC checks; Node timings used default zip.js distribution, not the recommended native core browser entry.

| Dataset | Method | JSZip archive bytes | zip.js archive bytes | JSZip round trip ms | zip.js round trip ms |
|---|---|---:|---:|---:|---:|
| Canonical, 104,318 input bytes | STORE | 105,136 | 105,136 | 26 | 94 |
| Canonical | DEFLATE | 22,628 | 22,320 | 137 | 82 |
| Structured, 12,546,078 input bytes | STORE | 12,546,912 | 12,546,912 | 469 | 650 |
| Structured | DEFLATE | 99,362 | 99,278 | 1,146 | 1,159 |
| Mixed, 54,489,118 input bytes | STORE | 54,491,072 | 54,491,072 | 1,595 | 2,108 |
| Mixed | DEFLATE | 42,056,322 | 42,056,288 | 10,316 | 10,686 |

Mixed workload included ten 4 MiB deterministic pseudorandom binary files, not actual WebP photos. The measured native-core bundle was 136,406 bytes minified / 48,855 bytes gzip versus JSZip 98,645 / 29,629; default zip.js 166,035 / 69,297. No separate worker/WASM assets emitted; default distribution embeds WASM, whereas native core has JavaScript fallback. These are equivalent minimal entry builds, not full PWA bundle measurements.

**Reported verification:** 16 interoperability cases passed, including Unicode, empty arrays, CRC, byte equality and record/array-order equality. Native core worked in Chromium on synthetic non-secure HTTP origin without crypto.subtle, under script-src 'self', with workers disabled, with native compression APIs disabled, and after network disabled following page load. Three isolated Vite builds succeeded. The audit reported no npm advisories against either ZIP library at test time (six findings elsewhere). Temporary harnesses removed; no production source, databases or canonical fixture changed.

**Required regression evidence for 8H2:** duplicate raw/decoded names, traversal and normalization collisions, absolute/backslash paths, exact missing/extra/directory member rejection, truncated/signature-invalid archives, CRC corruption, false sizes, local/central disagreement, overlaps, encrypted/unsupported methods, split volumes, prepended/appended bytes, unlisted local records, count and declared/actual byte caps, and cancellation. Strict zip.js rejects duplicates but alone does not reject embedded backslashes, overlaps or unlisted local records; enforce exact names, explicit overlap preflight and contiguous local ranges using public metadata. A bounded sink retained 24,576 bytes before rejecting the next 8,192-byte chunk against a 30,000-byte test cap; abort after one 8,192-byte chunk stopped a 256 KiB test. These are test thresholds, not production limits or upstream-memory guarantees.

**Limitations:** no full project Vitest, Playwright E2E or production PWA build was run in this benchmark; no installed-PWA, real phone, Safari/Firefox, physical LAN, large-browser round trip or peak-memory acceptance. Chromium initially timed out twice before a bounded launch succeeded. Production limits, optional ZIP metadata policy, real-photo streaming and worker performance remain open. Retest the restricted profile on library upgrades. No production backup implementation or 8H closure claimed.

## 8H1B — Shared backup contract verification

The backup Vitest cases compare the authoritative definition with the native object stores created by the production schema factory under isolated fake IndexedDB. They cover manifest structure and observed payload metadata, UTF-8 byte counts, local filename formatting, portable preference validation, shared record contracts and dataset relationships. A service-to-Dexie test confirms that current writers produce accepted records across all seven stores.

The canonical fixture passed with 239 records, zero errors and one warning, `STALE_TEMPLATE_LOCATION` for Temporary Garden Setup. The stale reference was preserved. Synthetic cases preserve incomplete drafts and report unavailable references, unknown Wizard steps, orphaned Note edits and multiple edits for one Note.

The focused Vitest run passed 259 tests in 13 files with `TZ=America/New_York`, exercising local filename dates independently of UTC. Playwright remains developer-run. This slice leaves ZIP round-trip, sandbox and installed-PWA acceptance for the later slices that implement those workflows.

The full sandboxed Vitest run passed 927 of 1,008 tests. The sandbox returned `spawnSync git EPERM` for 80 tests in the deployment and build-metadata files. A rerun of those two files outside the sandbox passed all 93 tests. The remaining failure is the existing About assertion in `SecondaryPages.test.jsx`: it expects “SOLACE Garden” while the committed page renders “About SOLACE Garden.” No production build was run.

**8H1B accepted December 3, 2026.** Implementation [b879476](https://github.com/solacenetwork/solace-garden/commit/b8794767d0edcb335703062624d31d869f4e5979); About test corrections [3d00065](https://github.com/solacenetwork/solace-garden/commit/3d0006579c04e5b1a180eba641157dcb10489c85), [c2ffea3](https://github.com/solacenetwork/solace-garden/commit/c2ffea3b85adba6d95ae5f6ea5bcec82e97c1809), [6a24824](https://github.com/solacenetwork/solace-garden/commit/6a24824a2080571ba9d568bafb8311a0dabb4c1f). Canonical fixture: 239 records, zero errors, one expected stale Template Location warning; unchanged fixture. Developer confirmed focused About 3/3, full Vitest 1,008/1,008 across 88 files, and full desktop Playwright 57/57. Earlier laptop run 55/57 had two overall 30-second timeouts (short desktop viewport and Simple navigation); desktop rerun passed without timeout or application changes. No independent execution by documentation editor. No production build or deployment claimed. Next: 8H1C consistent read-only snapshot and export; 8H1 and 8H remain open.

## 8H1C — Consistent snapshot and ZIP export

December 3, 2026: `src/services/backup/export.test.js` adds 29 Vitest cases using isolated fake IndexedDB and the installed zip.js 2.25.1 public reader. Coverage includes all seven production-schema stores, canonical and initialized minimal sources, both draft kinds, detached snapshots, unchanged records/control pointer, open handle reuse, unavailable/closed/uninitialized/incompatible rejection, and a deterministically coordinated multi-store write queued between updates with `Dexie.ignoreTransaction` (no delays).

Export tests independently extract bytes with CRC verification, compare raw/decoded canonical names, exact inventory/order, source JSON and configuration, observed counts/UTF-8 byte sizes and manifest metadata. Strict reader checks local/central header agreement; explicit checks cover STORE, no encryption/directories/ZIP64/descriptors, contiguous nonoverlapping local ranges from byte zero to the central directory. Strict archive reading also rejects ambiguity/prefix/suffix; no production untrusted archive reader was introduced. True/false/default Welcome, Unicode, empty arrays, actual running version, same-instant UTC/local filename, structured invalid-dataset rejection, lossy JSON rejection, writer construction/add/close failures, early/between-entry/in-flight library cancellation and cancellation during finalization are covered.

Canonical unchanged fixture, Welcome true, fixed instant `2026-12-03T02:03:04.567Z`: 239 records, zero errors, one preserved `STALE_TEMPLATE_LOCATION` warning; 104,363 payload bytes, 106,052 ZIP bytes. Counts and individual sizes are recorded in BACKUP_PROTOTYPE. No generated archives or personal data artifacts are retained.

Verification under Node 24.11.0: focused backup/initialization run **150/150 across 7 files** before seven additional cancellation/JSON cases; expanded export tests **29/29**. Full final implementation suite **1,037/1,037 across 89 files** outside the sandbox. Initial sandboxed full run passed 950/1,030 with 80 Git subprocess `EPERM` failures in existing deployment/build-metadata tests; the unrestricted full rerun passed all cases. Final targeted backup/initialization rerun after API review: **157/157 across 7 files**. `git diff --check` passed. Playwright was not run by Codex during 8H1C implementation. Developer subsequently accepted 8H1C: full Vitest 1,037/1,037 across 89 files, full Playwright 57/57 and source review passed; canonical fixture export 239 records, zero errors and one expected warning. No production build was run, as explicitly requested. No dependency changes, schema changes, UI conventions, deployment, commit or push.

Limitations: unit tests establish generated archive correctness, not untrusted archive admission, physical LAN/browser/device performance or production restore acceptance. Preferences are separate from the IndexedDB transaction; captures include committed records only. zip.js finalization has no AbortSignal option; cancellation checked afterward discards output. 8H1D now implements the development test bench; 8H1D and 8H1 accepted December 9, 2026; 8H remains open.


## 8H1D — Development-only SGA Test Bench

Implemented December 3, 2026; developer accepted December 9, 2026. The current route is `/dev/archivetest` and component is `ArchiveTest`. Names below reflect the post-8H2B terminology cleanup. See BACKUP_PROTOTYPE for full controls, ownership, safety boundaries and manual acceptance. 8H1D and 8H1 are accepted; 8H remains open.

- Focused Vitest: **23/23 across three files** (`src/dev/archivetest/`). Covers availability/initial controls, all seven zero-count inventory rows, capture, exact retained-snapshot export, manifest/inventory/byte/warning output, capture/export/download failures, cancellation, double activation, successful recapture invalidation, failed recapture retention, late-result/unmount protection and object URL ownership/delayed cleanup. Existing backup service tests are reused, not duplicated.
- Complete Vitest: **1,060/1,060 across 92 files**, outside the sandbox. The initial sandbox run hit 80 existing Git subprocess failures and a Node 20 Vitest failure-reporter `Map.groupBy` error; unrestricted rerun passed with no assertion or timeout changes.
- Explicitly requested Playwright coverage was run for this slice: **11/11** across new SGA Test Bench integration, existing shell navigation, populated-fixture and populated-navigation files. Both canonical fixture and fresh initialized minimal storage succeed through direct navigation, capture and generation. Canonical: **239 records**, expected `STALE_TEMPLATE_LOCATION`; minimal: **nine system records**, no warnings. Tests confirm seven inventory rows, eight manifest entries, native downloads with correct filename/nonempty content, byte-identical repeated download, mobile and desktop layouts, unchanged all-store records/control data, and working normal Garden navigation afterward. Only the established canonical fixture is used. After strengthening byte-identical repeated-download and desktop-resize assertions, the two SGA Test Bench tests were rerun: **2/2 passed**. This focused run is not a full Playwright acceptance run.
- Production `npm run build`: passed, Workbox **17 precache entries**. After completion, scan emitted text assets (including service worker) and filenames for `/dev/archivetest`, `SGA Test Bench`, `archivetest-source`, `Captured snapshot inventory`, `Download SGA`, `archivetest-archive`, `.archivetest`; none present. Route tests also establish development-only recognition, no `/dev/backup` alias and absence from production route/navigation catalogs. Check source conditional import in `src/index.jsx`; no minified identifier assumptions. Initial sandbox Playwright server startup was blocked; authorized unrestricted run passed.
- `git diff --check`: passed. No dependencies/schema/backup-service changes, deployment, commit or push. The only application code change outside the bench is entry-point conditional loading after normal storage readiness, with application-owned pagehide cleanup registered before branching. Existing UI conventions suffice; no new reusable UI pattern established. `docs/UI_REDESIGN.md` is absent; UI_CONVENTIONS contains the accepted consolidation and revision link.

Developer manual acceptance remains required on actual desktop/phone and HTTP LAN browsers, especially download limitations, cancellation during large operations, unavailable storage and installed-PWA/offline behavior. Independent untrusted archive admission, sandbox restoration/comparison and failure simulations remain 8H2. Duplicate-validation optimization stays deferred to 8J/8N.


**8H1D developer acceptance — December 9, 2026:** Developer reported all acceptance tests passed. Implementation [f3b3360](https://github.com/solacenetwork/solace-garden/commit/f3b3360e5da5796fe9cb5918e7042d38efd7863f). Codex reported full Vitest 1,060/1,060 across 92 files, focused Playwright 11/11 and strengthened bench tests 2/2, and production build/exclusion verification passed. Developer did not supply fresh numeric totals; no independent execution by documentation editor. 8H1 is complete; 8H remains open. Installed production PWA offline backup acceptance remains 8H4.


## 8H2B — Standalone validator and SGA Test Bench

The developer accepted 8H2B after all manual, Vitest and Playwright tests passed without regressions. The subsequent terminology cleanup moves the development-only bench to `/dev/archivetest` with no legacy alias. The [Playwright coverage](../tests/e2e/dev/archivetest.spec.mjs) uses the current page title and **Generate SGA** and **Download SGA** controls. SOLACE Garden Archives retain the ZIP container and the picker still accepts both `.sga` and `.zip`.

The developer reported that smoke and Playwright tests passed after the terminology cleanup. This evidence predates 8H2C.

## 8H2C — Isolated sandbox restoration

[Sandbox tests](../src/services/backup/sandbox.test.js) use fake IndexedDB and the actual Garden schema for canonical and minimal round trips, transaction rollback, cancellation, name collisions, forged and retired handles, replacement databases, blocked deletion and source/control isolation. Injected failures cover quota, readback errors, mismatches and cleanup reporting. [Bench tests](../src/dev/archivetest/ArchiveTest.test.jsx) cover selection gating, late cancellation, operation exclusion, bounded previews, retained results and owned deletion.

Focused Vitest passed 248 tests across 12 files. Full Vitest passed 1,150 tests across 95 files. The production build generated 17 Workbox precache entries. A scan of all 152 emitted files, including the service worker, found no bench or sandbox markers. The developer accepted 8H2C on December 12, 2026. All manual, Vitest and Playwright tests passed, including desktop, phone and tablet acceptance. Browser teardown timing and real device quota behavior have not been established by fake IndexedDB tests.

## 8H2D — Integration and failure simulation

Full Vitest passed 1,152 tests across 96 files. After strengthening the diagnostic assertions, focused bench Vitest passed 39 tests across four files. The [integration test](../src/dev/archivetest/failures.test.js) uses fake IndexedDB with the real Dexie adapter and checks the surviving database list, verified baseline, active snapshot, control configuration and preference writes after each simulation. The production build passed with 17 precache entries. A scan of all 152 emitted files including the service worker found no bench, simulation or sandbox markers.

The developer accepted 8H2, including 8H2D, on December 12, 2026. All required manual, Vitest and Playwright tests passed. Automated coverage satisfied the competing-operation protection requirement. Detailed screen-reader testing was deferred to the final accessibility audit. The simulated quota error exercises handling without measuring device capacity.

## 8H3A — Shared dialogs

The developer reported 1,160 Vitest and 59 Playwright tests passing. During 8H3B an isolated headless Chrome component check used real Preact and Bootstrap 6 alpha.2. Cancel received initial focus. A static backdrop click kept the dialog open. Both a native close request and an Escape keypress triggered cancellation and restored focus. The header close button worked during opening, rapid open/close/reopen ended open with Cancel focused, and unmount closed the element, disposed its Bootstrap instance and released scroll locking.

## 8H3B — Backup & Restore

[Workflow tests](../src/pages/Backup/index.test.jsx) at 8H3B used the sample dataset with real export, validation, sandbox restore and fake IndexedDB. The browser download boundary is mocked. Tests cover separate selections, invalid replacement files, warnings, cancellation, concurrent actions, unmount, quota failure and cleanup failure. See the [developer checklist](BACKUP_PROTOTYPE.md#8h3b--sandbox-workflow-acceptance) for physical devices, downloads, keyboard interaction and offline behavior. The developer accepted 8H3B on December 12, 2026. Manual, responsive layout, dialog, Vitest and Playwright checks passed.

Focused Vitest passed 76 tests across five files. Full Vitest passed 1,168 tests across 98 files. The production build passed with 17 precache entries and a 689 kB main chunk size warning. The emitted files contained the Settings backup route and no SGA Test Bench route or simulation labels.

An isolated Chrome component check at 360 and 1280 CSS pixels validated a generated sample SGA with a long filename, displayed all seven record counts and warnings, and opened the restore confirmation. With both light and dark Bootstrap hosts, the page and dialog fit horizontally, Cancel received focus and dismissal returned focus to Restore Backup. The page responds to an explicit dark host locally. The application still defaults to light and has no theme selector. No shared dialog defect surfaced.

## 8H4A — Production staging

[Staging tests](../src/services/backup/staging.test.js) export the sample dataset, validate it afresh and exercise the production adapter against isolated fake IndexedDB. Each case checks active records, pointers and preference writes. Coverage includes the exact capacity threshold, configurable overhead, denied or malformed estimates, explicit retry with changed bytes, runtime quota injection, cancellation, altered readback, restart, stale or unsafe markers, missing targets and blocked deletion with retry. [Sandbox tests](../src/services/backup/sandbox.test.js) exercise late transaction rollback through the same writer.

Run `npm test -- src/services/backup/staging.test.js src/services/backup/sandbox.test.js src/storage/dexie/initializeDexieStorage.test.js` for the focused suite. These tests simulate interruption and quota pressure. Real browser storage limits, cross-tab activation and installed-PWA recovery require later integration acceptance.

December 14, 2026 verification passed all 52 focused tests and all 1,182 Vitest tests across 99 files. The full run used Node 24 with Git subprocess access for disposable repository fixtures. The production build passed with 17 precache entries and the existing main chunk warning (689 kB). Codex did not run Playwright for 8H4A.

## 8H4A.1 — Staging ownership and disposal

The [staging regressions](../src/services/backup/staging.test.js) use isolated fake IndexedDB factories. Verify the expected fingerprint is durable before the first write, canonical ordering agrees with dataset comparison, live disposal avoids reopening by name, and release requires corroboration. Recreate a same-name Garden database with independent records after owned, verified and discarding states. Check that uncertain targets survive with a diagnostic warning and a later restore succeeds. Include missing, empty, reserved, unexpected-schema and altered-fingerprint cases.

Hold a native connection open during disposal. Check the durable discarding marker, a single delete request across retries, eventual completion without retry and protection of changed ownership. Queue an independent deletion to simulate recovery without local request tracking. Check bounded pending status and subsequent absence reconciliation. Keep active records, pointers, preferences, unrelated databases and sandbox behavior covered. Browser-specific scheduling, process termination and cross-tab behavior remain for developer acceptance.

December 14, 2026 verification passed all 67 focused tests and all 1,197 Vitest tests across 99 files, including the missing-control and target-disappears-during-open regressions. Production build passed with 17 precache entries and the existing 689 kB main chunk warning. Codex did not run Playwright.

**Developer acceptance, December 14, 2026.** The developer accepted 8H4A including 8H4A.1. Vitest and all 59 Playwright tests passed.

## 8H4B — Production activation, rollback and startup recovery

[Activation tests](../src/storage/dexie/backupActivation.test.js) pair isolated fake IndexedDB factories with a simulated Web Locks manager. Coverage includes competing sessions, unavailable exclusivity, stale and released ownership, pending writes, atomic switch, portable preferences, interrupted staging, pre-seed verification, rollback and missing or contradictory recovery evidence. Cleanup cases cover changed previous data, a blocked native delete, a terminal failure followed by retry, uncertain deletion and loss of the accepted database.

December 14, 2026 verification passed 82 focused tests and all 1,212 Vitest tests across 100 files on Node 24. The full suite required Git subprocess access for disposable fixtures. Production build passed with 17 precache entries and the existing 689 kB main chunk warning. Whitespace checks passed. Codex did not run Playwright. Real multi-tab lock scheduling, browser termination and developer acceptance remain outstanding for 8H4B.

## 8H4B.1 — Previous database retirement timing

The [activation regressions](../src/storage/dexie/backupActivation.test.js) interrupt default Location setup, Garden Type seeding and snapshot source construction on first acceptance and again on Cleanup pending startup. Each failure retains both pointers without issuing a delete. A successful retry retires the original. Separate checks cover usable-session rejection, rejection after closure and failure to regain shared access.

December 14, 2026 verification passed 87 focused tests, all 1,217 Vitest tests across 100 files, the production build and whitespace checks. The build retained 17 precache entries and the existing 689 kB main chunk warning. Codex did not run Playwright.

## 8H4C.1 — Shared feedback

The developer accepted 8H4C.1 and reported passing Vitest and Playwright suites.

## 8H4C.2 — Production restore

Use a disposable browser profile with distinguishable original and imported records. Settings now replaces real data. The development SGA Test Bench remains isolated.

- Check export, separate validation, preview replacement and navigation. Exercise insufficient and unavailable storage estimates, cancellation during preparation and leaving the page. Verify the original remains active.
- Check confirmation only after verification, initial Cancel focus, static backdrop, Escape, Close and repeated actions. Check refusal with another Garden instance open, then close it and retry.
- Check reload to Settings, one success, imported records, device-local settings and the next normal launch with each Welcome value. Block preference storage and check for a separate warning. Refresh and revisit to check delivery once.
- Check rollback to Backup & Restore, interrupted preparation, cleanup retry and the recovery screen with isolated fixtures. Verify offline and installed-app behavior on target devices.

December 14, 2026 verification passed 68 focused Vitest tests and all 1,238 tests across 103 files on Node 24. The full suite required Git subprocess access for disposable fixtures. The production build passed with 17 precache entries and a 707 kB main chunk warning. Whitespace checks passed. Codex did not run Playwright or manual acceptance for 8H4C.2.

## 8H4C.2.1 — Failed draft settlement

[Backup workflow tests](../src/pages/Backup/index.test.jsx) exercise scheduled, already failing and in-flight draft writes. Verify that failure discards staging, leaves activation and reload untouched, and offers a retry. After recovery, verify that the retained snapshot saves and only a newly verified and confirmed marker activates. [Autosave tests](../src/services/draftAutosave.test.js) cover failed deletion, ordinary flush recovery, superseding edits and explicit stop.

December 14, 2026 verification passed 84 focused tests, 1,243 full Vitest tests across 103 files, the production build and whitespace checks. The build retained 17 precache entries and the existing main chunk size warning. Codex did not run Playwright.

## 8H4C.2.2 — Restore preparation feedback

Check that Restore Backup shows a cancellable informational alert through preparation, including after quota continuation. Creation and independent validation retain their progress bars. Only after verified readback should Confirm Restore show “Backup verified”, “Temporary copy prepared” and “Temporary copy checked” with success icons above the existing replacement question. Check the storage warning when estimates are unavailable and confirm that dismissal still cancels replacement.

December 15, 2026 verification passed 58 focused tests, all 1,244 Vitest tests across 103 files, the production build and whitespace checks. The build retained 17 precache entries and the existing main chunk size warning. Codex did not run Playwright or manual acceptance.

The developer accepted 8H4C, including draft settlement and restore preparation feedback.

## 8H4D.1 — PWA update coordination

The developer accepted 8H4D.1 with 1,249 Vitest and 59 Playwright tests passing. Cross-instance coordination remains deferred.

Use disposable data and two production builds in the same browser profile.

- Detect a waiting worker during creation, validation or restore confirmation. Check that the notice waits until completion or cancellation cleanup and never activates automatically.
- Start with a visible notice. Check the explanation, disabled Update now and available Later during backup work. Verify Later stays dismissed after cleanup. Without dismissal, verify Update now becomes available after cancellation or failure.
- Request an update and verify download, both pickers and restore remain unavailable until reload. Check that an activation error permits retry and backup work.
- Confirm restoration with a waiting update. Verify one controlled restart and the usual recovery or success feedback. Observe other open tabs and installed windows separately before deciding on cross-instance coordination.

## 8H4D.2 — Offline UI assets

Production audit finding 8H4D-02 covered Bootstrap Icons font queries that missed the precache. UI-027 covered four omitted Garden Hub SVGs. The Welcome carousel still renders the four JPEGs referenced by its JSON. The audit also checked shell branding, the favicon and both manifest icons.

Run `npm run build` to generate the worker and verify the emitted UI requests, including query strings, against its precache. The initial corrected build verified 16 requests against 21 entries. This checks artifact consistency only.

Installed PWA checks passed during [8H4 acceptance](#8h4-developer-acceptance). Retain these checks for regression testing.

- Install online with a fresh profile and repeat from the previous build using Update now. Confirm the new worker controls the app. Close all windows, disconnect and cold-start without relying on a warm HTTP cache.
- Check navigation and action icons, branding, Welcome slides and all four Garden categories. Scroll lazy images into view and expand collections. Confirm no failed font or image requests.
- Simulate a missing Garden SVG separately. Confirm a decorative flower replaces the broken image without shifting the card or obscuring identity, lock, draft controls or navigation.
- Review cache contents for unexpected PlantDB or user media entries.

## 8H4D.2.1 — Static asset revision integrity

The original generated worker had 19 null revisions. The PWA plugin exempted the entire Vite output directory prefix `assets/`, which also contains 13 stable public URLs. These were two branding SVGs, two application icons, four Garden illustrations, Welcome slide JSON and four Welcome JPEGs. HTML and the web manifest already had content revisions.

After the correction, `npm run build` checks 15 content revisions against file bytes and permits null revisions for six filename-hashed outputs (three scripts, one stylesheet and two icon fonts). The UI request checks still cover 16 exact requests.

**Controlled comparison.** Build twice with identical build metadata, separate output directories and a temporary copy of `public/`. Between builds append only a newline, `<!-- revision integrity comparison -->` and a newline to the copied `assets/img/garden/placeholders/flowers.svg`. Both generated workers contained the same 21 URLs. The SVG revision changed from `f679b9b7145dbb019434730db34538a4` to `199ab80cd356ed14c3381fe2c36fd91b`. All other 20 entries matched. These values record the experiment and are never configured as revisions.

**Developer acceptance.** Upgrade an installed PWA from a build with the old cache keys. Check Later and Update now, then cold-start offline after activation. Verify same-path artwork changes appear and Welcome, Garden cards and Bootstrap Icons remain available.

## 8H4 developer acceptance

**Accepted December 16, 2026.** The developer completed GARDEN-V1-8H4 production integration and cross-device acceptance. The 8H4D.3 sessions cover the roadmap’s 8H4E transfer and recovery checks. Emergency restoration when ordinary startup fails remains in 8H5.

The developer reported 1,254 Vitest and 59 Playwright tests passing. The production build verified 16 offline UI requests against 21 precache entries, with 15 content revisions and six hashed filenames. Both production builds used clean source `90d1992cae55e2e49099cbffbc3269f71fd07672` (0.0.3-alpha).

| Group | Verified behavior |
| --- | --- |
| A — Upgrade | Hostinger automatically deployed `20261216-041139-5a5b2a13` from GitHub. The existing Linux Chrome PWA detected the waiting update after refresh. Later and Update now worked. Five Gardens survived the upgrade and Manage Backups opened. |
| B — Offline startup | After disconnecting and reopening, Welcome photos, Garden Hub illustrations, Bootstrap Icons and navigation worked. UI-027 passed on desktop, phone and tablet. |
| C — Offline restoration | Desktop backup creation, validation, cancellation, restoration of the original dataset and replacement with the 239-record sample passed. Settings showed success and the expected missing Location warning. Data persisted after offline restart without replaying feedback. |
| D — Recovery and updates | Reloading at Confirm Restore retained all 125 Gardens, reported interruption once and left only the control and active databases. During a second update, preparation disabled Update now. Cancellation restored it. Later and activation worked, and build `20261216-045829-529f7cc9` retained all 125 Gardens. |
| E — Android | Both installed Chrome PWAs passed offline startup, creation, validation, restoration and restart persistence. The S22 refused activation while another Garden tab was open and succeeded after it closed. HTTPS testing showed no storage estimation warning. |

The desktop sample reached the Galaxy S22 (SM-S901U1, Android 16, Chrome 159.0.8154.58) by email. A phone-generated backup transferred by Bluetooth to the Samsung SM-T397U (Android 9, Chrome 138.0.7204.179) validated and restored offline without manual renaming. The tablet retained the 239 records after restart. See the [Android filename observation](PARKING_LOT.md#android-backup-downloads-with-a-double-extension-sgazip).

Cross-instance update activation remains unverified. The interrupted restore test exercised pre-confirmation recovery. UI-028 and UI-029 remain for 8T.

## 8H5 developer acceptance

**Accepted December 16, 2026.** Reported verification during 8H5 included 1,312 Vitest tests across 108 files, 59 Playwright tests, a production build and offline asset verification. The developer passed all ten desktop scenarios in Vivaldi on Linux using disposable local data.

| Cases | Verified behavior |
| --- | --- |
| ER-01, ER-02 | Missing active or control database opened recovery without silently adopting or replacing data. |
| ER-03, ER-04 | Invalid archive rejected. Cancelling a valid preview left both actions available and created no production database. |
| ER-05, ER-10 | The canonical archive restored 239 records including 125 Gardens. Settings showed success and the expected missing Location warning once. Data persisted with one active dataset and cleared recovery state. |
| ER-06, ER-07 | Factory Reset required fresh acknowledgment after cancellation. Reset initialized defaults, retained device preferences and opened Welcome with a one-time backup reminder. |
| ER-08 | A competing session blocked reset. Closing it allowed retry and reset. |
| ER-09 | Closing the tab at entry to `activate()` after verified staging left the fresh installation active. Startup removed staging, cleared the previous pointer and recovery marker, and warned in Backup & Restore. The warning was subsequently revised to clarify that the backup was never activated. |

**PWA-ER-01 passed offline** in the installed Linux Chrome 159 PWA. The production repository recorded version `0.0.3-alpha`, build `20261216-212148-d2320d2d`, source `e86072d914bde58250b9bc10bea0808bf4805e3e`. With the active database removed, service-worker-controlled startup reported `GARDEN_DATABASE_MISSING`. The developer verified local SGA preview, Reset and Restore, automatic restart to Settings, both expected alerts, access to 125 Gardens and persistence without repeated alerts on another offline reload.

Android emergency recovery remains untested. [8H4](#8h4-developer-acceptance) covered ordinary offline restoration on both Android devices.

## 8I WebP benchmark acceptance

**Accepted December 19, 2026.** Use native Canvas WebP for V1. See [8I3](TECH_SPEC.md#8i3-encoder-decision) for the 8J defaults. The development route `/dev/webptest` now runs only the native Canvas and IndexedDB bench. The comparison below records the original 8I measurements. No production media stores changed.

### Encoder comparison

Display encodes at quality 80 with a 1920 px maximum edge. Each row compares the same resized input. Times exclude initialization, decoding, resizing and storage.

| Device and input | Canvas ms | jSquash 1.5.0 ms | Canvas bytes | jSquash bytes |
| --- | ---: | ---: | ---: | ---: |
| Linux desktop, exidor-large.jpg | 343.9 | 446.8 | 92,246 | 92,126 |
| Galaxy S22, 914.jpg | 612.9 | 984.7 | 817,874 | 817,930 |
| Galaxy S22, 648.jpg | 368.2 | 520.9 | 410,242 | 410,342 |

Canvas encoded these photographs faster at similar sizes and avoids shipping a WASM codec. Results are sample observations. Peak memory was unavailable. The S22 runs used a non-secure origin and do not establish installed-PWA offline behavior or support across browsers.

### IndexedDB stress testing

- Desktop ST-01 through ST-08 and ST-09A/B passed per developer acceptance. ST-09C cleared 750 stored photo pairs from the disposable benchmark database.
- Galaxy S22, Vivaldi (ST-10). The 10-photo batch of 12 MP JPEGs saved all 10 in 9.673 seconds with zero failures or skips. The 79,197,384 source bytes produced 10,586,076 bytes of display and thumbnail Blobs (86.63% reduction). All six earlier records remained, for 16 total.
- **8J follow-up.** The earlier S22 picker stopped at 100 selections. The benchmark reported 6 saved and 94 failed. A page reload lost the per-file errors. The persisted six included one 50 MP and five 12 MP images. The cause is unknown. The smaller run establishes ordinary import feasibility only. Keep large-batch failure handling open for 8J and avoid inferring a universal selection limit.

## 8J1F — Integrated acceptance

**Automated coverage.** [Media integration tests](../src/storage/dexie/mediaOperations.test.js) use service writes, real SGA export and staging, authorized activation and startup recovery against fake IndexedDB. The canonical browser fixture starts with empty Media, so the tests build populated states independently.

- Restore an older same-collection archive or force rollback by changing a staged tag after the pointer switch. Verify the active registry binding, tag, association, thumbnail reference and both image variants. A later photo becomes unassociated on acceptance and stays available on rollback. A failed save remains unassociated until explicit retry. Its original failed operation stays terminal.
- Preserve a backed-up tombstone and residual bytes until authorized deletion retry. A completed deletion followed by an older restore leaves the active record missing its binaries. Saving again cannot silently fill the gap.
- Change ownership during restart, attempt fresh-install replacement after an interrupted first photo save, and exercise confirmed emergency restore with a newer local pair. Verify isolation and preservation. [Startup](../src/storage/dexie/mediaDatabase.test.js) and [restore](../src/storage/dexie/backupActivation.test.js) tests also cover ambiguous control rows.

**Resolved 8J1F decision — historical snapshots.** The active Garden snapshot supplies deletion history. The automated regression exports an active photo, injects a failed binary removal after the tombstone commits and verifies `MEDIA_DELETE_INCOMPLETE` and `deleted-residual`. After confirmed restoration of the earlier SGA and startup acceptance, the original metadata is active again. A verified pair yields `available`. A corrupted display or foreign-collection pair yields `invalid`. The pair is preserved and the deletion operation remains failed. The separate post-deletion export case verifies that restoring a tombstone continues to prevent automatic reconnection. See the [V1 snapshot contract](TECH_SPEC.md#media-availability-and-recovery).

**Remaining developer browser checks** using disposable profiles and prepared photo data

- On desktop and the target mobile browser, restore an older SGA with populated Media, reload offline and verify physical database identities, persisted WebP bytes, unassociated photos and retirement of only the previous Garden.
- Exercise real Web Locks with two tabs or an installed PWA and a tab. Check contention during reconciliation and restore, then close or suspend the owner and verify lock release and recovery. Navigate during a scan and inspect current progress from a fresh subscriber.
- Interrupt the browser between commits and after activation. Exercise genuine storage pressure, background suspension and blocked database deletion. Verify startup, rollback, retained pairs and explicit retries against actual browser transaction durability and quota behavior.

## 8J2C — Browser coverage reference

Vitest covers container limits, batch accounting, cancellation, quota errors and coordinated storage with simulated browser codecs, locks and IndexedDB. Use the cases below for targeted investigation on disposable profiles. For routine alpha acceptance, follow the [8J2E plan](#8j2e-combined-media-acceptance).

- On the S22 and desktop, import single photos and large mixed batches offline. Check orientation, true 64 MP boundaries, corrupt files, peak memory, processing time as the gallery grows and responsiveness during cancellation.
- Reselect the batch, verify stored IDs and metadata, cancel an editor and check that no draft associations were published. Reload offline and confirm completed imports persist.
- Race two tabs and an installed PWA near both limits. While decoding, verify Garden edits, navigation, usage reads and reconciliation remain available. Confirm a second import, save, deletion or limit change is blocked until the batch exits. Check lock release after cancellation and failed writes. Test intermittent estimate outages after a successful reading. Check real Web Locks, estimate lag, unavailable estimates, quota exhaustion, partial writes, interruption and retry. Check the 80% warning, device limit persistence through Garden restore and retained-pair accounting.

## 8J2D.2.7 camera acceptance

**Complete — December 26, 2026.** CAP-01 through CAP-08 accepted for the [Cover Photo camera](MANUAL_ACCEPTANCE.md#8j2d27-production-cover-photo-camera). CAP-01–03 established prototype feasibility. CAP-04–08 exercised production build `0.0.4-alpha+20261224-174112-e7dda366`.

- Galaxy S22 in Vivaldi — direct replacement and subtitle save, retake, cancellation, draft recovery, permission denial and retry, and file selection passed.
- Native camera limitation on the S22 — one of three external camera attempts returned a photo. On the other two, Garden restarted before receiving the file. Both drafts recovered the edits made before launch. Prefer in-app capture. Choose Photo remains available when permission is blocked.
- Installed S22 PWA — offline Quick Start creation, portrait and landscape previews, capture, persistence across relaunch and return online passed.
- Samsung SM-T397U (Android 9, Vivaldi) — both captures released their tracks. Processing took 2,560 ms and 2,173 ms with visible feedback. Only the accepted retake was imported. The replacement and subtitle saved together and the draft cleared.

CAP-05C.4 passed in INT-01. Include native camera cancellation, remaining creation flows, duplicate reuse, locked and read-only Gardens, device and storage failures, interruptions, desktop layout and accessibility in broader integration testing.

## 8J2D.2.8 build acceptance

Accepted December 27, 2026 on commit `4839a02` (0.0.4-alpha). Vitest passed 1,616 tests and Playwright passed 63. Both optimized builds passed offline verification (21 production and 25 diagnostic precache entries).

The desktop development index displayed all nine tools. On the Galaxy S22, diagnostic build `20261227-002309-7aacba6d` exposed the three approved tools. Camera recording and offline WebP benchmarking passed. After updating to production build `20261227-174152-1515c5c4`, the installed PWA reported current with an active controlling service worker. The badge and developer link disappeared and Garden camera capture still worked.

## 8J3 Gallery acceptance

Accepted December 29, 2026. Desktop and mobile checks covered batch import feedback, progressive thumbnails, selection and contextual Details. Desktop navigation during import preserved progress. On mobile, closing a summary no longer blocks the next import. Desktop sorting and year filtering passed.

### 8J3C.2 viewer acceptance

All four desktop checks passed. The mobile viewer passed swipe navigation, pinch zoom and double-tap to full size. The toolbar now has one incremental zoom pair. The developer confirmed the simplified controls on desktop and gestures on mobile.

Before the toolbar correction (`3fa787f`), 1,641 Vitest tests and 63 Playwright tests passed. Both builds passed offline asset verification. Offline viewer reopening passed in INT-02. The lightGallery key request is pending separately.

## 8J2E Combined media acceptance

Accepted for alpha on December 29, 2026. All four primary workflows passed.

- **INT-01 passed.** Camera photo retention after cancelling Garden edits (CAP-05C.4).
- **INT-02 passed.** Offline persistence and viewing after relaunch.
- **INT-03 passed.** The desktop batch contained 24 photos from a Nextcloud share on another computer. Cancellation left 10 saved and 14 unprocessed. Retrying all 24 imported the remaining 14 and skipped 10 verified duplicates. No failures or duplicate photos appeared. List alignment is tracked as [UI-033](UI_ISSUES.md#ui-033--left-align-skipped-or-failed-photos) for 8T.
- **INT-04 passed for contention.** Two desktop tabs attempted to import different batches of 25 files. Tab 1 imported all 25. Tab 2 reported “Photo storage is busy. Try again later.” All 25 files remained unprocessed and storage added was 0 B.

Tab 2 closed before a retry, so cross-tab lock release after normal completion remains unverified. INT-03 exercised retry after cancellation. Storage pressure relied on existing automated coverage. No physical quota exhaustion test was reported.

## 8J4 acceptance through Cover Photo

**January 1, 2027.** Accepted through 8J4E.1. Garden Maps and expanded fixture acceptance remain pending.

- 8J4B–C. Association behavior exercised through Garden and Gallery workflows. Picker selection, keyboard focus and responsive layout passed. MU-01–06 passed, including uploads, duplicate handling and Android camera capture.
- 8J4D. GP-01–06, GV-01–03 and GA-01–03 passed. Verified Garden-scoped browsing, filtered storage totals and duplicate association reporting. The filtered sample had only 2026 photos with matching import and photo dates, limiting visible sort and year changes.
- 8J4E/E.1. CP-01–03 passed for Quick Start draft recovery, replacement, removal and cancellation after import. CP-04 passed in Chromium emulation and on physical Android with diagnostic build `20270102-032902-9679ddc4`. Both camera paths worked. Both captures remained in Gallery and only the final cover was linked.
- Reported verification for [8J4E.1](https://github.com/solacenetwork/solace-garden/commit/7f7ecdb80012b4694496e82572e5c7f7e6fcde2d) included 1,714 passing Vitest tests, both builds and both offline checks. Six stale Playwright failures were resolved in [two specs](https://github.com/solacenetwork/solace-garden/commit/734b63a325f01f3bb400950085d73258a0aefccc). Copilot reported 22/22 focused and 63/63 full. Revisit keyboard activation in the [8T accessibility group](#playwright-interaction-coverage).
