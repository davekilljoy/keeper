// Whisky has its own shelf and detail presentation. Keep storage and navigation in Keeper.
import { axes, scores, whiskyFacets, whiskyFits } from "./whisky-model.js";
export { axes, scores };
function chart(values, mini = false) {
  if (!values) return "";
  return Ply.RadarChart({
    label: "Flavour profile out of four",
    values,
    labels: axes,
    max: 4,
    compact: mini,
    color: "var(--ply-accent)",
    className: mini ? "flavour mini" : "flavour",
  }).outerHTML;
}
function bars(values) {
  return (
    '<div class="intensities">' +
    axes
      .map(
        (label, n) =>
          Ply.Meter({
            label,
            value: values[n],
            max: 4,
            precision: Number.isInteger(values[n]) ? 0 : 1,
          }).outerHTML,
      )
      .join("") +
    "</div>"
  );
}
function bottle(i, esc) {
  const initials = esc(
    i.title
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((x) => x[0])
      .join("")
      .toUpperCase(),
  );
  return `<div class="art scotch">
 <svg class="bottleDrawing" role="img" aria-label="Illustrated bottle" viewBox="0 0 136 290">
 <path d="M51 12h34v70c0 19 37 16 37 47v139q0 12-12 12H26q-12 0-12-12V129c0-31 37-28 37-47Z" fill="#9a521c" stroke="#623619" stroke-width="3"/>
 <path d="M52 69v12c0 20-36 20-36 48h104c0-28-36-28-36-48V69Z" fill="#da902e"/>
 <rect x="48" y="5" width="40" height="48" rx="4" fill="#203d38"/><path d="M49 34h38M49 40h38" stroke="#d3a050" stroke-width="2"/>
 <path d="M18 147h100v94H18Z" fill="#faf3dc"/><path d="M36 159h64v69H36Z" fill="none" stroke="#b9834d"/>
 <text x="68" y="200" text-anchor="middle" fill="#263930" font-size="24">${initials}</text>
 <path d="M26 138v-12q0-10 13-17M26 246v20" fill="none" stroke="#fff" opacity=".5" stroke-width="5"/></svg>
 ${i.hasArt ? '<img class="poster" src="./api/art/' + encodeURIComponent(i.id) + '" alt="' + esc(i.title) + '" loading="lazy">' : ""}</div>`;
}
function average(samples) {
  if (!samples.length) return null;
  return axes.map(
    (_, n) => +(samples.reduce((s, v) => s + v[n], 0) / samples.length).toFixed(1),
  );
}
function samplesFor(rows, filtered) {
  return rows
    .filter((i) => !i.archived && (filtered || i.status === "Owned"))
    .map(scores)
    .filter(Boolean);
}
export function meanProfile(rows) {
  return average(samplesFor(rows, false));
}
function updateProfile({ items, filtered, $ }) {
  const samples = samplesFor(items, filtered);
  const values = average(samples);
  const toggle = $(".houseToggle"),
    panel = $("#house");
  toggle.hidden = !values;
  if (!values) {
    panel.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    return;
  }
  const top = axes
    .map((a, n) => [a, values[n]])
    .slice(1)
    .filter((t) => t[1])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map((t) => t[0])
    .join(" · ");
  const label = filtered ? "Filtered profile" : "Shelf profile";
  toggle.setAttribute("aria-label", label);
  toggle.innerHTML =
    chart(values, true) +
    "<span><b>" +
    label +
    "</b><small>" +
    top +
    '</small></span><span class="chev">⌄</span>';
  const count =
    samples.length +
    " " +
    (filtered ? "matching" : "owned") +
    (samples.length === 1 ? " bottle" : " bottles");
  panel.innerHTML =
    chart(values) +
    "<div><h2>" +
    label +
    "</h2><p>Average intensity across " +
    count +
    " with tasting profiles.</p>" +
    bars(values) +
    "</div>";
}
function card(i, { art, esc, icon }) {
  const v = scores(i);
  const origin = i.region && i.region.toLowerCase() !== "world" ? i.region : i.country;
  const leading = i.predominantFlavours?.join(" · ");
  return `<article class="whiskyCard"><button type="button" class="record" data-action="detail" data-id="${esc(i.id)}">${art(i)}
 <span class="caption"><small>${esc([origin, i.whiskyType].filter(Boolean).join(" · ") || "Whisky")}</small><strong>${esc(i.title)}</strong>${leading ? '<span class="leading">' + esc(leading) + "</span>" : ""}<span class="sub">${esc(i.status)}${i.rating != null ? " · ★ " + esc(i.rating) : ""}</span></span>${chart(v, true)}</button>
 <button class="heart" data-ply-overlay data-action="heart" data-id="${esc(i.id)}" aria-label="Favourite ${esc(i.title)}" aria-pressed="${!!i.favourite}">${icon("Heart", 17)}</button></article>`;
}
function body(i, { esc, art, info, d, photoInput }) {
  const photoCredit = /^https?:\/\//i.test(i.photoCredit || "")
    ? `<a class="photoCredit" href="${esc(i.photoCredit)}" target="_blank" rel="noopener noreferrer">Photo · ${esc(new URL(i.photoCredit).hostname.replace(/^www\./, ""))} ↗</a>`
    : "";
  const v = scores(i);
  const link = /^https?:\/\//i.test(i.reference || "")
    ? `<a href="${esc(i.reference)}" target="_blank" rel="noopener noreferrer">Tasting source ↗</a>`
    : esc(i.reference);
  const notes = ["nose", "palate", "finish"]
    .filter((k) => i[k])
    .map((k) => `<div class="tasting"><h3>${k}</h3><p>${esc(i[k])}</p></div>`)
    .join("");
  const pairing = (i.pairings || "")
    .split("\n")
    .filter(Boolean)
    .map((s) => {
      const [food, ...text] = s.split(" — ");
      return (
        "<div><strong>" + esc(food) + "</strong><p>" + esc(text.join(" — ")) + "</p></div>"
      );
    })
    .join("");
  const facts = d.fields.filter(([k]) =>
    [
      "whiskyType",
      "country",
      "distillery",
      "age",
      "abv",
      "cask",
      "peat",
      "finishedAt",
    ].includes(k),
  );
  return `<div class="whiskySpread">
 <div class="plate">${art(i)}${photoInput || photoCredit}</div>
 <section class="readNotes"><h2>Tasting notes</h2>${notes || "<p>No tasting notes yet.</p>"}
 ${link ? '<div class="credit">' + link + (i.confidence ? " · " + esc(i.confidence) : "") + "</div>" : ""}
 ${facts.some(([k]) => i[k] != null) ? info(i, facts) : ""}
 ${/^https?:\/\//i.test(i.bottleReference || "") ? '<div class="credit"><a href="' + esc(i.bottleReference) + '" target="_blank" rel="noopener noreferrer">Bottle reference ↗</a></div>' : ""}</section>
 <section class="radar"><h2>Flavour profile</h2>${i.predominantFlavours?.length ? '<p class="leading">Predominant · ' + esc(i.predominantFlavours.join(" · ")) + "</p>" : ""}${v ? Ply.ProfileChart({ label: "Flavour profile", values: v, labels: axes, max: 4, precision: 0, color: "var(--ply-accent)" }).outerHTML : "<p>" + esc(i.profile || "Set the 12 intensities in Edit to chart this whisky.") + "</p>"}</section>
 </div>${pairing ? '<section class="pairs"><h2>Food pairings</h2><div>' + pairing + "</div></section>" : ""}`;
}
export function scoreFields(i) {
  const vals = scores(i);
  if (i.profile && !vals) return null;
  return (
    '<details class="wide scoring"><summary>Flavour profile · 0–4</summary><p>Zero means absent and four means intense. Once you set a score, blank axes count as zero.</p><div>' +
    axes
      .map(
        (a, n) =>
          "<label>" +
          a +
          '<select class="ply-input" name="score' +
          n +
          '">' +
          ["", 0, 1, 2, 3, 4]
            .map(
              (x) =>
                "<option " +
                (x === vals?.[n] ? "selected" : "") +
                ' value="' +
                x +
                '">' +
                (x === "" ? "—" : x) +
                "</option>",
            )
            .join("") +
          "</select></label>",
      )
      .join("") +
    "</div></details>"
  );
}
export function readScores(data) {
  const values = axes.map((_, i) => data.get("score" + i));
  return values.some(Boolean)
    ? axes.map((a, n) => a + " " + (values[n] || 0)).join(" · ")
    : "";
}
const strongest = (key) => (a, b) =>
  (b.flavourScores?.[key] ?? -1) - (a.flavourScores?.[key] ?? -1);
export const whisky = {
  facets: whiskyFacets,
  facetCounts: true,
  searchSelection: true,
  include: (i, mode, f) => whiskyFits(i, f),
  sorts: {
    Smokiest: strongest("Smoky"),
    Sweetest: strongest("Sweet"),
    Fullest: strongest("Body"),
    Oldest: (a, b) => (b.age ?? -1) - (a.age ?? -1),
  },
  art: bottle,
  card,
  body,
  shelf: () =>
    '<button type="button" data-action="profile" aria-label="Shelf profile" aria-expanded="false" aria-controls="house" class="houseToggle" hidden></button>',
  house: () => '<section id="house" hidden></section>',
  updateProfile,
  summary: (i) => i.notes,
  context: (i) => (i.region === "world" ? i.country : i.region) || i.country || "Whisky",
};
