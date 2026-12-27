import { summarize } from "./collective.js";
import { showOverview } from "./overview-view.js";
import { clock } from "./running.js";

const format = (n) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });
const human = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function plot(p, esc) {
  if (!p.averages) return "";
  const chart = Ply.ProfileChart({
    label: p.title,
    labels: p.labels,
    values: p.averages,
    max: p.max,
    color: "var(--ply-accent)",
  }).outerHTML;
  return (
    '<section class="collectivePlot"><h2>' +
    esc(p.title) +
    "</h2><p>Average of " +
    p.known +
    " complete profiles · scale 0–" +
    p.max +
    "</p>" +
    chart +
    "</section>"
  );
}
function distribution(b, esc) {
  const title = esc(b.label);
  if (!b.known) return "";
  const lines = b.entries.map(
    ({ value, count }) =>
      Ply.Meter({ label: human(value), value: count, max: b.eligible, precision: 0 })
        .outerHTML,
  );
  const caption =
    b.known + " of " + b.eligible + (b.population === "base" ? " base games" : " recorded");
  return (
    '<section class="dimension"><h2>' +
    title +
    "</h2><p>" +
    caption +
    '</p><div class="domainMeters">' +
    lines.slice(0, 5).join("") +
    (lines.length > 5
      ? "<details><summary>Show " +
        (lines.length - 5) +
        ' more</summary><div class="domainMeters">' +
        lines.slice(5).join("") +
        "</div></details>"
      : "") +
    "</div>" +
    (b.truncated ? "<small>Top 30 of " + b.distinct + "</small>" : "") +
    "</section>"
  );
}
export function renderOverview(root, id, d, items, history, esc, icon, limited) {
  const options = [
    ["all", limited ? "Current results" : "All active"],
    ...d.states.map((s, i) => ["s" + i, s]),
    ["fav", "Favourites"],
    ["rated", "Rated 4+"],
  ];
  root.innerHTML =
    '<div class="entryPage collective"><div class="pageBar"><button data-action="return">' +
    icon("ArrowLeft", 17) +
    esc(d.label) +
    "</button></div>" +
    '<div class="profileHeading"><h1 tabindex="-1">' +
    esc(d.label) +
    ' overview</h1><select class="ply-input" aria-label="Include records" id="profileScope">' +
    options.map(([k, v]) => '<option value="' + k + '">' + esc(v) + "</option>").join("") +
    "</select></div>" +
    '<div id="collectiveStats"></div><details id="drill"><summary>Explore the numbers</summary><div id="drillBody"></div></details></div>';
  const scope = root.querySelector("#profileScope");
  function render() {
    const sel = scope.value;
    const rows = items.filter(
      (i) =>
        sel === "all" ||
        (sel === "fav"
          ? i.favourite
          : sel === "rated"
            ? i.rating >= 4
            : i.status === d.states[Number(sel.slice(1))]),
    );
    const data = summarize(id, d, rows);
    const metrics = data.metrics
      .filter((m) => m.known)
      .map((m) => {
        const total = m.additive && m.display !== "average";
        const n = total ? m.sum : m.average;
        if (m.key === d.key("movingSeconds") && d.has("pace") && total)
          return (
            "<div><dt>Moving time</dt><dd>" +
            clock(n) +
            "</dd><small>Total · h:mm:ss</small></div>"
          );
        const label = m.label.replace(/ \(0–5\)$/, "");
        return (
          "<div><dt>" +
          esc(label) +
          "</dt><dd>" +
          format(m.key === "maxMinutes" ? Math.round(n) : n) +
          "</dd><small>" +
          (total ? "Total" : "Average") +
          " · " +
          m.known +
          " recorded</small></div>"
        );
      });
    if (data.tables) {
      const { baseGames, fourPlayers, withinHour } = data.tables;
      metrics.unshift(
        "<div><dt>Plays with four</dt><dd>" +
          fourPlayers +
          "</dd><small>Of " +
          baseGames +
          " base games</small></div>",
        "<div><dt>Within an hour</dt><dd>" +
          withinHour +
          "</dd><small>Of " +
          baseGames +
          " base games</small></div>",
      );
    }
    if (data.paceSecondsPerKm)
      metrics.push(
        "<div><dt>Moving pace</dt><dd>" +
          clock(data.paceSecondsPerKm) +
          "</dd><small>Time / total km</small></div>",
      );
    const unknown = [...data.distributions, ...data.metrics]
      .filter((b) => !b.known)
      .map((b) => b.label);
    const photos = data.profiles.filter((p) => !p.known).map((p) => p.title);
    const coverage = [...unknown, ...photos];
    const unit = rows.length === 1 ? d.unit : d.plural || d.unit + "s";
    root.querySelector("#collectiveStats").innerHTML = rows.length
      ? '<dl class="profileMetrics"><div><dt>' +
        esc(human(unit)) +
        "</dt><dd>" +
        format(rows.length) +
        "</dd><small>" +
        esc(scope.selectedOptions[0].textContent) +
        "</small></div>" +
        metrics.join("") +
        "</dl>" +
        data.profiles.map((p) => plot(p, esc)).join("") +
        '<div class="distributions">' +
        data.distributions.map((b) => distribution(b, esc)).join("") +
        "</div>" +
        '<details class="basis"><summary>How this is counted</summary><p>Each matching record contributes at most once per category. Categories can overlap. Unknown values are excluded from averages.</p>' +
        data.distributions
          .map((b) => "<p><b>" + esc(b.label) + "</b> · " + esc(b.rule) + "</p>")
          .join("") +
        (coverage.length
          ? "<p>No recorded values or complete profiles for " +
            esc(coverage.join(", ")) +
            "</p>"
          : "") +
        "</details>"
      : '<p class="lead">' +
        (items.length
          ? "No matching records yet. Choose a different selection to compare."
          : "Add your first " + esc(d.unit) + " to see this profile.") +
        '</p><div class="distributions">' +
        data.profiles
          .map(
            (p) =>
              '<section class="dimension"><h2>' +
              esc(p.title) +
              "</h2><p>" +
              esc(p.labels.join(" · ")) +
              "</p></section>",
          )
          .join("") +
        '<section class="dimension"><h2>Compare by</h2><p>' +
        esc(data.distributions.map((b) => b.label).join(" · ")) +
        "</p></section></div>";
    root.querySelector("#drill").hidden = !rows.length;
    showOverview(
      id,
      d,
      rows,
      history,
      (_, html) => (root.querySelector("#drillBody").innerHTML = html),
      esc,
    );
  }
  scope.onchange = render;
  render();
}
