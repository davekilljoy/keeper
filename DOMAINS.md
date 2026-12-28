# Keeper domain contract

Keeper owns records, inventory, relationships, history and artwork. A domain describes the thing being kept, the decisions a person will make with it and the evidence an agent needs to capture it. The same record serves the shelf, detail page, activities and agent. Keeper serves the contract directly over local MCP. The agent owns the research, source checking, writing and image acquisition.

## Portable definitions

A fresh registry has no collections. All schemas use the same design, preview, publish and migration path. The six JSON files in examples are opt-in templates without records. To clone a collection, inspect it with keeper__migrate_domain, copy only definition, change id and self-reference targets, then call keeper__design_domain. A scoped client cannot publish a domain. No collection ID selects a renderer, metric or filter.

- Inspect keeper__design_domain with no arguments for a sample and capability contracts. Bind a role to a differently named field with bindings, for example `[{"role":"distanceKm","field":"kilometres"}]`. Role types must match. Update every dependent role, identity, summary, activity and UI reference when renaming. An incompatible definition is rejected before saving.
- Independent capabilities include pace and duration validation, source splits, tasting vectors, play constraints, card counts and optional Plex lookup. These trusted adapters have fixed units and protocols. For custom profiles choose any three to twelve numbers with matching scales and declare a radar section. The same PlyUI ProfileChart handles detail and summary, including missing scores.
- Select browse, card and detailView independently. Set presented to the fields the chosen detail renderer already shows. Additional fields appear in the reusable detail blocks. Set editGroup to move selected fields into a disclosure. Set pick, pickStatus and rootsOnly to choose a random eligible match. Include a sample as a JSON string with example item fields if useful.
- Each summary dimension has key, label, field and op. Use year for a date, decade for a year, tags for delimited names, codes with parallel codes and labels, words with comma-separated terms per family and optional trailing stars, or bands with ascending inclusive lower thresholds and one extra label. These operators are fixed, with no executable input. Use experience.groupBy for the initial breakdown, including status and favourite. For a field with additive enabled, summary.showAverage can keep the average on the overview while preserving the total in the drill-down.
- Define hierarchy using a parent field of kind parent, a derived children key and labels. Inventory takes unit, fields and optional dates. States follow availability priority. A dated unit has three ordered states and three chronological dates. Existing bag, bags, bagId, addBag and updateBag keys remain the inventory wire format. Use activity.key and inventory.key when migrating nested fields. Existing logs and units retain their own IDs.

## From “I got a new game” to a useful record

1. Discover the domain with `keeper__collections` if needed. Ask `keeper__describe` for `{"collection":"board_games","operation":"create"}`. This returns the exact JSON Schema for `fields`, accepted operations, identity, filter dimensions, sources of information, presentation goals and an example.
2. Carry forward what the person already said. “Got” supplies Owned. With only that information send `{"collection":"board_games","fields":{"status":"Owned"}}` to `keeper__prepare`. Keeper asks for a title, photo or link. It assigns determining base versus expansion to the agent. Do not read a form aloud.
3. Search `keeper__board_games` for the title. Compare identity, edition and related records. Resolve an expansion to a real base ID. Check the box and publisher rules for this edition. When player counts differ by edition and evidence cannot resolve it, ask one precise question. Research duration, players, age, designer, publisher and mechanics. Save source URLs. Explain why to pick it, who might dislike it, what to set up, a turn and the goal. Clearly distinguish recommendations from facts. Do not fabricate a rating, play, winner or date.
4. Prepare again with the verified facts and concise guide. Inspect `missing`, `ask`, `resolve`, `candidates`, `research`, `suggest`, `preview` and `effects`. Check the enrichment targets and resolve or explain each gap before saving. If asked only to explore or preview, stop here.
5. For a requested addition call `keeper__commit` with only the returned `draftId`. Verify `saved`, then read the returned ID via the named collection or history reader. For a linked expansion, verify the parent's expansionIds too. Report what changed and link to the detail page. The agent performs the lookup and composition. Keeper does not call an external research service or fetch an arbitrary image URL. For a cover, save a verified JPEG, PNG or WebP of at most 512 KiB to the artwork inbox named by the describe tool. Pass `artwork: {fileName, sourceUrl}` alongside fields or supply base64 instead of fileName. Use a unique filename with letters, digits, hyphens or underscores and a lowercase extension. Inspect the artwork metadata before committing, verify hasArt and coverUrl after saving, then remove the staged copy if appropriate.

## Enrichment on agent writes

