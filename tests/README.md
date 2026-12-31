# Local Playwright browser testing

Step 5.5 provides repeatable Chromium checks without using Codex to drive the
browser. Run the tests locally from the repository root; no GitHub Actions
workflow is required.

## Run test groups

| Command | Scope |
|---|---|
| `npx playwright test tests/e2e/navigation/shell-navigation.spec.mjs` | Simple/Standard navigation, More and Drawer keyboard behavior, deep links, and mode persistence |
| `npx playwright test tests/e2e/gardens/gardens-hub.spec.mjs` | Garden lifecycle classification, section ordering, and navigation |
| `npx playwright test tests/e2e/gardens/garden-identity.spec.mjs` | Inline Garden Visual Identity and Edit Garden persistence |
| `npx playwright test tests/e2e/gardens/quick-start.spec.mjs` | Create from chooser through Quick Start; verify persistence across reload |
| `npx playwright test tests/e2e/gardens/templates.spec.mjs` | Template save/reload/delete, Advanced application, and deleted-Location fallback |
| `npx playwright test tests/e2e/gardens/lifecycle-deletion.spec.mjs` | Garden lifecycle transitions, unlocks, confirmed deletion, and association cleanup |
| `npm run test:e2e:smoke` | Restored IndexedDB fixture and populated page rendering |
| `npm run test:e2e:layout` | Scrolling and bottom-control reachability |
| `npm run test:e2e:lists` | Tasks and Wish List create/edit/complete/order and deletion workflows |
| `npm run test:e2e:notes` | Note create/edit/discard persistence and editor scroll/focus accessibility |
| `npm run test:e2e:delete` | Deletion confirmation and persistence only |
| `npm run test:e2e` | Entire suite |
| `npm run test:e2e:report` | Open the last HTML report |

Use the underlying Playwright CLI for a particular test or matching name:

```bash
npx playwright test tests/e2e/layout/ --grep "short desktop"
npx playwright test tests/e2e/layout/ --grep "mobile-width"
npx playwright test tests/e2e/layout/ --grep "standard"
npx playwright test tests/e2e/lists/delete.spec.mjs --grep "/tasks"
npx playwright test tests/e2e/lists/workflows.spec.mjs
```

Playwright starts Vite at `http://localhost:5173` if needed. The config
allows 90 seconds for Chromium launch on slower hardware. A failed test
generates a screenshot and trace, available through the HTML report.

## Accepted standardized development dataset (November 30, 2026)

`tests/fixtures/sample-data.json` contains 240 payload records plus the Garden collection identity, main configuration, collection registry entry and independent Media identity. Garden schema version 4 adds empty `media`, `gardenMedia` and `tags` stores. The portable `octet.sga` fixture contains the same Garden dataset without photo binaries. The payload comprises 125 Gardens, 13 Garden creation drafts, one Garlic edit draft, 9 Templates, 3 Locations, 8 Garden Types, 24 Tasks, 24 Wish List items, 29 Notes and 4 Note drafts. The developer accepted the populated fixture after named-profile restoration and targeted manual checks; static ledger comparison passed. TP-009 intentionally references a deleted Location. This is the single authoritative populated fixture for automated Playwright coverage, fixture-contract Vitest coverage, feature development and manual regression testing. See [manual acceptance](../docs/MANUAL_ACCEPTANCE.md) and [testing notes](../docs/TESTING_NOTES.md). Capture/commit before switching machines, pull and restore into a closed dedicated `solacegarden` profile on the other machine. This is development-only data, not the future production backup format.

## Fixture isolation

Every populated test loads `tests/fixtures/sample-data.json` into a new
non-persistent browser context. Tests may edit or delete records there without
changing the committed JSON file or the fixture-authoring browser profile.

The developer utilities accept a fixture filename relative to `tests/fixtures/`.
With no filename they use `sample-data.json`; explicit filenames remain supported:

```bash
node tests/scripts/capture-fixture.mjs
node tests/scripts/restore-fixture.mjs
node tests/scripts/capture-fixture.mjs review.json
node tests/scripts/restore-fixture.mjs review.json
```

Capture uses the existing `tests/.chrome-fixture-profile/` authoring profile by
default. Select a separate, named test-only profile with `--profile`:

```bash
node tests/scripts/capture-fixture.mjs sample-data.json --profile sample-data
```

Named profiles live below `tests/.chrome-fixture-profiles/` and are ignored by
Git. Profile names may contain letters, numbers, hyphens, and underscores. The
capture utility accepts only named test profiles, not arbitrary profile paths.
Capture never clears a profile. To start clean, close Chromium and choose a new,
unused profile name. A developer may manually remove an obsolete test profile
while Chromium is closed if it is no longer needed.

Start Vite at `http://localhost:5173` before running either utility. Capture
waits until the application shell confirms successful storage initialization,
then leaves Chromium open for fixture authoring. Before pressing Enter in the
terminal, finish the active edit and navigate away from a draft editor or
confirm that its saved status is visible. Draft autosaves are asynchronous and
the application has no public pending-save signal for the utility to await.
Capture therefore does not guess with a fixed delay.

