# SOLACE Garden — Master Planting Schedule

## Purpose and status

Working Phase 3B schedule for Step 9 manual acceptance preparation, created November 28, 2026. Companion to [MANUAL_TEST_DATASET.md](MANUAL_TEST_DATASET.md) (reference environment and content pool) and [MANUAL_ACCEPTANCE.md](MANUAL_ACCEPTANCE.md) (execution scenarios). This revision completes all six candidate growing-environment schedules for Phase 3B; functional coverage and final record prescription remain pending. Review before treating rows as approved UI inputs. No fixture or application data has been created.

## 1. Scheduling conventions

- Greensboro / Piedmont Triad, zone 8a; synthetic frost boundaries April 15 and October 15. Cool Weather October–March and Warm Weather February–September are broad cultivation cycles, not hard cutoffs. Fall crops can start earlier and garlic can finish later. The core years are 2025 and 2026 with cross-year crops allowed.
- Dates are arbitrary fixed synthetic choices within plausible seasonal windows; do not optimize individual days or claim actual historical observations. A proposed simulated review date is September 15, 2026; lifecycle states and planned vs actual end dates will be assigned during functional coverage review, not inferred from today's clock.
- S = direct seed; T = greenhouse seed start followed by transplant; B = directly planted cloves/bulbs. Start is the beginning of cultivation, bed entry is outdoor sowing/planting or transplant. For this planning table only, days to first harvest are counted from bed entry (seed for S, transplant for T, cloves for B). Start Date mapping is proposed pending field-contract review.
- First harvest is estimated by adding a representative maturity interval, not a precise cultivar prediction. End is a separate proposed crop termination/bed release date; ongoing harvests may extend well beyond first harvest. Dates are planning attributes, not additional application fields. Future harvest/phase/media/Calendar records are out of scope for current acceptance.
- Primary source: [NC State Extension central North Carolina planting calendar](https://content.ces.ncsu.edu/central-north-carolina-planting-calendar-for-annual-vegetables-fruits-and-herbs), Table 1, reviewed November 28, 2026. See also regional references in MANUAL_TEST_DATASET.md. Representative maturity intervals below are selected from or approximated using its crop-level ranges; variety-specific estimates are not independently verified. Direct-sown cabbage is retained to reflect developer practice; the source prefers indoor starts/transplants for standard cabbage, so the direct-sown rows are deliberate local-practice exceptions with approximate seed-based maturity. Greenhouse starts generally allow around six to eight weeks; actual timing depends on species and conditions.
- All raised beds are within a permanent deer fence at Home; no annual fence installation for them. IDs are stable planning references, not database UUIDs. No required record total; review population and functional coverage before finalizing.

## 2. Growing areas and section status

| Section | Area | Status |
| --- | --- | --- |
| 3B.1 | Three raised beds (8 × 4 ft each) | Candidate schedule below |
| 3B.2 | Tomato and herb containers | Candidate schedule below |
| 3B.3 | South Side Outdoor Garden (larger in-ground plots) | Candidate schedule below |
| 3B.4 | Perennial fruit | Candidate schedule below |
| 3B.5 | Ornamental and companion plantings | Candidate schedule below |
| 3B.6 | Greenhouse, indoor, hydroponic and other environments | Candidate schedule below |

## 3. 3B.1 — Raised beds

Bed 1 uses three small crop groups (A/B/C); Bed 2 two groups (A/B); Bed 3 two side groups (A/C) and central trellis (B). Zones are conceptual occupancy partitions, not fields or exact planting diagrams. Limit plant counts to fit available space (particularly squash, tomatoes, cabbage and eggplant); train trellised crops vertically and allow squash foliage to extend outward where practical. The schedule checks exclusive occupancy within each zone, not detailed spacing, shading or crop counts. Greenhouse propagation may overlap outdoor occupancy. Vacant intervals are intentional; no requirement to keep every zone planted continuously.

### 2025 plantings

#### Bed 1 — 2025

| ID | Zone | Crop / variety | Method | Start | Bed entry | Days to first harvest | Estimated first harvest | End / bed release |
| --- | --- | --- | --- | --- | --- | ---: | --- | --- |
| RB-001 | A | Beets — Detroit Dark Red | S | 2025-02-20 | 2025-02-20 | 58 | 2025-04-19 | 2025-05-02 |
| RB-002 | B | Spinach — Bloomsdale | S | 2025-02-18 | 2025-02-18 | 55 | 2025-04-14 | 2025-04-28 |
| RB-003 | C | Carrots — Danvers | S | 2025-03-01 | 2025-03-01 | 78 | 2025-05-18 | 2025-05-29 |
| RB-004 | A | Tomato — Early Girl | T | 2025-03-10 | 2025-05-05 | 75 | 2025-07-19 | 2025-08-24 |
| RB-005 | B | Basil — Genovese | T | 2025-03-25 | 2025-05-08 | 25 | 2025-06-02 | 2025-08-24 |
| RB-006 | C | Bush Beans — Provider | S | 2025-06-03 | 2025-06-03 | 53 | 2025-07-26 | 2025-08-10 |
| RB-007 | C | Carrots — Nantes | S | 2025-08-15 | 2025-08-15 | 78 | 2025-11-01 | 2025-11-15 |
| RB-008 | A | Kale — Dwarf Blue Curled | S | 2025-08-29 | 2025-08-29 | 45 | 2025-10-13 | 2026-01-25 |
| RB-009 | B | Radishes — Cherry Belle | S | 2025-09-03 | 2025-09-03 | 23 | 2025-09-26 | 2025-10-03 |
| RB-010 | B | Spinach — Bloomsdale | S | 2025-10-07 | 2025-10-07 | 55 | 2025-12-01 | 2026-02-10 |

#### Bed 2 — 2025

| ID | Zone | Crop / variety | Method | Start | Bed entry | Days to first harvest | Estimated first harvest | End / bed release |
| --- | --- | --- | --- | --- | --- | ---: | --- | --- |
| RB-011 | A | Lettuce — Black Seeded Simpson | S | 2025-02-14 | 2025-02-14 | 45 | 2025-03-31 | 2025-04-25 |
| RB-012 | B | Kale — Lacinato | S | 2025-02-22 | 2025-02-22 | 45 | 2025-04-08 | 2025-05-01 |
| RB-013 | A | Peppers — California Wonder | T | 2025-03-03 | 2025-05-04 | 78 | 2025-07-21 | 2025-10-05 |
| RB-014 | B | Eggplant — Black Beauty | T | 2025-03-10 | 2025-05-08 | 92 | 2025-08-08 | 2025-09-04 |
| RB-015 | B | Turnips — Purple Top White Globe | S | 2025-09-08 | 2025-09-08 | 58 | 2025-11-05 | 2025-11-06 |
| RB-016 | B | Garlic — Gifted cloves; variety unknown | B | 2025-11-12 | 2025-11-12 | 195 | 2026-05-26 | 2026-06-01 |
| RB-017 | A | Spinach — Bloomsdale | S | 2025-10-10 | 2025-10-10 | 55 | 2025-12-04 | 2026-03-20 |

#### Bed 3 — 2025

| ID | Zone | Crop / variety | Method | Start | Bed entry | Days to first harvest | Estimated first harvest | End / bed release |
| --- | --- | --- | --- | --- | --- | ---: | --- | --- |
| RB-018 | A | Turnips — Purple Top White Globe | S | 2025-02-22 | 2025-02-22 | 58 | 2025-04-21 | 2025-05-02 |
| RB-019 | B | Peas — Sugar Snap | S | 2025-02-19 | 2025-02-19 | 65 | 2025-04-25 | 2025-05-15 |
| RB-020 | C | Cabbage — Early Jersey Wakefield | S | 2025-02-10 | 2025-02-10 | 100 | 2025-05-21 | 2025-05-28 |
| RB-021 | A | Bush Beans — Blue Lake | S | 2025-05-07 | 2025-05-07 | 53 | 2025-06-29 | 2025-07-12 |
| RB-022 | B | Cucumbers — Marketmore | S | 2025-05-20 | 2025-05-20 | 60 | 2025-07-19 | 2025-08-05 |
| RB-023 | C | Summer Squash — Yellow Crookneck | S | 2025-06-02 | 2025-06-02 | 55 | None (failed before 2025-07-27) | 2025-07-20 |
| RB-024 | A | Bush Beans — Provider | S | 2025-07-17 | 2025-07-17 | 53 | 2025-09-08 | 2025-09-20 |
| RB-025 | B | Peas — Sugar Snap | S | 2025-08-20 | 2025-08-20 | 65 | 2025-10-24 | 2025-11-10 |
| RB-026 | C | Broccoli — Calabrese | T | 2025-06-28 | 2025-08-15 | 75 | 2025-10-29 | 2025-11-12 |
| RB-027 | A | Spinach — Bloomsdale | S | 2025-10-01 | 2025-10-01 | 55 | 2025-11-25 | 2026-02-05 |

### 2026 plantings

#### Bed 1 — 2026

| ID | Zone | Crop / variety | Method | Start | Bed entry | Days to first harvest | Estimated first harvest | End / bed release |
| --- | --- | --- | --- | --- | --- | ---: | --- | --- |
| RB-028 | A | Lettuce — Red Sails | S | 2026-02-10 | 2026-02-10 | 45 | 2026-03-27 | 2026-04-18 |
| RB-029 | B | Radishes — French Breakfast | S | 2026-02-16 | 2026-02-16 | 23 | 2026-03-11 | 2026-03-17 |
| RB-030 | B | Beets — Detroit Dark Red | S | 2026-03-20 | 2026-03-20 | 58 | 2026-05-17 | 2026-05-25 |
| RB-031 | C | Peas — Little Marvel (bush) | S | 2026-02-22 | 2026-02-22 | 57 | 2026-04-20 | 2026-05-05 |
| RB-032 | A | Peppers — California Wonder | T | 2026-03-01 | 2026-05-03 | 78 | 2026-07-20 | 2026-10-06 |
| RB-033 | B | Eggplant — Black Beauty | T | 2026-03-30 | 2026-05-29 | 92 | 2026-08-29 | 2026-09-28 |
| RB-034 | C | Summer Squash — Zucchini | S | 2026-05-10 | 2026-05-10 | 55 | 2026-07-04 | 2026-07-28 |
| RB-035 | C | Carrots — Danvers | S | 2026-08-06 | 2026-08-06 | 78 | 2026-10-23 | 2026-11-05 |
| RB-036 | A | Spinach — Bloomsdale | S | 2026-10-09 | 2026-10-09 | 55 | 2026-12-03 | 2027-03-12 |
| RB-037 | B | Radishes — Cherry Belle | S | 2026-10-01 | 2026-10-01 | 23 | 2026-10-24 | 2026-10-31 |

#### Bed 2 — 2026

| ID | Zone | Crop / variety | Method | Start | Bed entry | Days to first harvest | Estimated first harvest | End / bed release |
| --- | --- | --- | --- | --- | --- | ---: | --- | --- |
| RB-038 | A | Carrots — Nantes | S | 2026-03-24 | 2026-03-24 | 78 | 2026-06-10 | 2026-06-17 |
| RB-039 | A | Tomato — Roma | T | 2026-04-23 | 2026-06-22 | 80 | 2026-09-10 | 2026-10-10 |
| RB-040 | B | Bush Beans — Provider | S | 2026-06-05 | 2026-06-05 | 53 | 2026-07-28 | 2026-08-16 |
| RB-041 | B | Beets — Detroit Dark Red | S | 2026-08-20 | 2026-08-20 | 58 | 2026-10-17 | 2026-10-31 |
| RB-042 | A | Spinach — Bloomsdale | S | 2026-10-13 | 2026-10-13 | 55 | 2026-12-07 | 2027-03-15 |
| RB-043 | B | Garlic — Softneck; variety unspecified | B | 2026-11-14 | 2026-11-14 | 195 | 2027-05-28 | 2027-06-02 |

#### Bed 3 — 2026

| ID | Zone | Crop / variety | Method | Start | Bed entry | Days to first harvest | Estimated first harvest | End / bed release |
| --- | --- | --- | --- | --- | --- | ---: | --- | --- |
| RB-044 | A | Beets — Chioggia | S | 2026-02-12 | 2026-02-12 | 58 | 2026-04-11 | 2026-04-25 |
| RB-045 | B | Peas — Sugar Snap | S | 2026-02-20 | 2026-02-20 | 65 | 2026-04-26 | 2026-05-15 |
| RB-046 | C | Cabbage — Early Jersey Wakefield | S | 2026-02-12 | 2026-02-12 | 100 | 2026-05-23 | 2026-05-30 |
| RB-047 | A | Bush Beans — Blue Lake | S | 2026-05-02 | 2026-05-02 | 53 | 2026-06-24 | 2026-07-10 |
| RB-048 | B | Pole Beans — Kentucky Wonder | S | 2026-05-20 | 2026-05-20 | 68 | 2026-07-27 | 2026-08-14 |
| RB-049 | C | Summer Squash — Yellow Crookneck | S | 2026-06-04 | 2026-06-04 | 55 | 2026-07-29 | 2026-08-20 |
| RB-050 | A | Bush Beans — Provider | S | 2026-07-15 | 2026-07-15 | 53 | 2026-09-06 | 2026-09-22 |
| RB-051 | B | Peas — Sugar Snap | S | 2026-08-19 | 2026-08-19 | 65 | 2026-10-23 | 2026-11-08 |
| RB-052 | C | Cauliflower — Snowball | T | 2026-07-05 | 2026-08-25 | 60 | 2026-10-24 | 2026-11-05 |
| RB-053 | A | Spinach — Bloomsdale | S | 2026-10-02 | 2026-10-02 | 55 | 2026-11-26 | 2027-03-10 |

### Scenario anchors and exceptions

- RB-016 Garlic: November 2025 gifted cloves, harvest in 2026. Sole associated Note about receiving/planting cloves; zero Tasks, zero Wish List, zero intermediate records. Harvest photograph deferred to 8J. RB-043 is a separate candidate repeat planting, not a requirement to duplicate the minimal-interaction scenario.
- RB-023 Summer Squash: synthetic severe insect damage; ends before expected first harvest. Retain as a candidate unsuccessful historical Garden, not a normal maturity estimate.
- Cross-year rows are listed once under their start year; 2026 occupancy accounts for carry-over from 2025. No full 2024 crop schedule is required. 2026 fall/winter rows may become planned records or drafts according to the reference date and coverage review.
- Early Girl and Roma are candidate distinct tomato varieties; cultivar names throughout are synthetic examples. Repeat crop names naturally across years and zones, but do not decide final names/subtitles, status, identity, template or lock fields yet.
- The schedule has 53 planting candidates (27 started in 2025; 26 in 2026). This is an initial horticultural schedule, not a fixture count or cap. Same-zone outdoor date intervals were checked for non-overlap and estimated first harvest for chronological consistency (except deliberate failure). Physical capacity and crop-specific choices remain subject to review.

## 4. 3B.2 — Tomato and herb containers

Separate exposed tomato containers from aromatic patio herbs near the house. Both use Home, Container and Outdoor as candidate Location/Types. Greenhouse propagation precedes final-container occupancy; potting up and hardening need not be separate Gardens. Tomato container groups T1–T4 and herb containers H1–H6 are synthetic planning identifiers, not new fields or claims about the developer's actual pot count. Each group has sufficient appropriately sized containers for its crop; do not imply a fixed pot volume or plant count. Tomato groups may receive seasonal deer protection as needed; aromatic patio herbs generally receive no extra fence.

T retains its greenhouse-start meaning; E indicates acquisition/establishment of a nursery plant. Dates and maturity intervals are representative synthetic estimates, not verified cultivar-specific predictions. For leafy herbs, first harvest means a modest first cutting after establishment rather than final maturity; parsley is treated as a biennial leaf crop replaced after overwintering. Herb fennel (not bulb fennel), oregano, thyme and rosemary are retained as perennial candidates without end dates, subject to overwintering conditions. Rosemary may require winter protection. Refer to the regional and container planting guides in MANUAL_TEST_DATASET.md; no precision horticultural advice is intended.

### Annual and biennial container plantings — 2025

| ID | Container | Crop / variety | Method | Start | Container entry | Days to first harvest | Estimated first harvest | End |
| --- | --- | --- | --- | --- | --- | ---: | --- | --- |
| CT-001 | T1 | Tomato — Early Girl | T | 2025-03-02 | 2025-04-27 | 65 | 2025-07-01 | 2025-08-19 |
| CT-002 | T2 | Tomato — Better Boy | T | 2025-03-12 | 2025-05-04 | 75 | 2025-07-18 | 2025-09-28 |
| CT-003 | T3 | Tomato — Sweet 100 | T | 2025-03-08 | 2025-05-01 | 65 | 2025-07-05 | 2025-10-08 |
| CT-004 | T4 | Tomato — Roma | T | 2025-04-19 | 2025-06-15 | 80 | 2025-09-03 | 2025-10-10 |
| CT-005 | H4 | Basil — Genovese | T | 2025-03-20 | 2025-05-06 | 30 | 2025-06-05 | 2025-09-29 |
| CT-006 | H5 | Parsley — Italian flat leaf | T | 2025-02-24 | 2025-04-20 | 45 | 2025-06-04 | 2026-04-10 |

### Annual and biennial container plantings — 2026

| ID | Container | Crop / variety | Method | Start | Container entry | Days to first harvest | Estimated first harvest | End |
| --- | --- | --- | --- | --- | --- | ---: | --- | --- |
| CT-007 | T1 | Tomato — Early Girl | T | 2026-03-04 | 2026-04-28 | 65 | 2026-07-02 | 2026-09-20 |
| CT-008 | T2 | Tomato — Better Boy | T | 2026-03-11 | 2026-05-03 | 75 | 2026-07-17 | 2026-10-06 |
| CT-009 | T3 | Tomato — Sweet 100 | T | 2026-03-09 | 2026-05-02 | 65 | 2026-07-06 | 2026-10-09 |
| CT-010 | T4 | Tomato — Roma | T | 2026-04-21 | 2026-06-17 | 80 | 2026-09-05 | 2026-10-10 |
| CT-011 | H4 | Basil — Genovese | T | 2026-03-23 | 2026-05-09 | 30 | 2026-06-08 | 2026-09-30 |
| CT-012 | H5 | Parsley — Italian flat leaf | T | 2026-02-26 | 2026-04-22 | 45 | 2026-06-06 | 2027-04-09 |

### Continuing perennial herb containers

| ID | Container | Crop / variety | Method | Start | Container entry | Days to first harvest | Estimated first harvest | End |
| --- | --- | --- | --- | --- | --- | ---: | --- | --- |
| CT-013 | H6 | Fennel — herb fennel | T | 2025-03-15 | 2025-05-01 | 60 | 2025-06-30 | — |
| CT-014 | H1 | Oregano — Greek | T | 2025-03-05 | 2025-05-01 | 45 | 2025-06-15 | — |
| CT-015 | H2 | Thyme — common | T | 2025-03-07 | 2025-05-03 | 60 | 2025-07-02 | — |
| CT-016 | H3 | Rosemary — established nursery plant | E | 2025-04-25 | 2025-04-25 | — | As established; no fixed date | — |

### Scenario anchors

- CT-007 and CT-008: two concurrent 2026 Gardens with the same candidate display name Tomato, different varieties/containers and distinct IDs. Preserve the proposed Number 1/Number 2 identities, common red ring, and one locked/one open for 3D review; do not prescribe unsupported controls. Associate duplicate-name Tasks and Notes independently by record ID.
- CT-001 and CT-007 provide a repeat configuration for the Patio Tomato Container Template candidate; reuse through the currently supported editors during later scenario design.
- CT-004 and CT-010 illustrate late tomato starts in separate pots while early tomatoes are still producing; no forced replacement of healthy plants.
- CT-005 and CT-011 provide distinct annual basil records. CT-006 and CT-012 illustrate overwintered parsley and replacement in the same container group without overlap.
- CT-013–CT-016 remain continuing Gardens across the two-year history, with blank end dates. Repotting, drainage checks, pruning and winter protection are occasional candidate activities, not obligatory records. Use CT-014 or another suitable herb for Water herbs and related associations when exact inputs are prescribed; reconcile earlier generic Herb Garden examples at 3E rather than adding redundant Gardens solely for association names.
- Potential later media examples (8J only): seedlings, container transplant, tomato blossoms and fruit, repotting and established herbs. User may supply original or stock photos later; media acquisition and licensing are outside current scope.
- 16 container candidates: 12 annual/biennial plantings (six starts each year) and four continuing perennial herbs established in 2025. Container occupancy and chronological harvest estimates checked programmatically; cultivar-specific maturity and exact container capacities remain unverified.

## 5. 3B.3 — South Side Outdoor Garden

The South Side Outdoor Garden is the hypothetical larger in-ground growing area previously called South Garden Plot in the reference content pool. Use this agreed area name in subsequent scenario design; Home is the candidate Location, with In-Ground and Outdoor Garden Types. This is not a separate Location or a new application field. It supplements, rather than replaces, the three permanently fenced raised beds.

Allocate six conceptual plot zones A–F, each large enough for the assigned crop group. No physical dimensions, plant counts or yields are prescribed. Reserve ample room for spreading vines and use a block of several short rows for sweet corn rather than a single isolated row. Rotation examples switch corn and watermelon between zones A and B in year two; other crops also change areas, although this is not a fully optimized disease-management rotation. Successive squash plantings occupy the same zone only after the preceding planting ends. Allow space for vines without assuming that exclusive date intervals guarantee adequate physical clearance.

Methods S and T retain their earlier meanings; P = direct planting of seed potatoes (tubers). Watermelon is a short greenhouse-start candidate (approximately four weeks before transplant); squash, corn, okra, pumpkins and beans are direct-sown. Dates and days to harvest are representative synthetic crop-level estimates following the regional reference approach in section 1, not verified cultivar-specific recommendations. First harvest for pumpkin and winter squash means estimated mature fruit, not flowering; end may include a short harvest/cleanup interval.

### 2025 plantings

| ID | Zone | Crop / variety | Method | Start | Plot entry | Days to first harvest | Estimated first harvest | End / plot release |
| --- | --- | --- | --- | --- | --- | ---: | --- | --- |
| SS-001 | A | Sweet Corn — Silver Queen | S | 2025-04-28 | 2025-04-28 | 92 | 2025-07-29 | 2025-08-05 |
| SS-002 | B | Watermelon — Crimson Sweet | T | 2025-04-10 | 2025-05-08 | 85 | 2025-08-01 | 2025-09-05 |
| SS-003 | C | Summer Squash — Zucchini | S | 2025-05-03 | 2025-05-03 | 55 | 2025-06-27 | 2025-07-15 |
| SS-004 | D | Okra — Clemson Spineless | S | 2025-05-15 | 2025-05-15 | 60 | 2025-07-14 | 2025-10-05 |
| SS-005 | E | Pumpkin — Connecticut Field | S | 2025-06-12 | 2025-06-12 | 110 | 2025-09-30 | 2025-10-12 |
| SS-006 | F | Potatoes — Kennebec | P | 2025-03-12 | 2025-03-12 | 100 | 2025-06-20 | 2025-06-25 |
| SS-007 | C | Summer Squash — Yellow Crookneck | S | 2025-07-20 | 2025-07-20 | 55 | 2025-09-13 | 2025-10-03 |
| SS-008 | F | Winter Squash — Waltham Butternut | S | 2025-06-29 | 2025-06-29 | 100 | 2025-10-07 | 2025-10-12 |
| SS-009 | A | Turnips — Purple Top White Globe | S | 2025-08-20 | 2025-08-20 | 55 | 2025-10-14 | 2025-10-25 |
| SS-010 | B | Kale — Lacinato | S | 2025-09-10 | 2025-09-10 | 55 | 2025-11-04 | 2026-02-15 |

### 2026 plantings

| ID | Zone | Crop / variety | Method | Start | Plot entry | Days to first harvest | Estimated first harvest | End / plot release |
| --- | --- | --- | --- | --- | --- | ---: | --- | --- |
| SS-011 | A | Watermelon — Sugar Baby | T | 2026-04-12 | 2026-05-10 | 80 | 2026-07-29 | 2026-09-03 |
| SS-012 | B | Sweet Corn — Silver Queen | S | 2026-04-27 | 2026-04-27 | 92 | 2026-07-28 | 2026-08-05 |
| SS-013 | C | Okra — Clemson Spineless | S | 2026-05-16 | 2026-05-16 | 60 | 2026-07-15 | 2026-10-04 |
| SS-014 | D | Summer Squash — Zucchini | S | 2026-05-05 | 2026-05-05 | 55 | 2026-06-29 | 2026-07-21 |
| SS-015 | E | Potatoes — Red Pontiac | P | 2026-03-10 | 2026-03-10 | 100 | 2026-06-18 | 2026-06-23 |
| SS-016 | F | Pumpkin — Jack O'Lantern | S | 2026-06-10 | 2026-06-10 | 105 | 2026-09-23 | 2026-10-10 |
| SS-017 | D | Summer Squash — Yellow Crookneck | S | 2026-07-25 | 2026-07-25 | 55 | 2026-09-18 | 2026-10-07 |
| SS-018 | E | Winter Squash — Table Queen Acorn | S | 2026-06-28 | 2026-06-28 | 85 | 2026-09-21 | 2026-10-03 |
| SS-019 | B | Bush Beans — Provider | S | 2026-08-09 | 2026-08-09 | 53 | 2026-10-01 | 2026-10-10 |
| SS-020 | A | Turnips — Purple Top White Globe | S | 2026-09-07 | 2026-09-07 | 55 | 2026-11-01 | 2026-11-12 |

### Seasonal protection and scenario anchors

- Install temporary deer fencing around the South Side Outdoor Garden in March–April each year (candidate installation dates March 8, 2025 and March 7, 2026, before planting potatoes). Inspect and repair fencing throughout cultivation; retain protection around fall crops until they finish, including cross-year kale where needed. Do not remove a common perimeter fence while protected crops still occupy it. Fencing dates and arrangements are synthetic scenario inputs, not an actual installation history.
- SS-001 and SS-012 provide repeated sweet corn configurations and opportunities for an In-Ground Garden Template; preparation, harvest and stalk removal are candidate activities. A shared fencing Task can be independent; crop-specific Tasks and Notes can be associated with the relevant record.
- SS-002 and SS-011 provide distinct watermelon varieties and seasonal fruit-development observations. SS-005 and SS-016 illustrate pumpkins reaching maturity near the fall frost boundary.
- SS-003/SS-007 and SS-014/SS-017 provide early and late summer squash successions. Unlike the intentionally unsuccessful raised-bed squash RB-023, these candidates reach harvest; vary observed insect pressure and maintenance intensity without fabricating a crop failure for every pest encounter.
- SS-006 and SS-015 provide potato records with direct tuber planting and early-summer harvest, followed by winter squash in the same zone. SS-009, SS-010 and SS-020 provide cool-weather rotations after summer crops; kale continues into 2026.
- The proposed September 15, 2026 review date naturally separates completed corn/potato/watermelon records from continuing okra, squash, beans, pumpkins and turnips. Final lifecycle and locking assignments remain for 3C/3D.
- Future 8J media candidates: fenced plot, corn rows, watermelon development, squash and pumpkin harvests. No media files or future functionality are required for this stage.
- 20 candidate plantings, ten starts in each year. Same-zone occupancy, including cross-year carry-over, and first-harvest chronology checked programmatically. Plot dimensions, plant counts and exact variety maturity are not verified or prescribed.

## 6. 3B.4 — Perennial fruit

Represent the developer's actual growing arrangements as continuing Gardens at Home, with In-Ground and Outdoor as candidate Garden Types. The two apple trees grow near one another, as do the two young fig trees; each pair has deer fencing. Blueberry bushes grow together with temporary spring/summer deer fencing and bird netting. Two grape trellises support Catawba grapes (standard spelling of the cultivar name); the developer selected them for their suitability to local conditions and reports good performance against pests and in clay soil. This is a local observation, not a verified general resistance claim. The elderberry patch is on the east side of the house.

One Garden per shared growing group is appropriate for the paired trees and blueberry/elderberry patches. Use separate Garden records for the two grape trellises as a candidate association test: same cultivar, distinct physical support structures and independent maintenance histories. Do not infer the number of individual grape vines or blueberry/elderberry bushes. All establishment dates below are synthetic placeholders, not actual planting dates. Existing plants may have been established before the reference period; dates are chosen to give a continuing history across both core years. E = established plant/planting, without assuming propagation method or purchase history.

### Continuing perennial Gardens

| ID | Garden candidate | Growing arrangement | Method | Reference establishment | End | Fruit production / harvest planning |
| --- | --- | --- | --- | --- | --- | --- |
| PF-001 | Apple Trees | Two trees together; permanently fenced | E | 2023-11-18 | — | Actual cultivar, bearing status and maturity unspecified; no prescribed harvest |
| PF-002 | Fig Trees | Two young trees together; permanently fenced | E | 2025-04-26 | — | No fruit yet; vegetative growth only |
| PF-003 | Blueberry Bushes | Grouped bushes; seasonal deer fencing and bird netting | E | 2024-03-16 | — | Summer fruit observations; candidate June–July harvest window, cultivar unspecified |
| PF-004 | Grape Vines | Trellis 1 — Catawba | E | 2024-03-23 | — | Candidate late-summer/early-fall ripening observations |
| PF-005 | Grape Vines | Trellis 2 — Catawba | E | 2024-03-30 | — | Candidate late-summer/early-fall ripening observations |
| PF-006 | Elderberry Bushes | Young patch east of house | E | 2025-03-22 | — | Some fruit, substantial mockingbird losses; no prescribed human harvest |

Unlike annual crop rows, do not calculate a fixed days-to-first-harvest interval from establishment. Woody perennial bearing age, cultivar, growing conditions and seasonal development are variable; no actual harvest dates were supplied. Broad fruit windows are illustrative planning assumptions only. Preserve blank end dates and continuing Active status as candidates for 3D; no annual recreation of these Gardens is needed.

### Seasonal protection and maintenance

| Period / trigger | Candidate activity | Association |
| --- | --- | --- |
| Dormant season / as needed | Inspect permanent deer fencing; inspect trees and prune only as appropriate | PF-001, PF-002 separately |
| Spring and summer | Install temporary deer fencing around blueberry group; inspect and maintain | PF-003 |
| Before and during blueberry ripening | Install/check bird netting; remove after fruit season when appropriate | PF-003 |
| Before and during grape ripening | Hang reflective deterrents if desired; inspect bird netting and trellis supports | PF-004, PF-005 separately |
| June and other insect-active periods | Observe Japanese beetles and other pest damage; record differences between trellises | PF-004, PF-005 |
| Growing season / as needed | Check young fig growth and fence integrity; no harvest records | PF-002 |
| Growing season / as needed | Establish intended fixed boundary around east-side elderberry patch; inspect and trim/remove shoots outside boundary | PF-006 |
| Elderberry fruit development | Observe mockingbird losses; no existing fruit protection; future netting only a candidate | PF-006 |

Elderberries spread by suckers/runners in the developer's experience and can occupy unintended yard space if unchecked. The fixed boundary is a planned improvement, not an existing installed barrier. Do not assume a particular edging or root-barrier material or that trimming alone permanently stops underground spread. Candidate Tasks: mark intended patch boundary, inspect for new shoots beyond it, trim/remove unwanted growth; candidate Wish List: boundary markers or edging (material and quantity to be determined). Preserve a Note about the reason for containment and follow-up observations across years. No new Garden record for each runner.

### Scenario anchors

- PF-001 and PF-002 test group-level records for multiple trees; PF-002 explicitly has no fruit history despite ongoing cultivation.
- PF-003 contrasts seasonal deer protection and ripening-stage bird netting with permanent tree fencing. Old CDs and pie tins are observed deterrent attempts, not substitutes for netting efficacy in the developer's experience.
- PF-004 and PF-005 are duplicate-name, same-variety Gardens with distinct trellis subtitles/reference IDs. Repeated Tasks such as Inspect trellis or Check bird netting must remain independently associated. Cultivar suitability, pest observations and clay soil are possible future 8O reference/observation use cases, not approved new data fields or verified horticultural claims.
- PF-006 illustrates a continuing Garden with a planned containment improvement and bird damage accepted while bushes establish. Do not invent a successful elderberry harvest or installed netting.
- Future 8J subjects include paired trees, fences, young fig growth, blueberry netting, grape trellises and elderberry boundary development. Future 8P scenarios can represent dormancy, vegetative growth, flowering and fruiting without requiring every perennial to reach harvest or restart annually. Current acceptance remains data-only.
- Six candidate Gardens, all continuing across the reference history once established. Exact establishment dates, grouping decisions and lifecycle/identity inputs remain subject to review.

## 7. 3B.5 — Ornamental and companion plantings

The developer's ornamental growing areas are distinct from the vegetable plots. Preserve the actual groupings: The Bee Garden and Center Island are continuing mixed-species landscape Gardens; Shade Garden and Front Walkway Petunias are separate annually replanted container areas; the Japanese boxwood hedge is a continuing landscape Garden. No separate Garden per species inside the two mixed areas. Home is the candidate Location for all rows.

### Garden schedule

E = established planting; N = nursery-grown young plants purchased and transplanted; T = greenhouse seed start followed by transplant; S = direct seed. Establishment and flowering dates are synthetic, not actual observations in the specified years. Flowering/display windows are representative planning periods rather than fixed days-to-harvest estimates. No edible harvest is required. Blank end dates represent continuing Gardens; annual end dates represent synthetic first-hard-frost/cleanup dates, not measured weather events. September 15, 2026 remains the proposed review date.

| ID | Garden candidate | Growing area / candidate Types | Method | Start | Outdoor establishment | Flowering / display or purpose | End |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OR-001 | The Bee Garden | Mixed pollinator area; In-Ground, Outdoor | E | 2024-04-20 | 2024-04-20 | Goal: continuous spring–fall flowering | — |
| OR-002 | Shade Garden | Large shaded containers; Container, Outdoor | N | 2025-05-03 | 2025-05-03 | June–September color; late-season deer grazing | 2025-10-26 |
| OR-003 | Shade Garden | Same container area; Container, Outdoor | N | 2026-05-02 | 2026-05-02 | June–September color; late-season deer grazing | 2026-10-27 |
| OR-004 | Center Island | Mixed landscape planting; In-Ground, Outdoor | E | 2024-03-23 | 2024-03-23 | Returning flowers, foliage and shrubs | — |
| OR-005 | Front Walkway Petunias | Sunny large containers near sidewalk/driveway; Container, Outdoor | N | 2025-05-04 | 2025-05-04 | Summer ornamental color | 2025-10-26 |
| OR-006 | Front Walkway Petunias | Same sunny container area; Container, Outdoor | N | 2026-05-03 | 2026-05-03 | Summer ornamental color | 2026-10-27 |
| OR-007 | Japanese Boxwood Hedge | Established hedgerow; In-Ground, Outdoor | E | 2024-03-16 | 2024-03-16 | Landscape foliage and occasional trimming | — |
| OR-008 | Four O'Clocks | Separate companion/trap border; In-Ground, Outdoor | S | 2025-05-10 | 2025-05-10 | Summer flowers and insect observations | 2025-10-26 |
| OR-009 | Four O'Clocks | Same companion/trap border; In-Ground, Outdoor | S | 2026-05-12 | 2026-05-12 | Summer flowers and insect observations | 2026-10-27 |
| OR-010 | Marigolds | Companion group near vegetable containers; Container, Outdoor | T | 2025-03-28 | 2025-05-09 | Summer–fall color and intended companion function | 2025-10-26 |
| OR-011 | Marigolds | Same companion group; Container, Outdoor | T | 2026-03-30 | 2026-05-11 | Summer–fall color and intended companion function | 2026-10-27 |
| OR-012 | Sunflowers | Separate garden perimeter group; In-Ground, Outdoor | S | 2025-05-07 | 2025-05-07 | Summer flowers and pollinator observations | 2025-09-20 |
| OR-013 | Sunflowers | Same perimeter group; In-Ground, Outdoor | S | 2026-05-09 | 2026-05-09 | Summer flowers and pollinator observations | 2026-09-25 |

The Bee Garden is approximately three years old in the developer's account and still being established; its 2024 start is a synthetic third-growing-season convention. The Shade Garden uses flats of young nursery plants each spring, primarily impatiens, in large containers; plants die after the first hard frost. Petunias occupy sunny large containers near the front sidewalk by the driveway, not the shaded area. Nursery acquisition for petunias is a candidate assumption, not an observed purchase history. Neither annual flower area is routinely protected from deer. The 2025 annual records can be Completed or Archived; 2026 counterparts are candidates for Active at the proposed review date. Final lifecycle states remain for 3C/3D.

### The Bee Garden — continuing mixed inventory

| Plant | Reference role / observation |
| --- | --- |
| Peonies | Established flowering perennials; candidate spring flowering |
| Roses | Flowering shrubs; flowering periods depend on cultivar |
| Marigolds | Annual flowers, may self-seed |
| Calla lilies | Rhizomatous plants; winter survival varies |
| Lemongrass | Tender perennial foliage; winter survival varies |
| Sage | Flowering herb; species/cultivar unspecified |
| Zinnias | Annual flowers, may self-seed |
| Hydrangea | Flowering shrub; flowering periods vary |
| Yarrow | Flowering perennial |
| Phlox | Flowering plants; species unspecified |
| Poppies (historical) | Grew for a couple of seasons, then disappeared; cause unknown |

The objective is sustained flowering through spring, summer and fall rather than literal winter-long bloom. Different species flower at different times; no claim that all listed plants return annually or that a flowering calendar is already complete. Preserve evolving composition, natural reseeding, gaps in flowering and establishment work as observations. Candidate synthetic history: establish in 2024, observe flowering and returning poppies in 2025, note absent poppies in 2026. Failure to self-seed and deer grazing are possibilities, not confirmed causes. Candidate activities: inspect emerging plants, mulch, identify bloom gaps, collect seeds, observe pollinators, consider additional spring flowers or replacement poppy seeds. The Garden remains Active even when individual plants disappear or go dormant.

### Center Island — continuing mixed inventory

| Plant | Reference role / observation |
| --- | --- |
| Mums | Returning ornamental flowers |
| Garlic chives | Established replacement for tulips; culinary/ornamental/pollinator uses |
| Dusty miller | Established foliage planting; persistence reflects local observation |
| Azaleas | Established flowering shrubs |
| Daffodils | Returning spring bulbs; generally avoided by deer locally |
| Irises | Returning flowers; generally avoided by deer locally |
| Easter lily (historical) | Eaten by deer |
| Tulips (historical) | Deer damaged plants and dug up bulbs; replaced by garlic chives |

Record historical lily/tulip losses and replacement through Notes on OR-004, not separate Archived Gardens. Garlic chives belong to Center Island, not an additional standalone record. Routine maintenance is watering, occasional mulching and trimming. Deer avoidance is a local observation, not a guarantee. Do not fabricate separate planting dates for individual species. Preserve the contrast with the still-developing Bee Garden.

### Companion and trap planting arrangements

OR-008–OR-013 are proposed distinct growing groups outside the mixed ornamental areas. The developer uses onions, marigolds and four o'clocks for intended companion/trap purposes; actual placement and counts were not supplied. Separate marigolds near vegetable containers are distinct from marigolds within The Bee Garden. Represent onions as border companions within existing vegetable Garden descriptions or Notes rather than redundant standalone records for this section; existing basil records already cover basil. Nasturtiums remain optional hypothetical content-pool candidates, not prescribed additions. Sunflowers are a distinct perimeter planting candidate. Record intended purpose and observations, not confirmed pest-control efficacy.

### General landscape maintenance

The yard also contains established bushes, oak, hickory, pine and other trees (developer description includes sugargum/maple; exact species unresolved). Treat these as general property-maintenance context, not individual Garden records. Associate occasional hedge trimming with OR-007. Independent Task candidates: collect fallen branches, rake leaves, mulch shrubs, inspect storm damage, maintain hedge trimmers and rakes. Exact tree identification is unnecessary for current QA.

### Scenario anchors

- OR-001 and OR-004 demonstrate continuing mixed-species Gardens with no end dates and evolving composition. Future 8O/8P can distinguish references, plant groups, differing bloom phases, natural reseeding, loss and replacement without requiring the Garden itself to end.
- OR-002/OR-003 and OR-005/OR-006 demonstrate separate annual container cycles, repeat names, nursery-grown plants and potential Template reuse. Observe late impatiens grazing without assuming deer intent or requiring intervention. Contrast shade and sun in descriptions and maintenance.
- OR-007 supports low-frequency landscape maintenance; not all Gardens need harvesting or regular activity.
- OR-008–OR-013 support independent and associated seasonal Tasks/Notes, insect observations, and comparisons between years. Do not fabricate annual interventions for every planting.
- Future 8J photo candidates: seasonal flowers, returning plants, nursery flats, shaded and sunny containers, center island and hedge. Media collection/licensing remains deferred.
- 13 candidate Gardens: three continuing landscape groups and ten seasonal plantings (five starts in each core year). Annual same-area dates do not overlap; the historical species inventories are not additional records. Dates, companion layouts and exact flowering intervals remain synthetic/approximate. Final identities, associations and status assignments remain for 3C/3D.

## 8. 3B.6 — Greenhouse, indoor, hydroponic and other growing environments

This section uses the developer's actual portable greenhouse arrangement, existing indoor grow tent, historical DIY hydroponic experiment and successful oyster mushroom kit as its basis. The Community Garden remains hypothetical for separate Location coverage. Exact historical dates, crops not explicitly identified, and proposed future reuse are synthetic test choices. Do not imply that seldom-used equipment is currently operating.

### Candidate Garden schedule

| ID | Garden candidate | Location | Candidate Types | Start | End | Cultivation / purpose | Lifecycle candidate |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GE-001 | Portable Greenhouse 1 | Home | Greenhouse | 2025-02-15 | 2025-06-20 | Vegetable seed trays; spring propagation | Completed |
| GE-002 | Portable Greenhouse 2 | Home | Greenhouse | 2025-02-20 | 2025-06-20 | Herbs and flowers; spring propagation | Completed |
| GE-003 | Portable Greenhouse 1 | Home | Greenhouse | 2026-02-15 | 2026-06-20 | Repeat vegetable propagation | Completed |
| GE-004 | Portable Greenhouse 2 | Home | Greenhouse | 2026-02-20 | 2026-06-20 | Repeat herb and flower propagation | Completed |
| GE-005 | Indoor Grow Tent | Home | Indoor, Container | 2025-01-12 | 2025-03-23 | Soil-based lettuce and herbs; LED lights | Archived |
| GE-006 | Indoor Grow Tent | Home | Indoor, Container | 2026-11-08 | 2027-02-14 | Proposed winter reuse; soil-based herbs | Planned |
| GE-007 | Hydroponic Lettuce | Home | Hydroponic, Indoor | 2025-01-18 | 2025-03-15 | DIY recirculating channels; successful lettuce harvest | Archived |
| GE-008 | Oyster Mushrooms | Home | Indoor, Other | 2025-02-08 | 2025-03-15 | Purchased mushroom kit; successful harvest | Completed |
| GE-009 | Community Garden Vegetables | Community Garden | In-Ground, Outdoor | 2025-05-10 | 2025-09-28 | Hypothetical mixed bush beans and summer squash | Completed |
| GE-010 | Community Garden Vegetables | Community Garden | In-Ground, Outdoor | 2026-05-09 | 2026-10-03 | Hypothetical repeat mixed planting | Active |

The proposed September 15, 2026 review date remains the reference for lifecycle candidates; exact supported status and field inputs will be reviewed in 3C/3D. All greenhouse and indoor arrangements are at Home, not necessarily separate custom Locations. A blank-zone Greenhouse Location remains a configuration coverage candidate if needed in 3C. Do not create an artificial physical location merely to duplicate the same greenhouse. Dates are cultivation/operation intervals; no fixed harvest date for propagation operations. Representative indoor leaf lettuce harvest can occur around 5–7 weeks from sowing under suitable conditions; use February 28, 2025 as a synthetic first harvest observation for GE-007. For GE-008 use February 22, 2025 as a synthetic first harvest observation; actual kit timing was not supplied. GE-009/010 mixed groups can use representative first harvest windows in July (beans/squash), with crop-specific observations rather than a single artificial maturity interval.

### Portable greenhouse operations

Two small dismantlable covered greenhouses stand against the south side of the house for sunlight and reduced wind exposure. The attached reference photograph illustrates a portable walk-in covered frame with shelves, not an exact inventory or property photograph. Set up seasonally, use for seed trays and young plants, and dismantle when no longer needed. Assign vegetable propagation to Greenhouse 1 and herb/flower propagation to Greenhouse 2 as a synthetic organizational choice, not an actual division of use. Some crops in the wider schedule start after June 20; those later starts can use other suitable protected seed-starting arrangements, or extend seasonal greenhouse operation if needed during 3C. Do not assume every T-method crop must pass through these exact spring operations. The four records represent shared propagation operations, not duplicate individual crop records. Candidate Tasks: assemble frames/shelves, inspect covers, secure structures, fill trays, label seeds, monitor temperatures, harden seedlings and dismantle/store equipment. No claim of heating or frost-proof operation; early propagation may require additional protection.

### Indoor grow tent

Existing indoor tent uses LED grow lights and is not itself a hydroponic system. The developer does not use it much now. GE-005 is a hypothetical historical soil/potting-mix growing experiment, and GE-006 is a proposed future winter reuse (not an assertion of actual lettuce/herb cultivation in the tent). Candidate maintenance: check lights, clean tent, prepare pots and potting mix. Do not assign Hydroponic Type simply because a tent could accommodate a hydroponic installation.

### DIY recirculating hydroponic lettuce

Preserve the successful historical experiment as GE-007. The developer built a metal shelving system using square PVC covers designed for 4 × 4 fence posts, cut into channels, drilled for cups, and sealed at both ends with end caps and PVC cement. Two channels per shelf held cups with clay beads (commonly called expanded clay aggregate/LECA). Fluorescent grow lights were mounted above, and pumps, tubing and drains circulated nutrient water through the channels from a shared master reservoir. Nutrients were added to that reservoir. Lettuce grew well, with a substantial root system in the circulating solution by harvest. The number of shelves, cup count, dimensions, flow depth, nutrient formulation and exact hydraulic classification are unspecified. Describe as a DIY recirculating channel system; do not label it definitively NFT or reproduce an engineering specification.

Candidate Tasks: inspect pump, clean reservoir/channels/cups, inspect drains and tubing, check lighting, clean clay beads. Wish List candidates: nutrients, net cups, clay beads, pump, tubing/connectors, pH testing kit and commercial hydroponic system. A proposed unfinished Garden draft (GE-D01, future commercial hydroponic system) can exercise Hydroponic/Indoor configuration and recovery, with exact editor and fields assigned in 3E. GE-D01 is not counted as a saved Garden. Do not assert the developer purchased a commercial system.

### Oyster mushroom grow kit

GE-008 replaces the previous hypothetical mushroom example with an actual successful experience. The developer used a purchased box kit containing inoculated substrate: opened the access hole, cut the plastic, misted the substrate and placed it in a warm location with some light. Large usable oyster mushrooms grew and were harvested and enjoyed. Preserve this as historical cultivation rather than a vegetable seed/seedling lifecycle. Candidate Tasks: prepare kit, mist substrate; Notes: mushrooms emerging, harvested large mushrooms with good flavor; Wish List: another oyster mushroom kit. Actual kit variety beyond oyster mushrooms, flush count, yield and dates are unknown. This is a QA scenario, not cultivation or food-safety instructions. Future 8P may consider non-plant growing workflows; no new phase contract is approved here.

### Hypothetical Community Garden

GE-009/010 represent the same mixed outdoor plot in successive years at the proposed Community Garden Location (synthetic zone 7b from the content pool). Dates are plausible warm-season choices, not an actual regional calendar or participation history. Mixed beans and squash occupy separate portions of an adequately sized plot. Reuse configuration as a Template candidate, independently associate notes and Tasks, and retain a separate Location from Home. This is the only newly invented growing environment in this section; no implication of real membership or plot dimensions.

### Scenario anchors and coverage

- GE-001–004: repeated seasonal setup and teardown, two physical structures, duplicate names across years and Template reuse, with crop propagation represented without duplicating destination Gardens.
- GE-005/006: indoor non-hydroponic growing, historical and Planned states, optional end-date and draft-related inputs to review against actual contracts.
- GE-007 and GE-D01: historical successful alternative growing method and future draft using distinct equipment; do not assume active use.
- GE-008: Other plus Indoor, successful harvest without conventional plant phases.
- GE-009/010: distinct Location, repeated Garden name and configuration, separate associated histories.
- Future 8J photo candidates: portable greenhouse frames and trays, indoor tent, hydroponic channels/reservoir/roots and mushroom harvest. User may supply original or appropriate stock photos later; no media acquisition/licensing now. Future Calendar/Journal/Plant Group use cases remain deferred.
- Ten saved-Garden candidates plus one draft candidate. All listed start/end intervals are chronological; repeated physical-area cultivation intervals do not overlap. Equipment capacity, actual historical dates, indoor maturity estimates and hypothetical Community Garden arrangements are not independently verified.

## 9. Master schedule inventory and transition to coverage review

| Section | Saved-Garden candidates |
| --- | ---: |
| 3B.1 Raised beds | 53 |
| 3B.2 Tomato and herb containers | 16 |
| 3B.3 South Side Outdoor Garden | 20 |
| 3B.4 Perennial fruit | 6 |
| 3B.5 Ornamental and companion plantings | 13 |
| 3B.6 Greenhouse and other environments | 10 |
| Original 3B subtotal | 118 |
| 3C.3 Planned additions | 7 |
| Total | 125 |

All six schedule sections are prepared for review. The total is a candidate inventory, not an approved fixture count or limit; GE-D01 and other eventual drafts are excluded. 3C must check current persisted fields, all supported Garden Types (including optional empty/single/multiple selections), Locations, lifecycle distributions, filmstrip/grid population and other functional requirements. Review existing candidates before adding more; adjust or remove redundant rows as needed, retain stable IDs, and resolve inconsistent or superseded examples in MANUAL_TEST_DATASET.md. No actual fixture has been built. Do not begin future feature implementation as part of this review.

## 10. Phase 3C.3 — Additional Planned Garden candidates

Seven additions address wide-filmstrip overflow, without changing the original 118 candidates or their dates. All are Planned/open relative to September 15, 2026. Dates are synthetic future plans, not actual cultivation history. Extend the reference schedule into spring 2027 where needed; do not move the reference date. Representative harvest intervals for brassicas and rutabaga use the [central NC Extension calendar](https://content.ces.ncsu.edu/central-north-carolina-planting-calendar-for-annual-vegetables-fruits-and-herbs); [container reference](https://content.ces.ncsu.edu/extension-gardener-handbook/18-plants-grown-in-containers) supports spring strawberry planting with potentially limited first-year yield. Exact cultivars, quantities and seasonal results remain unverified. New container groups are proposed additional containers, not claims of existing equipment.

| ID | Garden / crop | Physical group | Method | Start | Outdoor entry | Expected first harvest/display | End |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PL-001 | Pansies | Front walkway containers, after OR-006 | N | 2026-11-01 | 2026-11-01 | Fall/spring display, weather dependent | 2027-04-25 |
| PL-002 | Strawberries | Separate proposed fruit containers | N | 2027-03-01 | 2027-03-01 | May–June, limited first-year crop possible | — |
| PL-003 | Broccoli — Calabrese | Bed 1 C, after RB-035 | T | 2027-01-20 | 2027-03-01 | 2027-05-15 (75 days) | 2027-05-29 |
| PL-004 | Cauliflower — Snowball | Bed 3 C, after RB-052 | T | 2027-01-25 | 2027-03-08 | 2027-05-07 (60 days) | 2027-05-15 |
| PL-005 | Bok Choy | Bed 1 B, after RB-037 | T | 2027-02-01 | 2027-03-08 | 2027-04-17 (40 days) | 2027-04-25 |
| PL-006 | Rutabagas | South Side zone B, after SS-019 | S | 2027-02-20 | 2027-02-20 | 2027-05-06 (75 days) | 2027-05-15 |
| PL-007 | Begonias | Shade Garden containers, after OR-003 | N | 2027-05-02 | 2027-05-02 | Summer display | 2027-10-26 |

T starts require suitable protected conditions, not an assumption that unheated portable greenhouses are frost-proof in January. Pansy winter display and begonia end date are synthetic planning choices, not actual weather or guaranteed blooming. Rutabaga is a spring trial; no implied planting success. Strawberries are continuing candidate with no end date; all other end dates are intended termination dates. Ginger and globe artichoke remain optional future candidates, not required additions. Occupancy is checked against the prior same-zone/group end dates; no detailed spacing or growing capacity guarantee. No media, actual harvest records or future-feature changes.

## 11. Remaining work

Review actual application field contracts and population coverage (3C), finalize Garden inputs (3D), supporting records (3E), acceptance scenarios (3F), and build/capture via UI (3G). Preserve stable IDs when refining; no alpha compatibility work or premature milestone implementation. 
