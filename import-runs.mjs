import {registryFor} from "./domains.mjs";
import runDefinition from "./examples/runs.json" with {type:"json"};
const sampleRegistry=registryFor([runDefinition]);
// File-only, one-time migration. Never ask Strava to refresh or update.
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { clean } from "./storage.mjs";

const sports = { Run: "Run", TrailRun: "Trail run", VirtualRun: "Virtual run" };
const keys = [
  "start_date",
  "start_date_local",
  "timezone",
  "average_speed",
  "max_speed",
  "average_cadence",
  "calories",
  "suffer_score",
  "workout_type",
  "trainer",
  "description",
];
const splitKeys = [
  "split",
  "lap_index",
  "name",
  "distance",
  "moving_time",
  "elapsed_time",
  "elevation_difference",
  "total_elevation_gain",
  "average_heartrate",
  "max_heartrate",
  "average_speed",
  "average_grade_adjusted_speed",
  "average_cadence",
  "pace_zone",
];
function pick(source, fields) {
  return Object.fromEntries(
    fields
      .filter((k) => ["number", "string", "boolean"].includes(typeof source[k]))
      .map((k) => [k, source[k]]),
  );
}
export function runRecord(row) {
  assert(
    Number.isSafeInteger(row.id) &&
      row.id > 0 &&
      Number.isFinite(Date.parse(row.start_date)),
  );
  assert(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d/.test(row.start_date_local));
  assert(Number.isFinite(row.distance) && row.distance > 0);
  const item = clean(
    {
      id: "strava-" + row.id,
      type: "runs",
      stravaId: String(row.id),
      title: row.name,
      status: sports[row.sport_type || row.type],
      runDate: row.start_date_local.slice(0, 10),
      distanceKm: Number((row.distance / 1000).toFixed(4)),
      movingSeconds: row.moving_time,
      elapsedSeconds: row.elapsed_time,
      elevationM: row.total_elevation_gain,
      avgHeartRate: row.average_heartrate,
      maxHeartRate: row.max_heartrate,
    },
    false,sampleRegistry,
  );
  assert.equal(
    Math.round(item.distanceKm * 10000),
    Math.round(row.distance * 10),
  );
  item.strava = pick(row, keys);
  for (const key of ["splits_metric", "splits_standard", "laps"]) {
    if (Array.isArray(row[key]))
      item.strava[key] = row[key].map((s) => pick(s, splitKeys));
  }
  return item;
}

export function copyRuns(path, rows) {
  const items = rows.map(runRecord);
  assert.equal(new Set(items.map((i) => i.stravaId)).size, rows.length);
  const db = new DatabaseSync(path);
  const imported = new Date().toISOString();
  try {
    db.exec("PRAGMA busy_timeout=3000; BEGIN IMMEDIATE");
    const insert = db.prepare(
      "INSERT INTO records(id,kind,type,body,revision,created,updated) VALUES(?, 'item','runs',?,1,?,?)",
    );
    const original = db.prepare(
      "INSERT INTO originals(id,origin,original_id,snapshot,imported) VALUES(?,'strava',?,?,?)",
    );
    const duplicate = db.prepare(
      "SELECT id FROM records WHERE kind='item' AND type='runs' AND json_extract(body,'$.stravaId')=?",
    );
    const check = db.prepare(
      "SELECT body,snapshot FROM records JOIN originals USING(id) WHERE records.id=?",
    );
    for (const [n, item] of items.entries()) {
      assert(
        !duplicate.get(item.stravaId),
        "Strava activity already in Keeper",
      );
      insert.run(item.id, JSON.stringify(item), imported, imported);
      original.run(item.id, item.stravaId, JSON.stringify(rows[n]), imported);
      const result = check.get(item.id);
      assert.deepEqual(JSON.parse(result.body), item);
      assert.deepEqual(JSON.parse(result.snapshot), rows[n]);
    }
    assert.equal(
      db.prepare("PRAGMA integrity_check").get().integrity_check,
      "ok",
    );
    assert.equal(db.prepare("PRAGMA foreign_key_check").all().length, 0);
    db.exec("COMMIT");
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  } finally {
    db.close();
  }
}