Before writing, capture validates the application origin, control database and
main configuration, collection identity, registry ownership of both active databases, singleton Media identity, empty Media data store, current native
database versions, stores, index uniqueness, SGA dataset validity, records needed for summary calculations,
and important relationships. Structural errors abort without replacing the
destination. Recoverable states, such as a Template whose custom Location was
deleted or an unfinished Garden draft containing an unavailable Garden Type,
are printed as informational warnings and do not block capture. Malformed draft
fields and incomplete or conflicting seeded catalogs remain blocking errors.
Draft validation covers the current persisted structure and value types, not
whether unfinished form content is ready to be finalized.
The write uses a temporary sibling file followed by replacement, so a failed
write does not truncate an existing fixture.

Both capture and restore print record counts; Garden lifecycle and open/closed
counts; Garden and Note draft counts; Task and Wish List completion and Garden
association counts; Note association counts; catalog counts; and the number of
localStorage entries. Note bodies and other record payloads are not printed.

Without --profile, restore validates the source JSON before launching Chromium,
restores it into a new non-persistent context, follows the configured active database rather than
choosing a name by prefix, waits for successful application initialization,
and compares restored store counts with the snapshot. Interactive changes in
that context disappear when the utility closes and never change the source
fixture or an authoring profile.

### Optional sample photos

Run `node tests/scripts/restore-fixture.mjs --with-media` to inspect the base
fixture with the photos from `tests/fixtures/sample-media.json` and the WebPs
in `tests/fixtures/sample-media/`. The base snapshot still requires empty
`mediaData`. The utility checks the files before launch, verifies the base
restore, decodes the images and adds the original bytes as WebP Blobs. It
reloads Garden and compares persisted bytes, metadata, covers, tags and
associations with the expected records.

Use `--with-media --profile media-review` for a dry run. Adding `--force`
replaces that dedicated profile after the disposable trial succeeds. Keep
media review separate from capture because capture requires empty binary storage.

### Simulate missing Sunflowers images

Start Vite with `npm run dev`. Run one command at a time, then press Enter
in the terminal to close the isolated Chromium session before the next check.

```bash
node tests/scripts/restore-fixture.mjs --with-media --missing thumbnail
node tests/scripts/restore-fixture.mjs --with-media --missing display
node tests/scripts/restore-fixture.mjs --with-media --missing both
```

Each run verifies the complete restore first. It then removes only the selected
Blob fields from the Sunflowers cover photograph
(`8faddc14-44f6-4eb6-bae2-a8b684882e72`) in the temporary database. The
script checks the remaining bytes and records, reloads Garden and verifies
them again. Look for the Garden and photo IDs in the terminal. Open the
Gallery tile for `pexels-romakaiuk-4912037.jpg` even when it shows Unavailable.

| Missing | Gallery tile and Sunflowers cover | Viewer |
| --- | --- | --- |
| Thumbnail | Placeholders | Display image |
| Display | Thumbnails | Placeholder |
| Both | Placeholders | Placeholder |

`--missing` requires `--with-media` and rejects `--profile` and `--force`.
Run `node tests/scripts/restore-fixture.mjs --with-media` for a fresh complete
session. Reloading the simulated session does not regenerate images.

### Dedicated profile restoration

To continue authoring from an existing fixture, use a dedicated named profile:

```bash
# Dry run: validate fixture and report destination; no browser launch or writes.
node tests/scripts/restore-fixture.mjs sample-data.json --profile solacegarden

# Explicitly authorize restoration into the named test profile.
node tests/scripts/restore-fixture.mjs sample-data.json --profile solacegarden --force

# Continue authoring and capture using that same profile.
node tests/scripts/capture-fixture.mjs sample-data.json --profile solacegarden
```

Persistent restoration defaults to dry run, even for a new profile. The
`--force` option requires an explicit `--profile` and authorizes replacing
existing storage in that dedicated profile. It does not bypass fixture
validation, destination checks or Chromium lock checks. Close Chromium first.
Symbolic-link destinations and existing Chromium lock markers are rejected.
The forced operation first checks restoration in a disposable context, then
uses Playwright's setStorageState API in the persistent context and verifies
the active database and store counts after application startup. It closes
Chromium before returning to the terminal. A failed persistent write is not
transactional; the input fixture remains unchanged. Do not use a personal
browser profile: storage-state replacement clears existing context storage,
including cookies, localStorage and IndexedDB. The script rejects unrelated
origins visible in the target context's storage snapshot. Keep only test data
in these profiles.

Normal interactive capture and isolated inspection release terminal input
after Enter and close their browser resources. These utilities remain
development-only Playwright fixture tools, unrelated to the application's
production ZIP Backup & Restore feature.

The fixture contains only `http://localhost:5173` storage and no cookies.
Playwright storage state preserves IndexedDB records without per-field
serialization and preserves origin localStorage preferences, including
interface mode and accordion state.

