import { collectiveSchema } from "./public/collective.js";
import { edition } from "./public/edition.js";
import { domainSchema } from "./public/domain.js";
import { validate } from "./validation.mjs";
import { axes } from "./public/whisky-model.js";
export const types = Object.freeze({}),
  domains = Object.freeze({});
const object = (properties, required = []) => ({
  type: "object",
  properties,
  required,
  additionalProperties: false,
});
const string = (description, maxLength = 240) => ({
  type: "string",
  description,
  minLength: 1,
  maxLength,
});
const id = {
  ...string("Existing Keeper ID", 250),
  pattern: "^[a-zA-Z0-9_.-]+$",
};
function field([key, label, kind, min, max, step = 1], d) {
  if (key === "bestAt")
    label =
      "Suggested group size as a number or range only, e.g. 2–3. Keeper appends players.";
  if (Array.isArray(kind))
    return [key, { type: "string", description: label, enum: kind }];
  if (kind === "number" || kind === "duration")
    return [
      key,
      {
        type: step === 1 ? "integer" : "number",
        description: kind === "duration" ? label.split(" (")[0] + " in seconds" : label,
        minimum: min,
        maximum: max,
        multipleOf: step,
      },
    ];
  if (kind === "parent" || kind === "bag" || kind === "reference")
    return [key, { ...id, description: label + " ID" }];
  if (d?.has("tastingVector") && key === d.key("profile"))
    return [
      "flavourScores",
      object(
        Object.fromEntries(
          axes.map((a) => [a, { type: "integer", minimum: 0, maximum: 4 }]),
        ),
        axes,
      ),
    ];
  const def = string(label, kind === "deck" ? 20000 : kind === "area" ? 2000 : 240);
  if (kind === "date")
    Object.assign(def, {
      pattern: "^[0-9]{4}-[0-9]{2}-[0-9]{2}$",
      description: label + " (YYYY-MM-DD, no future dates)",
    });
  if (kind === "url") def.pattern = "^https://[^\\s]+$";
  if (key === "duration") def.pattern = "^[0-9]+:[0-5][0-9]$";
  return [key, def];
}
const props = (fields, d) => Object.fromEntries(fields.map((f) => field(f, d)));
const shared = props([
  ["rating", "Personal rating", "number", 0, 5, 0.5],
  ["notes", "Personal notes", "area"],
]);
const bagSchema = (d) =>
  object(
    {
      status: { type: "string", enum: d.stock.states },
      ...props(d.stock.fields),
    },
    ["status"],
  );