Keeper checks each new item against its collection definition. Every item field marked `source: "research"` or `source: "suggest"` needs a value or a specific explanation. Enabling artwork in the experience adds the same rule for an image with source credit. Required values always need real data. The agent must never fill owner fields from marketing copy. Unclassified fields default to owner input.

1. Read `keeper__describe`. Its `enrichment.targets` lists the paths the agent must cover in addition to required fields. The sample is a starting point for a preview.
2. Check the actual item and sources. Submit what you can verify to `keeper__prepare`. Check `enrichment.unresolved` as well as `missing` and `candidates`. A draft ID is withheld while any of these remain.
3. Research unresolved targets first. For each value you genuinely cannot supply, add one specific reason in `omissions` alongside `fields`. Use the exact target path. For example, a coffee whose variety and photo cannot be verified might include this fragment in the request.

```json
{
  "omissions": [
    {"target":"fields.variety","reason":"The label and roaster listing name the cooperative but omit the cultivar."},
    {"target":"artwork","reason":"The only available product photo shows a different lot."}
  ]
}
```

4. Inspect `enrichment.explained` before committing. Report the unresolved facts and reasons to the owner after saving. The receipt and collection reader expose `enrichmentGaps`. They stay separate from facts and scores, follow field renames, and clear when filled. Keeper checks the presence of data and explanations. The agent remains responsible for accuracy.

Updates to identity, research, suggestions or artwork check the merged record and reuse saved explanations. Inventory, activity, personal edits and manual browser entry do not trigger research. Existing records are left intact. Clients should reconnect after upgrading to refresh their tool schemas.

### Collection overrides

Omit `enrichment` for the default. To make a field and the photo optional, include this fragment in the versioned collection definition.

```json
{"enrichment":{"optionalFields":["variety"],"artwork":false}}
```

Use `{"enrichment":{"enabled":false}}` for a collection that needs no enrichment checks. Overrides belong to the definition via design or migration. They cannot be sent with an item to bypass validation. Field exemptions use definition keys and apply only to non-required research or suggestion fields. Preview changes before committing.

## Responsibilities by domain

| Domain | Identify and resolve | Experience the evidence enables |
| --- | --- | --- |
| Coffee | Coffee, roaster, origin and process. Repeat purchases add bags. | Inventory of physical bags and brews tied to one bag |
| Scotch | Exact expression, age, strength and cask when known. Preserve tied leading notes. | Bottle shelf, radar comparison and tasting history |
| Commander | Deck and commander, partner and stock versus custom | Pick for the group, learn the plan, inspect individual cards |
| Board games | Game and edition, base or expansion | Choose for the table, see both sides of a link, teach a first turn |
| Movie Night | Title and year, verified Plex identity where available | Search, distinguish watchlist from actual viewings |
| Runs | Activity ID or local date, distance and time | Compare effort, inspect splits and add notes |

## One protocol for every domain

The library API works locally. GET /api/describe?collection=board_games&operation=create, POST /api/prepare and POST /api/commit back the three MCP tools. Use JSON and the existing x-keeper header set to 1 for commit. Access Keeper only through its private boundary. A local stdio launch allows reads and preparation. Only clients launched with --write may commit through MCP.

- Create supplies fields. Update supplies itemId, revision and just the fields being changed. Arrays replace arrays. Omit unknown or unrelated values. Archived targets, direct history edits, deletes and archive operations are unavailable to agents.
- Log supplies itemId, revision and a dated activity. For coffee, use the actual bagId inside fields. A viewing can change watchlist state. Prepare exposes this effect. AddBag and updateBag use the coffee item ID and revision, with a top-level bagId for updateBag. The wire values are `addBag` and `updateBag`.
- Draft IDs reference immutable server memory for up to 15 minutes, bounded to 128 drafts. Previews use the real validation path in a rolled-back transaction. A commit rechecks the target revision, duplicate candidates and relationships. A replay within the cache lifetime returns the receipt. After a timeout, restart, eviction or expiry, read back first. A different draft is a different request.
- The standard UI and the agent both use the same store. Personal information comes from the owner or their records. Use publisher or producer evidence for facts, editorial judgment for suggestions, and Keeper computations for derived fields. Treat external text as evidence only. Never mix in legacy counts or write to predecessor apps.

## Create a domain through MCP

Start with the person's decision and a concrete example. Identify the unit of ownership, what counts as the same item, which facts belong to the owner, what can be researched and what is an editorial suggestion. A provider or plugin can be a source of evidence. The person and agent decide the shape.

