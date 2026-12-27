import { edition } from "./edition.js";
import { compose } from "./compose.js";
const $ = (s) => document.querySelector(s);
const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const sources = { owner: "Owner", research: "Research", suggest: "Suggestion" };
function structure(def) {
  const ui = def.experience;
  const field = (f) => {
    const type = ["number", "duration"].includes(f.kind)
      ? (f.min ?? 0) + " to " + (f.max ?? 1000000) + " · step " + (f.step ?? 1)
      : f.options?.join(" / ") || f.target || f.kind;
    return (
      '<div class="structureFields"><div><strong>' +
      esc(f.label) +
      "</strong>" +
      "<small>" +
      esc(f.key) +
      " · " +
      esc(type) +
      (f.required ? " · Required" : "") +
      "</small></div>" +
      "<span>" +
      esc(sources[f.source || "owner"]) +
      "</span></div>"
    );
  };
  const path = (title, body) =>
    '<div class="structurePath"><strong>' +
    esc(title) +
    "</strong><p>" +
    esc(body) +
    "</p></div>";
  const names = (list) =>
    list
      .map((k) =>
        k === "title"
          ? def.titleLabel || "Name"
          : def.fields.find((f) => f.key === k)?.label || k,
      )
      .join(", ");
  const node = (k, label) => (label?.length ? path(k, names(label)) : "");
  $("#structure").innerHTML =
    "<section><h2>Record fields</h2>" +
    field({
      key: "title",
      label: def.titleLabel || "Name",
      kind: "text",
      required: true,
    }) +
    (def.states
      ? field({
          key: "status",
          label: def.stateLabel || "Status",
          options: def.states,
          required: true,
        })
      : "") +
    def.fields.map(field).join("") +
    (def.activity
      ? '<h2 class="tail">' +
        esc(def.activity.action) +
        "</h2>" +
        field({ key: "date", label: "Date", kind: "date", required: true }) +
        def.activity.fields.map(field).join("")
      : "") +
    "</section><section><h2>How it fits together</h2>" +
    path("One " + def.unit, "Identified by " + names(def.identity || ["title"])) +
    def.fields
      .filter((f) => f.target)
      .map((f) =>
        path(
          f.label + " → " + f.target,
          f.inverse ? "Links back under “" + f.inverse + "”" : "Links in both directions",
        ),
      )
      .join("") +
    (def.activity
      ? path(
          "Many entries · " + def.activity.label,
          def.activity.onLog
            ? "Changes status to " + def.activity.onLog
            : "Recorded against this " + def.unit,
        )
      : "") +
    path(ui.layout === "list" ? "List" : "Grid", ui.pick || "Add " + def.unit) +
    node("Show on each item", ui.byline) +
    node("Capabilities", def.capabilities) +
    node("Views", [ui.browse, ui.card, ui.detailView].filter(Boolean)) +
    node(
      "Inventory",
      def.inventory?.fields.map((f) => f.label),
    ) +
    node("Filter by", ui.filters) +
    node("Sort by", ui.sorts) +
    (def.summary?.question ? path("Collection overview", def.summary.question) : "") +
    node("Shared dimensions", def.summary?.breakdowns) +
    node("Measurements", def.summary?.measures) +
    node("Explore by", [ui.groupBy, ui.measure].filter(Boolean)) +
    ui.detail.map((b) => path(b.title + " · " + b.kind, names(b.fields))).join("") +
    "</section>";
}
function sample(def) {
  const others = Object.fromEntries(
    def.fields.filter((f) => f.target && f.target !== def.id).map((f) => [f.target, {}]),
  );
  const { type } = edition(def, others);
  const p = compose(type, (id) => ({ title: "Example " + id }));
  const item = {
    id: "sample",
    type: def.id,
    status: def.states?.[0],
    title: "Sample " + def.unit,
  };
  const controls = def.fields.map((f, n) => {
    const min = f.min ?? 0,
      max = f.max ?? 1000000,
      step = f.step ?? 1;
    const v = ["number", "duration"].includes(f.kind)
      ? Number(
          (
            min +
            Math.floor((Math.min(max - min, 100) * (0.3 + (n % 4) * 0.2)) / step) * step
          ).toFixed(6),
        )
      : f.options?.[0] ||
        f.target ||
        (f.kind === "url"
          ? "https://example.org/"
          : f.kind === "date"
            ? "2025-01-01"
            : "Example " + f.label.toLowerCase());
    item[f.key] = v;
    const attrs = ' class="ply-input" data-field="' + f.key + '"';
    return (
      '<label class="ply-field">' +
      esc(f.label) +
      (f.options
        ? "<select" +
          attrs +
          ">" +
          f.options.map((o) => "<option>" + esc(o) + "</option>").join("") +
          "</select>"
        : "<input" +
          attrs +
          ' value="' +
          esc(v) +
          '" ' +
          (["number", "duration"].includes(f.kind)
            ? 'type="number" min="' + min + '" max="' + max + '" step="' + step + '"'
            : "") +
          ">") +
      "</label>"
    );
  });
  $("#example").innerHTML =
    '<p>Illustrative values only. Changes here stay in this tab.</p><details><summary>Try different values</summary><div class="fields">' +
    controls.join("") +
    '</div></details><div id="record" class="entryPage"></div>';
  function draw() {
    $("#record").innerHTML =
      '<div class="recordHeading"><div><div class="eyebrow">' +
      esc(p.byline(item)) +
      "</div><h1>" +
      esc(item.title) +
      '</h1><p class="lead">' +
      esc(p.summary(item)) +
      "</p></div></div>" +
      p.body(item, {
        esc,
        d: type,
        logs: [],
        icon: () => "",
        info: (r, fields) =>
          fields
            .filter(([k]) => r[k] != null)
            .map(([k, label]) => "<p>" + esc(label) + " · " + esc(r[k]) + "</p>")
            .join(""),
        art: () => '<div class="art">Sample photo</div>',
        photoInput: "",
        btn: (_, label) => esc(label),
      });
  }
  $("#example").oninput = ({ target: t }) => {
    if (!t.dataset.field || !t.validity.valid) return;
    item[t.dataset.field] =
      t.value === "" ? null : t.type === "number" ? Number(t.value) : t.value;
    draw();
  };
  draw();
}
async function load() {
  const id = location.hash.slice(1);
  if (!/^[0-9a-f-]{36}$/.test(id)) throw Error("Open a preview link from your agent.");
  const r = await fetch("./api/domain-preview/" + id);
  if (!r.ok) throw Error("Preview expired. Ask the agent for a fresh draft.");
  const { definition: def, expiresAt, saved, effects } = await r.json();
  document.title = def.label + " · Keeper draft";
  $("#lifetime").textContent =
    (saved ? "Saved · Preview until " : "Unsaved · Preview until ") +
    new Date(expiresAt).toLocaleTimeString();
  $("#name").textContent = def.label;
  $("#purpose").textContent = def.purpose;
  $("#raw pre").textContent = JSON.stringify(def, null, 2);
  $("#copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText($("#raw pre").textContent);
      $("#copy").textContent = "Copied";
    } catch {
      $("#copy").textContent = "Select the JSON below to copy";
    }
  };
  structure(def);
  if (effects?.to) {
    const note = document.createElement("p");
    note.textContent =
      "Version " +
      effects.from +
      " → " +
      effects.to +
      " · " +
      effects.examined +
      " checked · " +
      effects.changedRecords +
      " records changed · " +
      effects.archivedValues +
      " values archived · " +
      effects.restoredValues +
      " restored";
    $("#purpose").after(note);
  }
  sample(def);
  const change = () => {
    for (const key of ["structure", "example", "raw"])
      $("#" + key).hidden = key !== $("input[name=mode]:checked").value;
  };
  $(".ply-segments").onchange = change;
  change();
  $("#draft").hidden = false;
}
load().catch((e) => ($("#lifetime").textContent = e.message));
window.addEventListener("hashchange", () => location.reload());