export const operations = ["create", "update", "log", "addBag", "updateBag"];
export function derivedFields(collection, registry) {
  const d = (registry?.types || types)[collection];
  return [
    "metric",
    "hasArt",
    "enrichmentGaps",
    ...(registry?.domains || domains)[collection].extra,
    ...(d.hierarchy ? [d.hierarchy.children] : []),
  ];
}
export const omissionsSchema = {
  type: "array",
  maxItems: 41,
  description:
    "For each unresolved enrichment target, give its exact path and a specific reason after checking sources. Report these gaps to the user. Never invent values.",
  items: object(
    {
      target: string(
        "A path returned in enrichment.unresolved, e.g. fields.origin or artwork",
        48,
      ),
      reason: {
        ...string(
          "What you checked and why this value is unavailable or inapplicable",
          400,
        ),
        minLength: 12,
      },
    },
    ["target", "reason"],
  ),
};
export const artworkSchema = object(
  {
    base64: {
      type: "string",
      minLength: 16,
      maxLength: 699052,
      description:
        "Raw base64 JPEG, PNG or WebP up to 512 KiB, no data URL. Omit the artwork object when unavailable.",
    },
    sourceUrl: {
      type: "string",
      maxLength: 1024,
      pattern: "^https://[^\\s]+$",
      description: "Public source credit for the supplied image, without credentials.",
    },
  },
  ["base64", "sourceUrl"],
);
export function registryFor(definitions = []) {
  const registry = { types: { ...types }, domains: { ...domains }, definitions: [] };
  // All registered targets exist before compiling references, even after a later cross-link.
  for (const def of definitions)
    if (!Object.hasOwn(types, def.id)) registry.types[def.id] = null;
  for (const raw of definitions) {
    const { _version = 1, ...definition } = raw;
    if (!Number.isSafeInteger(_version) || _version < 1)
      throw Error("Invalid domain version.");
    register(registry, definition, design(registry, definition, true), _version);
  }
  return registry;
}
export function design(registry, definition, revising = false) {
  const missing = [];
  validate(definition, domainSchema, "definition", missing);
  if (missing.length) throw Error("Missing " + missing.join(", "));
  if (JSON.stringify(definition).length > 32000) throw Error("Definition too large.");
  const id = definition.id;
  if (!revising && Object.hasOwn(registry.types, id))
    throw Error("Reserved or existing domain ID: " + id);
  return edition(definition, registry.types);
}
export function register(
  registry,
  definition,
  compiled = design(registry, definition),
  version = 1,
) {
  compiled.type.version = version;
  registry.types[definition.id] = compiled.type;
  registry.domains[definition.id] = compiled.guide;
  const record = { ...definition, _version: version };
  const i = registry.definitions.findIndex((x) => x.id === definition.id);
  if (i < 0) registry.definitions.push(record);
  else registry.definitions[i] = record;
}
export function describe(
  collection,
  operation = "create",
  registry = { types, domains },
) {
  return describeIn(registry, collection, operation);
}
function describeIn(registry, collection, operation) {
  const { types, domains } = registry;
  if (!Object.hasOwn(types, collection) || !operations.includes(operation))
    throw Error("Choose a registered collection and operation.");
  const d = types[collection],
    guide = domains[collection],
    creating = operation === "create",
    log = operation === "log",
    bag = operation.endsWith("Bag");
  if (log && !d.event) throw Error("This collection has no activity.");
  if (bag && !d.stock) throw Error("This collection has no bags.");
  const properties = bag
    ? bagSchema(d).properties
    : log
      ? {
          ...props([["date", "Activity date", "date"], ["person", "Who"], ...d.log]),
          ...shared,
        }
      : {
          title: string(d.title, 500),
          ...(d.stock
            ? creating
              ? { bag: bagSchema(d) }
              : {}
            : d.states.length
              ? { status: { type: "string", enum: d.states } }
              : {}),
          ...props(d.fields, d),
          ...shared,
          tags: string("Tags"),
          favourite: { type: "boolean" },
          related: {
            type: "array",
            items: id,
            maxItems: 100,
            uniqueItems: true,
          },
        };
  const required = creating
    ? [
        "title",
        ...(d.stock ? ["bag"] : d.states.length ? ["status"] : []),
        ...(d.required || []).map((k) =>
          d.has("tastingVector") && k === d.key("profile") ? "flavourScores" : k,
        ),
      ]
    : log
      ? ["date", ...(d.stock ? ["bagId"] : []), ...(d.logRequired || [])]
      : operation === "addBag"
        ? ["status"]
        : [];
  if (creating && d.has("tableFit") && d.hierarchy) {
    properties.gameKind = {
      type: "string",
      enum: ["base", "expansion"],
      description: "Expansion requires baseGameId. A base cannot have one.",
    };
    required.push("gameKind");
  }
  const fields = object(properties, required);
  const owner =
    log || bag
      ? Object.keys(properties)
      : [
          "status",
          "rating",
          "notes",
          "tags",
          "favourite",
          "related",
          "bag",
          ...(guide.owner || []),
        ].filter((k) => properties[k]);
  return {
    collection,
    operation,
    version: d.version || 1,
    summary: collectiveSchema(collection, d),
    label: d.label,
    purpose: guide.purpose,
    identity: guide.identity,
    operations: operations.filter(
      (op) => (d.event || op !== "log") && (d.stock || !op.endsWith("Bag")),
    ),
    experience: {
      ...guide.experience,
      capabilities: d.definition.capabilities || [],
      bindings: d.definition.bindings || [],
      ...(guide.experience.sections && { detail: guide.experience.sections }),
      layout: d.layout || "grid",
      detailRoute: "#" + collection + "/{id}",
      logAction: d.action,
    },
    filters: {
      ...(d.states.length && { status: { type: "string", enum: d.states } }),
      ...guide.filters,
    },
    derived: derivedFields(collection, registry),
    target: creating
      ? []
      : ["itemId", "revision", ...(operation === "updateBag" ? ["bagId"] : [])],
    fields,
    ...(d.photoLabel && ["create", "update"].includes(operation)
      ? { artwork: artworkSchema }
      : {}),
    owner,
    research: log || bag ? [] : guide.research,
    suggest: log || bag ? [] : guide.suggest || [],
    ...(!log &&
      !bag && {
        enrichment: {
          ...guide.enrichment,
          appliesTo:
            "New items and updates to identity, research, suggestions or artwork. Existing explanations carry forward until resolved.",
          omissions: omissionsSchema,
        },
      }),
    guidance: [
      ...guide.guidance,
      ...(!log && !bag && guide.enrichment.targets.length
        ? [
            "Fill every enrichment target. If evidence is unavailable after checking, send omissions alongside fields with an exact target and specific reason for each gap. Report saved gaps to the user. Required fields cannot be waived.",
          ]
        : []),
      "Use keeper__" +
        collection +
        " to check identity and revision. Ask only for unresolved identity or necessary personal facts. Research verifiable facts, distinguish suggestions, omit unknowns. Never invent history or personal notes.",
      "Submit fields to keeper__prepare. For updates send only changed fields. A list replaces that list. For a requested save, inspect the preview, resolve errors and commit only its draftId. Read back the result.",
    ],
    relationships: d.hierarchy || d.references,
    activity: d.event && { label: d.event, onLog: d.onLog },
    ...(creating &&
      guide.example && {
        example: { collection, operation, fields: guide.example },
      }),
  };
}