Keep the committed `sample-data.json` unchanged during automated runs. The
retained `sample-garden.json` is superseded and is not consumed by active tests
or utilities; it remains only until the developer archives it after acceptance.

### Accepted fixture workflow (November 29, 2026)

From the repository root, with Vite running at `http://localhost:5173`:

| Purpose | Command |
| --- | --- |
| Continue authoring | `node tests/scripts/capture-fixture.mjs sample-data.json --profile solacegarden` |
| Preview persistent restoration | `node tests/scripts/restore-fixture.mjs sample-data.json --profile solacegarden` |
| Authorize persistent restoration | `node tests/scripts/restore-fixture.mjs sample-data.json --profile solacegarden --force` |
| Inspect without persistent changes | `node tests/scripts/restore-fixture.mjs sample-data.json` |

Use `solacegarden` as the ongoing dedicated authoring profile; do not restore
before every capture. Restore only when intentionally initializing or replacing
the profile from a fixture. Close the authoring browser before forced restore.
Press Enter after edits/autosaves are complete to capture and exit, or to close
an isolated inspection session. Neither interactive script should require Ctrl+C
after normal completion.

Implementation: [36ad6e1](https://github.com/solacenetwork/solace-garden/commit/36ad6e1bbac98850a3d8f23717a6e9371cb17986)
adds shared argument parsing and stdin cleanup; [a975051](https://github.com/solacenetwork/solace-garden/commit/a975051b4849863eb806351b24f33f782225e8e9)
applies cleanup to capture; [79ca245](https://github.com/solacenetwork/solace-garden/commit/79ca2457088e67599d106af74c20b0947df9939a)
adds persistent restore, dry-run protection, disposable trial and verification.

Developer-confirmed FR-01–FR-06 all passed on November 29, 2026, using
`sample-data.json` with 125 Gardens. See [TESTING_NOTES.md](../docs/TESTING_NOTES.md)
for the acceptance evidence and scope limitations.

## Viewport cleanup and Step 6.5 Garden Identity

The original 40 viewport cases repeated the same bottom-reachability check over
five desktop sizes, four routes, and both interface modes. They are consolidated
into two representative cases: all four routes in Simple and Standard at
1280x600, and all four routes at a 390x844 mobile-width viewport. This keeps
route, mode, short-desktop, and mobile coverage while removing redundant
viewport permutations. The repeated cases at 1366x768, 1024x600, 800x600, and
768x480 were removed. The Note editor's eight
wheel/keyboard-by-mode-and-height cases are consolidated into one long-form
case that retains wheel scrolling and Tab reachability in both modes at
1366x600.

The Playwright config uses `viewport: null`; tests that exercise responsive
behavior set their CSS viewport explicitly. The Garden Identity spec adds three
synthetic Gardens to an isolated fixture snapshot for default, curated and
custom values. It checks independent inline accordions, remembered expansion,
live previews, custom icon validation, native color selection and independent
resets. Save Changes and Cancel checks compare IndexedDB with the reopened
editor, including name and description. At 390×844 the spec checks two color
columns, right-aligned chevrons, horizontal fit and access to Save Changes.

The focused `tests/e2e/navigation/shell-navigation.spec.mjs` covers Simple and
Standard destinations, More-menu Help/About/Settings links, browser history and
deep links, mode switching, and keyboard activation/focus behavior for the
header and responsive Navigation Drawer. It checks representative desktop,
phone, and medium viewports without duplicating Gardens Hub navigation tests.

The deletion suite continues to check both cancel and confirm behavior, plus
persistence after reload. Layout and Note editor checks are regression tests,
not fixes: investigate a failing case rather than disabling it or marking it
passed. Physical screen resolution is not always the browser's CSS viewport;
record the failing Chromium window's `window.innerWidth`,
`window.innerHeight`, `window.devicePixelRatio`, and selected interface mode
when reproducing a device-specific issue.

For day-to-day development, run the affected subset. Run smoke tests after
typical changes, and the complete suite at milestone acceptance.

**November 21 verification:** Garden Templates: **3 passed**; complete Playwright suite: **39 passed**. Template coverage uses isolated contexts based on the synthetic fixture; the missing-Location case adds its custom test records to an in-memory copy, and the committed fixture is unchanged.

**November 22 verification:** Garden lifecycle/deletion: **2 passed**; complete Playwright suite: **41 passed**. Tests use isolated contexts based on the synthetic fixture and do not modify the committed fixture.

**November 22 verification:** Shell navigation: **4 passed**; complete Playwright suite: **45 passed**. Navigation tests use isolated contexts based on the synthetic fixture; the committed fixture was not modified.

## Deployment utility tests (8G-D2)

Run `npx vitest run scripts/deploy.test.js` using the supported Node runtime.
These Node tests create disposable sibling source/deployment Git repositories
in OS temporary storage, including an initially empty clone. Injected filesystem
failures verify rollback and retained recovery files without touching actual
deployment contents. Never use the real `solace-garden-www` for implementation
testing. See [deployment procedure](../docs/DEPLOYMENT.md). Playwright and manual
publication/Hostinger acceptance remain developer responsibilities.
