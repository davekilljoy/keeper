import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { start } from "./fixtures.mjs";
import { snapshot, restore } from "./recovery.mjs";
import { openStore } from "./storage.mjs";
import { domainExample } from "./public/domain.js";
import { agentApi } from "./agent.mjs";
import { overview } from "./public/overview.js";
import { types } from "./fixtures.mjs";

test("An agent designs, previews and publishes a domain, discovers and uses its own reader, then restores a backup", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "keeper-domains-"));
  const server = start({ directory: dir, localOnly: true });
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port;
  t.after(() => server.close());
  const connect = async (scope) => {
    const client = new Client({ name: "builder", version: "1.0" });
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [
          fileURLToPath(new URL("./mcp/stdio.mjs", import.meta.url)),
          "--write",
          ...(scope ? ["--collection", scope] : []),
        ],
        env: { KEEPER_LOCAL_URL: url },
      }),
    );
    t.after(() => client.close());
    const call = async (name, args = {}, error) => {
      const r = await client.callTool({ name: "keeper__" + name, arguments: args });
      if (error) {
        assert(r.isError);
        assert.match(r.content[0].text, error);
        return;
      }
      assert(!r.isError, r.content[0].text);
      return r.structuredContent.data;
    };
    return { call, client };
  };
  const { client, call } = await connect();
  const lib = async () => (await fetch(url + "/api/library")).json();
  const { example } = await call("design_domain");
  assert.deepEqual(example, domainExample);
  const { experience, ...simple } = example;
  const auto = await call("design_domain", { definition: simple });
  assert(auto.suggestions.length && auto.definition.experience.detail.length);
  await call("design_domain", { definition: { ...example, id: "coffee" } }, /existing/);
  await call(
    "design_domain",
    { definition: { ...example, experience: { ...experience, html: "<script>" } } },
    /additional/,
  );
  const draft = await call("design_domain", { definition: example });
  assert(draft.previewUrl.startsWith(url + "/design.html#"));
  const preview = await (
    await fetch(url + "/api/domain-preview/" + draft.draftId)
  ).json();
  assert.deepEqual(preview.definition, example);
  assert.equal((await lib()).definitions.some(d=>d.id===example.id), false);
  const list = async () => (await client.listTools()).tools.map((t) => t.name);
  assert(!(await list()).includes("keeper__keyboards"));
  const publish = { draftId: draft.draftId };
  assert.equal((await call("commit", publish)).operation, "createDomain");
  assert((await call("commit", publish)).replayed);
  await call("commit", { draftId: auto.draftId }, /existing/);
  assert((await list()).includes("keeper__keyboards"));
  const collection = "keyboards";
  assert((await call("describe", { collection })).fields.required.includes("layout"));
  const { call: scoped } = await connect(collection);
  await scoped("design_domain", {}, /Unknown Keeper tool/);
  await scoped("overview", { collection: "coffee" }, /limited/);
  const prepare = (fields) => call("prepare", { collection, fields,
    omissions: [{ target: "artwork", reason: "No photo exists for this fictional keyboard." }],
  });
  const base = {
    title: "First",
    layout: "TKL",
    maker: "Demo",
    sound: 4,
    comfort: 0,
    response: 3,
  };
  assert.deepEqual((await prepare({ title: "Missing" })).missing, ["fields.layout"]);
  await call("prepare", { collection, fields: { ...base, sound: 6 } }, /range/);
  await call(
    "prepare",
    { collection, fields: { ...base, donor: "missing" } },
    /existing/,
  );
  const save = async (fields) =>
    call("commit", { draftId: (await prepare(fields)).draftId });
  const first = await save(base);
  assert.equal((await prepare(base)).candidates[0].id, first.id);
  const second = await save({
    ...base,
    title: "Second",
    layout: "Full",
    donor: first.id,
    comfort: 4,
  });
  assert.equal((await scoped(collection, { layout: "Full" }))[0].donor, first.id);
  const log = await call("prepare", {
    operation: "log",
    collection,
    itemId: second.id,
    revision: 1,
    fields: { date: "2025-01-01", work: "Cleaned" },
  });
  await call("commit", { draftId: log.draftId });
  assert.equal((await call("history"))[0].work, "Cleaned");
  const report = await scoped("overview", {
    collection,
    groupBy: "layout",
    measure: "comfort",
    limit: 1,
  });
  assert.equal(report.total.mean, 2);
  assert.equal(report.nextOffset, 1);
  const copy = join(dir, "backup.sqlite");
  snapshot(join(dir, "keeper.sqlite"), copy);
  const restored = join(dir, "independent");
  restore(copy, restored);
  const fresh = openStore(join(restored, "keeper.sqlite"));
  assert(fresh.registry.types.keyboards);
  assert.equal(fresh.list("item").length, 2);
  fresh.close();
  const empty = openStore(":memory:");
  assert(!empty.registry.types.keyboards);
  empty.close();
});
test("Definition validation blocks unsafe names, inconsistent bindings, late commits and invalid log entries", (t) => {
  const db = openStore(":memory:");
  t.after(() => db.close());
  let now = 0;
  const a = agentApi(db, () => now);
  const def = {
    id: "plants",
    label: "Plants",
    unit: "plant",
    purpose: "Track specimens.",
    fields: [{ key: "height", label: "Height", kind: "number", required: true }],
  };
  const design = (definition) => a.designDomain({ definition });
  for (const bad of [
    { id: "constructor" },
    { id: "history" },
    { id: "../bad" },
    { fields: [{ key: "id", kind: "text", label: "Collision" }] },
    { fields: [...def.fields, ...def.fields] },
    { experience: { layout: "list", filters: ["missing"], detail: [] } },
    {
      experience: {
        layout: "list",
        detail: [{ title: "Invalid", kind: "radar", fields: ["height"] }],
      },
    },
  ])
    assert.throws(() => design({ ...def, ...bad }));
  const expired = design(def);
  now += 16 * 60000;
  assert(!a.previewDomain(expired.draftId));
  assert.throws(() => a.commit({ draftId: expired.draftId }), /expired/);
  a.commit({ draftId: design(def).draftId });
  assert.throws(
    () => db.save("plants", { type: "plants", id: "p", title: "One" }),
    /height/,
  );
  const r = db.save("plants", { type: "plants", id: "p", title: "One", height: 0 });
  assert.equal(r.height, 0);
  assert.throws(
    () => a.prepare({ collection: "plants", operation: "log", fields: {} }),
    /no activity/,
  );
  assert.throws(
    () =>
      db.save("history", {
        type: "plants",
        id: "evt",
        title: "One",
        itemId: "p",
        date: "2025-01-01",
      }),
    /activity/,
  );
});
test("Overview counts the full selection and separates preferences, bags, brew ratings, unknowns and tied flavours", () => {
  const coffees = Array.from({ length: 115 }, (_, i) => ({
    type: "coffee",
    id: String(i),
    origin: i % 2 ? "A" : "B",
    favourite: i < 3,
    rating: i < 2 ? i * 4 : undefined,
    archived: i === 114,
    bags: [{ status: "Finished", weight: 250 }, { status: "Open" }],
  }));
  const history = [
    { type: "coffee", itemId: "0", rating: 5 },
    { type: "coffee", itemId: "0", rating: 4 },
    { type: "coffee", itemId: "114", rating: 2 },
  ];
  const report = (opts) =>
    overview(types.coffee, coffees, history, { collection: "coffee", ...opts });
  assert.equal(report({}).total.count, 114);
  assert.equal(report({ favourite: true }).total.mean, 2);
  assert.equal(report({ favourite: true }).total.missing, 1);
  assert.equal(report({ minRating: 4 }).total.count, 1);
  assert.equal(report({ source: "activity" }).total.mean, 4.5);
  assert.equal(report({ source: "bags", measure: "weight" }).total.sum, 28500);
  assert.equal(report({ source: "bags", measure: "weight" }).total.missing, 114);
  const scotch = overview(
    types.scotch,
    [{ type: "scotch", predominantFlavours: ["Smoke", "Fruit"] }],
    [],
    { collection: "scotch", groupBy: "predominantFlavours" },
  );
  assert.equal(scotch.groupCount, 2);
  assert.equal(scotch.total.count, 1);
});
