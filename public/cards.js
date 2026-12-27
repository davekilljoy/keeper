function rules(text, esc) { return esc(text); }
let pending;
function catalog() {
  return (pending ??= fetch("./api/cards/index.json")
    .then((r) => {
      if (!r.ok) throw Error("Artwork catalogue unavailable");
      return r.json();
    })
    .catch(() => {
      pending = null;
      return {};
    }));
}
const norm = (name) => name.trim().replaceAll("’", "'").toLowerCase();
export function deckCards(i, index) {
  const pool = index[i.id] || [];
  const other = Object.values(index).flat();
  const groups = new Map();
  function add(name, count, role) {
    const key = norm(name);
    if (groups.has(key)) groups.get(key).count += count;
    else groups.set(key, { name, count, role });
  }
  if (i.commander) add(i.commander, 1, "Commander");
  if (i.partner) add(i.partner, 1, "Partner");
  for (const line of (i.decklist || "").split(/\r?\n/)) {
    const s = line.trim();
    if (!s || s.startsWith("//")) continue;
    const [, q, name] = s.match(/^(?:(\d+)x?\s+)?(.+)$/i);
    add(name, Number(q || 1), "");
  }
  const rows = [];
  for (const [key, entry] of groups) {
    let left = entry.count;
    const local = pool.filter((c) => norm(c.name) === key);
    const printings = local.length ? local : [other.find((c) => norm(c.name) === key)];
    for (const [k, c] of printings.entries()) {
      if (!left) break;
      const count = k === printings.length - 1 ? left : Math.min(left, c.count);
      const types = [
        "Creature",
        "Planeswalker",
        "Artifact",
        "Enchantment",
        "Instant",
        "Sorcery",
        "Land",
        "Battle",
        "Kindred",
      ].filter((t) => c?.type?.split(" — ")[0].split(" ").includes(t));
      if (entry.role) types.unshift(entry.role);
      if (!types.length) types.push("Other");
      rows.push({
        ...c,
        ...entry,
        count,
        types,
        group: types[0],
        key: c?.id || "entry-" + rows.length,
      });
      left -= count;
    }
  }
  return rows;
}
const sum = (rows) => rows.reduce((n, c) => n + c.count, 0);
const views = new Map();
export function deckViews(i, esc, icon) {
  const opts = ["Cards", "Game guide", "Text list"];
  const tab = views.get(i.id)?.tab ?? (i.decklist ? 0 : 1);
  return `<div class="cardRow" data-ply-filter-bar role="group" aria-label="Deck tools">
 <select class="ply-input deckView" aria-label="Deck view">${opts.map((label, n) => '<option value="' + n + '" ' + (tab === n ? "selected" : "") + ">" + label + "</option>").join("")}</select>
 <div class="cardTools"><input type="search" aria-label="Find a card" placeholder="Find a card…" class="ply-input"><label class="typePicker">${icon("SlidersHorizontal", 18)}<select aria-label="Card type" class="ply-input"><option value="">All types</option></select></label><output class="ply-caption"></output></div></div>
 <section id="facePanel" hidden>
 <div class="matchInfo" data-ply-active-filters></div>
 <div class="faceGrid" data-ply-shelf aria-label="Cards" role="region"></div>
 <p class="cardStatus ply-caption" role="status"></p></section>
 <section class="deckList" hidden><h2>Decklist</h2><pre>${esc(
   [i.commander, i.partner]
     .filter(Boolean)
     .map((n) => "1 " + n)
     .join("\n"),
 )}\n\n${esc(i.decklist || "")}</pre>
 ${!i.decklist ? "<p>Main deck not entered. Paste it in Edit, excluding the commander.</p>" : ""}</section>`;
}
function artwork(c, esc, zoom = false) {
  if (!c.id) return '<div class="missingFace">' + esc(c.name) + "</div>";
  return `<div data-ply-artwork data-ratio="488 / 680" data-image-fit="contain" data-fallback="${esc(c.name)}" ${zoom ? 'data-zoom-label="Zoom"' : ""}>
 <img width="488" height="680" loading="${zoom ? "eager" : "lazy"}" decoding="async" alt="${esc(c.name)}" src="./api/cards/${c.id}.jpg"></div>`;
}
function face(c, esc) {
  return `<div class="face">${artwork(c, esc)}<button class="ply-artwork-open" data-face="${c.key}" aria-label="View ${esc(c.name)}, ${c.count} ${c.count === 1 ? "copy" : "copies"}"></button>
 <div class="faceLabel"><span>${esc(c.name)}</span><small>${c.role || "×" + c.count}</small></div></div>`;
}
export function mountDetail(i, { results, icon, esc, scrollArea, navigate }) {
  const life = new AbortController();
  const root = results.querySelector(".entryPage");
  const route = location.hash.split("/");
  const requested = route[2] === "card" && route[3];
  const state = views.get(i.id) || { tab: i.decklist ? 0 : 1, q: "", type: "" };
  views.set(i.id, state);
  const tabs = root.querySelector(".deckView");
  const panels = ["#facePanel", "#gameGuide", ".deckList"].map((s) =>
    root.querySelector(s),
  );
  function switchTab() {
    panels.forEach((p, k) => (p.hidden = k !== state.tab));
    root.querySelector(".cardTools").hidden = state.tab !== 0;
    tabs.dataset.index = String(state.tab);
  }
  switchTab();
  tabs.onchange = (e) => {
    state.tab = Number(e.target.value);
    switchTab();
  };
  if (requested) {
    root.innerHTML = '<p class="ply-caption">Opening card…</p>';
  }
  let dispose;
  catalog().then((index) => {
    if (life.signal.aborted) return;
    const all = deckCards(i, index);
    const groups = [...new Set(all.flatMap((c) => c.types))].sort();
    if (!groups.includes(state.type)) state.type = "";
    const matches = () =>
      Ply.collectionRows(all, {
        filter: (c) =>
          (!state.type || c.types.includes(state.type)) &&
          norm([c.name, c.type, c.rules].join(" ")).includes(norm(state.q)),
      }).items;
    if (requested) {
      const list = matches();
      dispose = inspect(
        root,
        i,
        requested,
        list.some((c) => c.key === requested) ? list : all,
        { esc, icon, scrollArea, navigate },
      );
      return;
    }
    const input = root.querySelector(".cardTools input"),
      select = root.querySelector(".cardTools select"),
      grid = root.querySelector(".faceGrid");
    input.value = state.q;
    for (const group of groups)
      select.add(
        new Option(
          group + " (" + sum(all.filter((c) => c.types.includes(group))) + ")",
          group,
        ),
      );
    select.value = state.type;
    function paint() {
      const list = matches();
      grid.innerHTML = list.map((c) => face(c, esc)).join("");
      const filtered = !!(state.q || state.type);
      const summary = root.querySelector(".cardTools output");
      summary.textContent = sum(list) + " of " + sum(all) + " cards";
      summary.hidden = !filtered;
      root.querySelector(".matchInfo").innerHTML = state.type
        ? '<button type="button" class="ply-btn" aria-label="Remove ' +
          esc(state.type) +
          '">' +
          esc(state.type) +
          icon("X", 14) +
          "</button>"
        : "";
      root.querySelector(".typePicker").classList.toggle("inUse", !!state.type);
      root.querySelector(".cardStatus").textContent = !list.length
        ? "No cards match. Clear the search or choose another type."
        : !i.decklist
          ? "Only the commander is recorded. Paste your main deck in Edit."
          : list.some((c) => !c.id)
            ? "Some card images are unavailable locally."
            : "";
    }
    root.querySelector(".matchInfo").onclick = (event) => {
      if (!event.target.closest("button")) return;
      select.value = state.type = "";
      paint();
      select.focus({ preventScroll: true });
    };
    input.oninput = () => {
      state.q = input.value;
      paint();
    };
    select.onchange = () => {
      state.type = select.value;
      paint();
    };
    paint();
    grid.onclick = (e) => {
      const button = e.target.closest("[data-face]");
      if (!button) return;
      const key = button.dataset.face;
      state.focus = key;
      state.scroll = scrollArea.scrollTop;
      history.pushState({ cardParent: true }, "", location.hash + "/card/" + key);
      navigate();
    };
    if (state.focus) {
      scrollArea.scrollTop = state.scroll;
      grid
        .querySelector('[data-face="' + CSS.escape(state.focus) + '"]')
        ?.focus({ preventScroll: true });
      state.focus = null;
    }
  });
  return () => {
    life.abort();
    dispose?.();
  };
}
function inspect(root, i, key, list, { esc, icon, scrollArea, navigate }) {
  let pos = list.findIndex((c) => c.key === key);
  const base = "#" + i.type + "/" + i.id;
  root.innerHTML = `<div class="pageBar"><button class="toDeck">${icon("ArrowLeft", 17)}${esc(i.title)}</button>
 <div class="ply-pager" data-count="${list.length}" data-index="${pos}" aria-label="Browse cards" role="group">
 <button class="ply-btn" data-delta="-1" aria-label="Previous card">${icon("ChevronLeft")}</button><output></output><button class="ply-btn" data-delta="1" aria-label="Next card">${icon("ChevronRight")}</button></div></div><div class="cardReader"></div>`;
  const goBack = () => {
    if (history.state?.cardParent) history.back();
    else {
      history.replaceState(null, "", base);
      navigate();
    }
  };
  root.querySelector(".toDeck").onclick = goBack;
  const pane = root.querySelector(".cardReader"),
    bar = root.querySelector(".ply-pager");
  if (pos < 0) {
    bar.hidden = true;
    pane.textContent = "This card is no longer in the deck.";
    return;
  }
  function show() {
    const c = list[pos];
    const prior = views.get(i.id);
    if (prior?.focus) prior.focus = c.key;
    const stats =
      c.power != null
        ? c.power + " / " + c.toughness
        : c.loyalty
          ? "Loyalty " + c.loyalty
          : "";
    const link = c.id
      ? "https://scryfall.com/card/" +
        encodeURIComponent(c.set.toLowerCase()) +
        "/" +
        encodeURIComponent(c.number)
      : "https://scryfall.com/search?q=" + encodeURIComponent('!"' + c.name + '"');
    pane.innerHTML = `<div class="readerImage">${artwork(c, esc, true)}</div>
   <section><div class="eyebrow">${esc(c.role || c.group)} · ${c.count} ${c.count === 1 ? "copy" : "copies"}</div>
   <h1 tabindex="-1">${esc(c.name)}</h1>
   <p class="cardType">${esc(c.type || "Local printing unavailable")}</p>
   ${c.mana ? '<div class="cardMana">' + rules(c.mana, esc) + "</div>" : ""}
   ${c.rules ? '<p class="oracle">' + rules(c.rules, esc) + "</p>" : ""}
   ${stats ? "<strong>" + esc(stats) + "</strong>" : ""}
   ${c.id ? '<p class="ply-caption">' + esc(c.set + " #" + c.number + " · " + c.rarity + " · Art by " + c.artist) + "</p>" : ""}
   <a class="ply-btn" target="_blank" rel="noopener noreferrer" href="${esc(link)}">View on Scryfall ${icon("ArrowUpRight", 15)}</a></section>`;
    scrollArea.scrollTop = 0;
  }
  show();
  pane.querySelector("h1").focus({ preventScroll: true });
  const stopPager = Ply.Pager(bar);
  bar.addEventListener("ply:page", (e) => {
    pos = e.detail;
    history.replaceState(history.state, "", base + "/card/" + list[pos].key);
    show();
  });
  function move(delta) {
    if (!root.querySelector(".ply-art-zoomed"))
      bar.querySelector('[data-delta="' + delta + '"]').click();
  }
  const swipe = Ply.swipeNavigation(pane, move);
  function keys(e) {
    if (
      e.defaultPrevented ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      document.querySelector("dialog[open]") ||
      e.target.closest("input,select,textarea")
    )
      return;
    if (e.key === "Escape") goBack();
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      move(e.key === "ArrowRight" ? 1 : -1);
    }
  }
  document.addEventListener("keydown", keys);
  return () => {
    swipe();
    stopPager();
    document.removeEventListener("keydown", keys);
  };
}
