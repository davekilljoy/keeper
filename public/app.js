import { renderOverview } from "./collective-view.js";
import { edition } from "./edition.js";
import { compose } from "./compose.js";
import { uploadArt } from "./store.js";
import { seconds, clock } from "./running.js";
const presentations = Object.create(null);
import icons from "./vendor/icons.js";
import { types, activityFor, today, validate, bagStatus, plexKey } from "./model.js";
import { uid, read, save, lookups, markWatched } from "./store.js";

const $ = (s) => document.querySelector(s);
const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
function icon(name, n = 18) {
  return (
    '<svg aria-hidden="true" width="' +
    n +
    '" height="' +
    n +
    '" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
    icons[name]
      .map(
        ([tag, a]) =>
          "<" +
          tag +
          " " +
          Object.entries(a)
            .map(([k, v]) => k + '="' + v + '"')
            .join(" ") +
          "/>",
      )
      .join("") +
    "</svg>"
  );
}
const btn = (action, label, glyph = "", accent = false, data = "") =>
  `<button type="button" class="ply-btn" data-action="${action}" data-id="${esc(data)}" ${accent ? 'data-kind="accent"' : ""}>${glyph ? icon(glyph, 16) : ""}${esc(label)}</button>`;
const count = (n, s, plural = s + "s") => n + " " + (n === 1 ? s : plural);
const meta = {
  all: { label: "All items", icon: "Library" },
  favourites: { label: "Favourites", icon: "Heart" },
  activity: { label: "Activity", icon: "History" },
  archive: { label: "Archive", icon: "Archive" },
};
const pages = { ...meta, ...types };
const route = () =>
  Object.hasOwn(pages, location.hash.slice(1).split("/")[0])
    ? location.hash.slice(1).split("/")[0]
    : Object.keys(types)[0] || "all";
const itemKey = () => location.hash.slice(1).split("/")[1] || "";

const query = $("#query"),
  dialog = $("#dialog"),
  nav = $("#nav"),
  mast = $("#mast"),
  results = $("#results"),
  scrollArea = $(".scroll");
let state = { items: [], history: [] },
  view = route(),
  filter = "",
  mode = 0,
  facets = {},
  sort = "Recent",
  layout = types[route()]?.layout || "grid",
  loading = true,
  request = 0,
  disposeSearch,
  disposeForm,
  opener,
  notice,
  committing = false,
  selected,
  back;
const get = (id) => state.items.find((i) => i.id === id);
const active = () => state.items.filter((r) => !r.archived);
// Search an active selection until its query is cleared. Otherwise search all collections.
let withinShelf = false;
const scoped = () => (query.value.trim() && !withinShelf ? "all" : view);
function searchScope(local) {
  withinShelf = local;
  const label = local ? "Search " + pages[view].label : "Search Keeper";
  query.placeholder = label + "…";
  query.setAttribute("aria-label", local ? label : "Search all collections");
  $("[data-search-open]").setAttribute("aria-label", label);
}
const matches = (i, k) =>
  k === "archive"
    ? i.archived
    : !i.archived && (k === "all" || (k === "favourites" ? i.favourite : i.type === k));
const byline = (i) =>
  presentations[i.type]?.byline?.(i) ??
  [i[types[i.type].by], types[i.type].metric?.(i)].filter(Boolean).join(" · ");
const relatedLabel = (i) =>
  types[i.type].has("pace") ? types[i.type].bind(i).runDate + " · " + i.title : i.title;
const recent = (i) => presentations[i.type]?.recent?.(i) || i.updated_at || i.created_at;
const describe = (x) =>
  Object.values(x)
    .map((v) => (typeof v === "object" ? JSON.stringify(v) : v))
    .join(" ");
