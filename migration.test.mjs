import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { start, explainFixture } from "./fixtures.mjs";
import { openStore } from "./storage.mjs";
import { agentApi } from "./agent.mjs";
import { once } from "node:events";
import { catalog } from "./mcp/catalog.mjs";
import { snapshot, restore, verify } from "./recovery.mjs";
import { summarize, collectiveSchema } from "./public/collective.js";
import { types } from "./fixtures.mjs";

test("Versioned shape, stale data, cross-version links, logs, retirement and rollback preserve later edits", () => {
  const dir = mkdtempSync(join(tmpdir(), "keeper-version-"));
  const file = join(dir, "keeper.sqlite");
  let db = openStore(file);
  let agent = agentApi(db);
  const commit = (d) => agent.commit({ draftId: d.draftId });
  const collection = "wines";
  const def = {
    id: collection,
    label: "Wines",
    unit: "wine",
    purpose: "Find shared origins.",
    fields: [
      { key: "region", label: "Region", kind: "text" },
      { key: "year", kind: "number", label: "Year" },
    ],
    activity: {
      label: "Tasting",
      action: "Log tasting",
      fields: [{ key: "aroma", label: "Aroma", kind: "text" }],
    },
    enrichment: { artwork: false },
    experience: { layout: "list", artwork: true, filters: ["region"], detail: [] },
    summary: { breakdowns: ["region"], measures: ["year"] },
  };
  commit(agent.designDomain({ definition: def }));
  const add = (fields) => commit(agent.prepare({ collection, fields }));
  const a = add({ title: "First", region: "West", year: 2009 });
  const log = commit(
    agent.prepare({
      collection,
      operation: "log",
      revision: 1,
      itemId: a.id,
      fields: { date: "2020-01-01", aroma: "Cherry" },
    }),
  );
  db.putArt(a.id, "image/png", Buffer.from("preserve"));
  const edit = (fields) =>
    agent.prepare({
      collection,
      itemId: a.id,
      revision: db.list("item").find((r) => r.id === a.id).revision,
      operation: "update",
      fields,
    });
  const old = edit({ year: 2011 });
  const change = (options) => agent.migrateDomain({ collection, ...options });
  const ui = change({
    baseVersion: 1,
    definition: { ...def, experience: { ...def.experience, layout: "grid" } },
  });
  assert.equal(ui.effects.changedRecords, 0);
  assert.equal(commit(ui).version, 2);
  assert(commit(ui).replayed);
  assert.throws(() => commit(old), /Collection changed/);
  assert.equal(db.list("item")[0].revision, 1);
  const next = structuredClone(def);
  next.fields[0].key = "origin";
  next.fields.pop();
  next.activity.fields[0].key = "nose";
  next.experience.filters = ["origin"];
  next.summary = { breakdowns: ["origin"], measures: [] };
  const changes = {
    baseVersion: 2,
    definition: next,
    renames: [
      { from: "region", to: "origin" },
      { from: "aroma", to: "nose" },
    ],
  };
  assert.throws(() => change(changes), /retire/);
  changes.retire = ["year"];
  const stale = change(changes);
  commit(edit({ notes: "Newer note" }));
  assert.throws(() => commit(stale), /changed/);
  const draft = change(changes);
  assert.equal(draft.effects.archivedValues, 1);
  const applied = commit(draft);
  assert(existsSync(join(dir, applied.effects.backup)));
  assert.equal(verify(join(dir, applied.effects.backup)).items, 1);
  assert.equal(db.list("event")[0].nose, "Cherry");
  assert.equal(db.list("item")[0].origin, "West");
  commit(edit({ origin: "South" }));
  const second = add({ title: "Second", origin: "North" });
  const copy = join(dir, "copy.sqlite");
  snapshot(file, copy);
  db.close();
  const target = join(dir, "restored");
  restore(copy, target);
  db = openStore(join(target, "keeper.sqlite"));
  agent = agentApi(db);
  assert.equal(change({}).version, 3);
  const undo = change({ baseVersion: 3, restoreVersion: 1 });
  assert.equal(undo.effects.restoredValues, 1);
  assert.equal(commit(undo).version, 4);
  assert.equal(change({}).history.length, 4);
  const row = db.list("item").find((r) => r.id === a.id);
  assert.equal(row.year, 2009);
  assert.equal(row.region, "South");
  assert.equal(row.notes, "Newer note");
  assert.equal(db.list("item").find((r) => r.id === second.id).region, "North");
  assert.equal(db.list("event")[0].aroma, "Cherry");
  assert.equal(db.list("event")[0].id, log.id);
  assert.equal(Buffer.from(db.art(a.id).data).toString(), "preserve");
  const bad = structuredClone(def);
  bad.fields[1].max = 1800;
  assert.throws(() => change({ baseVersion: 4, definition: bad }), /Year/);
  assert.equal(change({}).version, 4);
  db.save(collection, { ...row, year: undefined });
  assert.equal(db.list("item").find((r) => r.id === a.id).year, undefined);
  commit(change({ baseVersion: 4, restoreVersion: 3 }));
  const backAgain = change({ baseVersion: 5, restoreVersion: 1 });
  assert.equal(backAgain.effects.restoredValues, 0);
  commit(backAgain);
  assert.equal(db.list("item").find((r) => r.id === a.id).year, undefined);
  db.close();
});
test("MCP migrations extend published definitions, validate all rows, forbid scoped calls and detect stale forms", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "keeper-v2-"));
  const server = start({ directory: dir });
  await once(server, "listening");
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port;
  const endpoint = catalog(url);
  const call = async (name, args) =>
    (await endpoint.call("keeper__" + name, args, { allowWrite: true })).data;
  const collection = "board_games";
  const scope = catalog(url, collection);
  await assert.rejects(scope.call("keeper__migrate_domain", { collection }), /Unknown/);
  const save = async (draft) => call("commit", { draftId: draft.draftId });
  const input = {
    collection,
    fields: {
      title: "New",
      gameKind: "base",
      status: "Owned",
      minPlayers: 2,
      maxPlayers: 4,
    },
  };
  const game = await save(
    await call("prepare", explainFixture(input, await call("prepare", input))),
  );
  const startVersion = await call("migrate_domain", { collection });
  const definition = startVersion.definition;
  definition.fields.push({ key: "shelf", kind: "text", label: "Shelf", required: true });
  definition.summary = { breakdowns: ["shelf", "gameKind", "playerCounts"] };
  definition.experience.detail = [
    { kind: "facts", title: "Location", fields: ["shelf"] },
  ];
  const args = { collection, definition, baseVersion: 1 };
  await assert.rejects(call("migrate_domain", args), /Missing shelf/);
  const draft = await call("migrate_domain", {
    ...args,
    backfill: [{ key: "shelf", value: "A" }],
  });
  assert.match(draft.previewUrl, /design.html/);
  assert.equal(draft.effects.filledValues, 1);
  await save(draft);
  const latest = await call("describe", { collection });
  assert.equal(latest.version, 2);
  assert(latest.fields.properties.minPlayers);
  assert.equal((await call(collection, { id: game.id }))[0].shelf, "A");
  assert.equal(
    (await call("overview", { collection })).summary.distributions[0].entries[0].value,
    "a",
  );
  const resp = await fetch(url + "/api/board_games", {
    method: "PUT",
    headers: { "x-keeper": "1" },
    body: JSON.stringify({ id: game.id, type: collection }),
  });
  assert.equal(resp.status, 409);
  await save(
    await call("migrate_domain", { collection, baseVersion: 2, restoreVersion: 1 }),
  );
  assert.equal((await call(collection, { id: game.id }))[0].minPlayers, 2);
});
test("Collective dimensions match each domain, count each item once per category and keep missing different from zero", () => {
  for (const [id, d] of Object.entries(types))
    assert(collectiveSchema(id, d).breakdowns.length);
  const games = summarize("board_games", types.board_games, [
    { minPlayers: 2, maxPlayers: 3, mechanics: "Trade, trade" },
    { baseGameId: "a", minPlayers: 1, maxPlayers: 6 },
  ]);
  assert.equal(games.distributions.find((b) => b.key === "playerCounts").eligible, 1);
  assert.equal(
    games.distributions.find((b) => b.key === "mechanics").entries[0].count,
    1,
  );
  const coffees = summarize("coffee", types.coffee, [
    {
      flavours: "Cocoa, chocolate, raspberry",
      chocolate: 5,
      fruit: 0,
      floral: 1,
      nut: 2,
      sweetness: 4,
      acidity: 2,
      body: 3,
    },
    {
      flavours: "Chocolate",
      fruit: 3,
      expectedChocolate: 4,
      expectedFruit: 2,
      expectedFloral: 0,
      expectedNut: 1,
      expectedSweetness: 3,
      expectedAcidity: 3,
      expectedBody: 4,
    },
    {},
  ]);
  assert.deepEqual(coffees.distributions[0].entries, [
    { value: "chocolate", count: 2 },
    { value: "fruit", count: 1 },
  ]);
  const personal = coffees.profiles.find((p) => p.keys.includes("fruit"));
  const estimate = coffees.profiles.find((p) => p.keys.includes("expectedFruit"));
  assert.equal(personal.known, 1);
  assert.equal(personal.averages[1], 0);
  assert.equal(estimate.known, 1);
  assert.equal(estimate.averages[1], 2);
  assert.equal(
    summarize("runs", types.runs, [
      { distanceKm: 2, movingSeconds: 660 },
      { distanceKm: 8, movingSeconds: 2400 },
    ]).paceSecondsPerKm,
    306,
  );
  assert.equal(
    summarize("commander", types.commander, [{ colours: "WUR", speed: 3 }, {}]).metrics[0]
      .known,
    1,
  );
  assert.equal(
    summarize("movies", types.movies, [{ year: 2004 }]).distributions[0].entries[0].value,
    "2000s",
  );
});
