# Backup & Restore Prototype

**Status:** Planning baseline, December 2, 2026. GARDEN-V1-8H1–8H3; production activation belongs to 8H4. This document consolidates the previously discussed four-area test bench concept, the 8H1A source audit and 8H1A.1 ZIP feasibility benchmark. Layout details are a proposed implementation design, not a previously accepted visual mockup.

Related: [TECH_SPEC.md §7](TECH_SPEC.md#7-backup-and-restore-confirmed-v1-policy-implementation-pending), [ROADMAP.md](ROADMAP.md), [TESTING_NOTES.md — ZIP benchmark](TESTING_NOTES.md#8h1a1--zip-library-feasibility-benchmark), [PARKING_LOT.md](PARKING_LOT.md). TECH_SPEC owns the portable format and production safety contract; this document owns the development tool design.

## 1. Purpose and boundaries

Create a standalone development-only page at `/dev/backup` to exercise reusable backup services against real current-format data without risking the active Garden dataset. The page is a diagnostic workbench, not the final gardener-facing backup UI.

Data flow:

```text
Active Garden database (read-only)
        |
        v
Consistent snapshot -> portable ZIP -> independent validation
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

Display the resolved physical source name, schema version, read status, snapshot time and per-store inventory. Distinguish a live inventory from the captured export snapshot. Show counts for all seven stores, including zero counts, and total records.

| Store | Canonical fixture example |
|---|---:|
| gardens | 125 |
| gardenTemplates | 9 |
| locations | 3 |
| gardenTypes | 8 |
| notes | 29 |
| listItems | 48 |
| drafts | 17 |
| Total | 239 |

Counts are illustrative; derive actual values from the selected source. The protected Default Location and complete Garden Type catalog belong to the dataset. The control record is not exported.

Controls: Refresh inventory; Generate Backup ZIP; Download generated ZIP (or download as part of generation). Display progress, generated filename, payload/archive byte counts and elapsed time. Capture all stores in one read-only transaction; serialize/package outside the transaction. Capture approved effective portable preferences separately. Clearly state that queued, uncommitted edits are not part of the snapshot.

### Panel B — ZIP archive

Select a local ZIP using a file input; drag-and-drop may supplement it. Also allow the newly generated in-memory ZIP to become the selected archive without a disk round trip.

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

Filename: `solace_garden_backup_YYYY-MM-DD_HHmmss.zip`. Capture one instant; use device-local date/24-hour time for filename and precise UTC timestamp in manifest. No counter; names do not determine validity.

One application-owned definition drives export, validation and restore. Test its exact store set against the actual schema factory. The manifest describes the particular archive, never grants membership or increases limits. Empty supported datasets are arrays; no placeholders for future features. Portable configuration excludes all control pointers and device-local state. The implemented 8H1B contract APIs live in [`src/services/backup/`](../src/services/backup) and are documented in TECH_SPEC §7. Export only the effective boolean showWelcomeAtStartup; preserve recoverable draft exceptions. Optional ZIP metadata policy and production resource limits remain pending.

Archive admission must precede extraction: cap input, enumerate strictly to completion, verify exact raw/decoded member names and count, check allowed features and declared limits, preflight local header agreement and overlaps, check contiguous local ranges and equal STORE sizes. Strict mode alone is insufficient. Extract sequentially into bounded writable sinks with CRC and cancellation, verify actual lengths before parsing. See TECH_SPEC and benchmark notes for details. Production byte/record ceilings require device measurements; benchmark thresholds are not production defaults.

The standalone `BackupValidator.validate(file)` returns structured errors/warnings and statistics; `isValid(file)` uses the same engine. Distinguish archive validity, recoverable draft/reference warnings and restore feasibility. No writes during validation. Preserve incomplete drafts and intentionally stale Template Location references; do not impose create/edit operation restrictions on persisted records.

## 4. Implementation sequence

| Slice | Workbench deliverable |
|---|---|
| 8H1A / 8H1A.1 | Source audit and ZIP feasibility benchmark reviewed; library selected. |
| 8H1B | Shared backup definition, manifest, portable preferences, filename and current record validation implemented. Accepted December 3, 2026: schema coverage, 239 records with zero errors and one expected warning; full Vitest and desktop Playwright passed. |
| 8H1C | Consistent read-only snapshot and reusable export service. |
| 8H1D | Dev-only route with source inventory, export/download and initial safe archive inspection. |
| 8H2 | Standalone validation, owned sandbox restore/readback, comparison, failure simulations and regression tests. |
| 8H3 | Prototype gardener-facing preview, replacement confirmation, progress and validation feedback using sandbox only; desktop/mobile UX acceptance. |
| 8H4 | Production integration, quota/staging/activation/recovery and proportionate single-instance safeguards; not a capability of this bench. |

These lettered subdivisions are planning details, not additional Monday.com milestones. Adjust internal sequencing if implementation evidence requires it without weakening isolation.

## 5. Acceptance checklist

### 8H1 — source and export

- [ ] Existing populated and fresh initialized sources can be read without creation, upgrades, seeds, pointer changes or record writes.
- [ ] A coordinated multi-store mutation is observed entirely before or after commit, not partially.
- [ ] Seven-store inventory and export coverage match actual schema; empty stores and system records included.
- [ ] Canonical 239-record fixture exports with exact membership, counts, UTF-8 bytes and approved filename.
- [ ] Generated ZIP can be downloaded and selected again; safe inspection displays actual metadata.
- [ ] Source and control state remain unchanged.
- [ ] Production build does not emit dev-only page/fixtures/failure controls or precache them; production /dev/backup cannot expose bench.

### 8H2 — validation and sandbox

- [ ] Standalone validation changes no storage; identical validator used by restore.
- [ ] Canonical and minimal datasets round-trip with exact record values and IDs; preserve incomplete drafts and intentional stale references.
- [ ] Missing/extra/duplicate members, unsafe paths, malformed/truncated ZIPs, unsupported methods/encryption, local/central mismatch, overlapping/unlisted records, false sizes, CRC failures, malformed JSON, duplicate IDs and invalid mandatory references produce appropriate errors.
- [ ] Count, input and actual output budgets reject controlled excess; cancellation stops work and closes resources.
- [ ] Manifest mismatches, Unicode byte counts and optional/null record fields are tested under the approved current contract.
- [ ] Quota/write/readback failures never alter source/control data; failed sandbox cleanup is reported.
- [ ] Reset/delete cannot target real Garden or control databases, including through forged names.
- [ ] Readback comparison reports deliberate differences and passes for unchanged data.
- [ ] Existing direct Chromium/Playwright storage-state fixtures remain independent of ZIP restore; synthetic portable fixtures may supplement them.

### 8H3 — workflow acceptance

- [ ] Desktop and phone layout, keyboard navigation, focus, progress, warnings, error messages and cancellation are usable.
- [ ] Preview communicates replacement scope and differentiates valid/warning/invalid from quota feasibility.
- [ ] Confirmation and failure flows operate only on sandbox; no actual active-pointer write or preference application.
- [ ] Offline processing, physical LAN/phone compatibility and realistic resource behavior are measured where supported; distinguish tested environments from unverified ones.

Full installed-PWA cross-device production transfer and recovery acceptance belongs to 8H4; media workloads and integrated stress belong to 8J/8N.

## 6. Outstanding decisions

- Optional ZIP metadata allowlist and production byte/record limits.
- Sandbox ownership/cleanup across bench reloads, if needed.
- Final visual placement and diagnostic presentation during prototype acceptance.
- Production activation fencing, pending-edit handling and rollback retention in 8H4.

Workbench implementation and milestone acceptance remain pending.


## 8H1C — Reusable source and export implementation

Implemented December 3, 2026; developer acceptance pending. The ready storage session supplies `backupSnapshotSource`; call `capture({ signal })` to retain a detached capture for future sandbox comparison, then pass it as `snapshot` to `exportBackup`, or pass the source for immediate capture. See TECH_SPEC §7 for API, failure and ownership details. The ZIP generator has no Dexie, routing, download or control-database dependency.

The canonical fixture remains unchanged: 125 Gardens, 9 Templates, 3 Locations, 8 Types, 29 Notes, 48 List Items and 17 drafts, total 239. Its `STALE_TEMPLATE_LOCATION` warning remains attached to Temporary Garden Setup; export preserves the reference. With effective Welcome true, compact payload sizes are 45 configuration, 68,856 Gardens, 3,622 Templates, 554 Locations, 533 Types, 8,905 Notes, 13,070 List Items and 8,778 drafts: 104,363 payload bytes and 106,052 ZIP bytes for the fixed test timestamp/current version. Manifest is additional to the eight payloads; sizes exclude ZIP overhead and manifest itself.

Developer acceptance for this slice:

- Review read-only handle ownership, transaction scope and service APIs.
- Confirm populated and fresh initialized sources export with the inventories above.
- Confirm warning-bearing data is preserved and invalid data fails without an archive.
- Exercise HTTP LAN/offline and target-device ZIP generation when 8H1D exposes the service.
- Run developer Playwright storage regressions; Codex has not run browser E2E.

8H1D will add the isolated development test bench. No `/dev/backup`, independent untrusted archive validator, sandbox restoration, activation or preference application exists yet. 8H1 and 8H remain open. No UI convention was introduced.
