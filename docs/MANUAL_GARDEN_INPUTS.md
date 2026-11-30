# SOLACE Garden — Exact Garden Record Inputs (3D)

Accepted exact Garden dataset specification, November 30, 2026. Derived from the [historical planting schedule](https://github.com/solacenetwork/solace-garden/blob/54bc163419db5baa0fdfd0fc7cb05676f8beac63/docs/MASTER_PLANTING_SCHEDULE.md) and [historical coverage matrix](https://github.com/solacenetwork/solace-garden/blob/54bc163419db5baa0fdfd0fc7cb05676f8beac63/docs/MANUAL_COVERAGE_MATRIX.md). These 125 saved Gardens match the accepted sample-data.json static ledger audit. Dates and example operations are synthetic unless specifically identified as developer experience. Reference date September 15, 2026; UUIDs and audit timestamps came from UI capture or validated fixture expansion. Start Date = beginning of cultivation (seed start for transplants); End Date = scheduled termination/release, not first harvest. No new fields. Reuse the accepted fixture; the entry instructions below are for targeted reproduction, not a requirement to recreate every record manually.

## Entry conventions

- Enter Name, Subtitle, Description exactly as shown. Em dash alone means leave blank/unset (null), not literal text. Description is in the second table for each group; line breaks indicated by separate block below. Types listed in selection order, None means deselect all. Ring color named palette value or exact custom hex; blank means reset/unset. Icon names refer to actual curated/numbered options. Default leaf/gray render for nulls.
- Entry column is initial creation choice; final status/lock is retained checkpoint, not always available at creation. Quick Start begins at protected Default/Home with In-Ground, dates and description absent; add intended fields through saved edit while open. Wizard and Template Wizard create Active or Planned open; complete/archive/lock later as specified in coverage matrix. Advanced can create final states directly. PF-001 initial minimal name-only Active, then set final identity and details. Source Templates required before target entries; exact dependency sequence in 3F, not table order. No extra saved records from transient drafts.
- Garden Notes blank except the seven retained embedded Notes specified below. Do not confuse with associated Notes from 3E. All media fields null; no media work yet. Do not enter planning IDs as UUIDs or manipulate the system clock. Validated development-only fixture expansion was accepted; no obsolete alpha compatibility work.
- All final dates and statuses preserve the earlier schedule/matrix. Names/subtitles/descriptions are newly prescribed choices for review; avoid writing reference IDs into user-visible fields. Duplicate Tomato and Grape Vines names deliberate. Location Home is renamed Default, Community Garden is separate. Actual detailed scenario ordering and temporary tests in 3F.

## Raised beds (53)

| ID | Name | Subtitle | Start | End | Location | Types | Final status / lock | Entry | Icon | Ring color |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| RB-001 | Beets | Detroit Dark Red · Raised Bed 1, zone A · 2025 | 2025-02-20 | 2025-05-02 | Home | Raised Bed + Outdoor | Archived / locked | Advanced | — | — |
| RB-002 | Spinach | Bloomsdale · Raised Bed 1, zone B · 2025 | 2025-02-18 | 2025-04-28 | Home | Raised Bed + Outdoor | Archived / locked | Advanced | — | — |
| RB-003 | Carrots | Danvers · Raised Bed 1, zone C · 2025 | 2025-03-01 | 2025-05-29 | Home | Raised Bed + Outdoor | Archived / locked | Advanced | — | — |
| RB-004 | Tomato | Early Girl · Raised Bed 1, zone A · 2025 | 2025-03-10 | 2025-08-24 | Home | Raised Bed + Outdoor | Archived / locked | Advanced | — | — |
| RB-005 | Basil | Genovese · Raised Bed 1, zone B · 2025 | 2025-03-25 | 2025-08-24 | Home | Raised Bed + Outdoor | Archived / locked | Advanced | — | — |
| RB-006 | Bush Beans | Provider · Raised Bed 1, zone C · 2025 | 2025-06-03 | 2025-08-10 | Home | Raised Bed + Outdoor | Archived / locked | Advanced | — | — |
| RB-007 | Carrots | Nantes · Raised Bed 1, zone C · 2025 | 2025-08-15 | 2025-11-15 | Home | Raised Bed + Outdoor | Completed / locked | Advanced | — | — |
| RB-008 | Kale | Dwarf Blue Curled · Raised Bed 1, zone A · 2025 | 2025-08-29 | 2026-01-25 | Home | Raised Bed + Outdoor | Completed / locked | Advanced | — | — |
| RB-009 | Radishes | Cherry Belle · Raised Bed 1, zone B · 2025 | 2025-09-03 | 2025-10-03 | Home | Raised Bed + Outdoor | Completed / locked | Advanced | — | — |
| RB-010 | Spinach | Bloomsdale · Raised Bed 1, zone B · 2025 | 2025-10-07 | 2026-02-10 | Home | Raised Bed + Outdoor | Completed / locked | Advanced | — | — |
| RB-011 | Lettuce | Black Seeded Simpson · Raised Bed 2, zone A · 2025 | 2025-02-14 | 2025-04-25 | Home | Raised Bed + Outdoor | Archived / locked | Advanced | — | — |
| RB-012 | Kale | Lacinato · Raised Bed 2, zone B · 2025 | 2025-02-22 | 2025-05-01 | Home | Raised Bed + Outdoor | Archived / locked | Advanced | — | — |
| RB-013 | Peppers | California Wonder · Raised Bed 2, zone A · 2025 | 2025-03-03 | 2025-10-05 | Home | Raised Bed + Outdoor | Archived / locked | Advanced | — | — |
| RB-014 | Eggplant | Black Beauty · Raised Bed 2, zone B · 2025 | 2025-03-10 | 2025-09-04 | Home | Raised Bed + Outdoor | Archived / locked | Advanced | — | — |
| RB-015 | Turnips | Purple Top White Globe · Raised Bed 2, zone B · 2025 | 2025-09-08 | 2025-11-06 | Home | Raised Bed + Outdoor | Completed / locked | Advanced | — | — |
| RB-016 | Garlic | Gifted cloves · Raised Bed 2, zone B | 2025-11-12 | 2026-06-01 | Home | Raised Bed | Completed / open | Quick Start | — | — |
| RB-017 | Spinach | Bloomsdale · Raised Bed 2, zone A · 2025 | 2025-10-10 | 2026-03-20 | Home | Raised Bed + Outdoor | Completed / locked | Advanced | — | — |
| RB-018 | Turnips | Purple Top White Globe · Raised Bed 3, zone A · 2025 | 2025-02-22 | 2025-05-02 | Home | Raised Bed + Outdoor | Archived / locked | Advanced | — | — |
| RB-019 | Peas | Sugar Snap · Raised Bed 3, zone B · 2025 | 2025-02-19 | 2025-05-15 | Home | Raised Bed + Outdoor | Archived / locked | Advanced | — | — |
| RB-020 | Cabbage | Early Jersey Wakefield · Raised Bed 3, zone C · 2025 | 2025-02-10 | 2025-05-28 | Home | Raised Bed + Outdoor | Archived / locked | Advanced | — | — |
| RB-021 | Bush Beans | Blue Lake · Raised Bed 3, zone A · 2025 | 2025-05-07 | 2025-07-12 | Home | Raised Bed + Outdoor | Archived / locked | Advanced | — | — |
| RB-022 | Cucumbers | Marketmore · Raised Bed 3, zone B · 2025 | 2025-05-20 | 2025-08-05 | Home | Raised Bed + Outdoor | Archived / locked | Advanced | — | — |
| RB-023 | Summer Squash | Yellow Crookneck · Raised Bed 3, zone C · 2025 | 2025-06-02 | 2025-07-20 | Home | Raised Bed + Outdoor | Archived / locked | Quick Start | trash2-fill | Brown #916C4B |
| RB-024 | Bush Beans | Provider · Raised Bed 3, zone A · 2025 | 2025-07-17 | 2025-09-20 | Home | Raised Bed + Outdoor | Completed / locked | Advanced | — | — |
| RB-025 | Peas | Sugar Snap · Raised Bed 3, zone B · 2025 | 2025-08-20 | 2025-11-10 | Home | Raised Bed + Outdoor | Completed / locked | Advanced | — | — |
| RB-026 | Broccoli | Calabrese · Raised Bed 3, zone C · 2025 | 2025-06-28 | 2025-11-12 | Home | Raised Bed + Outdoor | Completed / locked | Advanced | — | — |
| RB-027 | Spinach | Bloomsdale · Raised Bed 3, zone A · 2025 | 2025-10-01 | 2026-02-05 | Home | Raised Bed + Outdoor | Completed / locked | Advanced | — | — |
| RB-028 | Lettuce | Red Sails · Raised Bed 1, zone A · 2026 | 2026-02-10 | 2026-04-18 | Home | Raised Bed + Outdoor | Completed / locked | Advanced | — | — |
| RB-029 | Radishes | French Breakfast · Raised Bed 1, zone B · 2026 | 2026-02-16 | 2026-03-17 | Home | Raised Bed + Outdoor | Completed / locked | Advanced | — | — |
| RB-030 | Beets | Detroit Dark Red · Raised Bed 1, zone B · 2026 | 2026-03-20 | 2026-05-25 | Home | Raised Bed + Outdoor | Completed / locked | Advanced | — | — |
| RB-031 | Peas | Little Marvel (bush) · Raised Bed 1, zone C · 2026 | 2026-02-22 | 2026-05-05 | Home | Raised Bed + Outdoor | Completed / locked | Advanced | — | — |
| RB-032 | Peppers | California Wonder · Raised Bed 1, zone A · 2026 | 2026-03-01 | 2026-10-06 | Home | Raised Bed + Outdoor | Active / open | Guided Wizard | 5-circle-fill | Orange #D77832 |
| RB-033 | Eggplant | Black Beauty · Raised Bed 1, zone B · 2026 | 2026-03-30 | 2026-09-28 | Home | Raised Bed + Outdoor | Active / open | Advanced | 6-circle-fill | Purple #8765B0 |
| RB-034 | Summer Squash | Zucchini · Raised Bed 1, zone C · 2026 | 2026-05-10 | 2026-07-28 | Home | Raised Bed + Outdoor | Completed / open | Guided Wizard | cloud-sun-fill | Gold #C99A27 |
| RB-035 | Carrots | Danvers · Raised Bed 1, zone C · 2026 | 2026-08-06 | 2026-11-05 | Home | Raised Bed + Outdoor | Active / open | Advanced | 7-circle-fill | Terracotta #B85D42 |
| RB-036 | Spinach | Bloomsdale · Raised Bed 1, zone A · 2026 | 2026-10-09 | 2027-03-12 | Home | Raised Bed + Outdoor | Planned / open | Quick Start | snow2 | Indigo #5668A9 |
| RB-037 | Radishes | Cherry Belle · Raised Bed 1, zone B · 2026 | 2026-10-01 | 2026-10-31 | Home | Raised Bed + Outdoor | Planned / open | Guided Wizard | cloud-rain-fill | Teal #308F91 |
| RB-038 | Carrots | Nantes · Raised Bed 2, zone A · 2026 | 2026-03-24 | 2026-06-17 | Home | Raised Bed + Outdoor | Completed / locked | Guided Wizard | — | — |
| RB-039 | Tomato | Roma · Raised Bed 2, zone A · 2026 | 2026-04-23 | 2026-10-10 | Home | Raised Bed + Outdoor | Active / open | Advanced | 8-circle-fill | Red #BD4851 |
| RB-040 | Bush Beans | Provider · Raised Bed 2, zone B · 2026 | 2026-06-05 | 2026-08-16 | Home | Raised Bed + Outdoor | Completed / open | Advanced | — | — |
| RB-041 | Beets | Detroit Dark Red · Raised Bed 2, zone B · 2026 | 2026-08-20 | 2026-10-31 | Home | None | Active / open | Guided Wizard | 9-circle-fill | Rose #C36D82 |
| RB-042 | Spinach | Bloomsdale · Raised Bed 2, zone A · 2026 | 2026-10-13 | 2027-03-15 | Home | Raised Bed + Outdoor | Planned / open | Advanced | — | — |
| RB-043 | Garlic | Softneck · Raised Bed 2, zone B · 2026 | 2026-11-14 | 2027-06-02 | Home | Raised Bed + Outdoor | Planned / open | Advanced | — | — |
| RB-044 | Beets | Chioggia · Raised Bed 3, zone A · 2026 | 2026-02-12 | 2026-04-25 | Home | Raised Bed + Outdoor | Completed / locked | Advanced | — | — |
| RB-045 | Peas | Sugar Snap · Raised Bed 3, zone B · 2026 | 2026-02-20 | 2026-05-15 | Home | Raised Bed + Outdoor | Completed / locked | Advanced | — | — |
| RB-046 | Cabbage | Early Jersey Wakefield · Raised Bed 3, zone C · 2026 | 2026-02-12 | 2026-05-30 | Home | Raised Bed + Outdoor | Completed / locked | Advanced | — | — |
| RB-047 | Bush Beans | Blue Lake · Raised Bed 3, zone A · 2026 | 2026-05-02 | 2026-07-10 | Home | Raised Bed + Outdoor | Completed / open | Advanced | — | — |
| RB-048 | Pole Beans | Kentucky Wonder · Raised Bed 3, zone B · 2026 | 2026-05-20 | 2026-08-14 | Home | Raised Bed + Outdoor | Completed / open | Advanced | — | — |
| RB-049 | Summer Squash | Yellow Crookneck · Raised Bed 3, zone C · 2026 | 2026-06-04 | 2026-08-20 | Home | Raised Bed + Outdoor | Completed / open | Advanced | — | — |
| RB-050 | Bush Beans | Provider · Raised Bed 3, zone A · 2026 | 2026-07-15 | 2026-09-22 | Home | Raised Bed + Outdoor | Active / open | Advanced | — | — |
| RB-051 | Peas | Sugar Snap · Raised Bed 3, zone B · 2026 | 2026-08-19 | 2026-11-08 | Home | Raised Bed + Outdoor | Active / open | Advanced | — | — |
| RB-052 | Cauliflower | Snowball · Raised Bed 3, zone C · 2026 | 2026-07-05 | 2026-11-05 | Home | Raised Bed + Outdoor | Active / open | Advanced | — | — |
| RB-053 | Spinach | Bloomsdale · Raised Bed 3, zone A · 2026 | 2026-10-02 | 2027-03-10 | Home | Raised Bed + Outdoor | Planned / open | Advanced | — | — |

### Exact descriptions

| ID | Description |
| --- | --- |
| RB-001 | Direct sow in Raised Bed 1, zone A. Inside the permanent deer fence. |
| RB-002 | Direct sow in Raised Bed 1, zone B. Inside the permanent deer fence. |
| RB-003 | Direct sow in Raised Bed 1, zone C. Inside the permanent deer fence. |
| RB-004 | Start seed under protection; transplant on 2025-05-05. Raised Bed 1, zone A. Inside the permanent deer fence. |
| RB-005 | Start seed under protection; transplant on 2025-05-08. Raised Bed 1, zone B. Inside the permanent deer fence. |
| RB-006 | Direct sow in Raised Bed 1, zone C. Inside the permanent deer fence. |
| RB-007 | Direct sow in Raised Bed 1, zone C. Inside the permanent deer fence. |
| RB-008 | Direct sow in Raised Bed 1, zone A. Inside the permanent deer fence. |
| RB-009 | Direct sow in Raised Bed 1, zone B. Inside the permanent deer fence. |
| RB-010 | Direct sow in Raised Bed 1, zone B. Inside the permanent deer fence. |
| RB-011 | Direct sow in Raised Bed 2, zone A. Inside the permanent deer fence. |
| RB-012 | Direct sow in Raised Bed 2, zone B. Inside the permanent deer fence. |
| RB-013 | Start seed under protection; transplant on 2025-05-04. Raised Bed 2, zone A. Inside the permanent deer fence. |
| RB-014 | Start seed under protection; transplant on 2025-05-08. Raised Bed 2, zone B. Inside the permanent deer fence. |
| RB-015 | Direct sow in Raised Bed 2, zone B. Inside the permanent deer fence. |
| RB-016 | Gifted garlic cloves planted in November; successful crop the following spring. |
| RB-017 | Direct sow in Raised Bed 2, zone A. Inside the permanent deer fence. |
| RB-018 | Direct sow in Raised Bed 3, zone A. Inside the permanent deer fence. |
| RB-019 | Direct sow in Raised Bed 3, zone B. Inside the permanent deer fence. |
| RB-020 | Direct sow in Raised Bed 3, zone C. Inside the permanent deer fence. |
| RB-021 | Direct sow in Raised Bed 3, zone A. Inside the permanent deer fence. |
| RB-022 | Direct sow in Raised Bed 3, zone B. Inside the permanent deer fence. |
| RB-023 | Direct sow in Raised Bed 3, zone C. Inside the permanent deer fence. Severe insect damage ended the crop before harvest. |
| RB-024 | Direct sow in Raised Bed 3, zone A. Inside the permanent deer fence. |
| RB-025 | Direct sow in Raised Bed 3, zone B. Inside the permanent deer fence. |
| RB-026 | Start seed under protection; transplant on 2025-08-15. Raised Bed 3, zone C. Inside the permanent deer fence. |
| RB-027 | Direct sow in Raised Bed 3, zone A. Inside the permanent deer fence. |
| RB-028 | Direct sow in Raised Bed 1, zone A. Inside the permanent deer fence. |
| RB-029 | Direct sow in Raised Bed 1, zone B. Inside the permanent deer fence. |
| RB-030 | Direct sow in Raised Bed 1, zone B. Inside the permanent deer fence. |
| RB-031 | Direct sow in Raised Bed 1, zone C. Inside the permanent deer fence. |
| RB-032 | Start seed under protection; transplant on 2026-05-03. Raised Bed 1, zone A. Inside the permanent deer fence. Onions along the bed border as companion plants. |
| RB-033 | Start seed under protection; transplant on 2026-05-29. Raised Bed 1, zone B. Inside the permanent deer fence. |
| RB-034 | Direct sow in Raised Bed 1, zone C. Inside the permanent deer fence. |
| RB-035 | Direct sow in Raised Bed 1, zone C. Inside the permanent deer fence. |
| RB-036 | Direct sow in Raised Bed 1, zone A. Inside the permanent deer fence. |
| RB-037 | Direct sow in Raised Bed 1, zone B. Inside the permanent deer fence. |
| RB-038 | Direct sow in Raised Bed 2, zone A. Inside the permanent deer fence. |
| RB-039 | Start seed under protection; transplant on 2026-06-22. Raised Bed 2, zone A. Inside the permanent deer fence. |
| RB-040 | Direct sow in Raised Bed 2, zone B. Inside the permanent deer fence. |
| RB-041 | Direct sow in Raised Bed 2, zone B. Inside the permanent deer fence. |
| RB-042 | Direct sow in Raised Bed 2, zone A. Inside the permanent deer fence. |
| RB-043 | Plant cloves in Raised Bed 2, zone B. Inside the permanent deer fence. |
| RB-044 | Direct sow in Raised Bed 3, zone A. Inside the permanent deer fence. |
| RB-045 | Direct sow in Raised Bed 3, zone B. Inside the permanent deer fence. |
| RB-046 | Direct sow in Raised Bed 3, zone C. Inside the permanent deer fence. |
| RB-047 | Direct sow in Raised Bed 3, zone A. Inside the permanent deer fence. |
| RB-048 | Direct sow in Raised Bed 3, zone B. Inside the permanent deer fence. |
| RB-049 | Direct sow in Raised Bed 3, zone C. Inside the permanent deer fence. |
| RB-050 | Direct sow in Raised Bed 3, zone A. Inside the permanent deer fence. |
| RB-051 | Direct sow in Raised Bed 3, zone B. Inside the permanent deer fence. |
| RB-052 | Start seed under protection; transplant on 2026-08-25. Raised Bed 3, zone C. Inside the permanent deer fence. |
| RB-053 | Direct sow in Raised Bed 3, zone A. Inside the permanent deer fence. |

## Tomato and herb containers (16)

| ID | Name | Subtitle | Start | End | Location | Types | Final status / lock | Entry | Icon | Ring color |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CT-001 | Tomato | Early Girl · Tomato container T1 · 2025 | 2025-03-02 | 2025-08-19 | Home | Container + Outdoor | Completed / locked | Guided Wizard | — | — |
| CT-002 | Tomato | Better Boy · Tomato container T2 · 2025 | 2025-03-12 | 2025-09-28 | Home | Container + Outdoor | Archived / locked | Advanced | — | — |
| CT-003 | Tomato | Sweet 100 · Tomato container T3 · 2025 | 2025-03-08 | 2025-10-08 | Home | Container + Outdoor | Archived / locked | Advanced | — | — |
| CT-004 | Tomato | Roma · Tomato container T4 · 2025 | 2025-04-19 | 2025-10-10 | Home | Container + Outdoor | Archived / locked | Advanced | — | — |
| CT-005 | Basil | Genovese · Patio herb container H4 · 2025 | 2025-03-20 | 2025-09-29 | Home | Container + Outdoor | Completed / locked | Advanced | — | — |
| CT-006 | Parsley | Italian flat leaf · Patio herb container H5 · 2025 | 2025-02-24 | 2026-04-10 | Home | Container + Outdoor | Completed / locked | Advanced | — | — |
| CT-007 | Tomato | Early Girl · Container T1 · 2026 | 2026-03-04 | 2026-09-20 | Home | Container + Outdoor | Active / locked | From Template → Wizard | 1-circle-fill | Red #BD4851 |
| CT-008 | Tomato | Better Boy · Container T2 · 2026 | 2026-03-11 | 2026-10-06 | Home | Container + Outdoor | Active / open | Guided Wizard | 2-circle-fill | Red #BD4851 |
| CT-009 | Tomato | Sweet 100 · Container T3 · 2026 | 2026-03-09 | 2026-10-09 | Home | Container + Outdoor | Active / open | From Template → Advanced | 3-circle-fill | Red #BD4851 |
| CT-010 | Tomato | Roma · Container T4 · 2026 | 2026-04-21 | 2026-10-10 | Home | Container + Outdoor | Active / open | From Template → Advanced | 4-circle-fill | Red #BD4851 |
| CT-011 | Basil | Genovese · Patio herb container H4 · 2026 | 2026-03-23 | 2026-09-30 | Home | Container + Outdoor | Active / open | Advanced | — | Lime #91AC35 |
| CT-012 | Parsley | Italian flat leaf · Patio herb container H5 · 2026 | 2026-02-26 | 2027-04-09 | Home | Container + Outdoor | Active / open | Advanced | bucket-fill | — |
| CT-013 | Fennel | herb fennel · Patio herb container H6 · 2025 | 2025-03-15 | — | Home | Container | Active / open | Advanced | — | — |
| CT-014 | Oregano | — | 2025-03-05 | — | Home | Container + Outdoor | Active / open | Advanced | — | — |
| CT-015 | Thyme | common · Patio herb container H2 · 2025 | 2025-03-07 | — | Home | Container + Outdoor | Active / open | Advanced | — | Olive #777E38 |
| CT-016 | Rosemary | established nursery plant · Patio herb container H3 · 2025 | 2025-04-25 | — | Home | Container + Outdoor | Active / open | Advanced | house-fill | Brown #916C4B |

### Exact descriptions

| ID | Description |
| --- | --- |
| CT-001 | Start seed under protection; transplant on 2025-04-27. Tomato container T1. Exposed container; deer protection as needed. |
| CT-002 | Start seed under protection; transplant on 2025-05-04. Tomato container T2. Exposed container; deer protection as needed. |
| CT-003 | Start seed under protection; transplant on 2025-05-01. Tomato container T3. Exposed container; deer protection as needed. |
| CT-004 | Start seed under protection; transplant on 2025-06-15. Tomato container T4. Exposed container; deer protection as needed. |
| CT-005 | Start seed under protection; transplant on 2025-05-06. Patio herb container H4. |
| CT-006 | Start seed under protection; transplant on 2025-04-20. Patio herb container H5. |
| CT-007 | Start seed under protection; transplant on 2026-04-28. Tomato container T1. Exposed container; deer protection as needed. |
| CT-008 | Start seed under protection; transplant on 2026-05-03. Tomato container T2. Exposed container; deer protection as needed. |
| CT-009 | Start seed under protection; transplant on 2026-05-02. Tomato container T3. Exposed container; deer protection as needed. |
| CT-010 | Start seed under protection; transplant on 2026-06-17. Tomato container T4. Exposed container; deer protection as needed. |
| CT-011 | Start seed under protection; transplant on 2026-05-09. Patio herb container H4. |
| CT-012 | Start seed under protection; transplant on 2026-04-22. Patio herb container H5. |
| CT-013 | Start seed under protection; transplant on 2025-05-01. Patio herb container H6. Aromatic patio herb near the house. |
| CT-014 | — |
| CT-015 | Start seed under protection; transplant on 2025-05-03. Patio herb container H2. Aromatic patio herb near the house. |
| CT-016 | Establish nursery plant in Patio herb container H3. Aromatic patio herb near the house. |

## South Side Outdoor Garden (20)

| ID | Name | Subtitle | Start | End | Location | Types | Final status / lock | Entry | Icon | Ring color |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SS-001 | Sweet Corn | Silver Queen · South Side Outdoor Garden, zone A · 2025 | 2025-04-28 | 2025-08-05 | Home | In-Ground + Outdoor | Archived / locked | Advanced | — | — |
| SS-002 | Watermelon | Crimson Sweet · South Side Outdoor Garden, zone B · 2025 | 2025-04-10 | 2025-09-05 | Home | In-Ground + Outdoor | Archived / locked | Advanced | — | — |
| SS-003 | Summer Squash | Zucchini · South Side Outdoor Garden, zone C · 2025 | 2025-05-03 | 2025-07-15 | Home | In-Ground + Outdoor | Archived / locked | Advanced | — | — |
| SS-004 | Okra | Clemson Spineless · South Side Outdoor Garden, zone D · 2025 | 2025-05-15 | 2025-10-05 | Home | In-Ground + Outdoor | Archived / locked | Advanced | — | — |
| SS-005 | Pumpkin | Connecticut Field · South Side Outdoor Garden, zone E · 2025 | 2025-06-12 | 2025-10-12 | Home | In-Ground + Outdoor | Completed / locked | Advanced | — | — |
| SS-006 | Potatoes | Kennebec · South Side Outdoor Garden, zone F · 2025 | 2025-03-12 | 2025-06-25 | Home | In-Ground + Outdoor | Archived / locked | Advanced | — | — |
| SS-007 | Summer Squash | Yellow Crookneck · South Side Outdoor Garden, zone C · 2025 | 2025-07-20 | 2025-10-03 | Home | In-Ground + Outdoor | Completed / locked | Advanced | — | — |
| SS-008 | Winter Squash | Waltham Butternut · South Side Outdoor Garden, zone F · 2025 | 2025-06-29 | 2025-10-12 | Home | In-Ground + Outdoor | Completed / locked | Advanced | — | — |
| SS-009 | Turnips | Purple Top White Globe · South Side Outdoor Garden, zone A · 2025 | 2025-08-20 | 2025-10-25 | Home | In-Ground + Outdoor | Completed / locked | Advanced | — | — |
| SS-010 | Kale | Lacinato · South Side Outdoor Garden, zone B · 2025 | 2025-09-10 | 2026-02-15 | Home | In-Ground + Outdoor | Completed / locked | Advanced | — | — |
| SS-011 | Watermelon | Sugar Baby · South Side Outdoor Garden, zone A · 2026 | 2026-04-12 | 2026-09-03 | Home | In-Ground + Outdoor | Completed / open | Advanced | — | — |
| SS-012 | Sweet Corn | Silver Queen · South Side Outdoor Garden, zone B · 2026 | 2026-04-27 | 2026-08-05 | Home | In-Ground + Outdoor | Completed / open | Advanced | — | — |
| SS-013 | Okra | Clemson Spineless · South Side Outdoor Garden, zone C · 2026 | 2026-05-16 | 2026-10-04 | Home | In-Ground + Outdoor | Active / open | Quick Start | — | — |
| SS-014 | Summer Squash | Zucchini · South Side Outdoor Garden, zone D · 2026 | 2026-05-05 | 2026-07-21 | Home | In-Ground + Outdoor | Completed / locked | Advanced | — | — |
| SS-015 | Potatoes | Red Pontiac · South Side Outdoor Garden, zone E · 2026 | 2026-03-10 | 2026-06-23 | Home | In-Ground + Outdoor | Completed / locked | Advanced | — | — |
| SS-016 | Pumpkin | Jack O'Lantern · South Side Outdoor Garden, zone F · 2026 | 2026-06-10 | 2026-10-10 | Home | In-Ground + Outdoor | Active / open | Advanced | — | — |
| SS-017 | Summer Squash | Yellow Crookneck · South Side Outdoor Garden, zone D · 2026 | 2026-07-25 | 2026-10-07 | Home | In-Ground + Outdoor | Active / open | Advanced | — | — |
| SS-018 | Winter Squash | Table Queen Acorn · South Side Outdoor Garden, zone E · 2026 | 2026-06-28 | 2026-10-03 | Home | In-Ground + Outdoor | Active / open | Advanced | — | — |
| SS-019 | Bush Beans | Provider · South Side Outdoor Garden, zone B · 2026 | 2026-08-09 | 2026-10-10 | Home | In-Ground + Outdoor | Active / open | Advanced | — | — |
| SS-020 | Turnips | Purple Top White Globe · South Side Outdoor Garden, zone A · 2026 | 2026-09-07 | 2026-11-12 | Home | In-Ground + Outdoor | Active / open | Advanced | — | — |

### Exact descriptions

| ID | Description |
| --- | --- |
| SS-001 | Direct sow in South Side Outdoor Garden, zone A. Seasonal deer fencing. |
| SS-002 | Start seed under protection; transplant on 2025-05-08. South Side Outdoor Garden, zone B. Seasonal deer fencing. |
| SS-003 | Direct sow in South Side Outdoor Garden, zone C. Seasonal deer fencing. |
| SS-004 | Direct sow in South Side Outdoor Garden, zone D. Seasonal deer fencing. |
| SS-005 | Direct sow in South Side Outdoor Garden, zone E. Seasonal deer fencing. |
| SS-006 | Plant seed potatoes in South Side Outdoor Garden, zone F. Seasonal deer fencing. |
| SS-007 | Direct sow in South Side Outdoor Garden, zone C. Seasonal deer fencing. |
| SS-008 | Direct sow in South Side Outdoor Garden, zone F. Seasonal deer fencing. |
| SS-009 | Direct sow in South Side Outdoor Garden, zone A. Seasonal deer fencing. |
| SS-010 | Direct sow in South Side Outdoor Garden, zone B. Seasonal deer fencing. |
| SS-011 | Start seed under protection; transplant on 2026-05-10. South Side Outdoor Garden, zone A. Seasonal deer fencing. |
| SS-012 | Direct sow in South Side Outdoor Garden, zone B. Seasonal deer fencing. |
| SS-013 | Direct sow in South Side Outdoor Garden, zone C. Seasonal deer fencing. |
| SS-014 | Direct sow in South Side Outdoor Garden, zone D. Seasonal deer fencing. |
| SS-015 | Plant seed potatoes in South Side Outdoor Garden, zone E. Seasonal deer fencing. |
| SS-016 | Direct sow in South Side Outdoor Garden, zone F. Seasonal deer fencing. |
| SS-017 | Direct sow in South Side Outdoor Garden, zone D. Seasonal deer fencing. |
| SS-018 | Direct sow in South Side Outdoor Garden, zone E. Seasonal deer fencing. |
| SS-019 | Direct sow in South Side Outdoor Garden, zone B. Seasonal deer fencing. |
| SS-020 | Direct sow in South Side Outdoor Garden, zone A. Seasonal deer fencing. |

## Perennial fruit (6)

| ID | Name | Subtitle | Start | End | Location | Types | Final status / lock | Entry | Icon | Ring color |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PF-001 | Apple Trees | Two trees | 2023-11-18 | — | Home | In-Ground | Active / open | Quick Start | tree-fill | Forest #287D46 |
| PF-002 | Fig Trees | Two young trees | 2025-04-26 | — | Home | In-Ground + Outdoor | Active / open | Advanced | tree-fill | Sage #769B72 |
| PF-003 | Blueberry Bushes | Grouped bushes | 2024-03-16 | — | Home | In-Ground + Outdoor | Active / open | Advanced | droplet-fill | Blue #397CAD |
| PF-004 | Grape Vines | Trellis 1 — Catawba | 2024-03-23 | — | Home | In-Ground + Outdoor | Active / open | Guided Wizard | 1-circle-fill | Purple #8765B0 |
| PF-005 | Grape Vines | Trellis 2 — Catawba | 2024-03-30 | — | Home | In-Ground + Outdoor | Active / open | Advanced | 2-circle-fill | Purple #8765B0 |
| PF-006 | Elderberry Bushes | East side of house | 2025-03-22 | — | Home | In-Ground + Outdoor | Active / open | Advanced | tree-fill | Indigo #5668A9 |

### Exact descriptions

| ID | Description |
| --- | --- |
| PF-001 | Two apple trees growing together within permanent deer fencing. Cultivars and bearing history are not recorded. |
| PF-002 | Two young fig trees within permanent deer fencing. Neither has produced fruit yet. |
| PF-003 | Seasonal deer fencing in spring and summer; bird netting protects ripening berries. |
| PF-004 | See multiline block below |
| PF-005 | Catawba grapes on the second trellis. Maintain supports and inspect bird netting independently of the first trellis. |
| PF-006 | Young bushes spreading by suckers. Mockingbirds eat much of the fruit. Plan a fixed patch boundary and remove unwanted shoots beyond it. |

**PF-004 — exact multiline description:**

```text
Catawba grapes on the first trellis.
Birds are a major concern during ripening. Reflective deterrents were tried; netting worked better.
The vines have performed well in local clay soil in my experience.
```

## Ornamental and companion plantings (13)

| ID | Name | Subtitle | Start | End | Location | Types | Final status / lock | Entry | Icon | Ring color |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| OR-001 | The Bee Garden | Spring–fall pollinator flowers | 2024-04-20 | — | Home | In-Ground + Outdoor | Active / open | Quick Start | flower1 | Gold #C99A27 |
| OR-002 | Shade Garden | Impatiens — 2025 | 2025-05-03 | 2025-10-26 | Home | Container + Outdoor | Completed / locked | Guided Wizard | — | — |
| OR-003 | Shade Garden | Impatiens — 2026 | 2026-05-02 | 2026-10-27 | Home | Container + Outdoor | Active / open | From Template → Wizard | flower1 | Pink #C67BAD |
| OR-004 | Center Island | Returning flowers and shrubs | 2024-03-23 | — | Home | In-Ground + Outdoor | Active / open | Advanced | bluesky | Lavender #A38DCD |
| OR-005 | Front Walkway Petunias | Sunny containers — 2025 | 2025-05-04 | 2025-10-26 | Home | Container + Outdoor | Archived / locked | Advanced | — | — |
| OR-006 | Front Walkway Petunias | Sunny containers — 2026 | 2026-05-03 | 2026-10-27 | Home | Container + Outdoor | Active / open | From Template → Advanced | heart-fill | Rose #C36D82 |
| OR-007 | Japanese Boxwood Hedge | — | 2024-03-16 | — | Home | In-Ground + Outdoor | Active / open | Advanced | — | Forest #287D46 |
| OR-008 | Four O'Clocks | 2025 · Companion border | 2025-05-10 | 2025-10-26 | Home | In-Ground + Outdoor | Archived / locked | Advanced | — | — |
| OR-009 | Four O'Clocks | 2026 · Companion border | 2026-05-12 | 2026-10-27 | Home | In-Ground + Outdoor | Active / open | Advanced | star-fill | Orange #D77832 |
| OR-010 | Marigolds | 2025 · Vegetable containers | 2025-03-28 | 2025-10-26 | Home | Container + Outdoor | Completed / locked | Advanced | — | — |
| OR-011 | Marigolds | 2026 · Vegetable containers | 2026-03-30 | 2026-10-27 | Home | Container + Outdoor | Active / open | Advanced | flower1 | Terracotta #B85D42 |
| OR-012 | Sunflowers | 2025 · Garden perimeter | 2025-05-07 | 2025-09-20 | Home | In-Ground + Outdoor | Completed / locked | Advanced | — | — |
| OR-013 | Sunflowers | 2026 · Garden perimeter | 2026-05-09 | 2026-09-25 | Home | In-Ground + Outdoor | Active / open | Advanced | brightness-high-fill | Gold #C99A27 |

### Exact descriptions

| ID | Description |
| --- | --- |
| OR-001 | A continuing mixed planting with peonies, roses, marigolds, calla lilies, lemongrass, sage, zinnias, hydrangea, yarrow and phlox. Aim for flowers throughout spring, summer and fall. |
| OR-002 | Large shaded containers planted with nursery-grown impatiens. Summer color, with deer grazing near the end of the season. |
| OR-003 | Repeat planting of nursery-grown impatiens in large shaded containers. Summer color without routine deer fencing. |
| OR-004 | Mixed planting of mums, garlic chives, dusty miller, azaleas, daffodils and irises. Water as needed, with occasional mulch and trimming. |
| OR-005 | Nursery-grown petunias in sunny containers beside the front sidewalk and driveway. |
| OR-006 | Repeat sunny container planting beside the front sidewalk and driveway. |
| OR-007 | — |
| OR-008 | Direct-sown four o’clocks in a separate experimental trap-planting border. Observe insect activity without assuming pest-control success. |
| OR-009 | Direct-sown four o’clocks in a separate experimental trap-planting border. Observe insect activity without assuming pest-control success. |
| OR-010 | Greenhouse-started marigolds transplanted on 2025-05-09 near vegetable containers for color and intended companion planting. |
| OR-011 | Greenhouse-started marigolds transplanted on 2026-05-11 near vegetable containers for color and intended companion planting. |
| OR-012 | Direct-sown perimeter sunflowers for summer flowers and pollinator observations. |
| OR-013 | Direct-sown perimeter sunflowers for summer flowers and pollinator observations. |

## Greenhouse and alternative growing environments (10)

| ID | Name | Subtitle | Start | End | Location | Types | Final status / lock | Entry | Icon | Ring color |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| GE-001 | Portable Greenhouse 1 | 2025 · Vegetable seedlings | 2025-02-15 | 2025-06-20 | Home | Greenhouse | Completed / locked | Advanced | house-fill | Teal #308F91 |
| GE-002 | Portable Greenhouse 2 | 2025 · Herb and flower seedlings | 2025-02-20 | 2025-06-20 | Home | Greenhouse | Completed / locked | Advanced | house-fill | Teal #308F91 |
| GE-003 | Portable Greenhouse 1 | 2026 · Vegetable seedlings | 2026-02-15 | 2026-06-20 | Home | Greenhouse | Completed / open | Advanced | house-fill | Teal #308F91 |
| GE-004 | Portable Greenhouse 2 | 2026 · Herb and flower seedlings | 2026-02-20 | 2026-06-20 | Home | Greenhouse | Completed / open | From Template → Advanced | house-fill | Teal #308F91 |
| GE-005 | Indoor Grow Tent | Winter lettuce and herbs — 2025 | 2025-01-12 | 2025-03-23 | Home | Indoor + Container | Archived / locked | Advanced | — | — |
| GE-006 | Indoor Grow Tent | Winter herbs — 2026–2027 | 2026-11-08 | 2027-02-14 | Home | Indoor | Planned / open | Advanced | brightness-high-fill | Custom #527C82 |
| GE-007 | Hydroponic Lettuce | DIY recirculating system | 2025-01-18 | 2025-03-15 | Home | Hydroponic + Indoor | Archived / locked | Advanced | database-fill | Blue #397CAD |
| GE-008 | Oyster Mushrooms | Purchased grow kit | 2025-02-08 | 2025-03-15 | Home | Indoor + Other | Completed / open | Advanced | cloud-fill | Brown #916C4B |
| GE-009 | Community Garden Vegetables | Mixed plot — 2025 | 2025-05-10 | 2025-09-28 | Community Garden | In-Ground + Outdoor | Completed / locked | Guided Wizard | — | — |
| GE-010 | Community Garden Vegetables | Mixed plot — 2026 | 2026-05-09 | 2026-10-03 | Community Garden | In-Ground + Outdoor | Active / open | From Template → Wizard | flag-fill | Sage #769B72 |

### Exact descriptions

| ID | Description |
| --- | --- |
| GE-001 | Portable covered greenhouse on the south side of the house for vegetable seed trays and young plants. Set up for spring propagation and dismantle after use. |
| GE-002 | Portable covered greenhouse on the south side of the house for herb and flower seed trays and young plants. Set up for spring propagation and dismantle after use. |
| GE-003 | Portable covered greenhouse on the south side of the house for vegetable seed trays and young plants. Set up for spring propagation and dismantle after use. |
| GE-004 | Portable covered greenhouse on the south side of the house for herb and flower seed trays and young plants. Set up for spring propagation and dismantle after use. |
| GE-005 | Soil-based indoor growing trial with LED lights and potting mix. |
| GE-006 | Proposed winter reuse of the existing LED grow tent for herbs in potting mix; no hydroponics. |
| GE-007 | Metal shelving with two square PVC channels per shelf, cups filled with clay beads, fluorescent grow lights and a shared nutrient reservoir. Lettuce grew well in circulating nutrient solution. |
| GE-008 | Boxed oyster mushroom kit with inoculated substrate. Mist the exposed substrate; keep in a warm place with some light. The kit produced large usable mushrooms. |
| GE-009 | Mixed bush beans and summer squash in separate portions of a hypothetical community garden plot. |
| GE-010 | Repeat mixed bush beans and summer squash planting in separate portions of the community garden plot. |

## Additional Planned Gardens (7)

| ID | Name | Subtitle | Start | End | Location | Types | Final status / lock | Entry | Icon | Ring color |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PL-001 | Pansies | Front walkway containers — 2026–2027 | 2026-11-01 | 2027-04-25 | Home | Container + Outdoor | Planned / open | Advanced | flower1 | Lavender #A38DCD |
| PL-002 | Strawberries | Fruit containers | 2027-03-01 | — | Home | Container + Outdoor | Planned / open | Guided Wizard | heart-fill | Red #BD4851 |
| PL-003 | Broccoli | Calabrese · Bed 1 C · 2027 | 2027-01-20 | 2027-05-29 | Home | Raised Bed + Outdoor | Planned / open | From Template → Wizard | — | — |
| PL-004 | Cauliflower | Snowball · Bed 3 C · 2027 | 2027-01-25 | 2027-05-15 | Home | Raised Bed + Outdoor | Planned / open | From Template → Advanced | — | — |
| PL-005 | Bok Choy | Bed 1 B · 2027 | 2027-02-01 | 2027-04-25 | Home | Raised Bed + Outdoor | Planned / open | Guided Wizard | — | — |
| PL-006 | Rutabagas | South Side zone B · 2027 | 2027-02-20 | 2027-05-15 | Home | In-Ground + Outdoor | Planned / open | Advanced | — | — |
| PL-007 | Begonias | Shade Garden — 2027 | 2027-05-02 | 2027-10-26 | Home | Container + Outdoor | Planned / open | From Template → Advanced | flower1 | Pink #C67BAD |

### Exact descriptions

| ID | Description |
| --- | --- |
| PL-001 | Replace finished petunias with nursery-grown pansies for cool-season color. |
| PL-002 | Establish nursery plants in separate fruit containers; first-year harvest may be limited. |
| PL-003 | Start seed under suitable protection; transplant on 2027-03-01 into Bed 1 C. |
| PL-004 | Start seed under suitable protection; transplant on 2027-03-08 into Bed 3 C. |
| PL-005 | Start seed under suitable protection; transplant on 2027-03-08 into Bed 1 B. |
| PL-006 | Direct sow in South Side zone B. |
| PL-007 | Nursery-grown begonias in the shaded containers after the previous impatiens season. |

## Garden Notes and temporary boundary values

### Retained embedded Garden Notes (seven)

These are the Garden record's own notes field, not associated Note records. Enter exact text below. All other 118 Gardens retain blank embedded Notes. Archive directly does not prompt for Notes; enter them before archival through saved Edit. GE-007 remains an Advanced entry, but create Completed open first rather than directly Archived, then edit and archive; final allocation unchanged. GE-005 remains the direct Archived creation representative. No additional records or Template fields.

| Garden ID | Exact embedded Garden Notes | Entry action |
| --- | --- | --- |
| RB-038 | Finished the spring Nantes carrot planting and cleared the bed for the next crop. | Complete and Lock dialog |
| CT-001 | Successful container planting. Reuse this configuration next season. | Complete, then Lock dialog |
| CT-007 | Lock this record while retaining its Active status. | Lock dialog; final Active locked |
| RB-023 | Severe insect damage ended the planting before harvest. | Saved Edit before archiving |
| GE-007 | Successful experiment. Consider a commercial recirculating system for future use. | Advanced create Completed open; saved Edit, then archive |
| OR-002 | Impatiens provided summer color until late-season deer grazing and frost. | Complete, then Lock dialog |
| OR-001 | Continuing mixed planting. Aim for flowers throughout spring, summer and fall. | Saved Edit; final Active open |

### Lifecycle and independence checks for 3F

- CT-007: cancel Lock after typing temporary text, confirm status/lock/Notes unchanged; lock again with prescribed text. Unlock and confirm Notes survive; reopen Lock dialog and verify prepopulation, then lock again retaining exact text and Active status.
- RB-038: Complete and Lock with prescribed text; verify read-only display and persistence. Use RB-007 or another blank-Notes representative to exercise lock with no text (temporarily unlock if necessary, then restore final state).
- RB-034: edit, save, reload and clear embedded Notes using the multiline temporary input below. OR-001: verify embedded Notes independent of NT-021–023; editing either must not alter the other. Restore retained text after any temporary changes.
- CT-001: TP-001 created during Wizard finalization before embedded Notes entered; additionally save a disposable Template after Notes exist (for example from CT-007), apply and verify the new Garden has no inherited embedded Notes. Remove temporary Template and draft/Garden. Existing retained snapshots and final counts unchanged.
- RB-023 and GE-007: confirm pre-existing embedded Notes survive archive, reload and (if temporarily unarchived) rearchive; restore final Archived locked state. No Notes prompt expected on direct archive.

### Temporary boundary values

RB-034 saved edit test uses two lines, then clears before final capture:

```text
Summer squash planting finished.
Clear old plant material before the next rotation.
```

RB-032 temporarily enter exactly 1,000 characters in Garden Notes using the following literal single line (no leading/trailing newline; final character may be a space, so capture before trim and compare normalized persisted value). Attempt one extra character using ordinary UI; native maxlength may prevent it. Clear afterward.

```text
Inspect the permanent fence, check soil moisture, and record any changes before the next planting. Inspect the permanent fence, check soil moisture, and record any changes before the next planting. Inspect the permanent fence, check soil moisture, and record any changes before the next planting. Inspect the permanent fence, check soil moisture, and record any changes before the next planting. Inspect the permanent fence, check soil moisture, and record any changes before the next planting. Inspect the permanent fence, check soil moisture, and record any changes before the next planting. Inspect the permanent fence, check soil moisture, and record any changes before the next planting. Inspect the permanent fence, check soil moisture, and record any changes before the next planting. Inspect the permanent fence, check soil moisture, and record any changes before the next planting. Inspect the permanent fence, check soil moisture, and record any changes before the next planting. Inspect th
```

For a long-title/subtitle presentation test, temporarily rename open OR-001 to `The Bee Garden — A Continuing Spring, Summer and Autumn Pollinator Planting` and subtitle `Peonies, roses, marigolds, calla lilies, lemongrass, sage, zinnias, hydrangea, yarrow and phlox`; inspect card/detail, then restore. Use outer spaces around the original PF-004 description when entering to test trim; internal line breaks retained. Required-name validation: blank and three spaces on SS-013/RB-032/PL-001; correct with prescribed name. RB-037 temporary reversed dates 2026-10-31 / 2026-10-01; PL-001 2027-04-25 / 2026-11-01; RB-041 saved edit temporarily start blank/end 2026-10-31, then both 2026-10-31, then reversed 2026-10-31 / 2026-08-20; restore prescribed dates. PF-001 initially both dates blank. GE-006 saved identity dialog use invalid `not-a-real-bootstrap-icon`, then valid `bi-leaf-fill` (normalizes to leaf-fill), restore assigned icon; custom non-curated candidate sunrise requires installed-catalog verification before use, not prescribed as final. Other identity reset/cancel and lifecycle tests follow matrix. No unsupported invalid native color/date injection.

## Verification

125 distinct schedule IDs mapped once; no new candidate, date, lifecycle, Type, Location, identity or creation allocation changed. Tables generated from current source documents, with newly authored descriptive strings. Exact descriptions intentionally do not assert verified harvest dates or invented yields. Physical growing conditions remain synthetic. This document does not prescribe supporting record inputs (3E), complete execution order (3F), or actual acceptance results. Keep original sample-garden.json unchanged.
