# SOLACE Garden — Manual Test Dataset

## Purpose and status

Working reference content pool for the Two-Year Reference Garden Dataset, established November 28, 2026 during Step 9 preparation. The objective is to represent how a gardener actually uses SOLACE Garden over two years, not to minimize record counts or generate meaningless filler.

This initial revision preserves brainstorming, not an approved record-by-record specification. Example names, quantities, crop schedules, associations, identities and dates are candidates until prescribed in this document and linked to [MANUAL_ACCEPTANCE.md](MANUAL_ACCEPTANCE.md). No fixture has been generated. The examples draw on actual gardening practices described by the developer, supplemented by hypothetical environments for coverage. They are test data, not horticultural or pesticide-use recommendations.

### Reconciliation at Phase 3C closure (November 28, 2026)

The content pool remains a source of gardening themes and historical brainstorming, not a second record specification. For 3D/3E, [MASTER_PLANTING_SCHEDULE.md](MASTER_PLANTING_SCHEDULE.md) controls the 125 candidate cultivation records and dates, and [MANUAL_COVERAGE_MATRIX.md](MANUAL_COVERAGE_MATRIX.md) controls current workflow, configuration, supporting allocations and coverage checkpoints. The reference date is September 15, 2026; the core years are 2025–2026, with selected 2027 plans. Earlier illustrative counts and configurations are superseded, not additional records. In particular:

- South Side Outdoor Garden is the approved name for the hypothetical larger plot.
- Center Island (OR-004) represents the mixed landscape and historical Easter lily/tulip damage and garlic chive replacement; no separate saved Gardens for those historical examples.
- The Bee Garden (OR-001) is a continuing mixed pollinator planting; retain the later species and observation details in the master schedule.
- Individual herb containers replace the generic Herb Garden as association targets. The historical DIY hydroponic lettuce and oyster mushroom kit reflect developer experience, while dates are synthetic; the proposed future commercial hydroponic system is an unfinished draft. The existing indoor grow tent is real equipment, its proposed uses synthetic.
- The original 118 saved candidates plus seven Planned additions are the current working inventory. Ginger and artichoke are unfinished projects; not extra saved Gardens. Current identity choices, Template names, associations and supporting counts come from the matrix; use stable IDs rather than ambiguous example names.
- Creation and acceptance are one UI execution per the November 28 decision in MANUAL_ACCEPTANCE.md. Incorporate targeted device/responsive/offline checks during that sequence; no second comprehensive run. No fixture generated yet.

## 1. Design principles

- Cover current implemented functionality through 8F and the UI Redesign, including all three Garden creation methods, draft recovery, identities, lifecycle and locking, Templates, Locations, Garden Types, Notes, Tasks, Wish List, preferences and associations.
- Derive record counts from functional **and population** requirements. Ten drafts and earlier small dataset totals were illustrative, not limits. More records are appropriate when they serve navigation, layout or usability testing.
- Exercise empty, single, partially filled, exactly filled and overflowing filmstrips; multiple scroll positions, repeated carousel navigation, final-card reachability, touch swipes, responsive sizing and multi-row View All grids. CardCarousel can show up to six cards depending on container width, so a few records are insufficient for wide layouts. Populate applicable status sections and Drafts independently; also exercise substantial lists and accordions.
- Include deliberate duplicate names, distinct UUIDs, optional blanks, long and multiline text, fixed dates, exact palette values and custom hexadecimal colors, all supported lifecycle states, locked/open records and independent/associated items. Preserve invalid-but-structurally-valid unfinished drafts and supported recoverable references where useful.
- Assign stable specification IDs separate from generated application UUIDs. Record exact inputs and expected checkpoint counts when the dataset is formalized. Build through actual UI interactions, not direct database insertion or dev seeds.
- Review existing sample data and scenarios at meaningful development milestones before adding records; revise or replace obsolete or redundant alpha samples. See the Periodic Dataset and Scenario Review Policy in MANUAL_ACCEPTANCE.md. Preserve historical execution results and scenario identifiers.
- Use current fields only. Seasonal labels and rotations can be represented through existing names, subtitles, descriptions and dates; do not invent new fields or implement recurrence, media, Journal, harvest, Calendar or other future functionality ahead of its roadmap milestone.

## 2. Two-year gardening history

Proposed reference years: 2025 (historical) and 2026 (second year), using fixed dates to be agreed. Two distinct growing seasons, Cool Weather and Warm Weather, with Early and Late crops and potentially two crop rotations per season. Early/Late varieties and rotations are separate concepts where useful; the exact schedule is not yet determined.

Historical seasonal Gardens may be Completed or Archived; second-year records can span all supported states. Perennial Gardens may remain Active throughout both years with no end date. Future planting plans can be Planned or unfinished drafts. Reuse successful configurations through Templates from the first year in the second year. Repeated Garden names should naturally occur across beds, varieties, rotations and years.

