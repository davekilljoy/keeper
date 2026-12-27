// Every calculation below is pure. The UI and the agent use the same contract.
import { axes, scores } from "./whisky-model.js";

const split = (value) => (typeof value === "string" ? value.split(/[,;·|]/) : []);
function recipes(d) {
  const rules = {};
  if (d.has("tastingVector"))
    rules.predominantFlavours = [
      "Leading flavours",
      "Highest positive axes excluding Body, including ties.",
      (r) => r.predominantFlavours || [],
    ];
  if (d.has("tableFit"))
    Object.assign(rules, {
      gameKind: [
        "Game type",
        "Parent link distinguishes expansions.",
        (r) => [r.baseGameId ? "Expansion" : "Base game"],
      ],
      playerCounts: [
        "Supported players",
        "Base games only. Count every supported table size from 1 to 12.",
        (r) =>
          Array.from({ length: 12 }, (_, i) => i + 1)
            .filter((n) => r.minPlayers <= n && r.maxPlayers >= n)
            .map((n) => (n === 1 ? "1 player" : n + " players")),
      ],
    });
  for (const dim of d.definition.summary?.dimensions || []) {
    const { key, label, op, field, thresholds: t, labels, codes } = dim;
    const f = d.definition.fields.find((f) => f.key === field);
    if (!f || Object.hasOwn(rules, key) || key in Object.prototype || key === "prototype")
      throw Error("Invalid dimension " + key);
    if (
      op === "bands" &&
      (!t?.length ||
        t.length + 1 !== labels?.length ||
        t.some((x, i) => i && x <= t[i - 1]) ||
        !["duration", "number"].includes(f.kind))
    )
      throw Error("Bands require ascending thresholds and one more label.");
    if ((op === "year" && f.kind !== "date") || (op === "decade" && f.kind !== "number"))
      throw Error("Please select the correct date or year field.");
    if (
      ["codes", "words"].includes(op) &&
      (!codes?.length || codes.length !== labels?.length)
    )
      throw Error("Supply one label per code or word family.");
    const words =
      op === "words" &&
      codes.map((c) =>
        c
          .split(",")
          .map((w) => w.trim().toLowerCase())
          .filter(Boolean),
      );
    rules[key] = [
      label,
      {
        bands: "Lower bounds inclusive at " + t?.join(", ") + ".",
        decade: "Group by decade.",
        year: "Local calendar year.",
        codes: "One count per distinct code.",
        tags: "Separate tags including slashes.",
        words: "One count per matched family.",
      }[op],
      (row) => {
        const v = row[field];
        if (v == null) return [];
        if (op === "year") return [v.slice(0, 4)];
        if (op === "decade") return [Math.floor(v / 10) * 10 + "s"];
        if (op === "tags") return split(v).flatMap((s) => s.split("/"));
        if (op === "bands") return [labels[t.filter((n) => v >= n).length]];
        if (op === "codes") {
          const a = [...String(v).toUpperCase()];
          return a.every((x) => codes.includes(x))
            ? a.map((x) => labels[codes.indexOf(x)])
            : split(v);
        }
        const tokens = String(v)
          .toLowerCase()
          .split(/[^\p{L}]+/u);
        return labels.filter((_, i) =>
          words[i].some((w) =>
            tokens.some((x) =>
              w.startsWith("*") && w.endsWith("*")
                ? x.includes(w.slice(1, -1))
                : w.endsWith("*")
                  ? x.startsWith(w.slice(0, -1))
                  : w === x,
            ),
          ),
        );
      },
    ];
  }
  return rules;
}
export function proposedSummary(id, d) {
  const ui = d.definition.experience;
  const fields = d.definition.fields;
  const sequence = [
    ui.groupBy,
    ...(ui.filters || []),
    ...fields.filter((f) => f.kind === "choice").map((f) => f.key),
    ...fields.filter((f) => f.kind === "text").map((f) => f.key),
    ...(d.states.length ? ["status"] : []),
  ];
  return {
    breakdowns: [
      ...new Set(sequence.filter((k) => k && !fields.find((f) => f.key === k)?.target)),
    ].slice(0, 5),
    measures: [
      ...new Set(
        [
          ui.measure,
          ...fields.filter((f) => f.kind === "number").map((f) => f.key),
          "rating",
        ].filter(Boolean),
      ),
    ].slice(0, 6),
  };
}
export function collectiveSchema(id, d) {
  const def = d.definition;
  const spec = { ...proposedSummary(id, d), ...def?.summary };
  const fields = new Map(
    [
      ...d.fields,
      ["rating", "Rating", "number", 0, 5, 0.5],
      ...(d.states.length ? [["status", d.stateLabel || "Status", d.states]] : []),
    ].map((f) => [f[0], f]),
  );
  const derived = recipes(d);
  const breakdowns = spec.breakdowns.map((key) => {
    const f = fields.get(key),
      recipe = Object.hasOwn(derived, key) ? derived[key] : null;
    if (!recipe && (!f || ["reference", "parent", "area", "url", "deck"].includes(f[2])))
      throw Error("Invalid summary breakdown " + key);
    const tokens = spec.splitFields?.includes(key);
    return {
      key,
      label: recipe?.[0] || f[1],
      rule:
        recipe?.[1] ||
        (tokens
          ? "Split at commas, semicolons, bars or middle dots."
          : "One category per record, ignoring case and extra spaces."),
      ...(Array.isArray(f?.[2]) && { options: f[2] }),
      ...(tokens && { split: true }),
    };
  });
  for (const k of spec.splitFields || [])
    if (
      !spec.breakdowns.includes(k) ||
      !fields.has(k) ||
      derived[k] ||
      ![undefined, "text"].includes(fields.get(k)[2])
    )
      throw Error("Only split declared text breakdowns: " + k);
  for (const k of spec.showAverage || [])
    if (!spec.measures.includes(k) || !def.fields.some((f) => f.key === k && f.additive))
      throw Error("Choose an additive measure to display as an average: " + k);
  const measures = spec.measures.map((key) => {
    const f = fields.get(key);
    if (!f || !["number", "duration"].includes(f[2]))
      throw Error("Invalid summary measure " + key);
    const additive = !!def?.fields.find((f) => f.key === key)?.additive;
    return {
      key,
      label: f[2] === "duration" ? key + " (seconds)" : f[1],
      min: f[3],
      max: f[4],
      step: f[5] || 1,
      additive,
      ...(spec.showAverage?.includes(key) && { display: "average" }),
    };
  });
  const profiles = (def?.experience.detail || [])
    .filter((b) => b.kind === "radar")
    .map((b) => ({
      title: b.title,
      keys: b.fields,
      labels: b.fields.map((k) => fields.get(k)[1]),
      max: fields.get(b.fields[0])[4],
    }));
  if (d.has("tastingVector"))
    profiles.unshift({ title: "Flavour profile", keys: axes, labels: axes, max: 4 });
  if (d.has("tableFit")) {
    // The shared inputs, not game-specific prose, define the comparison.
    for (const b of breakdowns) if (b.key === "playerCounts") b.population = "base";
  }
  return {
    ...(d.has("tableFit") && {
      tables:
        "Counts use base games only for four-player support and maximum play time of 60 minutes or less.",
    }),
    ...(d.has("pace") && {
      paceSecondsPerKm:
        "Total moving seconds divided by total km for activities with both measures.",
    }),
    ...(spec.dimensions && { dimensions: spec.dimensions }),
    ...(spec.question && { question: spec.question }),
    breakdowns,
    measures,
    profiles,
    population:
      "Active matching items, counted once each. Preferences require explicit selection.",
    aggregation:
      "Use recorded values only. Missing is unknown. Count a category once per item, including all ties. Average complete profiles on their original scales.",
  };
}
function rounded(n) {
  return Number(n.toFixed(4));
}
export function summarize(id, d, rows) {
  const schema = collectiveSchema(id, d),
    rules = recipes(d);
  rows = rows.map(d.bind);
  const distributions = schema.breakdowns.map((b) => {
    const counts = new Map();
    let eligible = 0,
      known = 0;
    for (const row of rows) {
      if (b.population === "base" && row.baseGameId) continue;
      eligible++;
      const recipe = Object.hasOwn(rules, b.key) ? rules[b.key] : undefined;
      const values = recipe ? recipe[2](row) : b.split ? split(row[b.key]) : [row[b.key]];
      const unique = new Set(
        values
          .map((v) =>
            String(v ?? "")
              .normalize("NFKC")
              .trim()
              .replace(/\s+/g, " ")
              .toLowerCase(),
          )
          .filter(Boolean),
      );
      if (unique.size) known++;
      for (const key of unique) counts.set(key, (counts.get(key) || 0) + 1);
    }
    const all = [...counts].sort(([a, x], [b, y]) => y - x || (a < b ? -1 : a > b ? 1 : 0));
    return {
      ...b,
      eligible,
      known,
      missing: eligible - known,
      distinct: counts.size,
      leaders: all
        .filter(([, count]) => count > 1 && count === all[0][1])
        .slice(0, 12)
        .map(([k]) => k),
      entries: all.slice(0, 30).map(([value, count]) => ({ value, count })),
      truncated: all.length > 30,
    };
  });
  const metrics = schema.measures.map((m) => {
    const values = rows
      .map((r) => r[m.key])
      .filter(Number.isFinite)
      .sort((a, b) => a - b);
    const sum = values.reduce((a, b) => a + b, 0);
    return {
      ...m,
      known: values.length,
      missing: rows.length - values.length,
      average: values.length ? rounded(sum / values.length) : null,
      ...(m.additive && { sum: values.length ? rounded(sum) : null }),
    };
  });
  const profiles = schema.profiles.map((p, index) => {
    const vectors = rows
      .map((r) =>
        d.has("tastingVector") && index === 0 ? scores(r) : p.keys.map((k) => r[k]),
      )
      .filter((v) => v?.every(Number.isFinite));
    return {
      ...p,
      known: vectors.length,
      missing: rows.length - vectors.length,
      averages: vectors.length
        ? p.keys.map((_, n) =>
            rounded(vectors.reduce((sum, v) => sum + v[n], 0) / vectors.length),
          )
        : null,
    };
  });
  const summary = {
    question: schema.question,
    items: rows.length,
    distributions,
    metrics,
    profiles,
  };
  if (d.has("tableFit")) {
    const bases = rows.filter((r) => !r.baseGameId);
    summary.tables = {
      baseGames: bases.length,
      expansions: rows.length - bases.length,
      fourPlayers: bases.filter((r) => r.minPlayers <= 4 && r.maxPlayers >= 4).length,
      withinHour: bases.filter((r) => r.maxMinutes > 0 && r.maxMinutes <= 60).length,
    };
  }
  if (d.has("pace")) {
    const timed = rows.filter((r) => r.distanceKm > 0 && r.movingSeconds > 0);
    summary.paceSecondsPerKm = timed.length
      ? Math.round(
          timed.reduce((n, r) => n + r.movingSeconds, 0) /
            timed.reduce((n, r) => n + r.distanceKm, 0),
        )
      : null;
  }
  return summary;
}
