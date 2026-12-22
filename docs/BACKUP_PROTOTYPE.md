# Backup & Restore Prototype

**8J2D.2.5 implementation update.** The [current contract](TECH_SPEC.md#7-backup-and-restore-confirmed-v1-policy-implementation-in-progress) includes photo metadata, Garden links and shared tags in SGA. The canonical Garden database holds 241 rows across eleven stores, including one Garden edit draft. Image binaries stay in the separate Media database. SGA counts 240 payload records because the collection identity travels in the manifest. The optional source device name is display-only. The acceptance results below describe 8H.

**Status:** 8H1 is accepted. The developer accepted 8H2, including 8H2D, on December 12, 2026. All required manual, Vitest and Playwright tests passed. Automated coverage satisfied the competing-operation protection requirement. Detailed screen-reader testing was deferred to the final accessibility audit.

8H3A regression passed with 1,160 Vitest and 59 Playwright tests. The developer accepted 8H3B on December 12, 2026. Manual, responsive layout, dialog, Vitest and Playwright checks passed. Production activation belongs to 8H4. This document consolidates the previously discussed four-area test bench concept, the 8H1A source audit and 8H1A.1 ZIP feasibility benchmark. Layout details are a proposed implementation design, not a previously accepted visual mockup.

Related: [TECH_SPEC.md §7](TECH_SPEC.md#7-backup-and-restore-confirmed-v1-policy-implementation-in-progress), [ROADMAP.md](ROADMAP.md), [TESTING_NOTES.md — ZIP benchmark](TESTING_NOTES.md#8h1a1--zip-library-feasibility-benchmark), [PARKING_LOT.md](PARKING_LOT.md). TECH_SPEC owns the portable format and production safety contract; this document owns the development tool design.

## 1. Purpose and boundaries

Create a standalone development-only page at `/dev/archivetest` to exercise reusable backup services against real current-format data without risking the active Garden dataset. The page is a diagnostic workbench, not the final gardener-facing backup UI.

Data flow:

```text
Active Garden database (read-only)
        |
        v
Consistent snapshot -> portable SGA -> independent validation
                                            |
                                            v
                                  Owned disposable sandbox
                                            |
                                            v
                                  Readback and comparison
```

- Never write to the active database or actual `solace-config` control store from this bench.
- Never switch active/previous pointers, run production restore activation, or apply imported localStorage preferences.
- Do not call ordinary write-capable startup/seed routines when opening the source. Fail closed if the existing schema does not match; do not create or upgrade the active database.
- Use the actual Garden schema factory for staging/sandbox creation, but a distinct sandbox naming namespace outside `solace-garden-data-*`. Deletion/reset must accept only sandbox handles issued and owned by the bench, never arbitrary names from user input, URLs or archives. Restart-persistent cleanup requires a separately established ownership mechanism.
- Exclude development-only UI, synthetic fixtures and failure controls from production assets and Workbox precache. Reusable production services remain separate from the dev route.
- Current-format operational integrity is mandatory. Obsolete alpha records, archive formats and sandbox fixtures are disposable; no compatibility migrations solely to preserve them.

## 2. Proposed page structure

Use existing Preact/Bootstrap conventions, a readable responsive layout, explicit headings, native accessible controls, and visible operation status. On desktop, panels may sit side by side where useful; on phones stack them in workflow order. The following is a functional layout, not a pixel specification.

### Panel A — Source database (read-only)

Display the resolved physical source name, schema version, read status, snapshot time and per-store inventory. Distinguish a live inventory from the captured export snapshot. Show counts for all ten payload stores, including zero counts, and total records.

| Store | Canonical fixture example |
|---|---:|
| gardens | 125 |
| gardenTemplates | 9 |
| locations | 3 |
| gardenTypes | 8 |
| notes | 29 |
| listItems | 48 |
| drafts | 17 |
| media | 0 |
| gardenMedia | 0 |
| tags | 0 |
| Total | 239 |

Counts are illustrative; derive actual values from the selected source. The protected Default Location and complete Garden Type catalog belong to the dataset. The control record is not exported.

Implemented 8H1D controls: Capture Snapshot; Generate SGA from retained snapshot; Download SGA; Cancel while capturing/generating. Display progress, generated filename, payload/archive byte counts and elapsed time. Capture all stores in one read-only transaction; serialize/package outside the transaction. Capture approved effective portable preferences separately. Clearly state that queued, uncommitted edits are not part of the snapshot.

### Panel B — Select an SGA

Select a local SOLACE Garden Archive (`.sga`, or renamed `.zip`) using a file input; drag-and-drop may supplement it. Also allow the newly generated in-memory SGA to become the selected archive without a disk round trip.

Display filename, input size, inspection status, supported format version where readable, member inventory, declared and verified sizes/counts as distinct values, manifest and configuration preview. Show unsupported features and errors without rendering untrusted content as HTML.

Controls:
- Inspect Manifest / Inspect Contents: use bounded archive admission and safe text/JSON previews; do not bypass structural checks to extract a suspicious member.
- Validate Backup: use the standalone storage-independent validator; no database writes or sandbox creation.
- Restore to Sandbox: enabled only for the selected archive after successful validation (warnings may be allowed by the contract). Invalidate previous results on selection change; bind validation to the exact selected archive.
- Cancel an in-progress cancellable operation; report cancellation distinctly from corruption or failure.

Inspection does not imply full validity. A valid archive does not imply sufficient device quota. No real restore/activation control is present.

### Panel C — Sandbox database

Display sandbox identity, lifecycle status, schema, actual restored counts, readback result and elapsed times. Populate a newly owned empty production-schema sandbox from validated records; do not seed first to conceal omitted system records. Preserve IDs, timestamps, values, meaningful array order and list sortOrder. Use transactional writes where appropriate and verify readback.

Controls:
- Restore to Sandbox (initiated in Panel B).
- Inspect Records: browse dataset rows/JSON safely, with bounded preview/pagination for large datasets.
- Compare Datasets: compare restored records by store and primary key to the validated archive; optionally compare to the original captured source snapshot when available. Do not compare against a later live source as if it were the same snapshot. Report missing/extra IDs and field differences, ignoring JSON object property insertion order but preserving meaningful array order.
- Reset Sandbox / Delete Sandbox: operate only on explicitly owned sandbox handles, with clear destructive-action labeling; no active-data deletion.
- On failed or cancelled staging, close handles and discard failed owned staging data or report cleanup failure explicitly. Keep an existing successful sandbox distinguishable from a failed attempt.

### Panel D — Results and diagnostics

Show operation status (idle, running, success, warning, invalid, failed, cancelled), structured validator results, record/path-specific error codes and actionable messages, counts, timings and comparison summary. Keep technical details expandable and copyable; do not expose raw sensitive record values in routine diagnostics unnecessarily. Use text and icons, not color alone. Provide a status announcement for assistive technology, predictable focus on errors/completion, and prevent overlapping workbench operations.

Show a clear persistent banner: **Development only — source read-only; restore targets disposable sandbox only.**

Failure simulations are development-only controls, preferably grouped in a collapsed section. Use injected adapters and tiny synthetic archives to exercise malformed ZIPs, invalid records, quota/write failures, readback mismatch and cancellation. Any activation/interruption experiments must use isolated control/data pairs, never actual pointers; full production activation testing belongs to 8H4. Do not intentionally exhaust disk or memory.

## 3. Shared services and archive contract

Use the selected exact `@zip.js/zip.js` 2.25.1 native core entry, workers disabled initially, STORE, CRC32 and the restricted archive profile in TECH_SPEC. JSZip was removed after comparison; see [merged dependency/documentation baseline](https://github.com/solacenetwork/solace-garden/commit/22817620d2197d9b961125d71537d3b7cc129841). Ajv is deferred; reuse pure shared JavaScript validators. Do not implement a general-purpose ZIP parser.

Approved initial members:

```text
manifest.json
solace.config.json
data/gardens.json
data/gardenTemplates.json
data/locations.json
data/gardenTypes.json
data/notes.json
data/listItems.json
data/drafts.json
```

Filename: `solace_garden_backup_YYYY-MM-DD_HHmmss.sga`. Capture one instant; use device-local date/24-hour time for filename and precise UTC timestamp in manifest. No counter; names do not determine validity.

One application-owned definition drives export, validation and restore. Test its exact store set against the actual schema factory. The manifest describes the particular archive, never grants membership or increases limits. Empty supported datasets are arrays; no placeholders for future features. Portable configuration excludes all control pointers and device-local state. The implemented 8H1B contract APIs live in [`src/services/backup/`](../src/services/backup) and are documented in TECH_SPEC §7. Export only the effective boolean showWelcomeAtStartup; preserve recoverable draft exceptions. 8H2A adopts the restricted exporter metadata profile and centrally configurable 100 MiB input and aggregate extracted-byte ceilings specified in TECH_SPEC §7. `.sga` is the user-facing extension; ordinary ZIP tools can inspect it and validity is independent of the extension.

Archive admission must precede extraction: cap input, enumerate strictly to completion, verify exact raw/decoded member names and count, check allowed features and declared limits, preflight local header agreement and overlaps, check contiguous local ranges and equal STORE sizes. Strict mode alone is insufficient. Extract sequentially into bounded writable sinks with CRC and cancellation, verify actual lengths before parsing. See TECH_SPEC and benchmark notes for details. Production byte/record ceilings require device measurements; benchmark thresholds are not production defaults.

The standalone `BackupValidator.validate(file)` returns structured errors/warnings and statistics; `isValid(file)` uses the same engine. Distinguish archive validity, recoverable draft/reference warnings and restore feasibility. No writes during validation. Preserve incomplete drafts and intentionally stale Template Location references; do not impose create/edit operation restrictions on persisted records.

## 4. Implementation sequence

| Slice | Workbench deliverable |
|---|---|
| 8H1A / 8H1A.1 | Source audit and ZIP feasibility benchmark reviewed; library selected. |
| 8H1B | Shared backup definition, manifest, portable preferences, filename and current record validation implemented. Accepted December 3, 2026: schema coverage, 239 records with zero errors and one expected warning; full Vitest and desktop Playwright passed. |
| 8H1C | Developer-accepted: full Vitest 1,037/1,037 across 89 files; full Playwright 57/57; source review passed; canonical 239 records, zero errors and one expected warning. |
| 8H1D | Implemented `/dev/archivetest`, `ArchiveTest`: source snapshot, SGA generation/download and generated manifest/inventory preview. Developer accepted December 9, 2026; independent archive inspection belongs to 8H2. |
| 8H2A | Restricted archive admission, extraction, shared limits and .sga exports. Developer accepted with all manual, Vitest and Playwright checks passing without regressions. |
| 8H2B | Standalone validator, selection, inspection and diagnostics accepted by the developer. |
| 8H2C | Owned sandbox restoration, readback, comparison, inspection and deletion accepted December 12, 2026. |
| 8H2D | Failure simulations accepted December 12, 2026. |
| 8H3A | Shared [Dialog and ConfirmDialog](UI_CONVENTIONS.md#reusable-dialogs) implemented. Regression passed with 1,160 Vitest and 59 Playwright tests. |
| 8H3B | Settings → Backup & Restore implemented. Test restores use disposable sandboxes. Developer accepted December 12, 2026. |
| 8H4A | Production staging and quota preflight implemented separately from the bench and Settings. |
| Remaining 8H4 | Production integration, activation/recovery and proportionate single-instance safeguards; not a capability of this bench. |

These lettered subdivisions are planning details, not additional Monday.com milestones. Adjust internal sequencing if implementation evidence requires it without weakening isolation.

## 5. Acceptance checklist

### 8H1 — source and export

- [ ] Existing populated and fresh initialized sources can be read without creation, upgrades, seeds, pointer changes or record writes.
- [ ] A coordinated multi-store mutation is observed entirely before or after commit, not partially.
- [ ] Ten-store payload inventory and export coverage match actual schema; empty stores and system records included.
- [ ] Canonical 239-record fixture exports with exact membership, counts, UTF-8 bytes and approved filename.
- [ ] Generated SGA can be downloaded and selected again; safe inspection displays actual metadata.
- [ ] Source and control state remain unchanged.
- [ ] Production build does not emit dev-only page/fixtures/failure controls or precache them; production /dev/archivetest cannot expose bench.

### 8H2 — validation and sandbox

- [x] Standalone validation changes no storage; identical validator used by restore.
- [x] Canonical and minimal datasets round-trip with exact record values and IDs; preserve incomplete drafts and intentional stale references.
- [x] Missing/extra/duplicate members, unsafe paths, malformed/truncated ZIPs, unsupported methods/encryption, local/central mismatch, overlapping/unlisted records, false sizes, CRC failures, malformed JSON, duplicate IDs and invalid mandatory references produce appropriate errors.
- [x] Count, input and actual output budgets reject controlled excess; cancellation stops work and closes resources.
- [x] Manifest mismatches, Unicode byte counts and optional/null record fields are tested under the approved current contract.
- [x] Quota/write/readback failures never alter source/control data; failed sandbox cleanup is reported.
- [x] Reset/delete cannot target real Garden or control databases, including through forged names.
- [x] Readback comparison reports deliberate differences and passes for unchanged data.
- [x] Existing direct Chromium/Playwright storage-state fixtures remain independent of SGA restore; synthetic portable fixtures may supplement them.

### 8H3A — reusable dialogs

8H3A supplies the [shared dialog components](UI_CONVENTIONS.md#reusable-dialogs). 8H3B owns the restore prompt and starts a sandbox restore only on confirmation. Cancel, Close and Escape leave the preview intact.

The developer reported 1,160 Vitest and 59 Playwright tests passing. See [testing notes](TESTING_NOTES.md) for the additional browser component checks.

### 8H3B — sandbox workflow acceptance

**Superseded for Settings by 8H4C.2.** Settings now replaces real Garden data. Use the [production checklist](TESTING_NOTES.md#8h4c2--production-restore) with disposable data. The following checks describe the earlier sandbox milestone only.

Open Settings → Manage Backups. Close returns to Settings and preserves the original workspace reference. Direct entry at `/settings/backup` returns to Settings. The page runs locally, including in a production build. The separate development bench retains its diagnostic controls.

1. Download an SGA and confirm the file is present. A download request alone cannot establish that the browser saved it. Keep the readable archive private.
2. Choose it under Restore. Check the local creation date, all ten record counts and any warnings. Try an invalid file and confirm the old restore action disappears. Validate independently in the third section and verify the restore selection stays intact.
3. Check the replacement warning and temporary notice. Verify Cancel receives focus, outside clicks leave the dialog open, and Escape, Close and Cancel return without writes. Only **Replace My Data** starts the test restore.
4. Verify the successful test copy disappears and active data, control pointers and preferences are unchanged. Exercise cancellation and navigation during work. Never delete a database based on a name alone. If removal cannot be confirmed, record the reported name for support.

- Desktop and phone layout, keyboard navigation, focus, progress, warnings, error messages and cancellation are usable.
- Preview communicates replacement scope and differentiates valid/warning/invalid from quota feasibility.
- Confirmation and failure flows operate only on sandbox; no actual active-pointer write or preference application.
- Offline processing, physical LAN/phone compatibility and realistic resource behavior are measured where supported; distinguish tested environments from unverified ones.

Full installed-PWA cross-device production transfer and recovery acceptance belongs to 8H4; media workloads and integrated stress belong to 8J/8N.

## 6. Outstanding decisions

- Measure resource behavior and reassess production ceilings in later acceptance.
- Sandbox cleanup remains session-scoped. Only production staging has durable ownership.
- Final visual placement and diagnostic presentation during prototype acceptance.
- Production activation fencing and pending-edit handling in 8H4. Retention follows the approved TECH_SPEC §7 lifecycle.

Area A/export diagnostics were accepted in 8H1D. Panel B and its diagnostics are described below.


## 8H1C — Reusable source and export implementation

Developer-accepted December 3, 2026: full Vitest 1,037/1,037 across 89 files; full Playwright 57/57; source review passed. Canonical export: 239 records, zero errors, one expected warning. The ready storage session supplies `backupSnapshotSource`; call `capture({ signal })` to retain a detached capture for future sandbox comparison, then pass it as `snapshot` to `exportBackup`, or pass the source for immediate capture. See TECH_SPEC §7 for API, failure and ownership details. The ZIP generator has no Dexie, routing, download or control-database dependency.

The canonical fixture remains unchanged: 125 Gardens, 9 Templates, 3 Locations, 8 Types, 29 Notes, 48 List Items and 17 drafts, total 239. Its `STALE_TEMPLATE_LOCATION` warning remains attached to Temporary Garden Setup; export preserves the reference. With effective Welcome true, compact payload sizes are 45 configuration, 68,856 Gardens, 3,622 Templates, 554 Locations, 533 Types, 8,905 Notes, 13,070 List Items and 8,778 drafts: 104,363 payload bytes and 106,052 ZIP bytes for the fixed test timestamp/current version. Manifest is additional to the eight payloads; sizes exclude ZIP overhead and manifest itself.

Developer acceptance for this slice:

- Review read-only handle ownership, transaction scope and service APIs.
- Confirm populated and fresh initialized sources export with the inventories above.
- Confirm warning-bearing data is preserved and invalid data fails without an archive.
- Exercise HTTP LAN/offline and target-device SGA generation through the 8H1D test bench.
- Run developer Playwright storage regressions; Codex has not run browser E2E.

8H1D now provides the isolated `/dev/archivetest` test bench. 8H2B adds independent archive validation. 8H2C adds sandbox restoration. Activation and preference application remain outside the bench. 8H1 accepted December 9, 2026; 8H remains open. No UI convention was introduced.


## 8H1D — SGA Test Bench implementation and manual acceptance

`/dev/archivetest` loads `ArchiveTest` from `src/dev/archivetest/ArchiveTest.jsx`. The SGA Test Bench has no legacy route aliases. `src/index.jsx` conditionally imports the page inside `import.meta.env.DEV` after the normal application storage initialization, supplying that exact session through `StorageProvider`. Recovery-required sessions render actionable unavailable-source feedback. The bench never initializes, seeds, upgrades or closes a source; normal application startup continues to own initialization and pagehide closure. No route is added to the production catalog or normal navigation. Vite eliminates the conditional import, page, styles and testing controls from production output and hence Workbox precache. Backup services remain reusable separately.

Area A and export-related Area D are implemented. Capture Snapshot uses the session's `backupSnapshotSource.capture({ signal })` and retains one detached snapshot in page-local memory. All ten payload stores come from `BACKUP_DEFINITION`, including zero counts. Physical name is available from the session; schema version comes from the last capture. Counts/timestamp explicitly describe historical captured state. Committed saved drafts are included; pending autosaves and uncommitted editor state are excluded. Welcome is read separately at generation time.

Generate SGA passes the exact retained snapshot to `exportBackup`, with no silent recapture. It displays filename, application/format versions, UTC export time, counts, exact and human-readable payload/media/SGA bytes, elapsed times, warnings, twelve-member inventory and safe formatted manifest text. This describes the generated archive; independent ZIP admission is not claimed. No record bodies are dumped or rendered as HTML. The expected `STALE_TEMPLATE_LOCATION` warning preserves the Temporary Garden Setup Template unchanged.

Only one capture/generation can run at a time; an immediate ref guard prevents double activation. Cancel aborts the owned controller; late cancelled/unmounted results are discarded. Reads, synchronous serialization and zip.js finalization may finish before cancellation is observed. Source unavailable, capture failure, invalid dataset, serialization rejection, writer failure, cancellation and download initiation failure are distinct. Failed recapture retains the earlier successful snapshot/archive with their original labels and timestamps; successful recapture invalidates the previous SGA. A generation retry discards previous output before starting. No persistent copy or global task state is created.

Download SGA uses the returned Blob and filename without capture or regeneration. The bench lazily owns one object URL per result and permits repeated downloads. Discard/unmount releases it immediately if unused or older than 30 seconds; a recently initiated URL is revoked after the remainder of that grace period so navigation/recapture does not revoke it during initiation. Browser feedback says download requested, never that a file was certainly saved. The temporary revocation timer retains the URL only. No network upload, preference writes, pointer changes, sandboxes or source writes occur.

Developer manual acceptance (all tests reported passed December 9, 2026; 8H1D and 8H1 accepted; 8H remains open):

- Open `/dev/archivetest` directly during Vite development on desktop and phone, including HTTP LAN access; confirm no normal navigation entry and no `/dev/backup` alias.
- With the canonical fixture, capture 239 records, generate an SGA, inspect the single expected stale Template Location warning and formatted manifest. With initialized minimal storage, capture nine system records, including zero-count user stores, and generate without warnings.
- Confirm eleven payload entries and twelve archive members, exact displayed byte totals, approved filename and repeated native downloads. Confirm ordinary Garden navigation and unchanged source records/pointers/preferences afterward.
- Exercise Cancel while capture/generation is active; retry, rapidly activate controls, recapture after generation, and navigate away. Confirm no overlapping work, misleading new success, obsolete SGA or database closure.
- Check unavailable storage feedback, narrow phone wrapping, keyboard access and target browser download behavior. Production build must contain no route, page/style or fixture/control assets and must not precache them. Do not deploy for this check.

## 8H2B — Selected archive and diagnostics

The [SGA Test Bench](../src/dev/archivetest/ArchiveTest.jsx) offers a local file picker with `.sga,.zip` hints and **Use Generated Archive** for the retained Blob. Local checks work even if snapshot capture is unavailable. The visible selection identifies its source, filename and size. Choosing a file again, even with identical name and size, clears previous results. The picker resets after selection to support retries. Successful recapture and generation retries discard selections tied to obsolete generated output. Independent local selections survive export operations.

Each check replaces the previous report and runs against the selected File or Blob. **Inspect Manifest** checks admission, CRC and the manifest. **Inspect Contents** also checks the configuration, array shapes, byte lengths and counts. **Validate Backup** independently runs the full [§7 validator](TECH_SPEC.md#7-backup-and-restore-confirmed-v1-policy-implementation-in-progress). The bench reports inspection separately from validity and distinguishes warnings, invalid input, runtime failure and cancellation. One operation guard covers capture, generation, download, selection and validation. Cancel and unmount suppress late results.

[ArchiveReport](../src/dev/archivetest/ArchiveReport.jsx) shows measured inventory alongside manifest declarations and presents the checked manifest and portable configuration as escaped text in native disclosures. Technical details show up to 50 errors and 50 warnings with bounded text previews. Record bodies are omitted. Results include elapsed time, status announcements and focus on completion. Restore to Sandbox is a separate action. There are no activation or preference application controls.

**8H2B developer acceptance.** The developer reported that all manual, Vitest and Playwright tests passed without regressions. The following checks remain useful for desktop and phone regression testing.

- Select generated and downloaded canonical and minimal exports, including a backup renamed to `.zip`. Confirm the canonical 239 records and stale Template Location warning, and nine minimal records without warnings.
- Compare inspection and validation, declared and observed values, text previews and keyboard focus. Check malformed data and cancellation, then retry.
- Switch between same-name files and generated output, regenerate and recapture. Confirm stale results disappear and overlapping operations are blocked. Verify unchanged source records, preferences and control pointers.
- Check phone wrapping, status announcements and production exclusion. Installed production PWA offline acceptance remains in 8H4.

UI review found no new shared convention. Existing PageHeader, Bootstrap buttons, file input, tables, disclosure and feedback patterns apply.

## 8H2C — Sandbox restoration and readback

The developer reported successful smoke and Playwright tests after the 8H2B terminology cleanup. The [SGA Test Bench](../src/dev/archivetest/ArchiveTest.jsx) remains development-only at `/dev/archivetest`.

**Restore to Sandbox** is enabled after successful validation of the current selection, including valid archives with warnings. The action revalidates the file and restores into a new empty sandbox. All bench operations share one guard. Results remain attached to the issuing session and original archive even after another selection, recapture or failed restore. Each success creates a separate [Panel C entry](../src/dev/archivetest/SandboxPanel.jsx) with database identity, schema, filename, elapsed time, warnings, actual counts and initial readback status.

**Compare Datasets** rereads the named sandbox and compares it with the private validated archive baseline. Generated archives also display the comparison made at restore time with the original captured snapshot. **Inspect Records** reads one record at a time from the chosen store, with previous and next controls. The preview uses text only and displays up to 8,192 characters. Technical comparison details report IDs and field paths. Routine diagnostics omit record bodies.

**Delete Sandbox** permanently deletes only that entry's owned database. Delete sandboxes explicitly before leaving. Unmount and non-persisted page exit attempt cleanup, but the browser can interrupt it. Cleanup failures remain visible during the session. No later session can delete by name. There is no production activation or sandbox ownership registry.

The developer accepted 8H2C on December 12, 2026. All manual, Vitest and Playwright tests passed, including desktop, phone and tablet acceptance.

- Restore generated and reselected canonical and minimal archives. Confirm 239 records with the expected stale Template Location warning and nine system records with empty user stores respectively. Check all seven counts, readback, comparisons, IDs, timestamps, list order and draft values.
- Check restore gating after inspection, failed validation and same-name selection changes. Cancel a restore and confirm previous successful entries remain identifiable. Recompare after changing the selected file.
- Inspect empty stores and page through populated stores. Check text escaping, narrow-screen layout, keyboard navigation, focus and status announcements.
- Delete one sandbox and verify other owned entries, active data, control pointers and preferences remain unchanged. Delete remaining entries before leaving.

UI review retained existing button, table, disclosure, select and feedback conventions. No new shared convention was introduced.

## 8H2D — Failure simulations

Developer accepted December 12, 2026. At `/dev/archivetest`, open **Diagnostics → Failure simulations**. Each button runs one independent check. No file selection is required. Only the synthetic archive and a disposable sandbox participate. Quota is simulated with an exception and requires no disk filling.

| Button | Expected diagnostic | Evidence |
| --- | --- | --- |
| Malformed ZIP | INVALID_ARCHIVE | No sandbox created |
| Invalid record | UNKNOWN_GARDEN_TYPE | Valid ZIP with an unknown Garden Type ID, no sandbox created |
| Quota failure | SANDBOX_QUOTA | Write stage, rollback true, deleted |
| Write failure | SANDBOX_RESTORE_FAILED | Duplicate primary key during bulk add, rollback true, deleted |
| Readback mismatch | SANDBOX_MISMATCH | One missing Location in detached readback, deleted |
| Cancel during write | AbortError | Automatic abort, rollback true, deleted |

### Manual acceptance

1. On desktop, phone and tablet, generate, validate and restore a backup. Keep the verified entry open. Record active data, control configuration, local preferences and database names in developer tools.
2. Confirm the disclosure starts closed. Use keyboard or touch to run each check. Confirm competing actions are disabled during execution and the announced result says **Simulation passed** with the expected code. Check the evidence above and readable wrapping. Treat any cleanup alert as a failure.
3. After each run verify no new database remains, the selection and validation are intact, **Compare Datasets** still passes for the earlier sandbox and inspection works. Check the active records, pointers and preferences against the baseline.
4. Restore again, compare both entries and delete them independently. Verify production has no bench route or simulation controls.

The existing disclosure, button and feedback conventions cover this workflow. No shared UI change is needed.