### Geographic baseline and reference growing calendar

Use the Greensboro area of North Carolina's Piedmont Triad, USDA hardiness zone 8a, as the reference environment. The developer reports typical first fall frost around mid-October and last spring frost around mid-April. For repeatable scenarios, use April 15 and October 15 as fixed synthetic frost boundaries in both 2025 and 2026, not observed weather records or forecasts. Zone 8a describes winter hardiness rather than frost dates. The approximately six-month frost-free window is a planning assumption; weather, cultivar maturity, soil temperature and protection can alter actual growing conditions.

The developer's practical annual cultivation cycle is **Cool Weather: October–March** and **Warm Weather: February–September**, including greenhouse propagation. These are organizing periods, not hard crop cutoffs. Fall preparation and sowing may begin in August or September, spring cool crops and overwintered garlic may continue past March, and warm crops may continue into October. February–March overlap allows greenhouse seedlings and outdoor cool-weather crops to coexist. Organize reference records by growing season rather than calendar year alone: Cool 2024–2025 (carry-in), Warm 2025, Cool 2025–2026, Warm 2026, and Cool 2026–2027 (carry-out, including plans/drafts). The core reference years remain 2025–2026; adjacent-year dates support realistic cross-year records, not a requirement for complete additional years. Early/late varieties and rotations remain subdivisions within the two seasons. Use the following more specific crop windows as candidates, not separate primary seasons:

| Season | Planning period | Approximate establishment / growing period | Candidate crops |
| --- | --- | --- | --- |
| Cool Weather | Early spring | February–April | Peas, spinach, radishes, lettuce |
| Cool Weather | Late spring | March–May | Carrots, beets, cabbage, potatoes |
| Warm Weather | Early warm | Mid-April–July | Early tomatoes, peppers, cucumbers, beans |
| Warm Weather | Late warm | June–October | Later tomatoes, successive beans, squash, okra |
| Cool Weather | Fall | August–November | Broccoli, cauliflower, kale, turnips, beets |
| Cool Weather | Overwintering | October–March (following year) | Garlic, hardy or protected greens |

These are overlapping synthetic growing periods, not instructions to plant every listed crop throughout the entire interval. For each record, select a crop-specific outdoor sowing or transplanting date and a plausible crop termination date using the regional guides. Do not equate days to first harvest with the end of a Garden. Warm-weather outdoor establishment should respect the reference frost boundary and crop-specific temperature needs. Longer-lived peppers, eggplants and tomatoes need not be replaced for every rotation. Shorter-lived beans, cucumbers, squash and cool-weather crops offer succession opportunities. Confirm bed availability before scheduling replacements.

Include cross-calendar-year Gardens for overwintering crops, established perennial Gardens without an end date, and early/late varieties in different plantings. Frost-protection activities provide additional Tasks, Wish List items and Notes: install hoops or winter tents, cover plants ahead of frost, inspect covers and clips, ventilate or remove protection as conditions permit, and remove winter protection in spring. Candidate supplies include frost fabric, row covers, hoops, cover clips, outdoor thermometers and greenhouse plastic.

### Regional planting references

Primary sources checked November 28, 2026:

