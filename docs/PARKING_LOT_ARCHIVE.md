# Parking Lot archive

[Active Parking Lot](PARKING_LOT.md) · [Roadmap](ROADMAP.md) · [Milestone history](MILESTONE_HISTORY.md)

## December 29, 2026 review

These entries preserve the original proposals and the decisions that closed them. Historical wording may describe work as pending. Current behavior is documented in the linked specifications. For mixed proposals, only the settled portions are archived.

### Recover unsaved Garden edits

**Implemented in 8J2D.2.5.** The [durable edit contract](TECH_SPEC.md) preserves the latest committed edit snapshot independently of the saved Garden. Save Changes commits the edit and Cancel discards it. [INT-01](TESTING_NOTES.md#8j2e-combined-media-acceptance) also confirmed that cancelling leaves an imported photo available.

> **Status (November 19, 2026):** Deferred workflow improvement prompted by manual use; not a Step 6.5 or Step 7 implementation instruction.
>
> - **Terminology:** **Draft** means only a proposed Garden not yet officially created. An official Garden with pending edits is a **Garden with Unsaved Changes**. Do not call the latter a draft in the user interface.
> - Explore automatically preserving edits to an existing Garden locally across navigation, reloads, closed tabs, and later sessions **without committing those edits to the official Garden record**. Clearly indicate when work has been preserved but still needs **Save Changes** to update the Garden.
> - Keep explicit Save Changes and Discard Changes semantics. On returning to the editor, present preserved pending changes rather than silently losing them or silently applying them to the official record.
> - Preserve already committed Garden data, correct identity-field updates, and normal operational data integrity. Review interaction with navigation/Back links, standalone identity saves, and edit conflicts before scoping implementation.
> - The aim is to reduce editing friction and inconsistent navigation expectations created by the convenient autosave behavior of proposed-Garden Drafts; this is a future exploration, not approval of a specific storage design.

### Encoder comparison and file picker

**Decided in 8I and 8J2D.** Canvas WebP and native file selection replaced the earlier alternatives. The release-preparation reminder remains active.

> **Accepted December 19, 2026.** [8I selected native Canvas WebP](TECH_SPEC.md#8i3-encoder-decision). The [comparison results](TESTING_NOTES.md#8i-webp-benchmark-acceptance) remain available after removal of the comparison tool and its codec. Keep the development sample photographs until release preparation.
>
> - **Not preferred for browser runtime:** `imagemin-webp` is a Node/native-`cwebp` build-time option. `@stacksjs/ts-webp` (pure TypeScript, MIT, early 0.x) is an interesting portable fallback, but its simplified lossy encoder is explicitly not as compression-efficient as `cwebp`, and the source's preferred system-binary pathway is not available in an installed browser PWA.
> - **Research outcome:** The [application pipeline](TECH_SPEC.md#8j2-photograph-import) processes images sequentially and generates each thumbnail from the display derivative. The original picker recommendation was superseded by the 8J2D decision to use native browser file selection.

### Portable backup test bench

**Delivered in 8H.** The [backup prototype](BACKUP_PROTOTYPE.md) and production backup workflow superseded the planning entry. The isolated Wizard host remains open.

> The isolated backup prototype and production current-data foundation are now planned in 8H1–8H4; see ROADMAP and TECH_SPEC. Future synthetic portable fixtures can support repeated desktop/phone acceptance and isolated Wizard testing. Keep fixture data synthetic and retain existing direct IndexedDB Playwright fixtures; do not make all tests depend on SGA restore. The full Wizard test host remains deferred.

### Scale-aware Garden Maps

**Superseded for the initial editor.** The [visual layout proposal](PARKING_LOT.md) retains conceptual layouts and optional later advice.

> - The original scale-aware plan would have combined drawn garden dimensions with PlantDB plant dimensions (e.g., rejecting two large zucchini in a small radish area). That was judged too ambitious and exception-prone and is **superseded as the near-term Maps direction**.

### Collection identity and archive split

**Identity implemented in 8J1.** The [storage contract](TECH_SPEC.md#8j1-collection-and-media-identity) establishes the stable collection ID and name. The [8J roadmap](ROADMAP.md#8j-media-and-gallery) owns separate archives and mismatch handling. Delivery of 8J7 remains pending. Original creation dates, naming controls and selective restoration remain open.

> **Proposal for 8J and 8N discussion.** A collection includes all of a gardener’s records across gardens and seasons. Keep one active collection per installation for V1. Collection switching is outside this proposal.
>
> - Let the gardener optionally set or edit `collectionName` under **Settings → Data Storage**. Give each collection a stable internal UUID (`collectionId`) and an original creation date (`collectionCreatedAt`). Preserve all three across backup, restore and device changes. A restore creates a new physical database without changing the collection’s age or identity.
> - Consider keeping structured records, media metadata and stable photo references in the SOLACE Garden Archive (`.sga`). Store optimized images and thumbnails separately in optional SOLACE Garden Media Archives (`.sgma`), potentially grouped by year. A gardener could restore years of records on a phone and bring back only selected photographs. Show placeholders for missing media and reconnect matching photos by ID when imported. Distinguish unavailable photos from intentional deletions.
> - Include collection identity in both manifests. Validate archive contents and match by ID even if the collection or file was renamed. Warn and stop before mixing collections. Decide how a records-only restore protects existing local photos before implementing it.

### Wizard navigation and stepper

**Accepted in 8A4–8A5.** See [milestone history](MILESTONE_HISTORY.md). The configurable engine and isolated host remain open.

> **Architecture boundary:** The minimal navigation core and Garden-specific form registration were implemented and accepted in 8A4–8A5. Full configurable engine, centralized diagnostics and isolated test host remain deferred; see TECH_SPEC.md.
>
> - **Existing foundation:** The presentation-only WizardStepper and its development prototype are accepted; do not reopen them as prerequisites.

### Build identification and deployment preparation

**Delivered in 8G.** See [the roadmap](ROADMAP.md). Broader diagnostics, release orchestration and deployment checks remain open.

> - `npm run build` (implemented): generate the production artifact with unique build identity and source provenance.
> - `npm run deploy` (implemented): validate and synchronize the accepted artifact into the fixed sibling deployment repository, with SHA-256 integrity verification and dry-run support; no automatic Git publication.
>
> **8G:** Current build identity/freshness requirements are owned by ROADMAP.md and TECH_SPEC.md; do not duplicate them here.
