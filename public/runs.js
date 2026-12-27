import { clock, pace, distance } from "./running.js";
import { today } from "./model.js";

const dateFormat = new Intl.DateTimeFormat("en-CA", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const date = (r) => dateFormat.format(new Date(r.runDate + "T00:00:00Z"));
const splits = (r) =>
  (r.strava?.splits_metric || []).filter(
    (s) => s.distance > 0 && s.moving_time > 0,
  );
const splitPace = (s) => (1000 * s.moving_time) / s.distance;
const measures = (r) =>
  [
    clock(r.movingSeconds),
    r.elevationM != null && "+" + r.elevationM + " m",
    r.avgHeartRate && Math.round(r.avgHeartRate) + " bpm",
  ]
    .filter(Boolean)
    .join(" · ");

export const runs = {
  shelfClass: "runShelf",
  recent: (r) => r.runDate + (r.strava?.start_date_local?.slice(10) || ""),
  headingMetric: false,
  context: (r) =>
    [date(r), r.strava?.start_date_local?.slice(11, 16)]
      .filter(Boolean)
      .join(" · "),
  sorts: {
    Longest: (a, b) => b.distanceKm - a.distanceKm,
    "Fastest pace": (a, b) => pace(a) - pace(b),
  },
  modes: {
    label: "Show",
    options: ["All runs", "This year", "With heart rate", "With splits"],
  },
  include: (r, m) =>
    !m ||
    (m === 1
      ? r.runDate.slice(0, 4) === today().slice(0, 4)
      : m === 2
        ? !!r.avgHeartRate
        : splits(r).length > 0),
  summaryRow(rows) {
    if (rows.length < 2) return "";
    const km = rows.reduce((n, r) => n + r.distanceKm, 0);
    const time = rows.reduce((n, r) => n + r.movingSeconds, 0);
    return `<div class="runTotals" aria-label="Filtered totals">
      <span><b>${distance(km)}</b> total</span>
      <span><b>${clock(time / km)}/km</b> avg pace</span>
      <span><b>${clock(time)}</b> moving</span></div>`;
  },
  card(r, { esc, icon }) {
    return `<article class="runRow">
      <button class="record" data-action="detail" data-id="${esc(r.id)}">
        <span class="runIdentity"><time datetime="${r.runDate}">${date(r)}</time><strong>${esc(r.title)}</strong></span>
        <span class="runPerformance"><b>${distance(r.distanceKm)}</b><span>${clock(pace(r))}/km</span></span>
        <span class="runEffort">${measures(r)}</span>
      </button>
      <button class="heart" data-action="heart" data-id="${esc(r.id)}" aria-label="Favourite ${esc(r.title)}" aria-pressed="${!!r.favourite}">${icon("Heart", 17)}</button></article>`;
  },
  body(r, { esc, info, icon }) {
    const src = r.strava || {};
    const data = splits(r);
    const stats = {
      length: distance(r.distanceKm),
      pace: clock(pace(r)) + "/km",
      moving: clock(r.movingSeconds),
      elapsed: clock(r.elapsedSeconds),
      climb: r.elevationM != null ? r.elevationM + " m" : "",
      pulse: r.avgHeartRate && r.avgHeartRate + " bpm",
      peak: r.maxHeartRate && r.maxHeartRate + " bpm",
      calories: src.calories != null ? src.calories + " kcal" : "",
      effort: src.suffer_score,
      shoes: r.shoes,
      notes: r.notes,
      description: src.description,
    };
    const fields = [
      ["length", "Distance"],
      ["pace", "Moving pace"],
      ["moving", "Moving time"],
      ["elapsed", "Elapsed time"],
      ["climb", "Elevation gain"],
      ["pulse", "Average heart rate"],
      ["peak", "Peak heart rate"],
      ["calories", "Energy"],
      ["effort", "Relative effort"],
      ["shoes", "Shoes"],
      ["description", "Strava description"],
      ["notes", "Notes"],
    ];
    return `<div class="runDetail"><section>
      ${info(stats, fields)}
      ${r.stravaId ? `<a class="ply-btn" href="https://www.strava.com/activities/${esc(r.stravaId)}" target="_blank" rel="noopener noreferrer">View on Strava ${icon("ArrowUpRight", 16)}</a>` : ""}
      </section>
      ${
        data.length
          ? `<section class="runSplits"><h2>Kilometre splits</h2>
        <div class="ply-chart" role="group" aria-label="Moving pace per kilometre"></div>
        <table class="ply-table" aria-label="Split details"><thead><tr><th>Km</th><th>Pace</th><th>Time</th><th>Elev.</th></tr></thead>
        <tbody>${data.map((s, n) => `<tr><td>${n + 1}${s.distance < 990 ? " (" + Math.round(s.distance) + " m)" : ""}</td><td>${clock(splitPace(s))}/km</td><td>${clock(s.moving_time)}</td><td>${s.elevation_difference != null ? (s.elevation_difference > 0 ? "+" : "") + s.elevation_difference + " m" : "—"}</td></tr>`).join("")}</tbody></table>
      </section>`
          : ""
      }
      </div>`;
  },
  mountDetail(r, { results }) {
    const chart = results.querySelector(".runSplits .ply-chart");
    if (chart)
      Ply.bars(
        chart,
        splits(r).map((s, n) => ({
          label: String(n + 1),
          value: splitPace(s),
        })),
        (n) => clock(n) + "/km",
      );
  },
};
