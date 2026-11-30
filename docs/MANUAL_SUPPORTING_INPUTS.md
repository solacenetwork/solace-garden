# SOLACE Garden — Exact Supporting Record Inputs (3E)

Accepted exact supporting dataset specification, November 30, 2026. Companion to [MANUAL_GARDEN_INPUTS.md](MANUAL_GARDEN_INPUTS.md), [historical coverage matrix](https://github.com/solacenetwork/solace-garden/blob/54bc163419db5baa0fdfd0fc7cb05676f8beac63/docs/MANUAL_COVERAGE_MATRIX.md) and [MANUAL_ACCEPTANCE.md](MANUAL_ACCEPTANCE.md). Prescribes 114 retained supporting data records including 8 seeded Types and the protected Location; 125 saved Gardens remain unchanged. Reference date September 15, 2026, not a mocked clock. Planning IDs are never entered as application UUIDs. Historical examples are synthetic except developer-reported experiences; no claims of actual dates, purchases or yields. Em dash alone = blank/unset/no association. Text quantities are literal strings. Accepted population combined representative UI entry with validated JSON fixture expansion and exact UUID association assignment. The entry instructions below support targeted reproduction; reuse the committed fixture by default. Actual execution deviations and timestamp ordering are documented in TESTING_NOTES.md.

## 1. Locations and system Types

| ID | Name | Zone | Action |
| --- | --- | --- | --- |
| LOC-01 | Home | 8a | Rename protected Default; retain its existing ID |
| LOC-02 | Community Garden | 7b | Create before GE-009/010 and GD-012 |
| LOC-03 | Greenhouse | — | Create unused optional-zone Location; no saved Garden assigned |
| LOC-T01 | Temporary Garden | 8b | Temporary only; delete after TP-009 snapshot and source removal |

Retain eight seeded definitions unchanged in their catalog order: In-Ground, Raised Bed, Container, Greenhouse, Hydroponic, Other, Indoor, Outdoor. No custom Type creation. Verify protected Default deletion and in-use Community Garden deletion protection. Temporary validation: blank or three spaces for name, zone 14a if input allows, uppercase 8A if input permits then restore 8a. No injection of invalid records.

## 2. Tasks (24)

Quick-add exact Text, edit association, mark completed as prescribed. Create retained items in increasing TK ID order; wait for each successful operation. New records are inserted at top of combined list; completion does not change sortOrder. Final displayed order below assumes temporary reorders are restored, and no temporary retained items. Use actual Garden UUID/known detail links, not name alone.

| ID | Text | Garden reference | Completed |
| --- | --- | --- | --- |
| TK-001 | Water containers | CT-007 | Yes |
| TK-002 | Water containers | CT-008 | No |
| TK-003 | Water containers | OR-003 | No |
| TK-004 | Water containers | — | Yes |
| TK-005 | Install tomato cages | CT-008 | Yes |
| TK-006 | Inspect lower tomato leaves | CT-008 | No |
| TK-007 | Check tomato support ties | CT-008 | No |
| TK-008 | Inspect permanent raised-bed fence | — | Yes |
| TK-009 | Repair pea trellis connections | RB-051 | No |
| TK-010 | Check temporary deer fencing | SS-013 | No |
| TK-011 | Inspect bird netting | PF-003 | Yes |
| TK-012 | Reinforce grape trellis | PF-004 | No |
| TK-013 | Inspect fig tree fencing | PF-002 | No |
| TK-014 | Mark elderberry patch boundary | PF-006 | No |
| TK-015 | Remove elderberry suckers outside boundary | PF-006 | No |
| TK-016 | Trim around the boxwood hedge | OR-007 | No |
| TK-017 | Remove spent flowers | OR-001 | No |
| TK-018 | Inspect hose connections | — | No |
| TK-019 | Clean gardening tools | — | Yes |
| TK-020 | Check garden cart tire pressure | — | No |
| TK-021 | Prepare frost covers | RB-036 | No |
| TK-022 | Inspect grow tent lights | GE-006 | No |
| TK-023 | Order spring seeds | — | No |
| TK-024 | Prepare pansy containers after petunias finish | PL-001 | No |

Outstanding top to bottom: TK-024, TK-023, TK-022, TK-021, TK-020, TK-018, TK-017, TK-016, TK-015, TK-014, TK-013, TK-012, TK-010, TK-009, TK-007, TK-006, TK-003, TK-002.

Completed top to bottom: TK-019, TK-011, TK-008, TK-005, TK-004, TK-001.

Home preview newest first: TK-024, TK-023, TK-022, TK-021, TK-020. Test first item complete/reopen, 5→6 preview, both-group reorder and restore, duplicate deletion cancel/confirm on temporary record. A change to existing text, completion or order must not change creation-time ranking. Exact UUID verification in 3F.

## 3. Wish List (24)

Create in increasing WL ID order; edit all optional metadata as specified. Blank metadata unset. Example URLs use reserved example.com, not actual suppliers. Do not require opening external pages in offline tests.

| ID | Text | Garden reference | Purchased | Quantity | Notes | Product URL |
| --- | --- | --- | --- | --- | --- | --- |
| WL-001 | Potting soil | CT-008 | No | 3 bags | Compare bag sizes before buying; reserve for the Better Boy containers. | https://example.com/potting-soil |
| WL-002 | Potting soil | OR-003 | Yes | 6 bags | — | — |
| WL-003 | Tomato stakes | CT-007 | Yes | 12 | — | — |
| WL-004 | Tomato support clips | CT-008 | No | 25 | Check clip size against the existing support ties. | — |
| WL-005 | Tomato fertilizer | CT-008 | No | 5 lbs | — | — |
| WL-006 | Deer netting | SS-013 | Yes | 2 rolls | — | — |
| WL-007 | UV-resistant zip ties | PF-002 | No | 100 | — | — |
| WL-008 | Metal T-posts | — | Yes | 12 | — | — |
| WL-009 | Bird netting | PF-003 | Yes | 1 roll | — | — |
| WL-010 | Netting clips | PF-004 | No | 1 pack | — | — |
| WL-011 | Garden edging | PF-006 | No | — | Material and quantity still undecided. | — |
| WL-012 | Hardwood mulch | OR-001 | No | 8 bags | — | — |
| WL-013 | Frost fabric | RB-036 | No | — | — | — |
| WL-014 | Drip hose | — | No | 50 ft | Compare the length with the existing irrigation run. | http://example.com/drip-hose |
| WL-015 | Rubber hose gaskets | — | Yes | 12 | — | — |
| WL-016 | Gardening gloves | — | No | 3 pairs | — | — |
| WL-017 | Garden hose | — | No | — | — | — |
| WL-018 | Seed starting trays | GE-006 | No | 2 | — | — |
| WL-019 | Commercial hydroponic system | — | No | — | Compare recirculating systems; no purchase decision yet. | — |
| WL-020 | Oyster mushroom kit | — | No | 1 kit | Try another oyster mushroom kit. | — |
| WL-021 | Pansy flats | PL-001 | No | 2 flats | — | — |
| WL-022 | Strawberry plants | PL-002 | No | — | Choose a variety suitable for containers. | — |
| WL-023 | Broccoli seeds | PL-003 | No | 1 packet | — | — |
| WL-024 | Bok choy seeds | PL-005 | No | 1 packet | — | — |

Unpurchased top to bottom: WL-024, WL-023, WL-022, WL-021, WL-020, WL-019, WL-018, WL-017, WL-016, WL-014, WL-013, WL-012, WL-011, WL-010, WL-007, WL-005, WL-004, WL-001.

Purchased top to bottom: WL-015, WL-009, WL-008, WL-006, WL-003, WL-002.

Home preview newest first: WL-024, WL-023, WL-022, WL-021, WL-020. Confirm five newest even when older record edited or reordered. WL-017 has all optional fields blank. WL-001 has all metadata populated; WL-014 uses HTTP and unit quantity. Quantity text accepts units and arbitrary nonblank text; no numeric-only rule.

### Temporary list validation inputs

Use ordinary UI, restore final values after testing; native maxlength or URL input may prevent invalid entry. Blank text and three spaces rejected; temporary valid maximum-length strings supplied below, attempt an extra X and record whether blocked/truncated/rejected. Test URL `ftp://example.com/item` and `https://localhost/item` invalid, then restore WL-001. Do not visit invalid or synthetic long URLs. Use TK-018 for text boundary and WL-001 for quantity/notes/URL boundaries. Each literal line has exact character count, no trailing newline. If a boundary string ends in a space, the stored value may be shorter after normalization; the input length, rather than normalized length, is the boundary under test.

**Item text (200)**

```text
Inspect the garden fence, supports and paths before the next planting. Inspect the garden fence, supports and paths before the next planting. Inspect the garden fence, supports and paths before the ne
```

**Quantity (100)**

```text
Mixed sizes; count after checking the existing supply. Mixed sizes; count after checking the existin
```

**Notes (1000)**

```text
Compare the available supplies with the existing garden equipment before making a purchase. Compare the available supplies with the existing garden equipment before making a purchase. Compare the available supplies with the existing garden equipment before making a purchase. Compare the available supplies with the existing garden equipment before making a purchase. Compare the available supplies with the existing garden equipment before making a purchase. Compare the available supplies with the existing garden equipment before making a purchase. Compare the available supplies with the existing garden equipment before making a purchase. Compare the available supplies with the existing garden equipment before making a purchase. Compare the available supplies with the existing garden equipment before making a purchase. Compare the available supplies with the existing garden equipment before making a purchase. Compare the available supplies with the existing garden equipment before making 
```

**URL (2048)**

```text
https://example.com/item?ref=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
```

## 4. Saved Notes (29)

Create in increasing NT ID order, use exact text below and specified association. Do not include reference IDs or headings in Note text. Multiline blocks preserve internal blank lines. Actual createdAt/updatedAt from UI. Saved Notes remain unchanged while their edit drafts are retained. After temporary edits, restore text and association; final ordering baseline assumes no later saved edits (or explicitly re-establish in 3F). No extra Garden-level Notes.

| ID | Garden reference | Exact text |
| --- | --- | --- |
| NT-001 | — | Rotate the crops next season. Review which parts of the raised beds held beans, tomatoes and cool-weather vegetables before planning the next planting. |
| NT-002 | — | Inspected the permanent deer fence surrounding all three raised beds. Check the ties and posts again before the spring planting season. |
| NT-003 | — | Review the soil test results before purchasing amendments. Keep the recommendations with the next bed preparation plan. |
| NT-004 | — | The hose nozzle was leaking at the connection. Replacing the rubber gasket resolved the problem. |
| NT-005 | — | The garden cart’s left tire gradually loses pressure. Inspect it before moving another load of soil. |
| NT-006 | — | Several plant labels faded outdoors. Try a permanent outdoor marker when making labels for the next planting. |
| NT-007 | — | Insect activity increases in late May and early June. Watch for Japanese beetles in June and whiteflies, aphids and caterpillars during summer. |
| NT-008 | — | Cleaned and sharpened the pruning tools before putting them away for winter. |
| NT-009 | RB-016 | Received a handful of garlic cloves from someone and planted them in the raised bed in November. |
| NT-010 | CT-007 | First blossoms appeared on the Early Girl planting. Check the supports as the plants grow. |
| NT-011 | CT-008 | Container tomatoes need more frequent watering during hot weather. Check the potting mix before watering. |
| NT-012 | CT-008 | Some lower leaves are yellowing. Inspect the plants and compare with the other containers before deciding what to do. |
| NT-013 | CT-008 | Compare Better Boy with last year’s tomato varieties: plant growth, fruit development and how often the containers needed watering. |
| NT-014 | PF-003 | Hung old CDs and pie tins near the blueberry bushes. Birds were still eating berries. |
| NT-015 | PF-003 | Netting worked better than the reflective deterrents. Check for gaps before the next blueberry season. |
| NT-016 | PF-004 | Bird netting was more effective than the reflective deterrents near the first grape trellis. |
| NT-017 | PF-005 | Inspect the connections on the second grape trellis. Keep its maintenance history separate from the first trellis. |
| NT-018 | PF-002 | Both young fig trees remain small and have not produced fruit. Keep the deer fencing in place while the trees become established. |
| NT-019 | PF-006 | Mockingbirds are eating the elderberries. The bushes are still young and there is no fruit netting yet. |
| NT-020 | PF-006 | The elderberry patch is spreading by suckers. Mark the intended boundary and remove shoots outside it. The edging material is not decided. |
| NT-021 | OR-001 | See block below |
| NT-022 | OR-001 | Poppies returned for a couple of seasons and then disappeared. I do not know whether they failed to reseed or deer ate them. |
| NT-023 | OR-001 | Check moisture under the mulch during hot weather. Water only as needed and leave room around the plants. |
| NT-024 | OR-004 | See block below |
| NT-025 | OR-002 | The impatiens provided summer color in 2025. Deer began grazing them in October, near the end of the season. |
| NT-026 | RB-023 | Severe insect damage ended the yellow crookneck planting before its expected first harvest. No harvest was recorded. |
| NT-027 | GE-007 | The DIY lettuce system used square PVC channels, cups with clay beads, fluorescent lighting and circulating nutrient water from a shared reservoir. The lettuce grew well and had substantial roots at harvest. |
| NT-028 | GE-008 | The oyster mushroom box kit produced large usable mushrooms. I enjoyed the flavor and would try another kit. |
| NT-029 | GE-010 | Keep the beans and summer squash in separate parts of the community plot. Inspect the supports and clear spent plants when this season finishes. |

**NT-021 — exact multiline text**

```text
Goal: flowers from spring through fall.

Spring — look for returning peonies and other early flowers.
Summer — observe roses, marigolds, zinnias, hydrangea, yarrow and phlox as they flower.
Fall — look for gaps in flowering and consider additions for next year.

The planting is still developing; not every species flowers at the same time.
```

**NT-024 — exact multiline text**

```text
Center Island — returning plants and replacements

1. The Easter lily was eaten by deer.
2. Deer damaged the tulips and dug up bulbs; garlic chives replaced them.
3. Daffodils and irises have generally been left alone here.

Continue occasional watering, mulching and trimming. Deer avoidance is a local observation, not a guarantee.
```

## 5. Note drafts (4)

Create after their saved subjects exist; enter text, allow autosave, leave without Save Note. New drafts use New Note; edit drafts open saved subject. Retain exact associations. Draft edit text is not additional saved Note.

| ID | Mode | Saved subject | Garden reference | Exact draft text |
| --- | --- | --- | --- | --- |
| ND-001 | New | — | — | Spring supply inventory: check seed packets, labels, trays and |
| ND-002 | New | — | CT-008 | Compare container tomato watering and fruit development. Still need to review the |
| ND-003 | Edit | NT-004 | — | The hose nozzle was leaking at the connection. Replacing the rubber gasket resolved the problem. Also check the spare nozzle and remaining washers before |
| ND-004 | Edit | NT-020 | PF-006 | The elderberry patch is spreading by suckers. Mark the intended boundary and remove shoots outside it. The edging material is not decided. Possible boundary materials to compare: |

Final draft order newest first ND-004, ND-003, ND-002, ND-001 if created in that order of increasing IDs and not subsequently edited. Contextual highlight and resume tests may change display order only when saved draft updatedAt changes.

### Expected Notes filters at retained checkpoint

| Filter input | Saved Note IDs | Draft IDs |
| --- | --- | --- |
| tomato | NT-001, NT-010, NT-011, NT-012, NT-013 | ND-002 |
| GRAPE VINES | NT-016, NT-017 | None |
| netting | NT-015, NT-016, NT-019 | None |
| elderberry | NT-019, NT-020 | ND-004 |
| spring supply inventory | None | ND-001 |
| poppies | NT-022 | None |
| zz-no-match-qa | None | None |
| Three spaces (no filter) | NT-001, NT-002, NT-003, NT-004, NT-005, NT-006, NT-007, NT-008, NT-009, NT-010, NT-011, NT-012, NT-013, NT-014, NT-015, NT-016, NT-017, NT-018, NT-019, NT-020, NT-021, NT-022, NT-023, NT-024, NT-025, NT-026, NT-027, NT-028, NT-029 | ND-001, ND-002, ND-003, ND-004 |

Filter matches text or Garden name, not subtitle alone. Filter results preserve newest-updated ordering and force relevant accordion expansion without overwriting saved preferences. Independent Notes group stays available when results exist. RB-016 exactly NT-009, no Tasks/Wish List. Temporary Garden deletion and edit-draft cleanup use disposable records; do not delete retained subjects.

## 6. Templates (9)

Each snapshot stores source Name, Description, Location and Types (and null layoutMediaId). Snapshot is independent of source identity and subsequent edits. Do not enter snapshot fields separately; create from exact source Garden after prescribed configuration, or save during creation for TP-001 and TP-006. Suggested name below is exact, not Template display name.

| ID | Template display name | Source | Suggested Garden name | Location | Types | Description |
| --- | --- | --- | --- | --- | --- | --- |
| TP-001 | Patio Tomato Container | CT-001 | Tomato | Home | Container + Outdoor | Start seed under protection; transplant on 2025-04-27. Tomato container T1. Exposed container; deer protection as needed. |
| TP-002 | Shade Garden Containers | OR-002 | Shade Garden | Home | Container + Outdoor | Large shaded containers planted with nursery-grown impatiens. Summer color, with deer grazing near the end of the season. |
| TP-003 | Front Walkway Containers | OR-005 | Front Walkway Petunias | Home | Container + Outdoor | Nursery-grown petunias in sunny containers beside the front sidewalk and driveway. |
| TP-004 | Community Garden Setup | GE-009 | Community Garden Vegetables | Community Garden | In-Ground + Outdoor | Mixed bush beans and summer squash in separate portions of a hypothetical community garden plot. |
| TP-005 | Cool Weather Raised Bed | RB-026 | Broccoli | Home | Raised Bed + Outdoor | Start seed under protection; transplant on 2025-08-15. Raised Bed 3, zone C. Inside the permanent deer fence. |
| TP-006 | Cool Weather Raised Bed | RB-052 | Cauliflower | Home | Raised Bed + Outdoor | Start seed under protection; transplant on 2026-08-25. Raised Bed 3, zone C. Inside the permanent deer fence. |
| TP-007 | Greenhouse Seedlings | GE-002 | Portable Greenhouse 2 | Home | Greenhouse | Portable covered greenhouse on the south side of the house for herb and flower seed trays and young plants. Set up for spring propagation and dismantle after use. |
| TP-008 | Patio Herbs | CT-014 | Oregano | Home | Container + Outdoor | — |
| TP-009 | Temporary Garden Setup | Temporary source | Temporary Garden | Temporary Garden (deleted at checkpoint) | In-Ground | Temporary location fallback test. |

TP-001 created with CT-001 Wizard, TP-006 with RB-052 Advanced. Others saved from source details. TP-009 temporary source exact: Name Temporary Garden, subtitle blank, description Temporary location fallback test., Location LOC-T01, Types In-Ground, dates blank, Planned open, default identity; create Advanced, save snapshot, delete source through supported lifecycle/deletion UI, then delete Location. TP-009 retained with original missing Location; expected supported fixture warning. Use a temporary derived draft to verify fallback Home, then discard. Duplicate names TP-005/006 remain distinct by suggested Garden and UUID. Template chooser and workspace entry paths as matrix. For deletion test create separate temporary snapshot named Temporary Template Deletion Test from CT-001, establish derived draft, delete snapshot, verify independent draft and missing direct source link, discard temporary draft. Use temporary name blank/three spaces then correct; no retained extra Template.

## 7. Garden drafts (13)

All fields specified below. Quick Start only enter supported name/subtitle/icon/color/status; persisted defaults Home and In-Ground, blank details/dates. All drafts open (isClosed false), Save as Template unchecked, sourceTemplateId null except GD-008, subjectId null, isNew true. Wizard leave at exact step after ordinary progression (GD-007 invalid dates are deliberate unfinished input; do not Continue). All blank text/date fields are empty strings in draft contract; icon/color null. No finalization. GD-009 is existing GE-D01 alias, not another record. No physical occupancy assigned. Create in increasing GD ID order, confirm saved status and leave; final order newest updated first, normally GD-013 through GD-001 unless later edits. Test reload/resume without overwriting values.

| ID | Editor | Resume step | Name | Subtitle | Description | Location | Types | Start | End | Icon | Ring color | Status | Source Template |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| GD-001 | Quick Start | — | Ginger | Future container trial | — | Home | In-Ground | — | — | bucket-fill | Sage #769B72 | Planned | — |
| GD-002 | Quick Start | — | Artichoke | Globe artichoke trial | — | Home | In-Ground | — | — | — | — | Planned | — |
| GD-003 | Quick Start | — | — | Future seed trial | — | Home | In-Ground | — | — | — | — | Planned | — |
| GD-004 | Wizard | identity | Spring Pollinator Border | Future flower mix | — | Home | None | — | — | flower1 | Gold #C99A27 | Planned | — |
| GD-005 | Wizard | details | Rosemary Propagation | Future patio containers | Try propagating rosemary; choose the final containers later. | Home | None | — | — | — | — | Planned | — |
| GD-006 | Wizard | types | Indoor Microgreens | Small tray trial | Try a small tray of microgreens under lights. | Home | Indoor | — | — | — | — | Planned | — |
| GD-007 | Wizard | dates | Lettuce Container Trial | Future cool-season planting | Compare a small container planting with raised-bed lettuce. | Home | Container + Outdoor | 2027-04-15 | 2027-03-15 | — | — | Planned | — |
| GD-008 | Wizard | options | Patio Herb Propagation | Future oregano cuttings | Try a small batch of oregano cuttings in patio containers. | Home | Container + Outdoor | 2027-04-10 | — | flower1 | Forest #287D46 | Planned | TP-008 |
| GD-009 | Advanced | — | Commercial Hydroponic System | Future equipment trial | Compare commercially available recirculating channels with the previous DIY system before purchasing. | Home | Hydroponic + Indoor | — | — | database-fill | Blue #397CAD | Planned | — |
| GD-010 | Advanced | — | Seed-saving Plot | Future trial | Choose plants and growing space before finalizing the seed-saving plan. | Home | In-Ground + Outdoor | 2027-05-01 | — | — | — | Planned | — |
| GD-011 | Advanced | — | Shade Fern Containers | Future shaded area | Consider ferns in additional shaded containers. | Home | Container + Outdoor | — | — | — | Custom #527C82 | Planned | — |
| GD-012 | Advanced | — | Community Herb Plot | Future trial | Consider herbs in a separate part of the community plot. | Community Garden | In-Ground + Outdoor | — | — | — | — | Planned | — |
| GD-013 | Advanced | — | Winter Protected Greens | Future cool-weather trial | Compare protected growing arrangements before choosing a planting date. | Home | Raised Bed + Outdoor | — | — | snow2 | Indigo #5668A9 | Planned | — |

GD-008 start From Template TP-008 → Wizard; source CT-014 has blank description and subtitle; overwrite name/description and choose remaining fields exactly as above, advance to Options, leave without finalizing. GD-013 final Advanced; targeted route switch only through supported current route, then restore all fields and editor. No fabricated UI Switch control. Temporary discard/finalize checks from 3C.4 independent of retained drafts.

## 8. Final count and verification

| Category | Retained count |
| --- | ---: |
| Saved Gardens (3D) | 125 |
| Tasks | 24 |
| Wish List | 24 |
| Saved Notes | 29 |
| Note drafts | 4 |
| Templates | 9 |
| Garden drafts | 13 |
| Locations | 3 |
| Seeded Garden Types | 8 |
| Total data records | 239 |
| Control configuration | 1 |
| Total | 240 |

No temporary records remain except intentionally retained TP-009 snapshot. Expected one missing-Location Template warning if no other unexpected warnings. Verify actual UUID references, final list ordering, draft editor/step, active database pointer and exact record values during capture. Static count and reference checks are not runtime verification. Final sequence and temporary action/checkpoint details in 3F; no duplicate comprehensive acceptance pass. Existing sample-garden.json stays unchanged.