function toast(msg) {
  $("#toast").textContent = msg;
  clearTimeout(notice);
  notice = setTimeout(() => ($("#toast").textContent = ""), 3300);
}
async function refresh() {
  const cycle = ++request;
  $("#refresh").disabled = true;
  try {
    const next = await read();
    if (cycle !== request) return;
    const known = {
      ...types,
      ...Object.fromEntries((next.definitions || []).map((r) => [r.id, true])),
    };
    for (const { _version = 1, ...definition } of next.definitions || []) {
      const id = definition.id;
      if (types[id]?.version === _version) continue;
      const { type } = edition(definition, known);
      type.version = _version;
      types[id] = pages[id] = type;
      presentations[id] = compose(type, get);
      if (id === route()) {
        layout = type.layout;
        facets = {};
        filter = "";
        sort = "Recent";
        mode = 0;
      }
    }
    if (view !== route()) {
      view = route();
      layout = types[view]?.layout || "grid";
    }
    state = next;
    const initial = loading;
    loading = false;
    $("#alert").textContent = "";
    if (initial && history.state?.restore) navigate();
    else render();
  } catch (e) {
    $("#alert").textContent = "Could not load Keeper. " + e.message;
    if (loading) results.innerHTML = btn("refresh", "Try again", "RefreshCw");
  } finally {
    if (cycle === request) $("#refresh").disabled = false;
  }
}
let disposeDetail;
function render() {
  disposeDetail?.();
  disposeDetail = null;
  const key = itemKey() ? route() : scoped(),
    d = types[key],
    section = pages[key],
    rows = state.items.filter((i) => matches(i, key));
  const link = (k) =>
    `<a href="#${k}" ${key === k ? 'aria-current="page"' : ""}>${icon(pages[k].icon)}<span>${esc(pages[k].label)}</span>${types[k] ? "<small>" + active().filter((i) => i.type === k).length + "</small>" : ""}</a>`;
  nav.innerHTML =
    ["all", "favourites", "activity"].map(link).join("") +
    "<hr>" +
    Object.keys(types).map(link).join("") +
    "<hr>" +
    link("archive");
  const add = $("#add");
  const primary = $("#primaryAction");
  const addLabel = "Add " + (d?.unit || "item");
  const pageId = itemKey();
  const item = get(pageId);
  const presentation = presentations[key];
  const mainAction = pageId
    ? item && item.type === key
      ? d.event
        ? btn("log", d.action, "Plus", true)
        : btn("edit", "Edit", "Pencil", true)
      : ""
    : rows.length
      ? presentation?.action?.(btn) || ""
      : "";
  primary.innerHTML = mainAction;
  add.hidden = !Object.keys(types).length || (!!pageId && !!mainAction);
  add.innerHTML =
    icon("Plus") +
    "<span " +
    (mainAction ? "data-action-label" : "") +
    ">" +
    esc(addLabel) +
    "</span>";
  add.setAttribute("aria-label", addLabel);
  add.title = addLabel;
  add.dataset.kind = mainAction ? "quiet" : "accent";
  add.disabled = loading;
  disposeSearch?.();
  disposeSearch = null;
  $("#content").classList.toggle("detailMode", !!pageId);
  mast.className = "";
  if (pageId) {
    mast.innerHTML = "";
    if (pageId === "~overview" && d) {
      const ids = transientViews.get(history.state?.selection)?.ids;
      renderOverview(
        results,
        key,
        d,
        ids ? rows.filter((r) => ids.has(r.id)) : rows,
        state.history,
        esc,
        icon,
        !!ids,
      );
    } else if (item && item.type === key) renderDetail(item);
    else
      results.innerHTML = empty(
        "Item unavailable",
        "Return to the collection.",
        btn("return", "Back", "ArrowLeft"),
      );
    return;
  }
  const heading = esc(
    query.value.trim() && !withinShelf ? "Search results" : section.label,
  );
  if (key === "activity") {
    const logs = activityFor(state.items, state.history);
    mast.innerHTML = "<h1>" + heading + "</h1>";
    results.innerHTML = logs.length
      ? '<div class="events">' + logs.map(eventRow).join("") + "</div>"
      : empty("No activity yet", "New entries and logs will appear here.");
    return;
  }
  const available = d ? d.states : Object.keys(types);
  const inScope = (r, t) =>
    !t ||
    (d?.stock ? r.bags.some((b) => b.status === t) : d ? r.status === t : r.type === t);
  const option = (value, label, current) =>
    '<option value="' +
    esc(value) +
    '" ' +
    (value === current ? "selected" : "") +
    ">" +
    esc(label) +
    "</option>";
  const labelOf = (t) => types[t]?.label || t;
  const statusOptions = ["", ...available]
    .map((t) =>
      option(
        t,
        t
          ? labelOf(t) + " (" + rows.filter((r) => inScope(r, t)).length + ")"
          : d
            ? d.stateLabel
              ? "All " + d.stateLabel.toLowerCase() + "s"
              : "All statuses"
            : "All collections",
        filter,
      ),
    )
    .join("");
  const choice = (title, attrs, choices) =>
    '<label class="refineField"><span>' +
    esc(title) +
    '</span><select class="ply-input" aria-label="' +
    esc(title) +
    '" ' +
    attrs +
    ">" +
    choices +
    "</select></label>";
  const modes = presentation?.modes;
  const criteria =
    typeof presentation?.facets === "function"
      ? presentation.facets(rows)
      : presentation?.facets || [];
  // A saved selection may outlive the last bottle with that value after an edit.
  for (const [key, , options] of criteria)
    if (facets[key] && !Object.hasOwn(options, facets[key])) delete facets[key];
  const shelfExtras = presentation?.shelf?.(rows) || "";
  const statusLabel = d ? d.stateLabel || "Status" : "Collection";
  const sorts = ["Recent", ...Object.keys(presentation?.sorts || {}), "Name", "Rating"];
  const currentSort = () => (sorts.includes(sort) ? sort : "Recent");
  const panel =
    criteria
      .map(([key, label, options]) =>
        choice(
          label,
          'data-facet="' + key + '"',
          Object.entries(options)
            .map(([v, name]) => option(v, name, facets[key] || ""))
            .join(""),
        ),
      )
      .join("") +
    (available.length
      ? choice(statusLabel, 'id="scope"', statusOptions)
      : '<input id="scope" type="hidden">') +
    (modes
      ? choice(
          modes.label,
          'id="preference"',
          modes.options.map((n, j) => option(j, n, mode)).join(""),
        )
      : "") +
    choice(
      "Sort by",
      'data-ply-sort id="sort"',
      sorts.map((t) => option(t, t, currentSort())).join(""),
    ) +
    '<div class="refineField"><span>View</span><div class="viewSwitch" role="group" aria-label="View">' +
    ["grid", "list"]
      .map(
        (l, j) =>
          '<button type="button" class="ply-btn" data-layout="' +
          l +
          '" aria-label="' +
          l +
          ' view" aria-pressed="' +
          (l === layout) +
          '">' +
          icon(j ? "List" : "LayoutGrid", 17) +
          "<span>" +
          (j ? "List" : "Grid") +
          "</span></button>",
      )
      .join("") +
    "</div></div>";
  mast.innerHTML = `<div id="tools" class="ply-filter-bar" data-ply-filter-bar data-collapse-at="${criteria.length ? 2400 : modes ? 935 : shelfExtras ? 765 : 704}" aria-label="Browse" role="group">
  <div class="title"><h1>${heading}</h1>${d ? '<button class="ply-btn" data-kind="quiet" id="resultCount" title="Collection overview"></button>' : '<output id="resultCount" class="ply-caption" aria-label="Results"></output>'}</div>
  ${shelfExtras}
  <button class="ply-btn refineTrigger" data-filter-trigger hidden aria-controls="refinements" aria-label="Filters and sort">${icon("SlidersHorizontal", 18)}<span>Filters</span></button>
  <dialog id="refinements" data-filter-panel data-side="bottom" aria-label="Filters and sort">
    <div class="ply-dialog-head"><h2>Filters and sort</h2><button type="button" data-pane-close aria-label="Close filters" class="ply-btn ply-dismiss" data-kind="quiet" data-icon>${icon("X", 18)}</button></div>
    <div class="ply-dialog-body" tabindex="-1">${panel}</div>
    <div class="ply-dialog-foot"><button class="ply-btn" data-kind="quiet" id="resetOptions">Reset</button><button class="ply-btn" data-kind="accent" id="showItems" data-pane-close>Done</button></div>
  </dialog></div>
  <div data-ply-active-filters id="activeFilters"></div>
  ${presentation?.house?.(rows) || ""}`;
  if (d?.lookup && state.plex) mountSearch(d);
  const controls = $("#refinements");
  controls.onchange = () => {
    filter = $("#scope").value;
    sort = $("#sort").value;
    if (modes) mode = Number($("#preference").value);
    if (criteria.length) {
      facets = Object.fromEntries(
        [...controls.querySelectorAll("[data-facet]")]
          .filter((el) => el.value)
          .map((el) => [el.dataset.facet, el.value]),
      );
    }
    paint();
  };
  controls.onclick = (e) => {
    const button = e.target.closest("[data-layout]");
    if (button) {
      layout = button.dataset.layout;
      paint();
    }
  };
  $("#resetOptions").onclick = () => {
    filter = "";
    mode = 0;
    facets = {};
    sort = "Recent";
    layout = d?.layout || "grid";
    paint();
  };
  $("#activeFilters").onclick = (e) => {
    const b = e.target.closest("[data-clear]");
    if (!b) return;
    if (b.dataset.clear === "filter") filter = "";
    else if (b.dataset.clear === "mode") mode = 0;
    else delete facets[b.dataset.clear];
    paint();
    const el =
      $("#activeFilters button") ||
      ($("#refinements").open ? $("#scope") : $(".refineTrigger"));
    el?.focus({ preventScroll: true });
  };
  paint();
  // Keep the same inputs mounted while the responsive sheet updates its result preview.
  function paint() {
    $("#scope").value = filter;
    $("#sort").value = currentSort();
    if (modes) $("#preference").value = String(mode);
    const refined = criteria.length && Object.keys(facets).length;
    if (!query.value.trim())
      searchScope(Boolean(presentation?.searchSelection && (filter || refined)));
    if (modes?.refinedLabel)
      $("#preference").options[0].textContent = refined
        ? modes.refinedLabel
        : modes.options[0];
    for (const el of controls.querySelectorAll("[data-facet]"))
      el.value = facets[el.dataset.facet] || "";
    controls
      .querySelectorAll("[data-layout]")
      .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.layout === layout)));
    const chip = (kind, label) =>
      '<button class="ply-btn" aria-label="Remove ' +
      esc(label) +
      '" data-clear="' +
      kind +
      '">' +
      esc(label) +
      icon("X", 14) +
      "</button>";
    $("#activeFilters").innerHTML =
      (filter ? chip("filter", labelOf(filter)) : "") +
      (modes && mode ? chip("mode", modes.options[mode]) : "") +
      criteria.map(([k, , opts]) => (facets[k] ? chip(k, opts[facets[k]]) : "")).join("");

    const q = query.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const searched = q.length
      ? rows.filter((r) =>
          q.every(
            (w) =>
              describe(r).toLowerCase().includes(w) ||
              state.history.some(
                (h) => h.itemId === r.id && describe(h).toLowerCase().includes(w),
              ),
          ),
        )
      : rows;
    const scoped = searched.filter((r) => inScope(r, filter));
    if (presentation?.facetCounts) {
      const labels = Object.fromEntries(criteria.map(([key, , options]) => [key, options]));
      labels.scope = Object.fromEntries(available.map((v) => [v, labelOf(v)]));
      const choices = Object.fromEntries(
        Object.entries(labels).map(([key, options]) => [
          key,
          Object.keys(options).filter(Boolean),
        ]),
      );
      const counts = Ply.facetCounts(
        searched,
        choices,
        filter ? { ...facets, scope: filter } : facets,
        (row, key, value) =>
          key === "scope"
            ? inScope(row, value)
            : presentation.include(row, mode, { [key]: value }),
      );
      for (const select of controls.querySelectorAll("[data-facet],select#scope")) {
        const key = select.dataset.facet || "scope";
        for (const o of select.options) {
          if (!o.value) continue;
          const n = counts[key][o.value];
          o.textContent = labels[key][o.value] + " (" + n + ")";
          o.disabled = !n && !o.selected;
        }
      }
    }
    const found = Ply.collectionRows(scoped, {
      filter: (r) => !presentation?.include || presentation.include(r, mode, facets),
      compare:
        presentation?.sorts?.[sort] ||
        ((a, b) =>
          sort === "Name"
            ? a.title.localeCompare(b.title)
            : sort === "Rating"
              ? (b.rating || 0) - (a.rating || 0)
              : recent(b).localeCompare(recent(a))),
    });
    presentation?.updateProfile?.({
      items: found.items,
      filtered: Boolean(refined || filter || q.length),
      $,
    });
    if (mainAction) presentation?.updateTools?.({ found, detail, $ });
    $("#tools").classList.toggle("noChoices", !rows.length);
    $("#resultCount").hidden = !rows.length;
    $("#resultCount").textContent = String(found.count);
    if (d) {
      const countButton = $("#resultCount");
      countButton.insertAdjacentHTML("beforeend", icon("ChevronDown", 13));
      countButton.setAttribute("aria-label", "Overview of " + found.count + " results");
      countButton.onclick = () =>
        detail(
          { type: key, id: "~overview" },
          found.count === rows.length ? null : new Set(found.items.map((r) => r.id)),
        );
    }
    $("#showItems").textContent =
      "Show " + count(found.count, d?.unit || "item", d?.plural);
    $("#resetOptions").disabled =
      !filter &&
      !refined &&
      (!modes || !mode) &&
      currentSort() === "Recent" &&
      layout === (d?.layout || "grid");
    $(".refineTrigger").classList.toggle("inUse", !$("#resetOptions").disabled);
    if (found.count)
      results.innerHTML =
        (presentation?.summaryRow?.(found.items) || "") +
        '<div data-ply-shelf role="region" aria-label="Collection" class="ply-shelf shelf ' +
        (presentation?.shelfClass ? presentation.shelfClass + " " : "") +
        layout +
        '">' +
        found.items.map(card).join("") +
        "</div>";
    else if (refined || filter || q.length || (modes && mode))
      results.innerHTML = empty(
        "No matches",
        "Try another search or clear the filters.",
        btn("reset", "Clear filters"),
      );
    else if (key === "archive" || key === "favourites")
      results.innerHTML = empty(
        key === "archive" ? "Nothing archived" : "No favourites yet",
        key === "archive"
          ? "Archived items can be restored here."
          : "Use the heart on an item to save it here.",
      );
    else
      results.innerHTML = empty(
        !Object.keys(types).length ? "Your library is empty" : "Nothing here yet",
        !Object.keys(types).length
          ? "Ask your agent to create a collection with keeper__design_domain."
          : "Add your first " + esc(d?.unit || "item") + " to this collection.",
        d ? '<a class="ply-btn" href="#' + key + '/~overview">View overview</a>' : "",
        d,
      );
  }
}
function empty(title, body, actions = "", d) {
  return (
    '<div class="blank">' +
    (d?.stock
      ? '<img src="./bag.svg" alt="" width="118">'
      : icon(d?.icon || "BookOpen", 38)) +
    "<h2>" +
    title +
    "</h2><p>" +
    body +
    "</p>" +
    actions +
    "</div>"
  );
}
function art(i, inspect = false) {
  const custom = presentations[i.type]?.art;
  if (custom) return custom(i, esc);
  const d = types[i.type],
    url = i.hasArt ? "./api/art/" + encodeURIComponent(i.id) : "";
  if (url && d.definition.experience.artwork && !d.lookup) {
    return `<div class="domainCover" data-ply-artwork data-image-fit="contain" data-ratio="1" ${inspect ? 'data-zoom-label="Zoom"' : ""} data-fallback="${esc(i.title)}"><img alt="${inspect ? esc(i.title) : ""}" loading="lazy" src="${url}"></div>`;
  }
  return (
    '<div class="art ' +
    (d.stock
      ? "inventoryArt"
      : d.lookup
        ? "mediaArt"
        : d.definition.experience.card || "") +
    " tone" +
    (i.title.charCodeAt(0) % 4) +
    '">' +
    (d.stock
      ? '<img src="./bag.svg" alt="">'
      : d.layout === "list"
        ? '<span class="stamp">' +
          esc(
            i.title
              .split(/\s+/)
              .slice(0, 2)
              .map((t) => t[0])
              .join("")
              .toUpperCase(),
          ) +
          "</span>"
        : icon(d.icon, 36)) +
    (url ? '<img class="poster" src="' + url + '" alt="" loading="lazy">' : "") +
    "</div>"
  );
}
function card(i) {
  const custom = presentations[i.type]?.card;
  if (custom) return custom(i, { art, esc, icon });
  const d = types[i.type];
  const profile = presentations[i.type]?.thumbnailProfile?.(i);
  const summary = d.definition.experience.summary && presentations[i.type]?.summary?.(i);
  return `<article><button class="record" data-action="detail" data-id="${esc(i.id)}">${profile ? '<div class="recordPreview">' + art(i) + profile + "</div>" : art(i)}
 <span class="caption"><small>${esc(byline(i) || d.label)}</small><strong>${esc(i.title)}</strong>${summary ? '<span class="recordSummary">' + esc(summary) + "</span>" : ""}<span class="sub">${esc(i.status)}${i.rating ? " · ★ " + esc(i.rating) : ""}</span></span></button>
 <button class="heart" data-action="heart" data-id="${esc(i.id)}" aria-label="Favourite ${esc(i.title)}" aria-pressed="${!!i.favourite}">${icon("Heart", 17)}</button></article>`;
}
function eventRow(e) {
  const r = get(e.itemId);
  return `<button class="event" data-action="${e.id ? "event" : "detail"}" data-id="${esc(e.id || e.itemId)}">${icon(types[e.type].icon)}<span><b>${esc(r?.title || e.title)}</b><small>${esc([e.event, ...types[e.type].log.filter(([, , kind]) => kind !== "bag").map(([k]) => e[k]), e.person, e.rating && "★ " + e.rating].filter(Boolean).join(" · "))}</small></span><time>${esc(e.date)}</time>${icon("ChevronRight", 14)}</button>`;
}
function mountSearch(d) {
  mast.insertAdjacentHTML(
    "beforeend",
    '<div id="lookup"><input class="ply-input" type="search" placeholder="Search Plex for a movie…" aria-label="Search Plex"></div>',
  );
  const node = $("#lookup");
  disposeSearch = Ply.AsyncSearchPicker(node, {
    minLength: 2,
    search: lookups[d.lookup],
    label: (m) => [m.title, m.year, findMovie(m)?.status].filter(Boolean).join(" · "),
    onSelect: (m) => {
      const existing = findMovie(m);
      if (existing) detail(existing);
      else movie(m);
    },
  });
}
const findMovie = (m) =>
  state.items.find(
    (i) =>
      i.type === view &&
      i[types[view].poster] &&
      plexKey(i[types[view].poster]) === plexKey(m[types[view].poster] || m.plexId),
  );
