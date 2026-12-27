import { dimensions, overview } from "./overview.js";
export function showOverview(collection, d, items, history, open, esc) {
  const sources = {
    items: d.label,
    ...(d.event && { activity: d.event + " history" }),
    ...(d.stock && { bags: d.stock.name + "s" }),
  };
  const option = ([key, label]) =>
    '<option value="' + esc(key) + '">' + esc(label) + "</option>";
  const select = (id, label) =>
    '<label class="ply-field">' +
    label +
    '<select id="' +
    id +
    '" class="ply-input"></select></label>';
  open(
    d.label + " overview",
    '<div class="overview">' +
      (Object.keys(sources).length > 1
        ? select("population", "Summarize")
        : '<input type="hidden" id="population" value="items">') +
      '<div class="fields">' +
      select("grouping", "Group by") +
      select("measure", "Measure") +
      "</div>" +
      '<div id="statistics" aria-live="polite"></div></div>',
  );
  const source = document.querySelector("#population"),
    group = document.querySelector("#grouping"),
    measure = document.querySelector("#measure"),
    output = document.querySelector("#statistics");
  if (source.tagName === "SELECT")
    source.innerHTML = Object.entries(sources).map(option).join("");
  function configure() {
    const dims = dimensions(collection, d, source.value);
    group.innerHTML = [...dims.groups].map(option).join("");
    measure.innerHTML = [...dims.measures].map(option).join("");
    group.value = dims.groupBy;
    measure.value = dims.measure;
    draw();
  }
  const format = (n) =>
    n == null
      ? "—"
      : n.toLocaleString(undefined, {
          maximumFractionDigits: /Minutes$/.test(measure.value) ? 0 : 2,
        });
  function draw(offset = 0) {
    const report = overview(d, items, history, {
      collection,
      groupBy: group.value,
      source: source.value,
      measure: measure.value,
      limit: 12,
      offset,
    });
    const { total, selection } = report;
    const notes = [
      total.missing > 0 && total.known + " of " + total.count + " with a recorded value",
      selection.favourites > 0 &&
        selection.favourites +
          (selection.favourites === 1 ? " favourite item" : " favourite items"),
    ].filter(Boolean);
    const values = [
      ["Count", total.count],
      ...(total.known ? [["Average", total.mean]] : []),
      ...(total.known && report.additive ? [["Sum", total.sum]] : []),
    ];
    output.innerHTML =
      '<div class="overviewValues">' +
      values
        .map(
          ([l, n]) =>
            "<div><small>" + l + "</small><strong>" + format(n) + "</strong></div>",
        )
        .join("") +
      "</div>" +
      (notes.length ? "<p>" + notes.join(" · ") + "</p>" : "") +
      '<div class="domainMeters"></div>' +
      (report.note ? "<p>" + esc(report.note) + "</p>" : "");
    for (const r of report.groups) {
      const label =
        r.value == null
          ? "Unknown"
          : typeof r.value === "boolean"
            ? r.value
              ? "Favourite"
              : "Other"
            : report.groupBy === "gameKind"
              ? r.value === "base"
                ? "Base games"
                : "Expansions"
              : String(r.value);
      const el = Ply.Meter({ label, value: r.count, max: total.count, precision: 0 });
      const block = document.createElement("div");
      block.append(el);
      if (r.known) {
        const caption = document.createElement("small");
        caption.textContent =
          "Average " +
          format(r.mean) +
          (report.additive ? " · Sum " + format(r.sum) : "") +
          (r.missing ? " · " + r.missing + " unknown" : "");
        block.append(caption);
      }
      output.querySelector(".domainMeters").append(block);
    }
    for (const [label, pos] of [
      ["Previous", offset - 12],
      ["More", report.nextOffset],
    ])
      if (pos != null && pos >= 0) {
        const b = document.createElement("button");
        b.className = "ply-btn";
        b.textContent = label;
        b.onclick = () => draw(pos);
        output.append(b);
      }
  }
  source.onchange = configure;
  measure.onchange = group.onchange = () => draw();
  configure();
}
