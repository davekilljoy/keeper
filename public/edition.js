import { compileDomain, tuple } from "./domain.js";
import { collectiveSchema } from "./collective.js";
import { today, deckSize } from "./model.js";
import { validateTime, paceMetric } from "./running.js";
import { validateGame, playTime, styles, levels } from "./game-model.js";
import { whiskyFilterProperties } from "./whisky-model.js";

// Capability roles are independent of collection IDs. Names can be rebound in a definition.
export const contracts = {
  tastingVector: { profile: "area" },
  tableFit: {
    minPlayers: "number",
    maxPlayers: "number",
    minMinutes: "number",
    maxMinutes: "number",
  },
  pace: { runDate: "date", distanceKm: "number", movingSeconds: "duration" },
  stravaSplits: { stravaId: "text" },
  cardList: { decklist: "deck" },
  plexLookup: { plexId: "text" },
};
const check = (ok, msg) => {
  if (!ok) throw Error(msg);
};
const integer = (maximum, description) => ({
  type: "integer",
  minimum: 1,
  maximum,
  description,
});
const date = { type: "string", pattern: "^[0-9]{4}-[0-9]{2}-[0-9]{2}$" };
export function edition(def, types) {
  const rest = { ...types };
  delete rest[def.id];
  const { type: d, guide } = compileDomain(def, rest);
  const ui = def.experience;
  const has = (d.has = (k) => !!def.capabilities?.includes(k));
  const map = new Map();
  const fields = new Map(def.fields.map((f) => [f.key, f]));
  for (const { role, field } of def.bindings || []) {
    check(
      !map.has(role) &&
        fields.has(field) &&
        !(role in Object.prototype) &&
        role !== "prototype" &&
        !fields.has(role) &&
        ![
          "id",
          "title",
          "status",
          "type",
          "notes",
          "revision",
          "archived",
          "related",
          "hasArt",
          "enrichmentGaps",
          "photoCredit",
          "rating",
          "tags",
          "favourite",
          "strava",
        ].includes(role),
      "Invalid role binding " + role,
    );
    map.set(role, field);
  }
  const key = (d.key = (k) => map.get(k) || k);
  d.bind = (r) =>
    map.size
      ? { ...r, ...Object.fromEntries([...map].map(([role, k]) => [role, r[k]])) }
      : r;
  for (const feature of def.capabilities || [])
    for (const [role, kind] of Object.entries(contracts[feature])) {
      check(
        fields.get(key(role))?.kind === kind,
        feature +
          " requires " +
          role +
          " (" +
          kind +
          "). Bind it to a field or remove the capability.",
      );
    }
  for (const view of [ui.browse, ui.card, ui.detailView]) {
    const needs = {
      workout: "pace",
      table: "tableFit",
      tasting: "tastingVector",
      deck: "cardList",
    }[view];
    if (needs) check(has(needs), view + " needs " + needs);
  }
  d.by = ui.byline?.[0];
  if (def.sample) {
    const example = JSON.parse(def.sample);
    check(
      example && typeof example.title === "string",
      "Provide a JSON example with title.",
    );
    guide.example = example;
  }
  if (def.hierarchy) {
    const h = (d.hierarchy = def.hierarchy);
    check(
      !has("tableFit") || key("baseGameId") === h.parent,
      "Bind baseGameId to the parent link.",
    );
    check(
      fields.get(h.parent)?.kind === "parent" &&
        !fields.has(h.children) &&
        !(h.children in Object.prototype) &&
        ![
          "id",
          "title",
          "status",
          "related",
          "type",
          "tags",
          "revision",
          "notes",
          "archived",
          "favourite",
          "rating",
          "metric",
          "hasArt",
          "created_at",
          "updated_at",
          "enrichmentGaps",
          "photoCredit",
          "bags",
          "strava",
          "mediaKey",
          "recorded",
        ].includes(h.children),
      "Invalid hierarchy keys.",
    );
  }
  if (def.inventory) {
    const { fields: units, unit, dates } = def.inventory;
    check(
      d.states.length &&
        (!def.activity || d.log.some(([k, , kind]) => k === "bagId" && kind === "bag")),
      "Inventory needs states and activity link bagId.",
    );
    check(
      !dates ||
        (d.states.length === 3 &&
          dates.every((k) => units.some((f) => f.key === k && f.kind === "date"))),
      "Inventory dates need three ordered states and date fields.",
    );
    d.stock = { name: unit, states: d.states, fields: units.map(tuple), dates };
    guide.extra.push("bags");
  }
  if (has("plexLookup")) {
    d.lookup = "plex";
    d.poster = key("plexId");
    guide.extra.push("recorded");
  }
  if (has("stravaSplits")) {
    d.sourceKey = key("stravaId");
    guide.extra.push("strava");
  }
  check(
    !d.lookup || (d.onLog && d.states.length >= 2),
    "Plex lookup requires an initial state and onLog destination.",
  );
  const metric = [];
  if (has("pace")) {
    check(
      ["runDate", "movingSeconds", "distanceKm"].every(
        (k) => fields.get(key(k)).required,
      ),
      "Pace requires date, time and distance on every item.",
    );
    d.defaults = () => ({ [key("runDate")]: today() });
    metric.push(paceMetric);
    guide.extra.push("paceSecondsPerKm");
    Object.assign(guide.filters, {
      after: { ...date, description: "Inclusive local date." },
      before: { ...date, description: "Exclusive local date." },
    });
  }
  if (has("cardList"))
    metric.push((r) => (r.decklist?.trim() ? deckSize(r) + " / 100 cards" : ""));
  if (has("tableFit")) {
    d.range = [key("minPlayers"), key("maxPlayers")];
    guide.extra.push("coverUrl");
    Object.assign(guide.filters, {
      players: integer(1000, "Number at the table."),
      maxMinutes: integer(50000, "Upper end of play time."),
      youngestAge: integer(100, "Youngest player."),
      playStyle: {
        type: "string",
        enum: fields.get(key("playStyle"))?.options || styles,
      },
      complexity: {
        type: "string",
        enum: fields.get(key("complexity"))?.options || levels,
      },
      kind: { type: "string", enum: ["base", "expansion", "all"] },
    });
    metric.push((i) =>
      [
        i.baseGameId
          ? "Expansion"
          : i.expansionIds?.length
            ? i.expansionIds.length +
              (i.expansionIds.length === 1 ? " expansion" : " expansions")
            : "",
        i.minPlayers && i.maxPlayers
          ? i.minPlayers + "–" + i.maxPlayers + " players"
          : "",
        playTime(i),
      ]
        .filter(Boolean)
        .join(" · "),
    );
  }
  if (has("tastingVector")) {
    guide.extra.push("flavourScores", "predominantFlavours");
    Object.assign(guide.filters, whiskyFilterProperties);
    const options = fields.get(key("whiskyType"))?.options;
    if (options)
      guide.filters.whiskyType = { ...guide.filters.whiskyType, enum: options };
    // The wire contract accepts structured scores instead of the stored string.
    for (const group of ["research", "suggest", "owner"])
      guide[group] = guide[group].map((k) =>
        k === key("profile") ? "flavourScores" : k,
      );
  }
  const policy = def.enrichment || {};
  const optional = policy.optionalFields || [];
  for (const name of optional) {
    const f = fields.get(name);
    check(
      f && !f.required && ["research", "suggest"].includes(f.source),
      "Only non-required research or suggest fields can be exempted: " + name,
    );
  }
  check(!policy.artwork || d.photoLabel, "Enable artwork in the experience first.");
  const enabled = policy.enabled !== false;
  // Map the agent's input path to the persisted field for validation and renames.
  d.enrichmentTargets = new Map();
  if (enabled) {
    for (const name of [...guide.research, ...guide.suggest]) {
      const stored = name === "flavourScores" ? key("profile") : name;
      if (!optional.includes(stored) && !d.required.includes(stored))
        d.enrichmentTargets.set("fields." + name, stored);
    }
    if (d.photoLabel && policy.artwork !== false)
      d.enrichmentTargets.set("artwork", null);
  }
  guide.enrichment = { enabled, targets: [...d.enrichmentTargets.keys()] };
  if (metric.length)
    d.metric = (i) =>
      metric
        .map((fn) => fn(d.bind(i)))
        .filter(Boolean)
        .join(" · ");
  d.validate = (i) =>
    (has("pace") && validateTime(d.bind(i))) ||
    (has("tableFit") && validateGame(d.bind(i))) ||
    undefined;
  collectiveSchema(def.id, d);
  return { type: d, guide };
}
