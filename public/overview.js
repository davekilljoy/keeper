// One population per calculation. Selection applies to items before expanding
// them into observations, so a dozen brews cannot inflate the coffee count.
import { summarize } from "./collective.js";
export function dimensions(id, d, source = "items") {
  const groups = new Map(),
    measures = new Map();
  let fields;
  if (source === "activity" && d.event)
    fields = [["date", "Date"], ["person", "Person"], ...d.log];
  else if (source === "bags" && d.stock)
    fields = [["status", "Bag status"], ...d.stock.fields];
  else if (source === "items") {
    fields = [
      ["title", d.title],
      ...(d.states.length ? [["status", d.stateLabel || "Status"]] : []),
      ...d.fields,
    ];
    if (d.has("tableFit")) groups.set("gameKind", "Base or expansion");
    if (d.has("tastingVector")) groups.set("predominantFlavours", "Predominant flavour");
    groups.set("favourite", "Favourite");
  } else throw Error("This domain has no " + source + ".");
  if (source !== "bags") measures.set("rating", "Rating");
  for (const [key, label, kind] of fields) {
    if (["area", "url", "deck", "reference", "parent", "bag"].includes(kind)) continue;
    groups.set(key, label);
    if (kind === "number" || kind === "duration")
      measures.set(key, kind === "duration" ? key + " (seconds)" : label);
  }
  const ui = d.definition?.experience;
  const [group, measure] =
    d.has("tableFit") && !ui?.groupBy
      ? ["gameKind", d.key("maxMinutes")]
      : [ui?.groupBy || ui?.filters?.[0], ui?.measure];
  return {
    groups,
    measures,
    groupBy: source === "items" && groups.has(group) ? group : groups.keys().next().value,
    measure:
      source === "items" && measures.has(measure) ? measure : measures.keys().next().value,
  };
}
function stats(rows, measure) {
  let count = 0,
    sum = 0,
    min = null,
    max = null;
  for (const r of rows) {
    const n = r[measure];
    if (!Number.isFinite(n)) continue;
    count++;
    sum += n;
    min = min === null ? n : Math.min(min, n);
    max = max === null ? n : Math.max(max, n);
  }
  return {
    count: rows.length,
    known: count,
    missing: rows.length - count,
    min,
    max,
    sum: count ? Number(sum.toFixed(6)) : null,
    mean: count ? Number((sum / count).toFixed(6)) : null,
  };
}
export function overview(d, items, history, options) {
  const {
    collection,
    source = "items",
    status,
    favourite,
    minRating,
    offset = 0,
    limit = 30,
  } = options;
  const dims = dimensions(collection, d, source);
  const { groupBy = dims.groupBy, measure = dims.measure } = options;
  if (!dims.groups.has(groupBy))
    throw Error("Group by " + [...dims.groups.keys()].join(", "));
  if (!dims.measures.has(measure))
    throw Error("Measure " + [...dims.measures.keys()].join(", "));
  if (status != null && !d.states.includes(status))
    throw Error("Choose a declared status.");
  if (
    !Number.isInteger(offset) ||
    offset < 0 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100
  )
    throw Error("Check pagination.");
  const matches = items.filter(
    (i) =>
      i.type === collection &&
      !i.archived &&
      (status == null || i.status === status) &&
      (favourite == null || !!i.favourite === favourite) &&
      (minRating == null || (Number.isFinite(i.rating) && i.rating >= minRating)),
  );
  const ids = new Set(matches.map((i) => i.id));
  const events = history.filter((e) => ids.has(e.itemId) && e.type === collection);
  const bags = d.stock ? matches.flatMap((i) => i.bags) : [];
  const rows = source === "items" ? matches : source === "activity" ? events : bags;
  const additive =
    (source === "items"
      ? d.definition.fields
      : source === "bags"
        ? d.definition.inventory?.fields
        : d.definition.activity?.fields
    )?.some((f) => f.key === measure && f.additive) || false;
  const groups = new Map();
  for (const r of rows) {
    const v =
      d.has("tableFit") && groupBy === "gameKind"
        ? d.bind(r).baseGameId
          ? "expansion"
          : "base"
        : groupBy === "favourite"
          ? !!r.favourite
          : r[groupBy];
    for (const key of Array.isArray(v) ? (v.length ? v : [null]) : [v ?? null]) {
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(r);
    }
  }
  const ranked = [...groups].sort(
    (a, b) => b[1].length - a[1].length || String(a[0]).localeCompare(String(b[0])),
  );
  return {
    collection,
    source,
    groupBy,
    measure,
    additive,
    measureLabel: dims.measures.get(measure),
    available: {
      groupBy: Object.fromEntries(dims.groups),
      measure: Object.fromEntries(dims.measures),
    },
    ...(source === "items" && { summary: summarize(collection, d, matches) }),
    selection: {
      items: matches.length,
      favourites: matches.filter((i) => i.favourite).length,
      ...(d.event && { activities: events.length }),
      ...(d.stock && { bags: bags.length }),
    },
    total: stats(rows, measure),
    groups: ranked
      .slice(offset, offset + limit)
      .map(([value, list]) => ({ value, ...stats(list, measure) })),
    groupCount: groups.size,
    nextOffset: offset + limit < groups.size ? offset + limit : null,
    ...(groupBy === "predominantFlavours" && {
      note: "Ties count toward each leading flavour. Group totals may overlap.",
    }),
  };
}
