import { migrations } from "./migrations.mjs";
import { registryFor, design, register } from "./domains.mjs";
import { DatabaseSync } from "node:sqlite";
import { types, validate, bagStatus, today, plexKey } from "./public/model.js";
const check = (ok, msg = "Invalid record") => {
  if (!ok) throw Error(msg);
};
const idOk = (x) => typeof x === "string" && /^[\w.-]{1,250}$/.test(x);
const text = (s, length = 240) => typeof s === "string" && s.length <= length;
export const dateOk = (d) =>
  typeof d === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().startsWith(d);
const rating = ["rating", "Rating", "number", 0, 5, 0.5];
function project(obj, fields) {
  const out = {};
  for (const [key, label, kind, min, max, step = 1] of fields) {
    const v = obj[key];
    if (v == null || v === "") continue;
    const valid =
      kind === "number" || kind === "duration"
        ? Number.isFinite(v) &&
          v >= min &&
          v <= max &&
          Math.abs(v / step - Math.round(v / step)) < 1e-6
        : kind === "parent" || kind === "reference"
          ? idOk(v)
          : kind === "url"
            ? text(v) &&
              /^https:\/\//.test(v) &&
              URL.canParse(v) &&
              !new URL(v).username &&
              !new URL(v).password
            : kind === "date"
              ? dateOk(v) && v <= today()
              : Array.isArray(kind)
                ? kind.includes(v)
                : text(v, kind === "deck" ? 20000 : kind === "area" ? 2000 : 240);
    check(valid, "Check " + label + ".");
    out[key] = v;
  }
  return out;
}
export function clean(row, event, registry) {
  return cleanIn(row, event, registry?.types || types);
}
function cleanIn(row, event, types) {
  const { type, id, title } = row;
  check(
    Object.hasOwn(types, type) && idOk(id) && text(title, 500) && title.trim(),
    "Enter a valid item name.",
  );
  const d = types[type],
    r = { id, type, title: title.trim() };
  if (event) {
    check(d.event, "This domain has no activity.");
    for (const key of d.logRequired || [])
      check(row[key] != null && String(row[key]).trim(), "Missing activity field " + key);
    if (d.stock && row.duration)
      check(/^\d+:[0-5]\d$/.test(row.duration), "Check the brew time.");
    check(
      idOk(row.itemId) && dateOk(row.date) && row.date <= today(),
      "Check the item and date.",
    );
    return {
      ...r,
      event: d.event,
      itemId: row.itemId,
      date: row.date,
      ...project(row, [...d.log, rating, ["person", "Who"], ["notes", "Notes", "area"]]),
    };
  }
  check(
    !row.related ||
      (Array.isArray(row.related) && row.related.every((x) => idOk(x) && x !== id)),
  );
  Object.assign(
    r,
    {
      favourite: row.favourite === true,
      archived: row.archived === true,
      related: [...new Set(row.related || [])],
    },
    project(row, [["tags", "Tags"]]),
  );

  Object.assign(r, project(row, [...d.fields, rating, ["notes", "Notes", "area"]]));
  if (d.stock) {
    check(
      Array.isArray(row.bags) && row.bags.length > 0 && row.bags.length <= 300,
      "Enter at least one bag.",
    );
    const seen = new Set();
    r.bags = row.bags.map((b) => {
      check(
        idOk(b.id) && !seen.has(b.id) && d.stock.states.includes(b.status),
        "Invalid bag.",
      );
      seen.add(b.id);
      return { id: b.id, status: b.status, ...project(b, d.stock.fields) };
    });
    r.status = bagStatus(r.bags, d);
  } else if (d.states.length) r.status = row.status;
  else check(row.status == null, "This domain has no status.");
  if (d.poster && r[d.poster]) r.mediaKey = plexKey(r[d.poster]);
  if (
    d.lookup &&
    r.status === d.onLog &&
    row.recorded &&
    Number.isFinite(Date.parse(row.recorded))
  )
    r.recorded = new Date(row.recorded).toISOString();
  const error = validate(r, types);
  check(!error, error);
  return r;
}
export function readRegistry(db, adapter) {
  if (
    !db
      .prepare(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name='domain_definitions'",
      )
      .get()
  )
    return registryFor();
  return registryFor(
    db
      .prepare("SELECT id,definition FROM domain_definitions ORDER BY rowid")
      .all()
      .map((row) => {
        const def = JSON.parse(row.definition);
        check(def?.id === row.id, "Invalid stored domain ID.");
        return adapter ? adapter.load(db, def) : def;
      }),
  );
}
export function openStore(path, adapter) {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;
 CREATE TABLE IF NOT EXISTS records (
 id TEXT PRIMARY KEY, kind TEXT NOT NULL, type TEXT NOT NULL,
 body TEXT NOT NULL CHECK(json_valid(body)), revision INTEGER NOT NULL,
 created TEXT NOT NULL, updated TEXT NOT NULL
 );
 CREATE TABLE IF NOT EXISTS artwork (id TEXT PRIMARY KEY REFERENCES records(id), mime TEXT NOT NULL, data BLOB NOT NULL);
 CREATE TABLE IF NOT EXISTS photo_origins(id TEXT PRIMARY KEY REFERENCES artwork(id), url TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS enrichment_gaps (
   id TEXT NOT NULL REFERENCES records(id), slot TEXT NOT NULL, reason TEXT NOT NULL,
   PRIMARY KEY(id,slot)
 );
 CREATE TABLE IF NOT EXISTS originals (id TEXT PRIMARY KEY REFERENCES records(id), origin TEXT NOT NULL, original_id TEXT NOT NULL, snapshot TEXT NOT NULL, imported TEXT NOT NULL, UNIQUE(origin,original_id));
 CREATE INDEX IF NOT EXISTS record_types ON records(kind,type,updated);
 CREATE INDEX IF NOT EXISTS by_parent ON records(json_extract(body,'$.itemId'));
 DROP INDEX IF EXISTS by_strava;
 CREATE UNIQUE INDEX IF NOT EXISTS by_media ON records(type,json_extract(body,'$.mediaKey')) WHERE kind='item';
 DROP INDEX IF EXISTS by_plex;`);
  db.exec(
    "CREATE TABLE IF NOT EXISTS domain_definitions (id TEXT PRIMARY KEY, definition TEXT NOT NULL CHECK(json_valid(definition)))",
  );
  const registry = readRegistry(db, adapter);
  const { types } = registry;
  function publish(definition) {
    const compiled = design(registry, definition);
    db.prepare("INSERT INTO domain_definitions(id,definition) VALUES(?,?)").run(
      definition.id,
      JSON.stringify(definition),
    );
    register(registry, definition, compiled);
  }
  const decode = (r) => ({
    ...JSON.parse(r.body),
    created_at: r.created,
    updated_at: r.updated,
    revision: r.revision,
  });
  const existing = db.prepare("SELECT * FROM records WHERE id=?");
  const put = db.prepare(
    `INSERT INTO records VALUES (?,?,?,?,1,?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body,updated=excluded.updated,revision=records.revision+1`,
  );
  const versions = migrations(db, path, registry, project, adapter);
  const putGap = db.prepare("INSERT OR REPLACE INTO enrichment_gaps VALUES(?,?,?)");
  const clearGap = db.prepare("DELETE FROM enrichment_gaps WHERE id=? AND slot=?");
  function withMetadata(r) {
    const item = { ...decode(r), hasArt: !!r.hasArt, photoCredit: r.credit || undefined };
    if (r.gaps) {
      const gaps = JSON.parse(r.gaps),
        type = types[item.type];
      const active = [];
      for (const [target, slot] of versions.enrichmentSlots(type)) {
        const field = type.enrichmentTargets.get(target);
        if (
          Object.hasOwn(gaps, slot) &&
          (field === null ? !item.hasArt : item[field] == null)
        )
          active.push({ target, reason: gaps[slot] });
      }
      if (active.length) item.enrichmentGaps = active;
    }
    return item;
  }
  function save(key, row, { preview = false, artwork, omissions = [] } = {}) {
    const event = key === "history";
    check(event || row.type === key);
    const value = clean(row, event, registry);
    db.exec("BEGIN IMMEDIATE");
    try {
      const prev = existing.get(value.id);
      check(
        (prev?.revision || 0) === (row.revision || 0),
        "This record changed. Refresh Keeper before saving.",
      );
      if (prev)
        check(prev.kind === (event ? "event" : "item") && prev.type === value.type);
      const lookup = (id) => {
        const r = existing.get(id);
        return r?.kind === "item" ? decode(r) : null;
      };
      if (event) {
        const parent = lookup(value.itemId),
          d = types[value.type];
        check(parent?.type === value.type, "This item is unavailable.");
        if (d.stock)
          check(
            parent.bags.some((b) => b.id === value.bagId),
            "Choose a bag.",
          );
        if (prev) check(decode(prev).itemId === value.itemId);
        if (!prev && d.onLog && parent.status !== d.onLog) {
          parent.status = d.onLog;
          put.run(
            parent.id,
            "item",
            parent.type,
            JSON.stringify(clean(parent, false, registry)),
            parent.created_at,
            new Date().toISOString(),
          );
        }
      } else {
        const prior = prev && decode(prev);
        for (const { key, target, label } of types[value.type].references || []) {
          if (!value[key]) continue;
          const other = lookup(value[key]);
          check(
            other?.type === target &&
              value[key] !== value.id &&
              (!other.archived || prior?.[key] === value[key]),
            "Choose an existing " + target + " record for " + label + ".",
          );
        }
        const hierarchy = types[value.type].hierarchy;
        if (hierarchy && value[hierarchy.parent]) {
          const id = value[hierarchy.parent];
          const parent = lookup(id);
          check(
            id !== value.id && parent?.type === value.type && !parent[hierarchy.parent],
            "Choose a base game from this collection.",
          );
          check(
            !parent.archived || prior?.[hierarchy.parent] === id,
            "Restore the base game before linking it.",
          );
          check(
            !db
              .prepare(
                "SELECT 1 FROM records WHERE kind='item' AND type=? AND json_extract(body,?)=? LIMIT 1",
              )
              .get(value.type, "$." + hierarchy.parent, value.id),
            "Move this game's expansions before linking it to another game.",
          );
        }
        // An imported activity's identity and device data survive normal edits.
        const source = types[value.type].sourceKey;
        if (source && value[source]) {
          check(
            !db
              .prepare(
                "SELECT 1 FROM records WHERE type=? AND kind='item' AND id<>? AND json_extract(body,?)=?",
              )
              .get(value.type, value.id, "$." + source, value[source]),
            "This Strava run is already in Keeper.",
          );
        }
        if (source && prior?.strava) {
          check(
            value[source] === prior[source],
            "Preserve the original Strava activity ID.",
          );
          value.strava = prior.strava;
        }
        if (types[value.type].stock && prior?.bags)
          check(
            prior.bags.every((b) => value.bags.some((n) => n.id === b.id)),
            "Preserve existing bag history.",
          );
        for (const id of value.related)
          check(prior?.related.includes(id) || lookup(id), "Related item not found.");
      }
      const now = new Date().toISOString();
      put.run(
        value.id,
        event ? "event" : "item",
        value.type,
        JSON.stringify(value),
        now,
        now,
      );
      if (artwork) {
        check(!event && types[value.type].photoLabel, "Artwork is unavailable here.");
        check(
          db
            .prepare("INSERT OR IGNORE INTO artwork(id,mime,data) VALUES(?,?,?)")
            .run(value.id, artwork.mime, artwork.bytes).changes,
          "This item already has artwork.",
        );
        db.prepare("INSERT INTO photo_origins(id,url) VALUES(?,?)").run(
          value.id,
          artwork.sourceUrl,
        );
      }
      if (!event) {
        const type = types[value.type];
        const slots = versions.enrichmentSlots(type);
        for (const { target, reason } of omissions)
          putGap.run(value.id, slots.get(target), reason);
        for (const [target, slot] of slots) {
          const field = type.enrichmentTargets.get(target);
          if (field === null ? artwork : value[field] != null)
            clearGap.run(value.id, slot);
        }
      }
      const result = decode(existing.get(value.id));
      db.exec(preview ? "ROLLBACK" : "COMMIT");
      return result;
    } catch (err) {
      db.exec("ROLLBACK");
      if (err.message.includes("UNIQUE"))
        throw Error(
          types[value.type].sourceKey
            ? "This Strava run is already in Keeper."
            : "This movie is already in Keeper.",
        );
      throw err;
    }
  }
  return {
    registry,
    migrations: versions,
    publish,
    save,
    art: (id) => db.prepare("SELECT * FROM artwork WHERE id=?").get(id),
    putArt: (id, mime, bytes) =>
      db.prepare("INSERT OR IGNORE INTO artwork VALUES(?,?,?)").run(id, mime, bytes),
    list: (kind) =>
      db
        .prepare(
          "SELECT records.*, artwork.id IS NOT NULL AS hasArt, photo_origins.url AS credit, (SELECT json_group_object(slot,reason) FROM enrichment_gaps WHERE id=records.id HAVING count(*)>0) AS gaps FROM records LEFT JOIN artwork USING(id) LEFT JOIN photo_origins USING(id) WHERE kind=? ORDER BY updated DESC",
        )
        .all(kind)
        .map(withMetadata),
    close: () => db.close(),
  };
}
