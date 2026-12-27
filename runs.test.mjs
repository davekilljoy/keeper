import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { openStore } from "./fixtures.mjs";
import { copyRuns, runRecord } from "./import-runs.mjs";
import { activityFor } from "./public/model.js";
import {types} from "./fixtures.mjs";
import { seconds, clock, pace } from "./public/running.js";
import { tools } from "./fixtures.mjs";
const row = {
  id: 12345,
  name: "Night run",
  sport_type: "TrailRun",
  start_date: "2023-01-02T02:00:00Z",
  start_date_local: "2023-01-01T18:00:00Z",
  distance: 5000.1,
  moving_time: 1500,
  elapsed_time: 1510,
  total_elevation_gain: 0,
  splits_metric: [{ distance: 1000, moving_time: 295, privateField: "omit" }],
};
test("Runs preserve local dates, precision, zero elevation and absent measurements", () => {
  const run = runRecord(row);
  assert.equal(run.runDate, "2023-01-01");
  assert.equal(activityFor([run], [],types)[0].date, "2023-01-01");
  assert.equal(run.status, "Trail run");
  assert.equal(run.distanceKm, 5.0001);
  assert.equal(run.elevationM, 0);
  assert.equal(run.avgHeartRate, undefined);
  assert.equal(clock(pace(run)), "5:00");
  assert.equal(seconds("1:03:09"), 3789);
  assert.equal(clock(3789), "1:03:09");
  assert(Number.isNaN(seconds("2:72")));
  assert.throws(() => runRecord({ ...row, elapsed_time: 1499 }), /shorter/);
  const fields = tools.find((t) => t.name === "runs").result.fields;
  for (const f of ["strava", "paceSecondsPerKm", "runDate", "stravaId"])
    assert(fields.includes(f));
});
test("A duplicate rolls back the batch. Imported details survive later edits", () => {
  const file = path.join(
    mkdtempSync(path.join(os.tmpdir(), "keeper-runs-")),
    "keeper.sqlite",
  );
  openStore(file).close();
  copyRuns(file, [row]);
  assert.throws(() => copyRuns(file, [{ ...row, id: 654321 }, row]), /already/);
  const db = openStore(file);
  try {
    const [run] = db.list("item");
    assert.equal(db.list("item").length, 1);
    const saved = db.save("runs", {
      ...run,
      shoes: "Shoe A",
      strava: { privateField: 1 },
    });
    assert.equal(saved.shoes, "Shoe A");
    assert.deepEqual(saved.strava.splits_metric, [
      { distance: 1000, moving_time: 295 },
    ]);
    assert.throws(
      () => db.save("runs", { ...saved, stravaId: "9999" }),
      /original/,
    );
    assert.throws(
      () => db.save("runs", { ...run, id: "other", revision: 0 }),
      /already/,
    );
    assert.throws(
      () => db.save("runs", { ...saved, movingSeconds: 1.5 }),
      /Moving time/,
    );
    assert.throws(
      () => db.save("runs", { ...saved, stravaId: "123/a" }),
      /Strava activity/,
    );
    assert.throws(() => db.save("runs", run), /changed/);
  } finally {
    db.close();
  }
});
