import { design, register, describe } from "./domains.mjs";
import { randomUUID } from "node:crypto";
import { dirname, join, basename } from "node:path";
import { mkdirSync, chmodSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { validate, bagStatus } from "./public/model.js";
import { proposedSummary } from "./public/collective.js";

const check = (ok, msg) => {
  if (!ok) throw Error(msg);
};
export const slots = (def) =>
  new Map(
    [
      ["", def.fields],
      ["activity.", def.activity?.fields],
      ["inventory.", def.inventory?.fields],
    ].flatMap(([scope, list]) =>
      (list || []).map((f) => [scope + f.key, { ...f, scope }]),
    ),
  );
const resolve = (m, k) => (m.has(k) ? k : m.has("activity." + k) ? "activity." + k : k);
function lineage(row, def) {
  const saved = JSON.parse(row.lineage);
  return Object.fromEntries(
    [...slots(def)].map(([path, f]) => [
      path,
      saved[path] || saved[f.key] || "1:" + path,
    ]),
  );
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function backup(db, path) {
  if (path === ":memory:") return "in-memory test";
  const folder = join(dirname(path), "domain-backups");
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const file = join(folder, randomUUID() + ".sqlite");
  db.prepare("VACUUM INTO ?").run(file);
  chmodSync(file, 0o600);
  const copy = new DatabaseSync(file, { readOnly: true });
  try {
    check(
      copy.prepare("PRAGMA integrity_check").get().integrity_check === "ok" &&
        !copy.prepare("PRAGMA foreign_key_check").get(),
      "Backup failed validation.",
    );
  } finally {
    copy.close();
  }
  return "domain-backups/" + basename(file);
}

export function migrations(db, path, registry, project, adapter) {
  db.exec(`
  CREATE TABLE IF NOT EXISTS domain_versions (
    domain TEXT NOT NULL, version INTEGER NOT NULL, definition TEXT NOT NULL, lineage TEXT NOT NULL,
    created TEXT NOT NULL, effects TEXT NOT NULL, PRIMARY KEY(domain,version)
  );
  CREATE TABLE IF NOT EXISTS domain_retired (
    domain TEXT NOT NULL, slot TEXT NOT NULL, record_id TEXT NOT NULL, value TEXT NOT NULL, version INTEGER NOT NULL,
    PRIMARY KEY(domain,slot,record_id,version)
  );`);
  const insert = db.prepare("INSERT INTO domain_versions VALUES(?,?,?,?,?,?)");
  const versionRow = db.prepare(
    "SELECT * FROM domain_versions WHERE domain=? AND version=?",
  );
  const savedValue = db.prepare(
    "SELECT value FROM domain_retired WHERE domain=? AND slot=? AND record_id=? ORDER BY version DESC LIMIT 1",
  );
  const records = db.prepare(
    "SELECT id,kind,revision,body FROM records WHERE type=? ORDER BY id",
  );
  function initial(def) {
    return Object.fromEntries([...slots(def)].map(([key]) => [key, "1:" + key]));
  }
  function inspect(collection) {
    check(Object.hasOwn(registry.types, collection), "Choose a registered collection.");
    const type = registry.types[collection];
    const definition = structuredClone(type.definition);
    const version = type.version || 1;
    const history = db
      .prepare(
        "SELECT version,created,effects FROM domain_versions WHERE domain=? ORDER BY version DESC LIMIT 50",
      )
      .all(collection)
      .map((r) => ({
        version: r.version,
        created: r.created,
        changes: JSON.parse(r.effects).changedRecords || 0,
      }));
    return {
      collection,
      version,
      definition,
      guidance:
        "Use activity.key or inventory.key for nested fields. Return the revised definition with baseVersion. Use renames for keys and retire for intentional field removal. Omitted values are never fabricated. Enrichment defaults to fill or explain. Set enrichment.optionalFields, artwork or enabled only for intentional exemptions.",
      history: history.length ? history : [{ version: 1 }],
      suggestedSummary: proposedSummary(collection, type),
      summary: describe(collection, "create", registry).summary,
    };
  }
  function plan(input) {
    const {
      collection: id,
      baseVersion,
      restoreVersion,
      renames = [],
      retire = [],
      backfill = [],
    } = input;
    const current = inspect(id);
    check(
      current.version === baseVersion,
      "Domain version changed. Inspect the current definition and preview again.",
    );
    check(
      !!restoreVersion !== !!input.definition,
      "Supply a revised definition or restoreVersion.",
    );
    check(
      Array.isArray(renames) && Array.isArray(retire) && Array.isArray(backfill),
      "Invalid migration instructions.",
    );
    const previous = versionRow.get(id, baseVersion);
    const oldIDs = previous
      ? lineage(previous, current.definition)
      : initial(current.definition);
    const target = restoreVersion && versionRow.get(id, restoreVersion);
    if (restoreVersion)
      check(
        target && restoreVersion < baseVersion && !renames.length && !retire.length,
        "Choose an earlier version without manual renames or retirements.",
      );
    const def = target
      ? JSON.parse(target.definition)
      : structuredClone(input.definition);
    check(def?.id === id, "The collection ID cannot change.");
    const compiled = design(registry, def, true);
    const version = baseVersion + 1;
    compiled.type.version = version;
    const before = slots(current.definition),
      after = slots(def);
    const names = new Map();
    for (const pair of renames) {
      const from = resolve(before, pair.from),
        to = resolve(after, pair.to);
      check(
        before.has(from) &&
          !before.has(to) &&
          after.has(to) &&
          !after.has(from) &&
          !names.has(from) &&
          ![...names.values()].includes(to),
        "Rename must map one old key to one new key.",
      );
      names.set(from, to);
    }
    const ids = target
      ? lineage(target, def)
      : Object.fromEntries(
          [...after.keys()].map((key) => {
            const from = [...names.keys()].find((from) => names.get(from) === key) || key;
            return [key, oldIDs[from] || version + ":" + key];
          }),
        );
    const priorKey = new Map(Object.entries(oldIDs).map(([key, slot]) => [slot, key]));
    const removed = [...before.keys()].filter(
      (k) => !Object.values(ids).includes(oldIDs[k]),
    );
    if (!target)
      check(
        same([...removed].sort(), retire.map((k) => resolve(before, k)).sort()),
        "List removed keys explicitly in retire or provide renames: " +
          removed.join(", "),
      );
    for (const [key, f] of after) {
      const old = before.get(priorKey.get(ids[key]));
      if (old)
        check(
          old.scope === f.scope && old.target === f.target,
          "Cannot move a field between records and logs or change a link target: " + key,
        );
    }
    const defaults = new Map();
    for (const { key: k, value } of backfill) {
      const key = resolve(after, k);
      const f = after.get(key);
      check(
        f &&
          !defaults.has(key) &&
          (typeof value === "number" || (typeof value === "string" && value.trim())),
        "Invalid backfill for " + key,
      );
      const tuple = (
        f.scope === "activity."
          ? compiled.type.log
          : f.scope === "inventory."
            ? compiled.type.stock.fields
            : compiled.type.fields
      ).find((t) => t[0] === f.key);
      project({ [f.key]: value }, [tuple]);
      defaults.set(key, value);
    }
    const rows = records.all(id),
      changes = [],
      retired = [];
    const effects = {
      from: baseVersion,
      to: version,
      restoreVersion,
      examined: rows.length,
      items: 0,
      logs: 0,
      changedRecords: 0,
      archivedValues: 0,
      restoredValues: 0,
      filledValues: 0,
      renamed: renames,
      retired: removed,
      added: [...after.keys()].filter((k) => !priorKey.has(ids[k])),
      changed: [...after.keys()].filter(
        (k) => before.has(k) && !same(before.get(k), after.get(k)),
      ),
      presentationChanged:
        !same(current.definition.experience, def.experience) ||
        current.definition.label !== def.label,
      summaryChanged: !same(current.definition.summary, def.summary),
    };
    const lookup = db.prepare("SELECT type FROM records WHERE id=? AND kind='item'");
    for (const row of rows) {
      const event = row.kind === "event",
        orig = JSON.parse(row.body),
        data = { ...orig };
      effects[event ? "logs" : "items"]++;
      if (event)
        check(
          def.activity,
          "A collection with recorded activities must keep its activity.",
        );
      if (!event && orig.status != null)
        check(
          def.states?.includes(orig.status),
          "A saved status is still in use: " + orig.status,
        );
      const d = compiled.type;
      function migrate(scope, source, targetData, recordId, tuples) {
        for (const [path, f] of before)
          if (f.scope === scope) {
            const k = f.key;
            if (removed.includes(path)) {
              if (Object.hasOwn(source, k)) {
                retired.push([
                  id,
                  oldIDs[path],
                  recordId,
                  JSON.stringify(source[k]),
                  version,
                ]);
                effects.archivedValues++;
              } else if (savedValue.get(id, oldIDs[path], recordId))
                retired.push([id, oldIDs[path], recordId, "null", version]);
            }
            if (ids[path] !== oldIDs[path]) delete targetData[k];
          }
        for (const [path, f] of after)
          if (f.scope === scope) {
            const k = f.key,
              old = before.get(priorKey.get(ids[path]));
            if (!before.has(path))
              check(!Object.hasOwn(source, k), "A stored property already uses " + path);
            if (old && Object.hasOwn(source, old.key)) targetData[k] = source[old.key];
            else if (!old && target) {
              const saved = savedValue.get(id, ids[path], recordId);
              if (saved && saved.value !== "null") {
                targetData[k] = JSON.parse(saved.value);
                effects.restoredValues++;
              }
            }
            if (targetData[k] == null && defaults.has(path)) {
              targetData[k] = defaults.get(path);
              effects.filledValues++;
            }
            check(
              !f.required || (targetData[k] != null && String(targetData[k]).trim()),
              "Missing " +
                path +
                " on " +
                row.id +
                ". Add a verified backfill or keep it optional.",
            );
            if (f.target && targetData[k] != null)
              check(
                row.id !== targetData[k] && lookup.get(targetData[k])?.type === f.target,
                "Invalid link " + path + " on " + row.id,
              );
          }
        try {
          project(targetData, tuples);
        } catch (e) {
          throw Error(row.id + ": " + e.message);
        }
      }
      migrate(event ? "activity." : "", orig, data, row.id, event ? d.log : d.fields);
      if (!event) {
        check(
          !d.states.length || d.states.includes(data.status),
          "Missing or invalid saved status on " + row.id,
        );
        check(!!orig.bags === !!d.stock, "Existing items require compatible inventory.");
        if (d.stock)
          data.bags = orig.bags.map((b) => {
            const unit = { ...b };
            check(d.states.includes(b.status), "Invalid inventory status");
            migrate("inventory.", b, unit, row.id + ":" + b.id, d.stock.fields);
            return unit;
          });
        if (data.strava)
          check(
            d.sourceKey && data[d.sourceKey] === orig[registry.types[id].sourceKey],
            "Preserve imported identity and splits.",
          );
        if (data.recorded || data.mediaKey)
          check(
            d.poster && data[d.poster] === orig[registry.types[id].poster],
            "Keep recorded media identity.",
          );
        if (d.stock && data.status !== bagStatus(data.bags, d))
          throw Error("Inventory order would change saved status.");
        const error = validate(data, { [id]: d });
        check(!error, error);
        if (d.hierarchy && data[d.hierarchy.parent]) {
          const parent = rows.find(
            (r) => r.id === data[d.hierarchy.parent] && r.kind === "item",
          );
          const previousKey = before.get(priorKey.get(ids[d.hierarchy.parent]))?.key;
          check(
            parent && parent.id !== row.id && !JSON.parse(parent.body)[previousKey],
            "Invalid parent relationship.",
          );
        }
      }
      if (!same(data, orig)) changes.push([JSON.stringify(data), row.id]);
    }
    effects.changedRecords = changes.length;
    check(
      !same(current.definition, def) || changes.length || target,
      "No changes to apply.",
    );
    const stamp = rows.map((r) => [r.id, r.revision]);
    return {
      id,
      def,
      compiled,
      current,
      version,
      ids,
      oldIDs,
      effects,
      stamp,
      changes,
      retired,
    };
  }
  function preview(input) {
    const { def, compiled, effects, stamp, version } = plan(input);
    const preview = describe(def.id, "create", {
      types: { [def.id]: compiled.type },
      domains: { [def.id]: compiled.guide },
    });
    return { definition: def, version, effects, stamp, preview };
  }
  function apply(input, stamp) {
    const first = plan(input);
    check(same(first.stamp, stamp), "Records changed since preview. Preview again.");
    const snapshot = first.changes.length ? backup(db, path) : undefined;
    db.exec("BEGIN IMMEDIATE");
    try {
      const {
        id,
        def,
        compiled,
        current,
        version,
        ids,
        oldIDs,
        effects,
        changes,
        retired,
        stamp: actual,
      } = plan(input);
      check(same(actual, stamp), "Records changed since preview. Preview again.");
      const disk = db
        .prepare("SELECT definition FROM domain_definitions WHERE id=?")
        .get(id);
      check(
        (disk ? JSON.parse(disk.definition)._version || 1 : 1) === current.version,
        "Domain changed in another process.",
      );
      adapter?.commit(db, current, def, changes);
      const now = new Date().toISOString();
      if (current.version === 1)
        insert.run(
          id,
          1,
          JSON.stringify(current.definition),
          JSON.stringify(oldIDs),
          now,
          "{}",
        );
      const archive = db.prepare("INSERT INTO domain_retired VALUES(?,?,?,?,?)");
      for (const args of retired) archive.run(...args);
      const update = db.prepare(
        "UPDATE records SET body=?,revision=revision+1,updated=? WHERE id=?",
      );
      for (const [body, key] of changes) update.run(body, now, key);
      db.prepare(
        "INSERT INTO domain_definitions VALUES(?,?) ON CONFLICT(id) DO UPDATE SET definition=excluded.definition",
      ).run(id, JSON.stringify({ ...def, _version: version }));
      if (snapshot) effects.backup = snapshot;
      insert.run(
        id,
        version,
        JSON.stringify(def),
        JSON.stringify(ids),
        now,
        JSON.stringify(effects),
      );
      db.exec("COMMIT");
      register(registry, def, compiled, version);
      return {
        saved: true,
        collection: id,
        operation: "migrateDomain",
        version,
        effects,
        readBack: "describe",
      };
    } catch (e) {
      if (db.isTransaction) db.exec("ROLLBACK");
      throw e;
    }
  }
  // Use the same stable field identities as retirement and restore. A new field
  // with a recycled name must never inherit an unrelated explanation.
  const cache = new WeakMap();
  function enrichmentSlots(type) {
    if (!cache.has(type)) {
      const def = type.definition;
      const ids =
        type.version === 1
          ? initial(def)
          : lineage(versionRow.get(def.id, type.version), def);
      cache.set(
        type,
        new Map(
          [...type.enrichmentTargets].map(([target, field]) => [
            target,
            field === null ? "artwork" : ids[field],
          ]),
        ),
      );
    }
    return cache.get(type);
  }
  return { inspect, preview, apply, enrichmentSlots };
}
