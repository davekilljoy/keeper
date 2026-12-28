// A definition is data. The browser, storage and tool registry share this compiler.
const text = (maxLength = 72) => ({ type: "string", minLength: 1, maxLength });
const choice = (...values) => ({ type: "string", enum: values });
const object = (properties, required = []) => ({
  type: "object",
  properties,
  required,
  additionalProperties: false,
});
const array = (items, maxItems, minItems = 0) => ({
  type: "array",
  items,
  maxItems,
  minItems,
  uniqueItems: true,
});
const number = { type: "number", minimum: -1e12, maximum: 1e12 };
const key = { ...text(40), pattern: "^[a-z][a-zA-Z0-9_]*$" };
const slug = { ...text(36), pattern: "^[a-z][a-z0-9_]*$" };
const field = object(
  {
    key,
    label: text(),
    kind: choice(
      "text",
      "area",
      "number",
      "choice",
      "date",
      "url",
      "reference",
      "duration",
      "deck",
      "parent",
      "bag",
    ),
    required: { type: "boolean" },
    additive: {
      type: "boolean",
      description: "Set true only when summing this quantity makes sense.",
    },
    source: choice("owner", "research", "suggest"),
    options: array(text(64), 48, 1),
    min: number,
    max: number,
    step: { ...number, minimum: 0.000001 },
    target: {
      ...slug,
      description: "Collection ID for a reference, including this domain for self links.",
    },
    inverse: { ...text(), description: "Heading for links back from the target." },
  },
  ["key", "label", "kind"],
);
const section = object(
  {
    title: text(),
    kind: choice("facts", "prose", "meters", "radar"),
    fields: array(key, 32, 1),
  },
  ["title", "kind", "fields"],
);
export const domainSchema = object(
  {
    id: slug,
    reader: text(1400),
    plural: text(40),
    sample: {
      ...text(2500),
      description: "JSON example for creating an item, containing only fields.",
    },
    capabilities: array(
      choice(
        "tastingVector",
        "tableFit",
        "plexLookup",
        "cardList",
        "pace",
        "stravaSplits",
      ),
      6,
    ),
    bindings: array(object({ role: key, field: key }, ["role", "field"]), 40),
    hierarchy: object(
      { parent: key, children: key, parentLabel: text(), childrenLabel: text() },
      ["parent", "children", "parentLabel", "childrenLabel"],
    ),
    inventory: object(
      { unit: text(24), fields: array(field, 16), dates: array(key, 3, 3) },
      ["unit", "fields"],
    ),
    label: text(48),
    unit: text(24),
    titleLabel: text(),
    purpose: text(480),
    summary: object({
      dimensions: array(
        object(
          {
            key,
            label: text(),
            field: key,
            op: choice("year", "decade", "bands", "tags", "codes", "words"),
            thresholds: array(number, 20),
            codes: array(text(480), 21),
            labels: array(text(), 21),
          },
          ["key", "label", "field", "op"],
        ),
        12,
      ),
      showAverage: {
        ...array(key, 8),
        description:
          "Show the average instead of a total for these additive measures on the overview.",
      },
      splitFields: array(key, 8),
      breakdowns: array(key, 8),
      measures: array(key, 8),
      question: {
        ...text(240),
        description: "The concrete question this overview should answer.",
      },
    }),
    enrichment: {
      ...object({
        enabled: {
          type: "boolean",
          description:
            "Defaults to true. Disable only for a deliberately sparse collection.",
        },
        optionalFields: array(key, 40),
        artwork: {
          type: "boolean",
          description:
            "Defaults to true where artwork is supported. False allows a missing image without explanation.",
        },
      }),
      description:
        "By default, fill or explain each research and suggest field and supported artwork. Exempt specific non-required field keys via optionalFields. Required values always remain mandatory.",
    },
    guidance: array(text(500), 8),
    fields: array(field, 40),
    identity: array(key, 8, 1),
    states: array(text(48), 20, 1),
    stateLabel: text(30),
    activity: object(
      {
        label: text(36),
        action: text(28),
        fields: array(field, 16),
        onLog: text(48),
      },
      ["label", "action", "fields"],
    ),
    experience: object(
      {
        icon: choice(
          "Package",
          "Layers",
          "Library",
          "BookOpen",
          "Compass",
          "Dices",
          "Film",
          "GlassWater",
          "Calendar",
          "Star",
          "Heart",
          "WandSparkles",
          "Footprints",
          "Gamepad2",
          "Clapperboard",
          "BookMarked",
          "Coffee",
          "Wine",
          "History",
        ),
        layout: choice("grid", "list"),
        artwork: { type: "boolean" },
        pickStatus: text(48),
        rootsOnly: { type: "boolean" },
        pick: {
          ...text(24),
          description:
            "Optional primary button to pick a random item from current results. Otherwise Add is primary.",
        },
        editGroup: object({ title: text(), fields: array(key, 32, 1) }, [
          "title",
          "fields",
        ]),
        presented: array(key, 40),
        sections: array(text(140), 10),
        photoLabel: text(),
        browse: choice("table", "tasting", "pilot", "workout"),
        card: choice("guide", "tasting", "deck", "workout"),
        detailView: choice("guide", "tasting", "deck", "workout"),
        byline: array(key, 3),
        summary: key,
        filters: array(key, 8),
        sorts: array(key, 6),
        groupBy: key,
        measure: key,
        detail: array(section, 10),
      },
      ["layout", "detail"],
    ),
  },
  ["id", "label", "unit", "purpose", "fields", "experience"],
);