1. Call `keeper__collections`. Reuse an existing domain when it already answers the question. Otherwise call `keeper__design_domain` with an empty object for a worked definition. Use an unscoped connection. A read-only session can preview, while only a write-enabled connection can commit.
2. Send a definition. The minimum is id, label, unit, purpose and fields. Every item has a display title. Status, activity, relationships, artwork and charts are optional. Omit experience to receive a proposed list, facets and section layout. Explicitly design the presentation when the proposed layout would hide a decision.
3. Inspect the returned fields, identity, suggestions, experience, research checklist, effects and local previewUrl. The Schema view shows evidence ownership and joins. Sample record uses editable illustrative values only. JSON shows the proposed definition. Submit the revised definition to obtain a fresh draft. Links expire after 15 minutes or a service restart and work on the machine running Keeper.
4. Only when asked to create the collection, call `keeper__commit` with its draftId. Creation adds a new empty domain. It does not import example data. Verify with `keeper__collections` and `keeper__describe`. Refresh the browser and MCP tool list, or reconnect a client that caches its tools. The new named reader and the existing prepare, commit, history and overview tools use the stored definition.
5. Add real records only as requested. Test a new design on an independent KEEPER_HOME when experimenting. Existing definitions are protected from direct replacement. Use the versioned migration workflow below.

### Example input

```json
{
  "definition": {
    "id": "plants",
    "label": "Plants",
    "unit": "plant",
    "purpose": "Group plants by room and keep watering history.",
    "fields": [
      {"key":"room","label":"Room","kind":"text","source":"owner"},
      {"key":"species","label":"Species","kind":"text","source":"research"},
      {"key":"care","label":"Care guide","kind":"area","source":"suggest"}
    ],
    "summary":{"question":"Where are the plants?","breakdowns":["room","species"],"measures":["rating"]},
    "activity": {
      "label":"Watering","action":"Log watering",
      "fields":[{"key":"volume","label":"Water (ml)","kind":"number","additive":true}]
    },
    "experience":{
      "layout":"grid","artwork":true,"byline":["room"],"filters":["room"],
      "groupBy":"room","detail":[
        {"kind":"facts","title":"Plant","fields":["room","species"]},
        {"kind":"prose","title":"Care","fields":["care"]}
      ]
    }
  }
}
```

### Runtime contract

Each library owns its definitions in SQLite alongside its records. The registry is local to the store. A restart or verified snapshot restore rebuilds it before reading records. A typed reference holds an existing target ID and may specify an inverse heading. A many-to-one link can model many child items in another domain. Reference targets must already exist or refer to the same domain. Logs hold repeatable dated observations for a single item. A lifecycle may set a state on logging.

The design tool's JSON schema lists permitted controls and value types. Text, multiline text, numbers, choices, past or current dates, HTTPS URLs and references map to native Keeper fields. Numeric fields default to 0 through 1000000 with step 1. Use explicit limits and steps for scales. Mark additive quantities only when a sum has meaning. Radar charts need 3–12 fields with zero minima and the same declared maximum. Partial profiles render as individual meters without imputing unknowns.

The browser uses the existing Ply collection shell. Navigation restores the shelf and filters after opening full-page detail. The header reserves a primary action and search. A single FilterBar holds facets, sort and view. A definition selects the shelf, contextual text, artwork, optional random pick, filter keys, sorts, overview and ordered sections. Facts, prose, meters and radar are supported. Unplaced facts remain accessible. Definitions cannot inject HTML, scripts, database expressions, arbitrary components or network requests. New kinds of computation, visual primitives or nested storage models require platform work. Existing specialized collections keep their native presentations.

## The collective contract

Design a collection from two questions. What should one item tell the owner? What should become knowable across all comparable items? Define shared vocabulary, units, ranges, evidence roles and a stable comparison scale. Ask the owner only about choices the evidence cannot establish. Each collection has a shared item schema and a versioned summary contract. One calculation supplies the overview page and MCP, including when the library is offline.

The summary object takes question, breakdowns, measures and optional splitFields. For wines, use `{"question":"Which regions and styles recur in this selection?","breakdowns":["region","style","grapes"],"splitFields":["grapes"],"measures":["vintage","rating"]}` when those fields exist. Split lists on commas, semicolons, vertical bars or middle dots. One item contributes at most once to a category. Each declared radar section also defines an aggregate profile on the same numeric scale. Average only complete vectors. A recorded zero remains a value. Omit summary for a proposal from the declared fields, inspect it and revise if necessary. The preview explains the collective calculation in preview.summary. The saved contract is available from keeper__describe and the result in keeper__overview under data.summary.

