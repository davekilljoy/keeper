import { presentationFor } from "./domain-view.js";
import { commander } from "./commander.js";
import { whisky, scoreFields, readScores } from "./whisky.js";
import { games } from "./games.js";
import { runs } from "./runs.js";

const renderers = { deck: commander, tasting: whisky, guide: games, workout: runs };
const browsers = { table: games, pilot: commander, tasting: whisky, workout: runs };
export function compose(d, get) {
  const ui = d.definition.experience,
    regular = presentationFor(d, get),
    bind = d.bind;
  const browse = browsers[ui.browse] || {},
    card = renderers[ui.card],
    detail = renderers[ui.detailView];
  const adapt = (fn) => fn && ((row, ...args) => fn(bind(row), ...args));
  const p = { ...regular };
  const keys = new Set(ui.filters || []);
  if (browsers[ui.browse]) {
    for (const k of [
      "modes",
      "shelf",
      "house",
      "facetCounts",
      "searchSelection",
      "updateProfile",
    ])
      if (k in browse) p[k] = browse[k];
    for (const k of ["context", "summary", "recent"])
      if (browse[k]) p[k] = adapt(browse[k]);
    if (browse.updateProfile)
      p.updateProfile = (ctx) =>
        browse.updateProfile({ ...ctx, items: ctx.items.map(bind) });
    if (browse.summaryRow) p.summaryRow = (rows) => browse.summaryRow(rows.map(bind));
    p.facets = (rows) => [
      ...(typeof browse.facets === "function"
        ? browse.facets(
            rows.map(bind),
            d.definition.fields.find((f) => f.key === d.key("whiskyType"))?.options,
          )
        : browse.facets || []),
      ...regular.facets(rows),
    ];
    p.include = (row, mode, filters) => {
      const custom = {},
        base = {};
      for (const [k, v] of Object.entries(filters)) (keys.has(k) ? custom : base)[k] = v;
      return (
        (!browse.include || browse.include(bind(row), mode, base)) &&
        regular.include(row, mode, custom)
      );
    };
    for (const [name, sort] of Object.entries(browse.sorts || {}))
      p.sorts[name] = (a, b) => sort(bind(a), bind(b));
  }
  if (card) {
    p.card = adapt(card.card);
    p.art = adapt(card.art);
    p.shelfClass = card.shelfClass;
  }
  if (detail) {
    p.heading = adapt(detail.heading);
    p.headingMetric = detail.headingMetric;
    p.mountDetail = adapt(detail.mountDetail);
    p.body = (row, ctx) =>
      detail.body(bind(row), {
        ...ctx,
        d: { ...d, fields: d.fields.filter(([k]) => ui.presented?.includes(k)) },
      }) + regular.body(row, { ...ctx, addition: true });
    if (detail.context && !ui.byline) p.context = adapt(detail.context);
    if (detail.summary && !ui.summary) p.summary = adapt(detail.summary);
  }
  if (d.has("tastingVector")) {
    p.scoreFields = adapt(scoreFields);
    p.readScores = readScores;
  }
  if (ui.byline) p.context = regular.context;
  if (ui.summary) p.summary = regular.summary;
  if (d.lookup)
    p.context = (i) =>
      [i.year, i.classification, i.runtime && i.runtime + " min"]
        .filter(Boolean)
        .join(" · ");
  return p;
}