// Agents may supply only the vocabulary and let Keeper propose the layout.
export const designInput = {
  ...domainSchema,
  required: ["id", "label", "unit", "purpose", "fields"],
};
export function scaffold(definition) {
  if (definition.experience) return definition;
  const fields = definition.fields;
  const keys = (list) => list.map((f) => f.key);
  const choices = fields.filter((f) => f.kind === "choice");
  const text = fields.filter((f) => f.kind === "text");
  const compact = [...text, ...choices];
  const scales = fields
    .filter((f) => f.kind === "number" && (f.min ?? 0) === 0 && f.max > 0 && f.max <= 10)
    .slice(0, 12);
  const paragraphs = fields.filter((f) => f.kind === "area");
  const details = fields.filter((f) => !scales.includes(f) && !paragraphs.includes(f));
  const detail = [];
  if (details.length)
    detail.push({ title: "Details", kind: "facts", fields: keys(details.slice(0, 32)) });
  if (scales.length)
    detail.push({ title: "Profile", kind: "meters", fields: keys(scales) });
  if (paragraphs.length > 1)
    detail.push({ title: "More", kind: "prose", fields: keys(paragraphs.slice(1, 33)) });
  return {
    ...definition,
    experience: {
      layout: "list",
      byline: keys(compact.slice(0, 2)),
      ...(paragraphs[0] && { summary: paragraphs[0].key }),
      filters: keys(choices.slice(0, 4)),
      detail,
    },
  };
}
export const domainExample = {
  id: "keyboards",
  summary: {
    question: "What layouts and typing characteristics recur?",
    breakdowns: ["layout", "maker", "switches"],
    measures: ["sound", "comfort", "response"],
  },
  label: "Keyboards",
  unit: "keyboard",
  titleLabel: "Model",
  purpose: "Choose a board by layout and feel. Keep a repair journal.",
  fields: [
    { key: "maker", label: "Maker", kind: "text", source: "research" },
    {
      key: "layout",
      label: "Layout",
      kind: "choice",
      options: ["60%", "TKL", "Full"],
      required: true,
      source: "research",
    },
    { key: "switches", label: "Switches", kind: "text", source: "owner" },
    { key: "feel", label: "Typing feel", kind: "area", source: "owner" },
    ...["sound", "comfort", "response"].map((key) => ({
      key,
      label: key[0].toUpperCase() + key.slice(1),
      kind: "number",
      min: 0,
      max: 5,
      source: "owner",
    })),
    {
      key: "donor",
      label: "Donor board",
      kind: "reference",
      target: "keyboards",
      inverse: "Parts used in",
    },
  ],
  identity: ["title", "maker", "layout"],
  activity: {
    label: "Repair",
    action: "Log repair",
    fields: [{ key: "work", label: "Work done", kind: "area", required: true }],
  },
  experience: {
    layout: "grid",
    artwork: true,
    icon: "Layers",
    byline: ["maker", "layout"],
    filters: ["layout", "switches"],
    sorts: ["comfort"],
    summary: "feel",
    detail: [
      { title: "Build", kind: "facts", fields: ["maker", "layout", "switches", "donor"] },
      {
        title: "Typing profile",
        kind: "radar",
        fields: ["sound", "comfort", "response"],
      },
    ],
  },
};
const reserved = new Set(
  (
    "id title type status itemId event date person tags favourite archived related rating notes metric hasArt enrichmentGaps photoCredit coverUrl created updated created_at updated_at revision " +
    "flavourScores gameKind expansionIds bag bags bagStatus strava mediaKey recorded paceSecondsPerKm " +
    "query limit offset minRating predominantFlavours collection operation fields draftId artwork scope filter mode submit reset action elements length constructor prototype"
  ).split(" "),
);
const blocked = new Set(
  "migrate_domain library history search collections describe prepare commit design_domain domains lookup art cards archive activity all favourites".split(
    " ",
  ),
);
function check(ok, message) {
  if (!ok) throw Error(message);
}
const safe = (k) => !(k in Object.prototype) && k !== "prototype";
export function tuple(f) {
  return [f.key, f.label, f.options || f.kind, f.min ?? 0, f.max ?? 1000000, f.step ?? 1];
}
export function compileDomain(def, types) {
  const { id, fields, activity, states = [], experience: ui } = def;
  check(
    safe(id) && !blocked.has(id) && !Object.hasOwn(types, id),
    "Reserved or existing domain ID: " + id,
  );
  check(!ui.presented || ui.detailView, "Choose a detail view for presented fields.");
  check(
    !ui.pickStatus || (ui.pick && states.includes(ui.pickStatus)),
    "Choose a declared picker status.",
  );
  check(
    !ui.rootsOnly || (ui.pick && def.hierarchy),
    "Picking roots requires a hierarchy.",
  );
  check(!def.stateLabel || states.length, "Provide states for the state label.");
  check(
    !activity?.onLog || states.includes(activity.onLog),
    "Choose a declared onLog state.",
  );
  const itemKeys = new Set(),
    logKeys = new Set(),
    stockKeys = new Set();
  for (const f of [
    ...fields,
    ...(activity?.fields || []),
    ...(def.inventory?.fields || []),
  ]) {
    const seen = fields.includes(f)
      ? itemKeys
      : activity?.fields.includes(f)
        ? logKeys
        : stockKeys;
    check(
      f.kind !== "bag" || (seen === logKeys && f.key === "bagId" && def.inventory),
      "Inventory link needs bagId.",
    );
    check(
      f.kind !== "parent" || (seen === itemKeys && f.key === def.hierarchy?.parent),
      "Parent requires a declared hierarchy.",
    );
    check(!(seen === stockKeys && f.required), "Inventory fields are optional.");
    check(
      safe(f.key) && !reserved.has(f.key) && !seen.has(f.key),
      "Duplicate or reserved field: " + f.key,
    );
    seen.add(f.key);
    check(
      (f.kind === "choice") === !!f.options,
      "Supply options only for choice fields: " + f.key,
    );
    if (["number", "duration"].includes(f.kind)) {
      const [, , , min, max, step] = tuple(f);
      check(
        max > min &&
          Number.isSafeInteger(Math.round(max / step)) &&
          Number.isSafeInteger(Math.round(min / step)) &&
          Math.abs(min / step - Math.round(min / step)) < 1e-6,
        "Check bounds and step: " + f.key,
      );
    } else
      check(
        f.min == null && f.max == null && f.step == null && !f.additive,
        "Only numbers have bounds: " + f.key,
      );
    if (f.kind === "reference") {
      check(
        fields.includes(f) &&
          f.target &&
          (f.target === id || Object.hasOwn(types, f.target)),
        "Choose a registered target for item reference " + f.key,
      );
      check(
        f.target !== id || !f.required,
        "A self reference must allow a first record.",
      );
    } else check(!f.target && !f.inverse, "Only references have targets.");
    if (!fields.includes(f))
      check(!f.source || f.source === "owner", "Activity facts come from the owner.");
  }
  const byKey = Object.fromEntries(fields.map((f) => [f.key, f]));
  const get = (k) => {
    check(Object.hasOwn(byKey, k), "Unknown item field: " + k);
    return byKey[k];
  };
  const identity = def.identity || ["title"];
  for (const k of identity) if (k !== "title") get(k);
  check(
    identity.includes("title") || identity.every((k) => get(k).required),
    "Identity without title must use required fields.",
  );
  for (const k of [...(ui.byline || []), ...(ui.summary ? [ui.summary] : [])]) get(k);
  const filters = {};
  for (const k of ui.filters || []) {
    const f = get(k);
    check(!["area", "url"].includes(f.kind), "Filter by a short field: " + k);
    filters[k] = {
      type: "string",
      description: "Exact " + f.label + (f.target ? " ID" : ""),
      maxLength: 250,
      ...(f.options && { enum: f.options }),
    };
  }
  if (
    ui.groupBy &&
    ui.groupBy !== "favourite" &&
    !(ui.groupBy === "status" && states.length)
  )
    check(
      !["area", "url", "reference"].includes(get(ui.groupBy).kind),
      "Group by a short field.",
    );
  if (ui.measure)
    check(get(ui.measure).kind === "number", "Select a numeric overview measure.");
  const sortLabels = new Set(["Name", "Rating", "Recent"]);
  for (const k of ui.sorts || []) {
    const f = get(k);
    check(safe(f.label) && !sortLabels.has(f.label), "Use distinct sort labels.");
    sortLabels.add(f.label);
  }
  for (const block of ui.detail) {
    const columns = block.fields.map(get);
    if (block.kind === "meters" || block.kind === "radar") {
      check(
        columns.every((f) => f.kind === "number" && (f.min ?? 0) === 0 && f.max > 0),
        "Charts need zero-based numbers with explicit maxima.",
      );
      if (block.kind === "radar")
        check(
          columns.length >= 3 &&
            columns.length <= 12 &&
            columns.every((f) => f.max === columns[0].max),
          "Radar needs 3–12 numbers on the same scale.",
        );
    }
  }
  for (const k of ui.editGroup?.fields || []) get(k);
  const refs = fields.filter((f) => f.target);
  const type = {
    definition: def,
    plural: def.plural,
    label: def.label,
    unit: def.unit,
    title: def.titleLabel || "Name",
    states,
    stateLabel: def.stateLabel,
    icon: ui.icon || "Package",
    layout: ui.layout,
    fields: fields.map(tuple),
    required: fields.filter((f) => f.required).map((f) => f.key),
    references: refs,
    photoLabel: ui.artwork ? ui.photoLabel || "Add photo" : undefined,
    event: activity?.label,
    action: activity?.action,
    onLog: activity?.onLog,
    log: (activity?.fields || []).map(tuple),
    logRequired: (activity?.fields || []).filter((f) => f.required).map((f) => f.key),
  };
  const sources = (source) =>
    fields.filter((f) => (f.source || "owner") === source).map((f) => f.key);
  const guide = {
    purpose: def.purpose,
    identity,
    experience: ui,
    filters,
    extra: ui.artwork ? ["photoCredit"] : [],
    owner: sources("owner"),
    research: sources("research"),
    suggest: sources("suggest"),
    guidance: def.guidance || [],
    reader: def.reader || "Use exact filter values. References contain Keeper item IDs. ",
  };
  return { type, guide };
}
