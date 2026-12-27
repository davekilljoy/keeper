// The chart, shelf and read API share this interpretation of the saved tasting notes.
export const axes = [
  "Body",
  "Sweet",
  "Smoky",
  "Medicinal",
  "Tobacco",
  "Honey",
  "Spicy",
  "Winey",
  "Nutty",
  "Malty",
  "Fruity",
  "Floral",
];
const flavours = axes.slice(1);
export const whiskyTypes = [
  "Single malt",
  "Blended whisky",
  "Blended malt",
  "Grain whisky",
  "Single pot still",
  "Rye",
  "Bourbon",
  "Other",
];
export function scores({ profile }) {
  if (typeof profile !== "string") return null;
  const entries = new Map();
  for (const part of profile.split("·")) {
    const match = /^([a-z]+)\s+(\d+(?:\.\d+)?)$/i.exec(part.trim());
    if (!match || entries.has(match[1]) || +match[2] > 4) return null;
    entries.set(match[1], +match[2]);
  }
  return entries.size === axes.length && axes.every((k) => entries.has(k))
    ? axes.map((k) => entries.get(k))
    : null;
}

export function whiskyProfile(item) {
  const v = scores(item);
  const flavourScores = v && Object.fromEntries(axes.map((a, n) => [a, v[n]]));
  const peak = v && Math.max(...v.slice(1));
  return {
    flavourScores,
    predominantFlavours: peak ? flavours.filter((a) => flavourScores[a] === peak) : [],
  };
}

const caskStyles = {
  Sherry: /sherry|oloroso|xim[eé]nez|\bpx\b/i,
  Bourbon: /bourbon/i,
  Port: /\bport\b/i,
  Wine: /wine|sauternes|bordeaux|syrah|tokaji|marsala|champagne/i,
  "Virgin oak": /virgin|new (?:american )?oak/i,
  Honey: /honey/i,
  Beer: /beer|\bale\b|stout/i,
  Rum: /\brum\b/i,
};
const smokeLabels = {
  none: "No smoke",
  light: "Light smoke",
  moderate: "Moderate smoke",
  strong: "Strong smoke",
};
const bodyLabels = {
  light: "Light body",
  medium: "Medium body",
  full: "Full body",
};
const ageLabels = {
  under10: "Under 10 years",
  "10-14": "10–14 years",
  "15-19": "15–19 years",
  "20+": "20+ years",
  unknown: "Age unrecorded",
};
const ratingLabels = {
  "3+": "3+ stars",
  "4+": "4+ stars",
  "4.5+": "4.5+ stars",
  "5+": "5 stars",
  unrated: "Unrated",
};
const values = (xs) => Object.fromEntries(xs.map((x) => [x, x]));
const same = (a, b) => typeof a === "string" && a.toLowerCase() === b.toLowerCase();
const band = (v, light, mid, full) =>
  v == null ? null : v < 2 ? light : v < 3 ? mid : full;

// Each facet defines both the MCP vocabulary and the labels used by the filter sheet.
// Text fields with an open vocabulary are populated from the current collection.
const facets = {
  whiskyType: ["Whisky type", "Any type", values(whiskyTypes)],
  predominant: [
    "Predominant flavour",
    "Any flavour",
    values(flavours),
    (i, v) => i.predominantFlavours.includes(v),
    "Matches any tied strongest positive tasting note, excluding Body.",
  ],
  country: ["Country", "Any country"],
  region: ["Region", "Any region"],
  distillery: ["Distillery", "Any distillery"],
  caskStyle: [
    "Cask influence",
    "Any cask",
    values(Object.keys(caskStyles)),
    (i, v) => caskStyles[v].test(i.cask || ""),
    "Matches any recorded cask influence, including finishes.",
  ],
  smoke: [
    "Smoke",
    "Any smoke",
    smokeLabels,
    (i, v) => {
      const n = i.flavourScores?.Smoky;
      return v === (n === 0 ? "none" : band(n, "light", "moderate", "strong"));
    },
    "Smoky score 0, 1, 2, or 3–4. Independent of peat production.",
  ],
  body: [
    "Body",
    "Any body",
    bodyLabels,
    (i, v) => v === band(i.flavourScores?.Body, "light", "medium", "full"),
    "Body score 0–1, 2, or 3–4.",
  ],
  ageBand: [
    "Age",
    "Any age",
    ageLabels,
    (i, v) =>
      v ===
      (i.age == null
        ? "unknown"
        : i.age < 10
          ? "under10"
          : i.age < 15
            ? "10-14"
            : i.age < 20
              ? "15-19"
              : "20+"),
  ],
  rating: [
    "Rating",
    "Any rating",
    ratingLabels,
    (i, v) =>
      v === "unrated" ? i.rating == null : i.rating != null && i.rating >= parseFloat(v),
    "Personal rating out of five.",
  ],
};
export const whiskyFilterProperties = Object.fromEntries(
  Object.entries(facets).map(([k, [label, , options, , description]]) => [
    k,
    {
      type: "string",
      description: description || label,
      ...(options ? { enum: Object.keys(options) } : { maxLength: 240 }),
    },
  ]),
);
export function parseWhiskyFilters(params, properties = whiskyFilterProperties) {
  const result = {};
  for (const [key, rule] of Object.entries(whiskyFilterProperties)) {
    const filterRule = properties[key] || rule;
    if (!params.has(key)) continue;
    const value = params.get(key).trim();
    const canonical = filterRule.enum ? filterRule.enum.find((v) => same(v, value)) : value;
    if (!canonical || canonical.length > 240 || params.getAll(key).length !== 1)
      throw Error("Invalid " + key);
    result[key] = canonical;
  }
  return result;
}
export function whiskyFits(i, filters) {
  return Object.entries(filters).every(([key, v]) => {
    const match = facets[key][3];
    return match ? match(i, v) : same(i[key], v);
  });
}
export function whiskyFacets(rows, types = whiskyTypes) {
  return Object.entries(facets).map(([key, [label, any, options, match]]) => {
    if (key === "whiskyType") options = values(types);
    const available = options
      ? Object.fromEntries(
          Object.entries(options).filter(
            ([v]) =>
              !["whiskyType", "caskStyle"].includes(key) ||
              rows.some((i) => (match ? match(i, v) : same(i[key], v))),
          ),
        )
      : values(
          [...new Set(rows.map((i) => i[key]?.toLowerCase()).filter(Boolean))]
            .sort()
            .map((s) =>
              rows.find((i) => same(i[key], s))[key].replace(/^./, (c) => c.toUpperCase()),
            ),
        );
    return [key, label, { "": any, ...available }];
  });
}
