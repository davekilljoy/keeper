import { operations, domains, derivedFields, artworkSchema, omissionsSchema } from "./domains.mjs";
import { designInput, domainSchema } from "./public/domain.js";
import { types } from "./public/model.js";
const common = [
  "id",
  "type",
  "title",
  "status",
  "rating",
  "favourite",
  "archived",
  "tags",
  "notes",
  "related",
  "created_at",
  "updated_at",
  "revision",
];
function reader(name, description, keys, d, domain) {
  const fields = [...new Set(keys)];
  const properties = {
    id: { type: "string", maxLength: 250 },
    query: { type: "string", maxLength: 300 },
    limit: { type: "integer", minimum: 1, maximum: 100, default: 30 },
    offset: { type: "integer", minimum: 0, maximum: 100000, default: 0 },
  };
  const query = {};
  if (d) {
    const filters = domain.filters || {};
    Object.assign(properties, filters);
    for (const key of Object.keys(filters)) query[key] = "$" + key;
    if (d.states.length) {
      properties.status = { type: "string", enum: d.states };
      query.status = "$status";
    }
    properties.favourite = { type: "boolean" };
    properties.minRating = { type: "number", minimum: 0, maximum: 5 };
    query.id = "$id";
  }
  return {
    name,
    description,
    inputSchema: { type: "object", properties, additionalProperties: false },
    source: { type: "http", method: "GET", path: "/api/" + name, query },
    result: { fields, searchFields: fields, idField: "id" },
  };
}
function agentTool(name, description, properties, required, fields) {
  const read = name === "describe";
  const bindings = Object.fromEntries(Object.keys(properties).map((k) => [k, "$" + k]));
  return {
    name,
    description,
    inputSchema: {
      type: "object",
      properties,
      required,
      additionalProperties: false,
    },
    source: {
      type: "http",
      method: read ? "GET" : "POST",
      path: "/api/" + name,
      ...(read ? { query: bindings } : { body: bindings, readOnly: name !== "commit" }),
    },
    result: { fields: [...fields, "error"] },
  };
}
export function toolsFor(registry) {
  const { types, domains } = registry;
  const target = {
    collection: {
      type: "string",
      ...(Object.keys(types).length
        ? { enum: Object.keys(types) }
        : { pattern: "^[a-z][a-z0-9_]*$" }),
    },
    operation: { type: "string", enum: operations, default: "create" },
  };
  return [
    agentTool(
      "migrate_domain",
      "Inspect with collection only. Use the returned editable definition and baseVersion to preview changes. All published fields, capabilities, bindings and experiences are declarative. Use renames for changing keys, retire to archive removed values, backfill only for verified constants. To roll back supply restoreVersion and baseVersion. Review effects and previewUrl. Commit only a user-requested change via keeper__commit, then refresh and verify version and summary.",
      {
        collection: target.collection,
        baseVersion: { type: "integer", minimum: 1 },
        restoreVersion: { type: "integer", minimum: 1 },
        definition: domainSchema,
        renames: {
          type: "array",
          maxItems: 56,
          items: {
            type: "object",
            required: ["from", "to"],
            additionalProperties: false,
            properties: { from: { type: "string" }, to: { type: "string" } },
          },
        },
        retire: {
          type: "array",
          maxItems: 56,
          items: { type: "string" },
          uniqueItems: true,
        },
        backfill: {
          type: "array",
          maxItems: 56,
          items: {
            type: "object",
            required: ["key", "value"],
            additionalProperties: false,
            properties: {
              key: { type: "string" },
              value: { anyOf: [{ type: "number" }, { type: "string" }] },
            },
          },
        },
      },
      ["collection"],
      [
        "collection",

        "version",
        "definition",
        "history",
        "summary",
        "suggestedSummary",
        "guidance",
        "preview",
        "effects",
        "ready",
        "draftId",
        "expiresAt",
      ],
    ),
    agentTool(
      "overview",
      "Summarize ALL active matching entries before paging groups. The summary includes the domain's deterministic distributions, measurements, profile averages and coverage. Use those computations for comparisons and explain overlaps. Use status Owned for the shelf. Filters select items before counting items, activities or coffee bags. Item ratings and log ratings are separate. Missing values are excluded from numeric calculations. Null groups are unknown. Use sums only when additive is true. Omit groupBy and measure to discover dimensions. Follow nextOffset.",
      {
        collection: target.collection,
        source: { type: "string", enum: ["items", "activity", "bags"] },
        groupBy: { type: "string", maxLength: 50 },
        measure: { type: "string", maxLength: 50 },
        status: { type: "string", maxLength: 64 },
        favourite: { type: "boolean" },
        minRating: { type: "number", minimum: 0, maximum: 5 },
        offset: { type: "integer", minimum: 0 },
        limit: { type: "integer", minimum: 1, maximum: 100 },
      },
      ["collection"],
      [
        "collection",
        "source",
        "selection",
        "summary",
        "groupBy",
        "measure",
        "additive",
        "measureLabel",
        "total",
        "available",
        "groups",
        "groupCount",
        "nextOffset",
        "note",
      ],
    ),
    agentTool(
      "design_domain",
      "Create a new collection with its own schema and Ply UI experience. Call with {} for an example. Use definition to preview. Omit experience for a suggested layout. Inspect suggestions and share previewUrl for a visual review. Revise by previewing the edited definition again. Choose a stable lowercase id, fields, identity (default title), optional states, activity and experience. Numbers default to 0–1000000 in steps of 1. Use options for choice fields, target for references. Chart fields need min 0 and explicit max. No code or HTML. Only on request commit the returned draftId and refresh tools. Ask what shared dimensions define the collection. Declare summary.breakdowns for comparable categories, splitFields for token lists and summary.measures for numbers. Shared radar sections also define aggregate profiles. Review scales and missing values. Use keeper__migrate_domain for existing collections.",
      { definition: designInput },
      [],
      [
        "ready",
        "definition",
        "example",
        "capabilities",
        "guidance",
        "effects",
        "suggestions",
        "preview",
        "draftId",
        "expiresAt",
      ],
    ),
    agentTool(
      "describe",
      "Start here for a Keeper addition, correction or activity. Returns the exact fields JSON Schema for this collection and operation, target IDs, evidence rules, research checklist and guidance. Use Keeper as the canonical store. Check for matches first.",
      target,
      ["collection"],
      [
        "collection",
        "operation",
        "version",
        "summary",
        "label",
        "purpose",
        "identity",
        "experience",
        "filters",
        "derived",
        "operations",
        "target",
        "fields",
        "artwork",
        "enrichment",
        "owner",
        "research",
        "suggest",
        "guidance",
        "relationships",
        "activity",
        "example",
      ],
    ),
    agentTool(
      "prepare",
      "Preview a Keeper draft without changing the library. Call keeper__describe first. Send partial fields to discover gaps. Resolve candidates and research available facts yourself, then include useful guide text. Ask the user only for unresolved personal facts or identity. Fill all enrichment targets or explain each unresolved target in omissions. Report saved gaps to the user. Never fabricate values. For updates and logs supply itemId and current revision. Returns an immutable draftId valid 15 minutes when ready.",
      {
        ...target,
        artwork: artworkSchema,
        omissions: omissionsSchema,
        itemId: { type: "string", maxLength: 250 },
        revision: { type: "integer", minimum: 1 },
        bagId: { type: "string", maxLength: 250 },
        fields: {
          type: "object",
          maxProperties: 60,
          description:
            "Only the properties defined by keeper__describe for this collection and operation. For updates send changed fields only.",
        },
      },
      ["collection", "fields"],
      [
        "collection",
        "operation",
        "ready",
        "missing",
        "ask",
        "resolve",
        "enrichment",
        "candidates",
        "research",
        "suggest",
        "next",
        "preview",
        "artwork",
        "effects",
        "draftId",
        "expiresAt",
      ],
    ),
    agentTool(
      "commit",
      "Save the exact keeper__prepare, keeper__migrate_domain or keeper__design_domain draft for an addition, edit or log the user requested. Check saved and read back via the collection or history. On timeout check Keeper first. Reusing the same draftId is safe while valid. No deletion or archiving.",
      { draftId: { type: "string", pattern: "^[0-9a-f-]{36}$" } },
      ["draftId"],
      [
        "saved",
        "collection",
        "operation",
        "id",
        "itemId",
        "revision",
        "title",
        "readBack",
        "enrichmentGaps",
        "replayed",
        "version",
        "effects",
      ],
    ),
    reader(
      "collections",
      "Discover Keeper collections and their purpose. For writes use keeper__describe, keeper__prepare then keeper__commit.",
      [
        "id",
        "title",
        "version",
        "purpose",
        "identity",
        "statuses",
        "fields",
        "event",
        "logFields",
        "inventory",
      ],
    ),
    reader(
      "search",
      "Search Keeper across collections by title, type, tags and common notes. Use collection tools for complete details and history for logs.",
      common,
    ),
    ...Object.entries(types).map(([key, d]) =>
      reader(
        key,
        "Search " +
          d.label +
          " in Keeper by saved field or id. Exclude archived records for current inventory. " +
          domains[key].reader +
          (d.lookup ? "Recorded means manually recorded, not actual playback. " : "") +
          (d.event ? "Search keeper__history by item ID for logs." : ""),
        [...common, ...d.fields.map((f) => f[0]), ...derivedFields(key, registry)],
        d,
        domains[key],
      ),
    ),
    reader(
      "history",
      "Read logged Keeper activities by date, type, item ID, title when logged, person or notes. Excludes automatic shelf changes and household playback. A bagId refers to a bag in keeper__coffee.",
      [
        "id",
        "type",
        "title",
        "itemId",
        "event",
        "date",
        "person",
        "notes",
        "rating",
        ...Object.values(types).flatMap((d) => d.log.map((f) => f[0])),
      ],
    ),
  ];
}
export const tools = toolsFor({ types, domains });