- [Central North Carolina Planting Calendar for Annual Vegetables, Fruits, and Herbs — NC State Extension](https://content.ces.ncsu.edu/central-north-carolina-planting-calendar-for-annual-vegetables-fruits-and-herbs): primary crop-specific outdoor planting windows, maturity estimates, spacing and seed/transplant distinctions.
- [Estimated Planting Dates for the NC Piedmont — NC State Extension](https://growingsmallfarms.ces.ncsu.edu/growingsmallfarms-peregrineplantdates/): regional succession and bed turnover guidance, including spring establishment February 1–April 15, main warm-season establishment April 15–June 1, summer succession June 1–July 1, fall establishment August 15–September 15 and overwintering establishment September 15–November 1. These broad source windows inform the synthetic schedule but do not replace crop-specific guidance.
- [Extension Gardener Handbook: Vegetable Gardening](https://content.ces.ncsu.edu/extension-gardener-handbook/16-vegetable-gardening): general garden organization, succession planting and care.
- [Container Garden Planting Calendar for Edibles in the Piedmont](https://content.ces.ncsu.edu/container-garden-planting-calendar-for-edibles-in-the-piedmont): supplementary publication for container planting; consult its linked calendar when assigning exact container dates.

The schedule is a QA reference, not a personalized planting prescription. The raised-bed rotation examples below remain candidates; reconcile them against crop-specific planting windows and actual bed turnover during master schedule design.

### Physical raised beds

Three outdoor raised beds within a permanent deer fence, each 8 ft × 4 ft, with two or three plant groups depending on size. A pea trellis runs through the middle of Bed 3, with other vegetables on either side. Individual crop groups may be separate Garden records sharing a bed-identifying subtitle, while other Gardens may represent an entire mixed growing area.

| Illustrative planting period | Bed 1 | Bed 2 | Bed 3 |
| --- | --- | --- | --- |
| Early Cool | Beets, Spinach, Carrots | Lettuce, Kale | Peas (central trellis), Turnips, Cabbage |
| Late Cool | Radishes, Beets, Carrots | Lettuce, Spinach | Peas, Broccoli |
| Early Warm | Tomatoes, Basil | Peppers, Eggplants | Cucumbers, Bush Beans |
| Late Warm | Tomatoes, Summer Squash | Okra, Peppers | Pole Beans, Cucumbers |

Vary crop placement and varieties in the second year. The illustrative estimate of 56 raised-bed crop records (seven per planting period × four periods × two years) is not a target or a cap. Determine actual population after mapping requirements.

### Other growing environments

| Environment | Candidate Gardens | Garden Type coverage |
| --- | --- | --- |
| Outdoor raised beds | Seasonal vegetables | Raised Bed, Outdoor |
| Patio herb containers near the house | Oregano, thyme, rosemary, fennel, basil, parsley, mixed herbs | Container, Outdoor |
| Tomato containers (separate exposed area as needed) | Early/Late tomatoes | Container, Outdoor |
| In-ground plantings | Sunflowers, potatoes, okra, watermelon, summer/winter squash, pumpkins, sweet corn | In-Ground, Outdoor |
| Perennial fruit | Blueberry Bushes, Grape Vines, Apple Trees, Fig Trees (two young trees), Elderberry Bushes | In-Ground, Outdoor |
| The Bee Garden | Mixed pollinator flowers (species examples documented in master schedule) | In-Ground, Outdoor |
| Shade Garden | Impatiens and other shade-loving container flowers | Container, Outdoor |
| Ornamental flowers and borders | Petunias, daffodils, irises, historical Easter lily and tulip plantings, garlic chives | Container or In-Ground, Outdoor |
| Greenhouse | Seed starting and seedling growth (actual practice); peppers and overwintering plants (additional candidates) | Greenhouse |
| Existing indoor grow tent (synthetic uses) | Herbs, microgreens | Indoor, Container |
| Historical DIY hydroponics | Lettuce | Hydroponic |
| Historical oyster mushroom kit | Mushrooms | Other |
| Community Garden (hypothetical) | Additional seasonal vegetables | Appropriate supported types |

Exercise all eight built-in types, no selection, single selection and multiple selections where supported. Candidate Locations: Home (renamed protected Default, proposed zone 8a), Community Garden (7b), Greenhouse (blank zone), Temporary Garden (8b; deletion and Template fallback). These are synthetic test values, not statements about actual local hardiness zones.

### Additional warm-weather crops and larger growing plots

The developer reports that okra, watermelon, squash, pumpkins and corn grow well in the local Piedmont Triad environment. Include these as candidate crops alongside the existing raised-bed and container plantings. A hypothetical larger in-ground growing area, provisionally named South Side Outdoor Garden, can accommodate crops that need more room than the three raised beds.

| Candidate crop | Candidate growing environment | Dataset variation |
| --- | --- | --- |
| Okra | Raised bed or in-ground | Tall plants, extended warm-weather season |
| Watermelon | Larger in-ground plot | Sprawling vines and fruit development |
| Summer squash | Raised bed or in-ground | Zucchini and yellow crookneck; successive plantings |
| Winter squash | Larger in-ground plot | Butternut and acorn; longer growing period and fall harvest |
| Pumpkin | Larger in-ground plot | Late-season harvest and completion |
| Sweet corn | Larger in-ground plot | Distinct planting dates and crop rotation |
| Onions | Raised-bed borders or separate crop group | Food crop and companion planting |

Commercial tobacco is also grown in nearby fields, but the developer does not grow it. Retain it only as regional agricultural context; do not include tobacco Gardens in the home gardening dataset.

### Companion and trap planting

Some plantings have purposes other than food production: ornamental display, pollinator support, intended pest deterrence or attracting insects away from vegetable crops. The developer uses onions, marigolds and four o'clocks for companion or trap planting. Include these practices as realistic gardening records, without treating the intended pest-control effect as established efficacy.

| Candidate plant | Intended purpose in test data | Candidate placement |
| --- | --- | --- |
| Onions | Food crop and companion planting | Raised-bed borders |
| Marigolds | Companion planting and ornamental flowers | Tomato and pepper borders or containers |
| Four o'clocks | Experimental trap planting, including observations of Japanese beetles | Separate border planting |
| Basil | Culinary herb and companion planting | Near tomatoes |
| Nasturtiums (hypothetical addition) | Experimental trap planting | Vegetable garden borders |
| Sunflowers | Ornamental and pollinator planting | Garden perimeter |

Use existing Garden names, subtitles, descriptions, dates and associations to express these purposes. Compare observations across the two reference years; do not invent companion-planting fields or assume a beneficial outcome. These are candidate records, not pest-management recommendations.

### Propagation and growing workflows

The developer commonly starts vegetables and herbs from seed in the greenhouse. After approximately a week of seedling growth following emergence, plants may begin daytime outdoor hardening, be potted into larger containers, or be transplanted when sufficiently established and outdoor conditions permit. Tomatoes and peppers are examples of greenhouse-started crops that may ultimately grow in raised beds or containers. Carrots, spinach, peas, lettuce, cabbage and squash are examples of crops the developer directly sows in raised beds. These descriptions reflect actual gardening practices, not universal crop-specific timing recommendations.

| Workflow | Conceptual progression |
| --- | --- |
| Greenhouse to raised bed | Sow seed → germination and seedling growth → hardening as appropriate → transplant → growth → maturity → harvest |
| Greenhouse to container | Sow seed → seedling growth → potting up and hardening as appropriate → growth in final container → maturity → harvest |
| Direct sowing | Prepare bed → sow seed → germination → growth → maturity → harvest |
| Established perennial | Dormancy → renewed growth → flowering → fruit development → harvest, with seasonal variation |

Hardening and potting up may overlap or occur in a different order; not every crop follows every stage. These are conceptual workflows, not approved application phase names or transition rules.

For the master planting schedule, distinguish the full cultivation period from occupancy of the final growing area. Greenhouse seedlings can develop while cool-weather crops still occupy a raised bed. Record crop/variety, propagation method, seed-start or direct-sowing date, transplant date where applicable, final growing area, expected harvest period and end of cultivation. These are planning attributes, not new application fields. Select fixed dates using regional guidance and realistic bed availability. A proposed convention is one Garden record per distinct planting across propagation and final growth, with Garden Start Date representing the beginning of cultivation; confirm this mapping when prescribing the actual scenarios. For current acceptance, record intermediate activities using supported descriptions, Tasks and Notes rather than implementing future phases or plant records.

### Seasonal pest pressure and maintenance calendar

The following local observations come from the developer's gardening experience, not historical weather/pest measurements or a regional forecast. Overlay this timeline on the cultivation schedule so that maintenance records arise naturally from season, crop development and observed need.

| Period | Local observations and candidate activities |
| --- | --- |
| Year-round | Deer are present throughout the year; exposed crops are vulnerable. Inspect permanent fencing as needed. |
| January–February | Candidate equipment inspection and supply inventory; greenhouse preparation. |
| March–April | Install temporary fencing around exposed outdoor crops; inspect and repair existing permanent fences. |
| May | Insects begin emerging; prevalence increases in late May and early June. Begin inspections. |
| June | Japanese beetle month in the developer's experience; substantial plant damage is possible. Monitor beetles, traps and companion plantings. |
| July–August | Whiteflies, other beetles, caterpillars, worms, aphids, ants and other pests are prevalent. Inspect plants and respond as needed. |
| September–October | Insect pressure may persist into fall. Finish warm crops, observe late deer grazing, remove seasonal protection after crops finish where appropriate. |
| November–December | Candidate cleanup, repair and storage of equipment; cool-weather cultivation. |

### Wildlife protection and perennial fruit

| Growing area | Actual practice or explicitly proposed test arrangement |
| --- | --- |
| Raised Beds 1–3 | Permanent surrounding deer fence; inspection/repair rather than annual installation. |
| Patio herb containers | Near the house; aromatic herbs including oregano, thyme, rosemary, fennel and basil are generally avoided by deer in the developer's experience. No routine additional fence. |
| Exposed outdoor vegetables / hypothetical South Side Outdoor Garden | Seasonal deer fencing, installed around March–April. |
| Exposed tomato containers | Protection as needed (candidate arrangement). |
| Apple Trees | Surrounded by deer fencing. |
| Fig Trees | Two young small trees, surrounded by deer fencing; deer eat them if accessible. Neither has produced fruit yet. |
| Blueberry Bushes | Summer deer fencing; birds are a major fruit-loss concern. |
| Grape Vines | Birds are a major fruit-loss concern; deer arrangement unspecified. |
| Elderberry Bushes | Young bushes not yet full-sized, producing some fruit; mockingbirds consume berries. No fruit protection currently installed; deer arrangement unspecified. |
| Shade Garden and ornamental flowers | Generally unprotected from deer. |
| Greenhouse | Enclosed propagation environment. |

The developer has tried dangling old CDs and pie tins to deter birds from grapes and blueberries, but reports netting as the effective physical protection. Candidate activities include installing and inspecting bird netting before/during fruit ripening and removing/storing it after harvest. Do not infer that every fruit Garden has netting or fencing. Preserve differences between permanent infrastructure, seasonal deer fences, ripening-stage bird protection, and unprotected plantings. Proposed future elderberry netting/support frames belong in the Wish List content pool, not a claim of existing protection.

Perennial records should include both fruit-producing plants and young vegetative plants. Fig Trees can remain Active with no end date and no fruit or harvest records; record new growth and fence inspections. Elderberry observations can compare establishment and bird losses across years; potential future protection is a planning idea, not a completed intervention. Do not assume every perennial produces fruit each year. Oregano, thyme and rosemary are candidates for long-lived container Gardens; fennel depends on variety, and basil can be represented by successive warm-season annual Gardens. Candidate perennial herb activities include pruning, repotting, replenishing soil, checking drainage and cold protection as needed.

### Ornamental plantings and adaptation

The developer grows impatiens annually in the unfenced Shade Garden, providing color June–September. Deer usually graze them around October, near the end of flowering and before frost. Preserve this observed timing without assigning intent or knowledge to the animals. Petunias also provide summer color without deliberate deer protection. Daffodils and irises are selected because deer tend to avoid them locally. An Easter lily was eaten, and tulips suffered severe damage, including deer digging up bulbs. The developer replaced tulips with garlic chives, which deer seem to avoid. Garlic chives can serve culinary, ornamental and pollinator purposes; avoid assuming a plant has only one use.

Superseded earlier candidate: separate historical Tulips, Garlic Chives and Easter Lily Gardens. Instead retain the damage and replacement history in a Note associated with continuing Center Island (OR-004). Represent recurring impatiens and petunias as annual plantings, and daffodils, irises and garlic chives as perennial or returning plantings where appropriate. Flowering can be the desired outcome rather than harvest. Accept late-season ornamental grazing without automatically creating a remedial Task. Actual observations motivate the synthetic history; assigned years and dates are not claims about when real events occurred.

### Variation in maintenance intensity and minimal-interaction garlic

Not every Garden needs Tasks, Wish List items, Notes or continual phase updates. Include a mix of zero associated records, sparse histories, occasional maintenance and heavily documented plantings. The developer received garlic cloves from someone, planted them directly in the raised bed around November, forgot about them, and found a successful crop of bulbs the following spring. No intervening activity was recorded or needed in the example.

Prescribed intent for a candidate Garlic Garden: direct planting in November 2025 (exact day and bed to be assigned), successful harvest in 2026 (exact date pending), Completed, Raised Bed and Outdoor. One associated Note about receiving the cloves; **zero Tasks, zero Wish List items, zero intermediate records**. The desired harvest photograph is a future 8J Media/Gallery scenario, not part of the current fixture. Completion can be recorded without inventing intermediate maintenance or phase events. Do not use the earlier October planting or intermediate maintenance-note example. Other Gardens can have no associations at all. Recording gardening activity is optional; the application should support both minimal-interaction and detailed-recording workflows.

### Future use in milestones 8O and 8P

The workflows above provide practical use cases for the later [roadmap](ROADMAP.md) milestones:

- **8O — Plant reference integration in Garden:** inform browsing, searching and selecting plant species/varieties and distinguishing reference information from individual cultivation experiences. Review the existing generated plants.json artifact and early prototypes when scoping the milestone; do not assume that all suggested propagation or maturity information is present in its current contract.
- **8P — Plant Groups and Growing Phases:** inform linking plant references and local plant records to Garden workflows and manually controlled phases, including greenhouse-to-bed/container transitions, direct sowing, long-lived perennials and variable progression. The dataset can later exercise associated Search and ZIP coverage as planned.

| Plant reference concept (potential 8O use case) | Actual cultivation observation (potential 8P use case) |
| --- | --- |
| Species and variety | A particular planting or plant group |
| Typical germination or maturity interval | Actual germination or maturity observation |
| Recommended propagation method or planting window | Actual sowing, hardening and transplant activities |
| General growing characteristics | Observed development, conditions and harvest experience |

Additional later use cases: 8O may evaluate ornamental characteristics, multiple plant purposes and wildlife resistance against the existing PlantDB contract; 8P should accommodate flowering as an outcome, dormant/returning perennials, young plants that do not fruit for years, and long gaps in user-recorded activities. Future 8J Media/Gallery can add the garlic harvest photo; future Calendar and Journal scenarios can draw on annual maintenance, ripening-stage protection and as-needed observations. These are use cases, not scope changes or requirements for automatic recurrence.

Reference guidance is not evidence that a plant has reached a particular stage. Actual phase progression depends on the gardener's observations and conditions, consistent with the roadmap's manually controlled phases. Repeated plantings of the same variety may progress differently. Preserve the reference dataset as the basis for future milestone scenarios, extending it only when the corresponding functionality exists. This section records use cases for later scoping; it neither changes the roadmap nor approves new fields, phase definitions, automatic transitions or implementation work in 8O or 8P now.

### Identity and draft candidates

Earlier examples to retain as candidates: two Gardens named Tomato with Number 1 and Number 2 icons and the same red ring, distinct identities, one locked and one open; Herb Garden with flower/Forest; Winter Vegetables with snowflake/default; Summer Squash with sun/custom; Potato Bed with default identity; Greenhouse with default icon/custom ring; Strawberry Patch with heart/curated red; Orchard with tree/Forest; Flower Garden with flower/custom; Container Garden with bucket/default; Tomato Bed with default identity. The Bee Garden can use flower/Gold, Shade Garden flower/Forest, Sunflowers sun/Gold, Apple Trees tree/Forest; perennial fruit can exercise custom colors. Verify exact supported icon names and palette hex values before prescribing.

Create enough drafts across Quick Start, Guided Wizard and Advanced Form to exercise draft filmstrip overflow, independent resume/discard, editor switching and persisted Wizard steps. Some drafts become saved Gardens, others remain unfinished. Quick Start only uses its supported fields; do not prescribe unsupported identity controls in that editor. Current working draft allocation is 13 Garden drafts (3 Quick Start, 5 Wizard, 5 Advanced); see matrix for projects and resume steps.

## 3. Templates

Candidate reusable configurations: Cool Weather Raised Bed; Warm Weather Raised Bed; Raised Bed Tomatoes; Patio Tomato Container; Container Vegetables; Container Herbs; Trellised Vegetables; In-Ground Flower Garden; Greenhouse Seedlings; Perennial Fruit; Community Garden Setup; Temporary Garden Setup.

Exercise saving from existing Gardens, saving at creation where supported, applying through Wizard and Advanced Form, duplicate Template names, deletion without modifying source or derived Gardens, and fallback after deleting a Template-only custom Location. Template identity inheritance is not part of the current contract.

## 4. Tasks and Wish List content pool

The following examples preserve the brainstorming pool. Associations, ordering, completion/purchase state, exact quantities, optional descriptions and URLs will be prescribed later. Include repeated names in different years and for different Garden UUIDs, plus independent items. Quantities are sample inventory text, never treatment application rates.

| Activity | Task candidates | Wish List candidates (example quantity) |
| --- | --- | --- |
| Seasonal preparation and planting | Clear old plant material; prepare raised beds; plant seeds; sow carrots and sunflowers; replenish soil; fill containers; move containers; clean/store unused containers | Raised bed soil (10 bags); topsoil (6 bags); potting soil (3 bags or 6 bags); carrot seeds (3 packets); sunflower seeds (2 packets); seed starting trays (2); container plant caddies (4) |
| Deer protection | Inspect deer damage; install metal T-posts; attach netting; repair fencing; apply deer repellent; remove temporary fencing; trim around fencing | Metal T-posts (12); deer netting (2 rolls); UV-resistant zip ties (100); deer repellent (1 bottle); garden twine (3 spools); replacement fence posts (6) |
| Insects and wildlife | Inspect leaves; set up/check Japanese beetle traps; inspect for ground-nesting yellowjackets and hornet nests; inspect for mole/vole activity; check rodent traps | Diatomaceous earth (1 bag); neem oil (16 oz); Sevin insecticide (1 bottle); Japanese beetle traps (4); replacement trap bags (10); garden sprayer (1); wasp/hornet spray (2 cans); mole/vole traps (4); rodent control supplies including poison (blank quantity candidate) |
| Soil and fertilization | Test soil pH; review soil tests; add compost; replenish soil; fertilize container tomatoes and blueberries; mulch beds and flowers | Fertilizer (1, URL https://example.com); tomato fertilizer (5 lbs); blueberry fertilizer (4 lbs); baking soda (1 box); garden lime (1 bag); garden sulfur (1 bag); borax (blank); hardwood mulch (8 bags); mulch (3 bags) |
| Routine care and harvest | Weed raised beds; water containers; water herbs; prune lower tomato leaves; remove suckers; prune apple trees, blueberry/elderberry bushes and grape vines; remove spent flowers; divide perennials; collect seeds; pick blueberries; harvest carrots | Tomato cages (8); tomato stakes (12); watering wand (1); pollinator flower seeds; garden edging |
| Trellises, support and labels | Install tomato cages and stakes; repair pea trellis; reinforce grape trellis; tie plants to supports; label tomato varieties; replace faded labels; make herb markers; collect/store unused stakes | Replacement trellis panels (2); support clips (25); bamboo stakes (20); garden twist ties (1 roll); plant labels (50); outdoor Sharpie markers (3); wooden plant markers (25); twine (2 spools) |
| Watering and irrigation | Inspect hoses for leaks; replace nozzle gaskets; repair hoses; replace nozzle; install drip irrigation; repair irrigation connections; inspect/clean sprayers; check leaks | Garden hose (blank); repair kit (2 kits); rubber hose gaskets (12); adjustable hose nozzle (2); drip hose (50 ft); irrigation tubing (25 ft); replacement sprayer heads (4); hose washers (1 pack) |
| Tools and yard maintenance | Mow paths; trim around Gardens; clean gardening tools; inspect/oil/sharpen shears, clippers, trimmers and hoes; inspect shovel handles; remove rust; replace worn trowel/rake; organize tools | Pruning shears (1); pruning saw blade (1); sharpening stone (1); tool lubricating oil (1 bottle); shovel handle (1); wire brush (1); trowel (2); storage hooks (6); garden file (1); trimmer line (1 or 2 spools); rake (1); hoes, shovels, clippers and trimmers |
| Garden cart and repairs | Inspect cart; check/inflate tires; inspect bearings; replace pins/washers; repair handle; clean cart; repair equipment | Tire pressure gauge (1); lubricating grease (1 tube); cotter pins (1 assortment); flat washers (8); replacement hardware (blank); cleaning rags (1 pack); duct tape (2 rolls) |
| Clothing and personal supplies | Wash garden clothing; replace worn gloves; restock outdoor supplies | Wide-brimmed hat (1); gardening gloves (3 pairs); rubber boots (1 pair); cotton bandanas (4); rags (1 bundle); insect repellent (2 bottles); sunscreen (1 bottle); calamine lotion (1 bottle); hand lotion (blank); Chapstick (2); foam kneeling pad (1); outdoor drinking water bottle (1) |
| Future planning | Order spring seeds; compare prior-year varieties; prepare next rotation | Seeds and replacement supplies for the next season |
| Larger warm-weather plots | Prepare corn planting area; install deer fencing around South Side Outdoor Garden; inspect squash for insect damage; check watermelon development; monitor pumpkin maturity; remove spent corn stalks; collect seeds; prepare plot for fall planting | Sweet corn, okra, watermelon, summer squash, winter squash and pumpkin seeds (quantities to be prescribed) |
| Companion and trap planting | Plant marigolds around tomato containers; inspect four o'clocks for Japanese beetle activity; plant onions along raised-bed borders; compare insect damage between plantings | Marigold seeds (3 packets); four o'clock seeds (2 packets); onion sets (50) |
| Bird protection | Hang old CDs or pie tins; install netting for blueberries and grapes; inspect gaps; remove/store netting after harvest | Bird netting; support poles; netting clips; reflective tape; storage container; prospective elderberry netting/support frame |
| Perennial and ornamental care | Inspect apple and fig fences; check young fig growth; install summer blueberry deer fencing; repot oregano; prune rosemary; check drainage; prepare and clean ornamental containers | Replacement deer fencing; T-posts; zip ties; potting soil; ornamental seeds/bulbs as appropriate |

Soapy water in a sprayer is also part of the developer's gardening context; preserve as a candidate maintenance observation without prescribing treatment instructions. Pest-control items are inventory examples, not safety or application guidance.

Example association cases: Install tomato cages → Tomato 1; Prune lower tomato leaves → Tomato 2; Water herbs → individual herb container candidate; Clean gardening tools and Order spring seeds → independent. Tomato Stakes → Tomato 1; Potting Soil → Tomato 2; Seed Starting Trays → appropriate propagation project. Repeat “Water containers” for distinct Tomato plantings, Shade Garden and an independent item, with different completion states. Repeated activities are individual records, not recurring-task functionality.

## 5. Notes content pool

Use original reproducible text rather than copied articles. Include short observations, longer multiline notes with numbered observations, Unicode/special characters, and both independent and associated unfinished Note drafts. Exact long text will be authored when scenarios are prescribed.

| Candidate Note | Association |
| --- | --- |
| First blossoms appeared today. | Tomato 1 |
| Leaves showing signs of yellowing. | Tomato 2 |
| Remember to rotate crops next season. | None |
| Deer damaged the plants along the eastern edge of the garden. | Sunflowers |
| Inspected the permanent fence around all three raised beds. | None |
| First ripe blueberries harvested today. | Blueberry Bushes |
| Japanese beetles observed on several leaves. | Grape Vines |
| Container tomatoes require more frequent watering during hot weather. | Tomato |
| Carrot germination was uneven in the southern portion of Bed 1. | Carrots |
| Compare this year's tomato varieties with last year's results. | None |
| Review soil test results before making amendments. | None |
| Observed yellowjackets entering a hole near the southern fence. Marked the area to avoid disturbing it. | None |
| Found several mole tunnels between Raised Beds 1 and 2. | None |
| Soil level has dropped approximately two inches since last season. | None |
| Several trellis connections have deteriorated after a year outdoors. | Peas |
| Moved the impatiens containers to an area receiving less afternoon sunlight. | Shade Garden |
| Deer damaged the netting along the western side of the yard. | None |
| Several older branches need pruning before the next growing season. | Apple Trees |
| Mulch has helped retain moisture during the warmer months. | The Bee Garden |
| The hose nozzle was leaking at the connection. Replacing the rubber gasket resolved the problem. | None |
| The drip hose in Raised Bed 2 appears to have several blocked sections. | None |
| Some plant labels faded after prolonged exposure to sunlight. Try outdoor permanent markers next season. | None |
| The garden cart's left tire gradually loses pressure. Inspect it before transporting another load of soil. | None |
| Cleaned and sharpened all pruning tools before putting them away for winter. | None |
| The foam kneeling pad is beginning to deteriorate after two seasons of use. | None |
| Compare insect damage between tomato plantings with and without companion flowers. | Tomato (specific planting to be assigned) |
| Record Japanese beetle activity on the four o'clocks and nearby vegetable crops. | Four O'Clocks |
| Compare watermelon fruit development and pumpkin maturity with last year's observations. | None |
| Record bed preparation and removal of spent corn stalks before the next planting. | Sweet Corn |
| Hung old CDs near the blueberry bushes; birds are still eating the berries. | Blueberry Bushes |
| Netting was more effective than the reflective deterrents. | Grape Vines |
| Mockingbirds are eating the elderberries; bushes are still young. | Elderberry Bushes |
| Consider bird netting when the elderberry bushes are larger. | Elderberry Bushes |
| Both fig trees remain small and have not produced fruit. | Fig Trees |
| Maintaining deer protection while the fig trees become established. | Fig Trees |
| Impatiens provided color throughout summer; deer began grazing them in October. | Shade Garden |
| Petunias provided summer color without fencing. | Petunias |
| Daffodils and irises returned without apparent deer damage. | Ornamental Garden (specific record to be assigned) |
| Deer ate the Easter lily. | Center Island (OR-004) |
| Replaced the damaged tulip planting with garlic chives. | Center Island (OR-004) |
| Received a handful of garlic cloves from someone and planted them in the raised bed in November. | Garlic (sole associated Note; no intermediate records) |

Long-note themes: temporary fencing maintenance history, end-of-season assessment, comparison of early/late tomato varieties, Summer Squash growing observations, pollinator activity and flowering periods in The Bee Garden, Shade Garden container maintenance, and perennial fruit development. Record pruning, bird protection, insect damage and harvest observations as Notes or Tasks using current features only.

## 6. From content pool to prescribed dataset

Next design work:

1. Inventory current requirements and persisted fields, including population needs for each applicable filmstrip, grid, list and accordion.
2. Establish the master planting schedule, physical environments and stable record IDs; reconcile early/late crops with rotations, full cultivation versus final-area occupancy, the two-year timeline and the seasonal pest/maintenance overlay. Include sparse and zero-association Gardens deliberately.
3. Assign exact supported inputs, creation methods, identities, dates, lifecycle/lock states, Templates, associations, list order and completion/purchase states.
4. Determine record counts from coverage; preserve enough records for multiple carousel positions and grid rows at supported widths.
5. Map records to ordered scenarios and checkpoints in MANUAL_ACCEPTANCE.md. Include clean initialization, configuration, draft creation/recovery, finalization, Templates, Notes/lists, lifecycle/deletion and final verification. Temporary records need not survive into the final fixture.
6. Execute through the UI in the dedicated Chromium authoring profile, confirm pending saves, capture and verify tests/fixtures/sample-data.json using the accepted fixture utilities. Keep sample-garden.json unchanged until a separate approved fixture transition.
7. Integrate applicable targeted browser/device checks into the combined authoring and acceptance sequence; record actual coverage, not a separate full pass. Playwright storage-state files are developer fixtures, not portable application backups; cross-device backup/restore and portable checkpoints belong to 8H.

The dataset specification describes **what** to create; MANUAL_ACCEPTANCE.md describes **how** to create and verify it; sample-data.json is the captured result. Execution history belongs in [TESTING_NOTES.md](TESTING_NOTES.md), coverage findings in [TEST_COVERAGE_AUDIT.md](TEST_COVERAGE_AUDIT.md), observations/evidence in SOLACE QA. No new roadmap milestone or machine-readable dataset specification is required at this stage.
