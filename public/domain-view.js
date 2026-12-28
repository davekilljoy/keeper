// Only Keeper-owned renderers run. Domain values are text, IDs or validated data.
export function presentationFor(d, get) {
  const { fields, experience: ui } = d.definition;
  const columns = Object.fromEntries(fields.map((f) => [f.key, f]));
  const value = (i, k) => (columns[k]?.target ? get(i[k])?.title : i[k]);
  const byline = (i) =>
    (ui.byline || [])
      .map((k) => value(i, k))
      .filter((x) => x != null && x !== "")
      .join(" · ");
  return {
    context: byline,
    byline,
    summary: (i) => ui.summary && value(i, ui.summary),
    thumbnailProfile(i) {
      const axis = ui.detail.find((b) => b.kind === "radar");
      if (!axis || !axis.fields.every((k) => Number.isFinite(i[k]))) return "";
      return Ply.RadarChart({
        label: axis.title,
        labels: axis.fields.map((k) => columns[k].label),
        values: axis.fields.map((k) => i[k]),
        compact: true,
        max: columns[axis.fields[0]].max,
        color: "var(--ply-accent)",
        className: "flavour mini",
      }).outerHTML;
    },
    searchSelection: true,
    facetCounts: true,
    facets: (rows) =>
      (ui.filters || []).map((k) => {
        const options = new Map([["", "Any"]]);
        for (const r of rows)
          if (r[k] != null) options.set("=" + r[k], String(value(r, k)));
        return [k, columns[k].label, Object.fromEntries(options)];
      }),
    include: (i, mode, facets) =>
      Object.entries(facets).every(([k, v]) => "=" + i[k] === v),
    sorts: Object.fromEntries(
      (ui.sorts || []).map((k) => [
        columns[k].label,
        (a, b) => {
          const x = value(a, k),
            y = value(b, k);
          if (x == null || y == null) return Number(x == null) - Number(y == null);
          return typeof x === "number"
            ? y - x
            : columns[k].kind === "date"
              ? y.localeCompare(x)
              : x.localeCompare(y);
        },
      ]),
    ),
    action: ui.pick && ((btn) => btn("pickDomain", ui.pick, "Dices", true)),
    updateTools({ found, detail, $ }) {
      const pick = $('[data-action="pickDomain"]');
      if (!pick) return;
      const pool = found.items.filter(
        (i) =>
          (!ui.pickStatus || i.status === ui.pickStatus) &&
          (!ui.rootsOnly || !i[d.hierarchy.parent]),
      );
      pick.disabled = !pool.length;
      pick.onclick = () => {
        if (pool.length) detail(pool[Math.floor(Math.random() * pool.length)]);
      };
    },
    body(i, { esc, art, photoInput, btn, addition = false }) {
      const seen = new Set([ui.summary, ...(addition ? ui.presented || [] : [])]);
      function line(k, prose) {
        const f = columns[k],
          v = i[k];
        const content = f.target
          ? btn("detail", value(i, k) || "Unavailable", "Link2", false, v)
          : f.kind === "url" && /^https:\/\//.test(v)
            ? '<a href="' +
              esc(v) +
              '" target="_blank" rel="noopener noreferrer">' +
              esc(v) +
              " ↗</a>"
            : esc(v);
        return (
          "<div" +
          (prose || String(v).length > 50 ? ' class="wide"' : "") +
          "><dt>" +
          esc(f.label) +
          "</dt><dd>" +
          content +
          "</dd></div>"
        );
      }
      function block({ kind, fields: keys, title }) {
        keys.forEach((k) => seen.add(k));
        const present = keys.filter((k) => i[k] != null);
        if (!present.length) return "";
        let body = "";
        if (kind === "meters" || kind === "radar") {
          if (kind === "radar")
            body = Ply.ProfileChart({
              label: title,
              labels: keys.map((k) => columns[k].label),
              values: keys.map((k) => i[k]),
              max: columns[keys[0]].max,
              color: "var(--ply-accent)",
            }).outerHTML;
          else
            body +=
              '<div class="domainMeters">' +
              present
                .map(
                  (k) =>
                    Ply.Meter({
                      label: columns[k].label,
                      value: i[k],
                      max: columns[k].max,
                      precision: Math.min(6, String(i[k]).split(".")[1]?.length || 0),
                    }).outerHTML,
                )
                .join("") +
              "</div>";
        } else if (kind === "prose" && keys.length === 1 && columns[keys[0]].kind === "area") {
          body = "<p>" + esc(i[keys[0]]) + "</p>";
        } else {
          body = "<dl>" + present.map((k) => line(k, kind === "prose")).join("") + "</dl>";
        }
        return (
          '<section class="domainBlock"><h2>' + esc(title) + "</h2>" + body + "</section>"
        );
      }
      const blocks = ui.detail.map(block);
      blocks.push(
        block({
          title: "Details",
          kind: "facts",
          fields: fields.map((f) => f.key).filter((k) => !seen.has(k)),
        }),
      );
      if (!addition && i.notes)
        blocks.push(
          '<section class="domainBlock"><h2>Notes</h2><p>' +
            esc(i.notes) +
            "</p></section>",
        );
      if (!blocks.some(Boolean) && (addition || !(ui.artwork || d.stock || d.lookup)))
        return "";
      const credit = i.hasArt && /^https:\/\//i.test(i.photoCredit || "")
        ? '<a class="source" target="_blank" rel="noopener noreferrer" href="' + esc(i.photoCredit) + '">Photo source ↗</a>'
        : "";
      return (
        '<div class="domainBody">' +
        ((ui.artwork || d.stock || d.lookup) && !addition
          ? '<div class="domainArt">' + art(i, true) + photoInput + credit + "</div>"
          : "") +
        '<div class="domainBlocks">' +
        blocks.join("") +
        "</div></div>"
      );
    },
  };
}