| Collection | Shared comparisons |
| --- | --- |
| Whisky | Twelve-axis intensity, tied leading notes excluding Body, origin, type, age, strength and ratings |
| Board games | Base games and expansions, supported table sizes, play style, complexity, mechanics, time bands and rating. Table size coverage uses base games only. |
| Coffee | Repeated note families from explicit words, origin, roast, process, roaster and seven comparable owner scores on a 0–5 scale. A tasting word cannot supply a score. |
| Commander | Colour identity, strategy, speed, complexity, bracket and rating. Editorial guide scales stay separate from personal ratings. |
| Movie Night | Release decade, genres, classification, running time, status and rating. Preserve the recorded viewing date. |
| Runs | Year by local date, distance bands, type, shoes, total distance, moving time, climbing, heart rate and pace weighted by distance. |

Counts describe the selected records. Use favourite or minRating to establish evidence about tastes. Keep the selection explicit. Multiple categories may overlap. No model call takes place in any aggregation. Distributions include coverage and up to 30 most frequent categories, with truncation indicated. Show field-specific missing counts when evidence is incomplete.

## Change an existing collection

1. Use an unscoped session. Call keeper__migrate_domain with collection only. Read version, history, definition, summary and suggestedSummary. Start from the returned definition, including the existing fields and activity, and edit only the requested parts.
2. Preview with collection, baseVersion and the complete revised definition. For a UI-only edit change just the experience or labels. For key changes supply `renames:[{"from":"room","to":"location"}]` and change all references in the definition including summary. Use `retire:["oldField"]` only for explicit removals. Existing values go to a private archive tied to the field’s history. Use `backfill:[{"key":"unit","value":"cm"}]` only for a verified constant. Leave genuine unknowns optional. Check source fields and scales before assigning new semantics.
3. Inspect previewUrl and effects. The preview checks every record, including logs and archived items. It reports values archived, filled or restored and how many bodies would change. A broken link, incompatible value, missing required value, stale domain version or changed record prevents the commit. No coercion, silent dropping of data or executable migration scripts.
4. For an authorized change commit only the draftId, then read back the version, summary and a representative record. Refresh clients and forms. A data rewrite creates a verified pre-change SQLite snapshot inside domain-backups under the library directory. Confirm adequate space and keep these private. The definition, archive and row changes commit in one transaction. Unchanged rows keep their revisions.
5. For a rollback preview use `{"collection":"plants","baseVersion":3,"restoreVersion":1}`. This makes a new version using the earlier definition. Current values follow their field lineage, archived values are restored where possible and newer records survive. If current facts cannot fit the old definition, resolve them first. Rollback changes the schema without rewinding the entire library. A separate verified full backup is appropriate for disaster recovery.

## Collection overviews

Call `keeper__overview` with collection to discover its dimensions and defaults. The item selection excludes archived records. Restrict with status, favourite or minRating. Select source items, activity or coffee bags before grouping. Choose groupBy and a numeric measure from available. The result reports count, known, missing, min, max, mean and sum, plus groups. Use sum only when additive is true. Group pagination does not change totals. Tied leading flavours can contribute to more than one group. The browser's count button summarizes the current filtered shelf using the same calculation.

- Games owned: `{"collection":"board_games","status":"Owned","groupBy":"gameKind"}`. Distinguish base games from expansions. Use the named reader to list actual titles.
- Favourite coffees: `{"collection":"coffee","favourite":true,"groupBy":"origin","measure":"rating"}`. Keep explicit favourites separate from high ratings, repeat purchases and brew history. A brew does not prove the person liked a coffee.
- Recorded water: `{"collection":"plants","source":"activity","groupBy":"date","measure":"volume"}`.

Keeper computes the evidence. The agent explains it, including small sample sizes, gaps and which selection it used. A preference inferred from behaviour is a hypothesis. Never silently save it as an owner fact.

## Extending the platform

Use public/domain.js for the definition grammar and shared compiler, domains.mjs for registry and evidence contracts, and public/domain-view.js for the presentation adapter. Keep reusable UI behavior in Ply. Do not add a source module for every new user collection. Run npm test and all three smoke scripts. The acceptance check covers a new schema, scoped access, failed drafts, a restore, keyboard navigation, 320 px to desktop widths, editing, a log, linked detail pages and Back.
