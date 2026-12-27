// Optional one-time reader for extension-only v2 libraries. Normal startup never imports it.
// An operator supplies complete declarations exported from an independent MCP library.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { slots } from "./migrations.mjs";
import { start } from "./server.mjs";

export function legacyAdapter(bundle) {
  const requested = new Map(bundle.exports.map((def) => [def.id, def]));
  assert.equal(requested.size, bundle.exports.length);
  const originals = new Map();
  function expand(old, definition) {
    assert.equal(old.id, definition.id);
    assert.equal(old.label, definition.label);
    assert.deepEqual(old.fields, []);
    assert.deepEqual(old.activity.fields, []);
    assert.deepEqual(old.experience.detail, []);
    const { sample, reader, ...base } = definition;
    return {
      ...base,
      ...old,
      experience: { ...base.experience, ...old.experience, detail: base.experience.detail },
      fields: base.fields,
      activity: { ...base.activity, ...old.activity, fields: base.activity.fields },
      summary: base.summary,
    };
  }
  return {
    load(db, raw) {
      const def = requested.get(raw.id);
      if (!def || raw._version !== 2) return raw;
      if (bundle.library) {
        const hash = createHash("sha256")
          .update(
            JSON.stringify(
              db.prepare("SELECT id,revision,updated FROM records ORDER BY id").all(),
            ),
          )
          .digest("hex");
        assert.equal(hash, bundle.library, "Library changed since rehearsal.");
      }
      const history = db
        .prepare("SELECT * FROM domain_versions WHERE domain=? ORDER BY version")
        .all(raw.id);
      assert.deepEqual(
        history.map((r) => r.version),
        [1, 2],
      );
      assert.deepEqual({ ...JSON.parse(history[1].definition), _version: 2 }, raw);
      assert(!db.prepare("select 1 from domain_retired where domain=?").get(raw.id));
      for (const r of history) {
        assert.deepEqual(JSON.parse(r.lineage), {});
        expand(JSON.parse(r.definition), def);
      }
      originals.set(raw.id, raw);
      return expand(raw, def);
    },
    // Only called inside the transaction of an approved keeper__commit.
    commit(db, current, next, changes) {
      const id = current.collection,
        original = originals.get(id);
      if (!original || current.version !== 2) return;
      const def = requested.get(id);
      assert.deepEqual(
        next,
        def,
        "Only the reviewed complete definition may be published.",
      );
      assert.equal(changes.length, 0, "Legacy conversion must preserve all records.");
      assert.deepEqual(
        JSON.parse(
          db.prepare("SELECT definition FROM domain_definitions WHERE id=?").get(id)
            .definition,
        ),
        original,
      );
      db.exec(
        "CREATE TABLE IF NOT EXISTS pre_portable_versions AS SELECT * FROM domain_versions WHERE 0; CREATE TABLE IF NOT EXISTS pre_portable_definitions AS SELECT * FROM domain_definitions WHERE 0;",
      );
      db.prepare(
        "INSERT INTO pre_portable_versions SELECT * FROM domain_versions WHERE domain=?",
      ).run(id);
      db.prepare(
        "INSERT INTO pre_portable_definitions SELECT * FROM domain_definitions WHERE id=?",
      ).run(id);
      for (const row of db
        .prepare("SELECT version,definition FROM domain_versions WHERE domain=?")
        .all(id)) {
        const full = expand(JSON.parse(row.definition), def);
        const lineage = Object.fromEntries(
          [...slots(full).keys()].map((key) => [key, "1:" + key]),
        );
        db.prepare(
          "UPDATE domain_versions SET definition=?,lineage=? WHERE domain=? AND version=?",
        ).run(JSON.stringify(full), JSON.stringify(lineage), id, row.version);
      }
    },
  };
}
if (import.meta.main) {
  const [directory, file] = process.argv.slice(2);
  if (!directory || !file)
    throw Error("Specify the existing library directory and reviewed export file.");
  const host = process.env.HOST || "127.0.0.1";
  start({
    directory,
    port: Number(process.env.KEEPER_PORT || 5188),
    host,
    localOnly: true,
    adapter: legacyAdapter(JSON.parse(readFileSync(file))),
  });
}