function movie(m) {
  const row = {
    ...m,
    [types[view].poster]: m.plexId,
    id: uid(),
    type: view,
    status: types[view].states[0],
  };
  open(
    m.title,
    "<p>" +
      esc(m.year) +
      "</p>" +
      art(row) +
      '<div class="actions">' +
      btn("watch", "Mark watched", "Check", true) +
      btn("later", "Save to watchlist", "Plus") +
      "</div><p>Mark watched records this movie in Keeper.</p>",
  );
  selected = row;
}
function open(title, html, returnTo) {
  disposeForm?.();
  disposeForm = null;
  back = returnTo;
  if (!dialog.open) opener = document.activeElement;
  dialog.innerHTML =
    '<div class="head">' +
    (back
      ? '<button aria-label="Back" data-action="back">' + icon("ArrowLeft") + "</button>"
      : "") +
    '<h2 id="heading">' +
    esc(title) +
    '</h2><button data-action="close" aria-label="Close">' +
    icon("X") +
    '</button></div><div class="inside">' +
    html +
    '</div><div id="error" role="alert"></div>';
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  (
    dialog.querySelector("input:not([type=hidden])") ||
    dialog.querySelector("[aria-label=Close]")
  ).focus({ preventScroll: true });
}
function info(i, defs) {
  return (
    "<dl>" +
    defs
      .filter(([k]) => i[k] !== "" && i[k] != null)
      .map(
        ([k, label]) =>
          "<div " +
          (String(i[k]).length > 50 ? 'class="wide"' : "") +
          "><dt>" +
          esc(label) +
          "</dt><dd>" +
          esc(i[k]) +
          "</dd></div>",
      )
      .join("") +
    "</dl>"
  );
}
// Keep query text and focus targets in memory. Only shelf preferences survive a reload.
const transientViews = new Map();
function detail(i, ids = null) {
  if (dialog.open) dialog.close();
  if (i.id === itemKey()) return;
  const token = crypto.randomUUID();
  transientViews.set(token, { q: query.value, focus: i.id, ids });
  if (transientViews.size > 100) transientViews.delete(transientViews.keys().next().value);
  const snapshot = {
    token,
    withinShelf,
    mode,
    facets,
    filter,
    sort,
    layout,
    scroll: scrollArea.scrollTop,
    expanded: $("#house")?.hidden === false,
  };
  history.replaceState({ ...history.state, restore: snapshot }, "");
  history.pushState(
    { selection: token, parent: { view, q: !!query.value, fromDetail: !!itemKey() } },
    "",
    "#" + i.type + "/" + i.id,
  );
  navigate();
}
function leavePage() {
  if (history.state?.parent) history.back();
  else {
    history.replaceState(null, "", "#" + route());
    navigate();
  }
}
function familyFor(i) {
  const h = types[i.type].hierarchy;
  if (!h) return { items: [], html: "" };
  const parent = get(i[h.parent]);
  const items = parent
    ? [parent]
    : (i[h.children] || [])
        .map(get)
        .filter(Boolean)
        .sort((a, b) => a.title.localeCompare(b.title));
  if (!items.length) return { items, html: "" };
  const title = parent ? h.parentLabel : h.childrenLabel;
  const links = items
    .map(
      (r) =>
        `<li><a class="event" data-action="detail" data-id="${esc(r.id)}" href="#${r.type}/${esc(r.id)}">${icon("Link2", 17)}<span>${esc(r.title)}${r.archived ? " (archived)" : ""}</span>${icon("ChevronRight", 16)}</a></li>`,
    )
    .join("");
  return {
    items,
    html: `<section data-ply-grouped aria-labelledby="familyTitle">
    <div><h2 id="familyTitle">${esc(title)}</h2><ul>${links}</ul></div></section>`,
  };
}
function incomingLinks(i) {
  return Object.entries(types)
    .flatMap(([id, d]) =>
      (d.references || [])
        .filter((f) => f.target === i.type)
        .map((f) => {
          const matches = state.items.filter((x) => x.type === id && x[f.key] === i.id);
          if (!matches.length) return "";
          return (
            '<section class="tail"><h2>' +
            esc(f.inverse || d.label + " · " + f.label) +
            "</h2>" +
            matches.map((x) => btn("detail", x.title, "Link2", false, x.id)).join("") +
            "</section>"
          );
        }),
    )
    .join("");
}
function renderDetail(i) {
  const d = types[i.type],
    p = presentations[i.type];
  selected = i;
  const logs = state.history
    .filter((e) => e.itemId === i.id)
    .sort((a, b) => b.date.localeCompare(a.date));
  const family = familyFor(i);
  const related = state.items.filter(
    (r) =>
      !family.items.includes(r) && (i.related?.includes(r.id) || r.related?.includes(i.id)),
  );
  const parent = history.state?.parent;
  const backLabel = parent?.fromDetail
    ? "Back"
    : parent?.q
      ? "Search results"
      : pages[parent?.view]?.label || d.label;
  const photoInput =
    !i.hasArt && d.photoLabel
      ? '<label class="ply-btn photoInput">' +
        esc(d.photoLabel) +
        '<input type="file" id="photo" accept="image/jpeg,image/png,image/webp"></label>'
      : "";
  const details =
    p.body(i, { art, info, btn, icon, esc, d, logs, photoInput }) +
    (d.stock
      ? '<section class="tail"><div class="line"><h3>' +
        esc(d.stock.name + "s") +
        "</h3>" +
        btn("bag", "Add " + d.stock.name, "Plus") +
        "</div>" +
        i.bags
          .map(
            (b, n) =>
              '<button class="event" data-action="bag" data-id="' +
              esc(b.id) +
              '">' +
              icon("Package") +
              "<span>" +
              esc(d.stock.name + " " + (n + 1) + " · " + b.status) +
              "<small>" +
              esc(
                d.stock.fields
                  .filter(([k]) => b[k] != null)
                  .map(([k, label]) => label + " " + b[k])
                  .join(" · "),
              ) +
              "</small></span>" +
              icon("Pencil", 15) +
              "</button>",
          )
          .join("") + "</section>"
      : "") +
    (d.lookup && i.recorded ? info(i, [["recorded", "Recorded as watched"]]) : "");
  results.innerHTML = `<div class="entryPage page-${i.type}">
 <div class="pageBar"><button data-action="return">${icon("ArrowLeft", 17)}${esc(backLabel)}</button>
 <div data-ply-actions class="entryControls"><button class="heart" data-action="heart" data-id="${esc(i.id)}" aria-label="Favourite" aria-pressed="${!!i.favourite}">${icon("Heart", 18)}</button>
 ${d.event ? btn("edit", "Edit", "Pencil") : ""}${btn("archive", i.archived ? "Restore" : "Archive", "Archive")}</div></div>
 ${
   p?.heading?.(i, { esc, icon, photoInput }) ??
   `<div class="recordHeading"><div><div class="eyebrow">${esc([p?.context?.(i) || d.label, i.archived ? "Archived" : i.status, i.rating && "★ " + i.rating + " / 5", p?.headingMetric !== false && d.metric?.(i)].filter(Boolean).join("  ·  "))}</div>
 <h1 tabindex="-1">${esc(i.title)}</h1>${p?.summary?.(i) ? '<p class="lead">' + esc(p.summary(i)) + "</p>" : ""}</div>
 ${d.lookup && i[d.poster] && i.status !== d.onLog ? btn("watch", "Mark watched", "Check") : ""}</div>`
 }
 ${family.html}
 ${details}

 ${incomingLinks(i)}
 ${i.tags ? '<p class="entryTags">Tags · ' + esc(i.tags) + "</p>" : ""}
 ${related.length ? '<section class="tail"><h2>Related</h2>' + related.map((r) => btn("detail", relatedLabel(r), "Link2", false, r.id)).join("") + "</section>" : ""}
 ${d.event ? '<section class="tail"><h2>Activity</h2>' + (logs.map(eventRow).join("") || "<p>No logs yet.</p>") + "</section>" : ""}</div>`;
  disposeDetail = p?.mountDetail?.(i, {
    results,
    icon,
    esc,
    scrollArea,
    navigate,
  });
  const photo = $("#photo");
  if (photo)
    photo.onchange = async () => {
      const file = photo.files[0];
      if (!file) return;
      photo.disabled = true;
      try {
        if (file.size > 10 * 1024 * 1024) throw Error("Choose a photo smaller than 10 MB.");
        const image = await createImageBitmap(file);
        image.close();
        await uploadArt(i.id, file);
        toast("Artwork saved");
        await refresh();
      } catch (e) {
        toast(e.message);
        photo.disabled = false;
        photo.value = "";
      }
    };
}
function choices(list, value) {
  return list
    .map(
      (t) =>
        '<option value="' +
        esc(t) +
        '" ' +
        (value === t ? "selected" : "") +
        ">" +
        esc(t) +
        "</option>",
    )
    .join("");
}
function field([key, label, kind = "text", min, max, step], row = {}, required = false) {
  const val = kind === "duration" ? clock(row[key]) : (row[key] ?? ""),
    attrs =
      ' name="' +
      key +
      '" ' +
      (required ? "required " : "") +
      (row.strava && key === "stravaId" ? "readonly " : "") +
      'class="ply-input"';
  let input;
  if (Array.isArray(kind))
    input =
      "<select" + attrs + ">" + choices(required ? kind : ["", ...kind], val) + "</select>";
  else if (kind === "reference") {
    const ref = types[row.type].references.find((f) => f.key === key);
    const options = state.items.filter(
      (x) => x.type === ref.target && x.id !== row.id && (!x.archived || x.id === val),
    );
    input =
      "<select" +
      attrs +
      '><option value="">Choose…</option>' +
      options
        .map(
          (x) =>
            '<option value="' +
            esc(x.id) +
            '" ' +
            (val === x.id ? "selected" : "") +
            ">" +
            esc(x.title) +
            "</option>",
        )
        .join("") +
      "</select>";
  } else if (kind === "parent") {
    const h = types[row.type].hierarchy;
    if (row[h.children]?.length) return "";
    const choices = state.items
      .filter(
        (x) =>
          x.type === row.type &&
          x.id !== row.id &&
          !x[key] &&
          (!x.archived || x.id === val),
      )
      .sort((a, b) => a.title.localeCompare(b.title));
    if (!choices.length) return "";
    input =
      "<select" +
      attrs +
      '><option value="">None</option>' +
      choices
        .map(
          (x) =>
            `<option value="${esc(x.id)}" ${x.id === val ? "selected" : ""}>${esc(x.title)}${x.archived ? " (archived)" : ""}</option>`,
        )
        .join("") +
      "</select>";
  } else if (kind === "bag")
    input =
      "<select" +
      attrs +
      ">" +
      selected.bags
        .map(
          (b, n) =>
            '<option value="' +
            b.id +
            '" ' +
            (b.id === val ? "selected" : "") +
            ">" +
            esc(types[selected.type].stock.name) +
            " " +
            (n + 1) +
            " · " +
            esc(b.status) +
            " " +
            esc(b[types[selected.type].stock.dates?.[0]]) +
            "</option>",
        )
        .join("") +
      "</select>";
  else if (["area", "deck"].includes(kind))
    input =
      "<textarea " +
      attrs +
      ' rows="' +
      (kind === "deck" ? 6 : 3) +
      '" maxlength="' +
      (kind === "deck" ? 20000 : 2000) +
      '">' +
      esc(val) +
      "</textarea>";
  else
    input =
      "<input" +
      attrs +
      ' type="' +
      (kind === "duration" ? "text" : kind) +
      '" value="' +
      esc(val) +
      '" ' +
      (kind === "number"
        ? 'min="' + min + '" max="' + max + '" step="' + (step || 1) + '"'
        : kind === "date"
          ? 'max="' + today() + '"'
          : 'maxlength="240"') +
      ">";
  return (
    '<label class="ply-field ' +
    (["area", "deck"].includes(kind) || key === "title" ? "wide" : "") +
    '">' +
    esc(label) +
    (required ? " *" : "") +
    input +
    "</label>"
  );
}
const rating = ["rating", "Rating (0–5)", "number", 0, 5, 0.5];
const fields = (defs, row, req = []) =>
  defs.map((f) => field(f, row, req.includes(f[0]))).join("");
