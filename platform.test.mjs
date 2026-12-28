import test from "node:test";
import assert from "node:assert/strict";
import { start } from "./server.mjs";
import { session, install } from "./install.mjs";
import { examples, explainFixture } from "./fixtures.mjs";
import { mkdtempSync } from "node:fs";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openStore } from "./storage.mjs";
test("A fresh library has zero collections. All six examples work under new IDs entirely through stdio", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "keeper-empty-"));
  const server = start({ directory });
  await once(server, "listening");
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port;
  await session(url, async (call, client) => {
    assert.deepEqual(await call("collections"), []);
    assert.equal((await client.listTools()).tools.length, 9);
    assert((await call("design_domain")).capabilities.pace);
    for (const [i, source] of examples.entries()) {
      const collection = "demo_" + i,
        definition = { ...source, id: collection };
      const result = await install(call, definition);
      assert.deepEqual(result.definition, definition);
      const spec = await call("describe", { collection });
      const first = await call("prepare", spec.example);
      assert.equal(first.ready, first.enrichment.unresolved.length === 0);
      assert.deepEqual(
        first.enrichment.unresolved,
        spec.enrichment.targets.filter(
          (t) => t === "artwork" || !Object.hasOwn(spec.example.fields, t.slice(7)),
        ),
      );
      const draft = await call("prepare", explainFixture(spec.example, first));
      assert(draft.ready);
      const saved = await call("commit", { draftId: draft.draftId });
      const [read] = await call(collection, { id: saved.id });
      assert.deepEqual(
        read.enrichmentGaps || [],
        first.enrichment.unresolved.map((target) => ({
          target,
          reason: "The fictional test fixture provides no evidence for " + target,
        })),
      );
      assert.equal(read.title, spec.example.fields.title);
      const overview = await call("overview", { collection });
      assert.equal(overview.summary.items, 1);
      if (definition.experience.groupBy)
        assert.equal(overview.groupBy, definition.experience.groupBy);
      if (definition.summary.showAverage) {
        assert(overview.additive);
        assert.equal(overview.summary.metrics[0].display, "average");
      }
    }
    assert.equal((await client.listTools()).tools.length, 15);
    const d = structuredClone(examples.find((d) => d.capabilities.includes("pace")));
    d.id = "laps";
    d.fields.find((f) => f.key === "distanceKm").key = "kilometres";
    d.bindings = [{ role: "distanceKm", field: "kilometres" }];
    d.identity = d.identity.map((k) => (k === "distanceKm" ? "kilometres" : k));
    d.summary.measures[0] = "kilometres";
    d.summary.dimensions[1].field = "kilometres";
    d.experience.measure = "kilometres";
    delete d.sample;
    await install(call, d);
    const draft = await call("prepare", {
      collection: d.id,
      fields: {
        title: "Lunch",
        status: "Run",
        runDate: "2024-06-02",
        kilometres: 5,
        movingSeconds: 1500,
      },
    });
    await call("commit", { draftId: draft.draftId });
    assert.equal((await call("laps", {}))[0].paceSecondsPerKm, 300);
    const unrelated = {
      id: "scotch",
      label: "Office supplies",
      unit: "pen",
      purpose: "Inventory",
      fields: [{ key: "profile", label: "Shape", kind: "text" }],
    };
    await install(call, unrelated);
    assert.deepEqual(
      Object.keys(
        (await call("describe", { collection: "scotch" })).fields.properties,
      ).includes("flavourScores"),
      false,
    );
  });
  const db = openStore(join(directory, "keeper.sqlite"));
  assert.equal(db.registry.definitions.length, 8);
  db.close();
});

test("An original item field, its namesake on a log, and nested inventory migrate independently", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "keeper-nested-"));
  const server = start({ directory });
  await once(server, "listening");
  t.after(() => server.close());
  await session("http://127.0.0.1:" + server.address().port, async (call) => {
    const save = async (name, data) =>
      call("commit", { draftId: (await call(name, data)).draftId });
    const itemDef = structuredClone(examples.find((d) => d.inventory)),
      collection = itemDef.id;
    itemDef.enrichment = { enabled: false };
    itemDef.activity.fields.push({
      key: "origin",
      kind: "text",
      label: "Activity origin",
    });
    await install(call, itemDef);
    const saved = await save("prepare", {
      collection,
      fields: { title: "Test", origin: "West", bag: { status: "Open", weight: 123 } },
    });
    const [row] = await call(collection, { id: saved.id });
    await save("prepare", {
      collection,
      operation: "log",
      itemId: row.id,
      revision: row.revision,
      fields: { origin: "East", bagId: row.bags[0].id, date: "2024-03-01" },
    });
    const definition = structuredClone(itemDef);
    definition.fields.find((f) => f.key === "origin").key = "country";
    definition.experience.byline = ["roaster", "country"];
    definition.experience.groupBy = "country";
    for (const block of definition.experience.detail)
      block.fields = block.fields.map((key) => (key === "origin" ? "country" : key));
    definition.identity = definition.identity.map((k) =>
      k === "origin" ? "country" : k,
    );
    definition.summary.breakdowns[1] = "country";
    definition.inventory.fields = definition.inventory.fields.filter(
      (f) => f.key !== "weight",
    );
    const version = await save("migrate_domain", {
      collection,
      baseVersion: 1,
      definition,
      renames: [{ from: "origin", to: "country" }],
      retire: ["inventory.weight"],
    });
    assert.equal(version.effects.archivedValues, 1);
    const [updated] = await call(collection, { id: row.id });
    assert.equal(updated.country, "West");
    assert.equal(updated.bags[0].weight, undefined);
    assert.equal((await call("history", {}))[0].origin, "East");
    await save("migrate_domain", { collection, baseVersion: 2, restoreVersion: 1 });
    const [restored] = await call(collection, { id: row.id });
    assert.equal(restored.origin, "West");
    assert.deepEqual(restored.bags, row.bags);
    assert.equal((await call("history", {}))[0].origin, "East");
  });
});
