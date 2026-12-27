import { gameFits, playTime, levels, styles } from "./game-model.js";

const options = (title, values, format = (v) => v) =>
  Object.fromEntries([["", title], ...values.map((v) => [v, format(v)])]);
const people = (i) =>
  i.minPlayers && i.maxPlayers
    ? (i.minPlayers === i.maxPlayers ? i.minPlayers : i.minPlayers + "–" + i.maxPlayers) +
      " players"
    : "";
const parts = (values) => values.filter(Boolean).join(" · ");
const duration = (i) => i.maxMinutes || i.minutes || Infinity;
function box(i, esc, detail = false) {
  if (!i.hasArt) return '<div class="boxFallback">' + esc(i.title) + "</div>";
  return `<div class="boxArt" data-ply-artwork data-image-fit="contain" data-ratio="1" ${detail ? 'data-zoom-label="Zoom"' : ""} data-fallback="${esc(i.title)}"><img src="./api/art/${encodeURIComponent(i.id)}" alt="${esc(i.title)} box cover" ${detail ? "" : 'loading="lazy"'}></div>`;
}
function card(i, { esc, icon }) {
  const timing = parts([people(i), playTime(i)]);
  const style = parts([i.playStyle, i.complexity]);
  const note = parts([i.baseGameId && "Expansion", i.status !== "Owned" && i.status]);
  return `<article class="gameCard">
  ${box(i, esc)}
  <div class="gameCaption">
    ${note ? '<span class="ply-caption gameKind">' + esc(note) + "</span>" : ""}
    <strong>${esc(i.title)}</strong>
    <span class="gameTiming">${esc(timing || i.publisher || i.status)}</span>
    <span class="ply-caption">${esc(style)}</span>
    ${i.vibe ? '<span class="gameVibe">' + esc(i.vibe) + "</span>" : ""}
  </div>
  <button type="button" class="ply-artwork-open record" data-action="detail" data-id="${esc(i.id)}" aria-label="${esc(parts([i.title, timing, style, i.vibe]))}"></button>
  <div class="ply-artwork-actions"><button data-ply-overlay class="heart" data-action="heart" data-id="${esc(i.id)}" aria-pressed="${!!i.favourite}" aria-label="Favourite ${esc(i.title)}">${icon("Heart", 16)}</button></div>
 </article>`;
}
function heading(i, { esc, photoInput }) {
  const kicker = parts([
    i.archived ? "Archived" : i.status !== "Owned" && i.status,
    i.baseGameId && "Expansion",
    i.playStyle,
    i.complexity,
    i.rating && "★ " + i.rating,
  ]);
  const pieces = parts([people(i), playTime(i), i.minAge && i.minAge + "+"]);
  return `<section class="gameHero">
 <div class="gameCover">${box(i, esc, true)}${photoInput}</div>
 <div class="gameName">
 ${kicker ? '<div class="ply-caption">' + esc(kicker) + "</div>" : ""}
 <h1 tabindex="-1">${esc(i.title)}</h1>
 ${pieces ? '<div class="gameFacts">' + esc(pieces) + "</div>" : ""}</div>
 <div class="gamePitch">
 ${i.vibe ? "<strong>" + esc(i.vibe) + "</strong>" : ""}
 ${i.pitch ? "<p>" + esc(i.pitch) + "</p>" : ""}
 ${i.bestAt ? '<span class="ply-caption">Suggested group · ' + esc(i.bestAt) + " players</span>" : ""}</div></section>`;
}
function body(i, { esc, icon }) {
  const note = (label, value) =>
    value ? `<div class="gameNote"><h3>${esc(label)}</h3><p>${esc(value)}</p></div>` : "";
  const steps = [
    ["Set up", i.setup],
    ["On your turn", i.turn],
    ["How to win", i.win],
  ].filter(([, v]) => v);
  const link = (label, url) =>
    /^https:\/\//i.test(url || "")
      ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label} ${icon("ArrowUpRight", 13)}</a>`
      : "";
  const refs =
    link("Game reference", i.sourceUrl) +
    link("Learn more", i.rulesUrl) +
    link("Cover source", i.photoCredit);
  const credits = parts([i.edition, i.year, i.publisher]);
  const guide = steps.length
    ? `<section><h2>${i.baseGameId ? "What changes" : "Quick start"}</h2>
  <ol>${steps.map(([k, v]) => "<li>" + note(k, v) + "</li>").join("")}</ol>
  ${note("First play tip", i.firstPlay)}</section>`
    : "";
  const advice =
    note("Good fit for", i.bestFor) +
    note("Worth knowing", i.watchFor) +
    note("How it plays", i.mechanics) +
    note("Edition", i.editionNote) +
    note("Your notes", i.notes);
  return `${guide || advice ? '<div class="gameGuide tail">' + (advice ? "<section><h2>At the table</h2>" + advice + "</section>" : "") + guide + "</div>" : ""}
 ${credits || refs || i.designer ? `<footer class="gameSources tail"><div>${esc(credits)}${i.designer ? "<p>Design by " + esc(i.designer) + "</p>" : ""}</div><div>${refs}</div></footer>` : ""}`;
}
export const games = {
  card,
  heading,
  body,
  shelfClass: "gameShelf",
  facets: [
    [
      "players",
      "Players",
      options("Any number", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], (n) =>
        n === 1 ? "Solo" : n + " players",
      ),
    ],
    [
      "maxMinutes",
      "Time available",
      options(
        "Any length",
        [15, 20, 30, 45, 60, 90, 120, 180],
        (n) => "Up to " + n + " min",
      ),
    ],
    ["playStyle", "Play style", options("Any style", styles)],
    ["complexity", "Complexity", options("Any level", levels)],
    [
      "youngestAge",
      "Youngest player",
      options(
        "Any age",
        [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18],
        (n) => "Age " + n,
      ),
    ],
  ],
  modes: {
    refinedLabel: "Playable games",
    label: "Include",
    options: ["Games and expansions", "Base games", "Expansions"],
  },
  include: (i, m, f) => gameFits(i, { ...f, kind: ["", "base", "expansion"][m] }),
  sorts: {
    Shortest: (a, b) => duration(a) - duration(b),
    Lightest: (a, b) =>
      (levels.indexOf(a.complexity) + 1 || 4) - (levels.indexOf(b.complexity) + 1 || 4),
  },
};
