// The printed guide defines the deck vocabulary. Ply owns artwork, scores and filters.
import { mountDetail, deckViews } from "./cards.js";
const identities = {
  W: "White",
  U: "Blue",
  B: "Black",
  R: "Red",
  G: "Green",
  C: "Colourless",
};
function colours(i, esc) {
  const code = (i.colours || "").toUpperCase().replace(/[\s/,-]/g, "");
  if (!/^[WUBRGC]+$/.test(code)) return esc(i.colours);
  return (
    '<span class="mana">' +
    [...new Set(code)]
      .map(
        (k) =>
          '<span class="ply-badge" data-colour="' +
          k +
          '" title="' +
          identities[k] +
          '" aria-label="' +
          identities[k] +
          '">' +
          k +
          "</span>",
      )
      .join("") +
    "</span>"
  );
}
function metrics(i) {
  return (
    '<div class="deckMeters">' +
    ["complexity", "speed"]
      .map((key) => {
        const label = key === "speed" ? "Speed" : "Complexity";
        return i[key]
          ? Ply.Meter({ label, value: i[key], max: 5 }).outerHTML
          : '<span class="ply-caption">' + label + " · Unrated</span>";
      })
      .join("") +
    "</div>"
  );
}
function image(i, esc) {
  return i.hasArt
    ? `<div data-ply-artwork data-ratio="1.62" data-fallback="${esc(i.title)}"><img loading="lazy" src="./api/art/${encodeURIComponent(i.id)}" alt="${esc(i.commander || i.title)}"></div>`
    : '<div class="deckFallback">' + esc(i.commander || i.title) + "</div>";
}
function card(i, { esc, icon }) {
  return `<article class="deckCard">
 ${image(i, esc)}
 <div class="deckCaption">
 <div class="deckLine"><span class="ply-overline">${esc(i.strategy || i.status)}</span>${colours(i, esc)}</div>
 <strong>${esc(i.title)}</strong>
 <span class="ply-caption">${esc(i.commander)}${i.partner ? " + " + esc(i.partner) : ""}</span>
 ${metrics(i)}</div>
 <button type="button" class="ply-artwork-open record" aria-label="Open ${esc(i.title)}" data-action="detail" data-id="${esc(i.id)}"></button>
 <div class="ply-artwork-actions"><button data-ply-overlay class="heart" data-action="heart" data-id="${esc(i.id)}" aria-pressed="${!!i.favourite}" aria-label="Favourite ${esc(i.title)}">${icon("Heart", 16)}</button></div>
 </article>`;
}
function body(i, { esc, logs, photoInput, icon }) {
  const fields = [
    ["plan", "Plan", "What it does"],
    ["meta", "Meta", "How to pilot"],
    ["combo", "Combo", "Engine to assemble"],
    ["watch", "Watch", "Common failure point"],
  ];
  const guide = fields
    .filter(([key]) => i[key])
    .map(
      ([key, label, caption]) =>
        `<section class="lesson"><div><h3>${label}</h3><small class="ply-caption">${caption}</small></div><p>${esc(i[key].replaceAll("->", "→"))}</p></section>`,
    )
    .join("");
  const link = /^https?:\/\//i.test(i.reference || "")
    ? '<a class="ply-btn" href="' +
      esc(i.reference) +
      '" target="_blank" rel="noopener noreferrer">Deck reference ↗</a>'
    : "";
  const artCredit = i.artist ? "Art by " + esc(i.artist) : "";
  const wins = logs.filter((l) => l.result === "Win").length;
  return (
    deckViews(i, esc, icon) +
    `<div class="deckPage" id="gameGuide">
 <section class="deckPanel">${image(i, esc)}${photoInput}
 ${/^https?:\/\//i.test(i.photoCredit || "") ? '<a class="photoCredit" href="' + esc(i.photoCredit) + '" target="_blank" rel="noopener noreferrer">' + (artCredit || "Artwork") + " ↗</a>" : artCredit}
 <div class="deckLine"><span class="ply-overline">Colour identity</span>${colours(i, esc) || "—"}</div>
 ${metrics(i)}
 ${i.bracket ? "<p>Bracket " + esc(i.bracket) + "</p>" : ""}
 ${i.commanderNote ? '<p class="ply-caption">' + esc(i.commanderNote) + "</p>" : ""}
 ${logs.length ? "<p>" + logs.length + " games · " + wins + " wins</p>" : ""}
 ${link}
 </section>
 <section class="deckNotes">
 <h2>Game night guide</h2>
 ${i.guideSource ? '<p class="ply-caption">' + esc(i.guideSource) + "</p>" : ""}
 ${guide || "<p>Add your game plan, sequencing, combos and pitfalls in Edit.</p>"}
 ${i.notes ? "<h3>Notes</h3><p>" + esc(i.notes) + "</p>" : ""}

 </section></div>`
  );
}
function include(i, mode) {
  return [
    true,
    i.complexity >= 1 && i.complexity <= 2,
    i.speed >= 4,
    !i.speed || !i.complexity,
  ][mode];
}
export const commander = {
  mountDetail,
  card,
  body,
  modes: {
    label: "Play style",
    options: ["All play styles", "Easy to pilot", "Fast", "Unrated"],
  },
  include,
  shelfClass: "deckShelf",
  context: (i) => [i.commander, i.partner].filter(Boolean).join(" + "),
  summary: (i) => i.strategy,
};