function values(form, defs) {
  const result = {};
  for (const [k, , kind] of defs) {
    const v = String(form.get(k) ?? "").trim();
    result[k] =
      kind === "duration" ? seconds(v) : kind === "number" && v !== "" ? Number(v) : v;
  }
  return result;
}
function form(title, html, submit, done, returnTo) {
  open(
    title,
    '<form><div class="fields">' +
      html +
      '</div><div class="bar">' +
      btn(returnTo ? "back" : "close", "Cancel") +
      '<button class="ply-btn" type="submit" data-kind="accent">Save</button></div></form>',
    returnTo,
  );
  const el = dialog.querySelector("form");
  const binder = Ply.bindForm(
    el,
    submit,
    (s) => {
      committing = s.pending;
      for (const b of dialog.querySelectorAll("button")) b.disabled = s.pending;
      dialog.querySelector(".fields").inert = s.pending;
      $("#error").textContent = s.error;
    },
    done,
  );
  disposeForm = () => binder.dispose();
}
function pick() {
  const d = types[scoped()];
  if (d) return edit({ type: scoped(), id: uid() }, true);
  open(
    "Add to Keeper",
    '<div class="pick">' +
      Object.entries(types)
        .map(([k, v]) => btn("choose", v.label, v.icon, false, k))
        .join("") +
      "</div>",
  );
}
function edit(i, fresh = false) {
  const d = types[i.type],
    stock = d.stock;
  if (fresh && d.defaults) i = { ...d.defaults(), ...i };
  const defs = [
    ["title", d.title],
    ...(!stock && d.states.length ? [["status", d.stateLabel || "Status", d.states]] : []),
    ...d.fields,
    rating,
    ["notes", "Notes", "area"],
  ];
  defs.push(["tags", "Tags"]);
  const linked = state.items.filter((x) => x.id !== i.id && !x.archived);
  const p = presentations[i.type],
    scoring = p?.scoreFields?.(i);
  const group = d.definition.experience.editGroup,
    extra = new Set(group?.fields);
  const editable = scoring ? defs.filter(([k]) => k !== d.key("profile")) : defs;
  const required = ["title", "status", ...d.required];
  let body =
    fields(
      editable.filter(([k]) => !extra.has(k)),
      i,
      required,
    ) + (scoring || "");
  if (group)
    body +=
      '<details class="wide gameEditor"' +
      (group.fields.some((k) => required.includes(k)) ? " open" : "") +
      "><summary>" +
      esc(group.title) +
      '</summary><div class="fields">' +
      fields(
        editable.filter(([k]) => extra.has(k)),
        i,
        required,
      ) +
      "</div></details>";
  if (fresh && stock)
    body +=
      '<h3 class="wide">First ' +
      esc(stock.name) +
      "</h3>" +
      bagInputs(d, { status: d.states[0] });
  if (linked.length)
    body +=
      '<details class="wide"><summary>Link related items</summary><div class="relations">' +
      linked
        .map(
          (x) =>
            '<label><input type="checkbox" name="related" value="' +
            esc(x.id) +
            '" ' +
            (i.related?.includes(x.id) ? "checked" : "") +
            ">" +
            esc(relatedLabel(x)) +
            "</label>",
        )
        .join("") +
      "</div></details>";
  if (d.metric) body += '<output class="wide"></output>';
  form(
    (fresh ? "Add " : "Edit ") + d.unit,
    body,
    async (data) => {
      if (d !== types[i.type]) return "The domain changed. Reopen the form.";
      const r = {
        ...i,
        ...values(data, defs),
        related: [
          ...data.getAll("related"),
          ...(i.related || []).filter((id) => !linked.some((l) => l.id === id)),
        ],
      };
      if (scoring) r[d.key("profile")] = p.readScores(data);
      if (fresh && stock) {
        r.bags = [readBag(d, data, uid())];
        r.status = bagStatus(r.bags, d);
      }
      if (d.lookup && r[d.poster] && findMovie(r) && findMovie(r).id !== r.id)
        return "That Plex movie is already in Keeper.";
      const error = validate(r);
      if (error) return error;
      await persist(r);
    },
    () => after(i.id, fresh ? "Added to Keeper" : "Saved"),
    null,
  );
  if (d.metric) {
    const el = dialog.querySelector("form");
    const update = () =>
      (el.querySelector("output").textContent = d.metric(values(new FormData(el), defs)));
    el.addEventListener("input", update);
    update();
  }
}
function bagInputs(d, b) {
  return (
    field(["bagStatus", "Status", d.stock.states], { bagStatus: b.status }, true) +
    fields(d.stock.fields, b)
  );
}
function readBag(d, data, id) {
  return { id, status: data.get("bagStatus"), ...values(data, d.stock.fields) };
}
function bag(i, id) {
  const d = types[i.type],
    b = i.bags.find((b) => b.id === id);
  form(
    (b ? "Edit " : "Add ") + d.stock.name,
    bagInputs(d, b || { status: d.states[1] || d.states[0] }),
    async (data) => {
      const next = readBag(d, data, id || uid());
      const bags = b ? i.bags.map((v) => (v.id === id ? next : v)) : [...i.bags, next];
      const r = { ...i, bags, status: bagStatus(bags, d) },
        error = validate(r);
      if (error) return error;
      await persist(r);
    },
    () => after(i.id, "Inventory saved"),
    null,
  );
}
function log(i, e) {
  const d = types[i.type],
    defs = [
      ["date", "Date", "date"],
      ["person", "Who"],
      ...d.log,
      rating,
      ["notes", "Notes", "area"],
    ];
  const row = e || {
    date: today(),
    id: uid(),
    type: i.type,
    itemId: i.id,
    title: i.title,
    event: d.event,
    bagId: i.bags?.find((b) => b.status === d.states[0])?.id,
  };
  form(
    e ? "Edit " + d.event.toLowerCase() : d.action,
    fields(defs, row, ["date", ...(d.logRequired || [])]),
    async (data) => {
      if (d !== types[i.type]) return "The domain changed. Reopen the form.";
      const input = values(data, defs);
      if (d.stock && input.duration && !/^\d+:[0-5]\d$/.test(input.duration))
        return "Enter brew time as minutes and seconds, e.g. 3:15.";
      await save("history", { ...row, ...input });
    },
    () => after(i.id, "Activity saved"),
    null,
  );
}
async function persist(i) {
  return save(i.type, i);
}
async function after(id, msg, show = true) {
  dialog.close();
  toast(msg);
  await refresh();
  if (show && get(id) && !dialog.open && itemKey() !== id) {
    if (!itemKey()) restore(id);
    detail(get(id));
  }
}
async function action(a, id) {
  const i = selected;
  if (committing) return;
  switch (a) {
    case "pickDomain":
      break;
    case "profile": {
      const b = $(".houseToggle"),
        h = $("#house");
      h.hidden = !h.hidden;
      b.setAttribute("aria-expanded", String(!h.hidden));
      break;
    }
    case "return":
      leavePage();
      break;
    case "close":
      dialog.close();
      break;
    case "back":
      back?.();
      break;
    case "add":
      pick();
      break;
    case "choose":
      edit({ type: id, id: uid() }, true);
      break;
    case "reset":
      mode = 0;
      facets = {};
      query.value = "";
      filter = "";
      render();
      focusSearch();
      break;
    case "refresh":
      await refresh();
      break;
    case "detail":
      if (get(id)) detail(get(id));
      break;
    case "event": {
      const e = state.history.find((h) => h.id === id);
      if (get(e.itemId)) {
        selected = get(e.itemId);
        log(selected, e);
      }
      break;
    }
    case "edit":
      edit(i);
      break;
    case "log":
      log(i);
      break;
    case "bag":
      bag(i, id);
      break;
    default:
      committing = true;
      try {
        if (a === "heart") {
          const r = get(id);
          await persist({ ...r, favourite: !r.favourite });
          await refresh();
          if (!itemKey()) restore(id);
          else $(".pageBar .heart")?.focus({ preventScroll: true });
        }
        if (a === "archive") {
          await persist({ ...i, archived: !i.archived });
          const wasPage = itemKey();
          await after(i.id, i.archived ? "Restored" : "Moved to archive", false);
          if (wasPage && wasPage === itemKey()) leavePage();
        }
        if (a === "later") {
          await persist(i);
          await after(i.id, "Saved to watchlist", false);
        }
        if (a === "watch") {
          await markWatched(i);
          await after(i.id, "Recorded in Keeper", false);
        }
      } finally {
        committing = false;
      }
  }
}
function restore(id) {
  (document.querySelector('.record[data-id="' + CSS.escape(id) + '"]') || $("#add")).focus({
    preventScroll: true,
  });
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button, a[data-action=detail]");
  if (!b) return;
  if (b.tagName === "A") {
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
  }
  if (b.dataset.action)
    action(b.dataset.action, b.dataset.id).catch((err) => {
      if (dialog.open) $("#error").textContent = err.message;
      else toast(err.message);
    });
});
dialog.oncancel = (e) => {
  if (committing) e.preventDefault();
  else if (back) {
    e.preventDefault();
    back();
  }
};
dialog.onclose = () => {
  if (dialog.open) return;
  disposeForm?.();
  disposeForm = null;
  if (!opener?.isConnected)
    ($("#primaryAction button") || $("#add")).focus({ preventScroll: true });
};
dialog.onclick = (e) => {
  if (e.target === dialog && !committing) {
    const r = dialog.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      dialog.close();
  }
};
function menu(open) {
  document.body.classList.toggle("expanded", open);
  $("#shade").hidden = !open;
  $("#menu").setAttribute("aria-expanded", String(open));
  if (open) nav.querySelector("a").focus();
}
$("#menu").innerHTML = icon("Menu", 22);
$("#menu").onclick = () => menu(true);
$("#shade").onclick = () => menu(false);
$("#add").onclick = pick;
$("#add").disabled = true;
const headerSearch = $("[data-ply-header-search]");
$("[data-search-open]").innerHTML = icon("Search", 20);
$("[data-search-close]").innerHTML = icon("X", 20);
function focusSearch() {
  headerSearch.dispatchEvent(new Event("ply:search-open"));
}
headerSearch.addEventListener("ply:search-dismiss", () => {
  if (!query.value) return;
  query.value = "";
  query.dispatchEvent(new Event("input"));
});
$("#refresh").innerHTML = icon("RefreshCw", 16);
$("#refresh").onclick = refresh;
$("#glass").innerHTML = icon("Search", 18);
if (!/Mac|iPhone|iPad/.test(navigator.platform)) $("kbd").textContent = "Ctrl K";
query.oninput = () => {
  if (itemKey()) {
    history.pushState(null, "", "#all");
    view = "all";
    layout = "grid";
    searchScope(false);
  }
  if (!withinShelf) filter = "";
  render();
  scrollArea.scrollTop = 0;
};
document.addEventListener("keydown", (e) => {
  if (document.querySelector("dialog:modal")) return;
  if (
    e.key === "Escape" &&
    itemKey() === "~overview" &&
    !document.body.classList.contains("expanded")
  ) {
    leavePage();
    return;
  }
  if (e.key === "Escape") menu(false);
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    focusSearch();
  }
});
document.addEventListener(
  "error",
  (e) => {
    if (e.target instanceof HTMLImageElement) e.target.hidden = true;
  },
  true,
);
function navigate() {
  menu(false);
  if (dialog.open) dialog.close();
  const saved = history.state?.restore;
  view = route();
  const transient = transientViews.get(saved?.token);
  query.value = transient?.q || "";
  searchScope(Boolean(!itemKey() && saved?.withinShelf));
  if (query.value) focusSearch();
  else headerSearch.dispatchEvent(new Event("ply:search-collapse"));
  layout = saved?.layout || types[view]?.layout || "grid";
  filter = saved?.filter || "";
  mode = saved?.mode || 0;
  facets = saved?.facets || {};
  sort = saved?.sort || "Recent";
  if (loading) return;
  render();
  if (saved?.expanded && $("#house") && !$(".houseToggle").hidden) {
    $("#house").hidden = false;
    $(".houseToggle").setAttribute("aria-expanded", "true");
  }
  // Let Ply bind the filter row and shelf before restoring a measured offset.
  if (saved?.scroll)
    queueMicrotask(() => {
      scrollArea.scrollTop = saved.scroll;
    });
  else scrollArea.scrollTop = 0;
  if (itemKey()) {
    const link = transient && $(`.entryPage a[data-id="${CSS.escape(transient.focus)}"]`);
    (link || $(".entryPage h1"))?.focus({ preventScroll: true });
  } else if (transient?.focus === "~overview")
    $("#resultCount")?.focus({ preventScroll: true });
  else if (transient) restore(transient.focus);
}
$("#side").onclick = (e) => {
  const a = e.target.closest("a");
  if (a?.hash === location.hash) {
    history.replaceState(null, "", a.hash);
    navigate();
  }
};
window.onhashchange = navigate;
const dispose = Ply.mount(document.body);
window.addEventListener("pagehide", (e) => {
  if (!e.persisted) {
    disposeSearch?.();
    disposeDetail?.();
    disposeForm?.();
    dispose();
  }
});
refresh();
