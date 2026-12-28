import test from "node:test";
import assert from "node:assert/strict";
import { openStore, explainFixture } from "./fixtures.mjs";
import { agentApi } from "./agent.mjs";
import { describe, domains } from "./fixtures.mjs";
import { types } from "./fixtures.mjs";
import { axes } from "./public/whisky-model.js";
import { tools } from "./fixtures.mjs";
const fixture = (t) => {
  const db = openStore(":memory:");
  t.after(() => db.close());
  let time = 0;
  const api = agentApi(db, () => time);
  const stageFixture = (input) => api.prepare(explainFixture(input, api.prepare(input)));
  const save = (input) => {
    const draft = stageFixture(input);
    assert.equal(draft.ready, true, JSON.stringify(draft));
    const receipt = api.commit({ draftId: draft.draftId });
    assert(receipt.saved);
    return receipt;
  };
  return { ...api, db, save, stageFixture, expire: () => (time += 901000) };
};
test("Every domain has a typed write contract, a matching read projection, a purpose and an example that saves", (t) => {
  const { db, prepare, save } = fixture(t);
  assert.deepEqual(Object.keys(domains).sort(), Object.keys(types).sort());
  for (const [k, d] of Object.entries(types)) {
    const spec = describe(k);
    assert(
      (spec.experience.sections?.length || spec.experience.detail.length) && spec.purpose,
    );
    const reader = tools.find((x) => x.name === k);
    for (const prop of [...spec.derived, "revision"])
      assert(reader.result.fields.includes(prop));
    for (const key of Object.keys(spec.filters))
      assert.deepEqual(reader.inputSchema.properties[key], spec.filters[key]);
    for (const [name] of d.fields)
      assert(
        Object.hasOwn(
          spec.fields.properties,
          name === "profile" ? "flavourScores" : name,
        ),
      );
    for (const op of spec.operations) {
      const c = describe(k, op);
      for (const field of [...c.research, ...c.suggest, ...c.owner, ...c.fields.required])
        assert(Object.hasOwn(c.fields.properties, field), field);
    }
    const blank = prepare({ collection: k, fields: {} });
    assert.deepEqual(
      blank.missing,
      spec.fields.required.map((v) => "fields." + v),
    );
    assert.equal(blank.ready, false);
    const r = save(spec.example);
    const review = prepare(spec.example);
    assert.equal(review.ready, false);
    assert.equal(review.candidates[0].id, r.id);
  }
  assert.equal(db.list("item").length, 6);
});
test("Agent preview handles missing information, unknowns, failed validation, ambiguity, retries and linked games", (t) => {
  const { db, prepare, commit, save, expire, stageFixture } = fixture(t);
  const game = describe("board_games").example;
  const stage = (fields) =>
    stageFixture({ ...game, fields: { ...game.fields, ...fields } });
  assert.throws(() => stage({ foo: true }), /Unknown/);
  assert.throws(() => stage({ archived: true }), /read-only/);
  assert.throws(() => stage({ minPlayers: 5, maxPlayers: 2 }), /Minimum/);
  assert.throws(() => stage({ minMinutes: 20 }), /both ends/);
  assert.throws(() => stage({ sourceUrl: "file:///tmp" }), /sourceUrl/);
  assert.throws(() => stage({ gameKind: "expansion", baseGameId: "x" }), /base game/);
  assert.deepEqual(stage({ gameKind: "expansion" }).missing, ["fields.baseGameId"]);
  const d = stage({ minPlayers: 2, maxPlayers: 4, rating: 0 });
  assert(d.research.includes("rulesUrl") && d.suggest.includes("vibe"));
  assert.deepEqual(db.list("item"), []);
  assert.throws(() => commit({ draftId: d.draftId, fields: {} }), /only/);
  const second = stage({});
  const r = commit({ draftId: d.draftId });
  assert.equal(commit({ draftId: d.draftId }).replayed, true);
  assert.throws(() => commit({ draftId: second.draftId }), /duplicate/);
  save({
    ...game,
    fields: {
      ...game.fields,
      title: "Extra",
      gameKind: "expansion",
      baseGameId: r.id,
    },
  });
  const update = {
    collection: "board_games",
    operation: "update",
    itemId: r.id,
    revision: r.revision,
    fields: { vibe: "Friendly" },
  };
  const other = prepare(update);
  save(update);
  assert.throws(() => commit({ draftId: other.draftId }), /changed/);
  const item = db.list("item").find((i) => i.id === r.id);
  assert.equal(item.vibe, "Friendly");
  assert.equal(item.rating, 0);
  assert.equal(item.minPlayers, 2);
  const exp = stage({ title: "Expires" });
  expire();
  assert.throws(() => commit({ draftId: exp.draftId }), /expired/);
});
test("Bags and brew logs keep their parent, and movie previews never mark a film watched", (t) => {
  const { db, save, prepare, commit } = fixture(t);
  const coffee = save(describe("coffee").example);
  const bag = {
    collection: "coffee",
    operation: "addBag",
    itemId: coffee.id,
    revision: 1,
    fields: { status: "Sealed" },
  };
  save(bag);
  const bags = db.list("item")[0].bags;
  assert.equal(bags.length, 2);
  save({
    ...bag,
    operation: "updateBag",
    bagId: bags[1].id,
    revision: 2,
    fields: { status: "Open" },
  });
  assert.equal(db.list("item")[0].status, "Open");
  const log = {
    ...bag,
    operation: "log",
    revision: 3,
    fields: { date: "2024-10-01", bagId: "unknown", dose: 16.5 },
  };
  assert.throws(() => prepare(log), /bag/);
  save({ ...log, fields: { ...log.fields, bagId: bags[1].id } });
  assert.equal(db.list("event")[0].dose, 16.5);
  const film = save(describe("movies").example);
  const movie = () => db.list("item").find((i) => i.id === film.id);
  const draft = prepare({
    collection: "movies",
    operation: "log",
    itemId: film.id,
    revision: 1,
    fields: { date: "2025-01-02" },
  });
  assert.equal(movie().status, "Watchlist");
  assert.equal(draft.effects.status, "Watched");
  commit({ draftId: draft.draftId });
  assert.equal(movie().status, "Watched");
  assert.equal(db.list("event").length, 2);
});
test("Partial flavour vectors and invented derived fields are rejected", (t) => {
  const { prepare, save, db } = fixture(t);
  const malt = describe("scotch").example;
  const partial = {
    ...malt,
    fields: { ...malt.fields, flavourScores: { Body: 4 } },
  };
  assert.equal(prepare(partial).missing.length, 11);
  assert.throws(
    () =>
      prepare({
        ...malt,
        fields: { ...malt.fields, predominantFlavours: ["Sweet"] },
      }),
    /read-only/,
  );
  const flavourScores = Object.fromEntries(axes.map((k) => [k, k === "Sweet" ? 4 : 0]));
  save({ ...malt, fields: { ...malt.fields, flavourScores } });
  assert.match(db.list("item")[0].profile, /Sweet 4/);
});

test("Coffee requires the photo, both descriptions and all seven estimates, never a personal score", (t) => {
  const { prepare, commit, db } = fixture(t);
  const input = describe("coffee").example;
  const blank = prepare(input);
  assert(!blank.ready && !blank.draftId);
  const gaps = blank.enrichment.unresolved;
  assert(
    gaps.includes("artwork") &&
      gaps.includes("fields.flavours") &&
      gaps.includes("fields.cupNotes"),
  );
  assert.equal(gaps.filter((k) => k.startsWith("fields.expected")).length, 7);
  assert(!gaps.includes("fields.chocolate"));
  const fields = {
    ...input.fields,
    roaster: "Example",
    origin: "Kenya",
    process: "Washed",
    roast: "Light",
    flavours: "Red apple",
    cupNotes: "A bright apple finish.",
    expectedChocolate: 0,
    expectedFruit: 4,
    expectedFloral: 1,
    expectedNut: 0,
    expectedSweetness: 2,
    expectedAcidity: 4,
    expectedBody: 2,
  };
  const explanation = {
    target: "fields.variety",
    reason: "The label and the roaster's listing omit the cultivar.",
  };
  const partial = { collection: "coffee", fields, omissions: [explanation] };
  assert.throws(
    () => prepare({ ...partial, fields: { ...fields, variety: "N/A" } }),
    /placeholder/,
  );
  assert.deepEqual(prepare(partial).enrichment.unresolved, ["artwork"]);
  for (const target of ["fields.roaster", "fields.chocolate", "fields.nonsense", "*"]) {
    assert.throws(
      () => prepare({ ...partial, omissions: [{ ...explanation, target }] }),
      /missing enrichment/,
    );
  }
  for (const reason of ["", "   ", "unknown", "not available", ".............."]) {
    assert.throws(() => prepare({ ...partial, omissions: [{ ...explanation, reason }] }));
  }
  assert.throws(
    () => prepare({ ...partial, omissions: [explanation, { ...explanation }] }),
    /Duplicate/,
  );
  assert.throws(
    () => prepare({ ...partial, enrichment: { enabled: false } }),
    /Unexpected/,
  );
  const artwork = {
    sourceUrl: "https://example.org/label.png",
    base64:
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  };
  const ready = prepare({ ...partial, artwork });
  assert(ready.ready && !db.list("item").length);
  const saved = commit({ draftId: ready.draftId });
  assert.deepEqual(saved.enrichmentGaps, [explanation]);
  assert.deepEqual(db.list("item")[0].enrichmentGaps, [explanation]);
  const update = {
    collection: "coffee",
    operation: "update",
    itemId: saved.id,
    revision: 1,
  };
  const resolved = prepare({ ...update, fields: { variety: "SL28" } });
  assert(resolved.ready && !resolved.enrichment.explained.length);
  commit({ draftId: resolved.draftId });
  assert.equal(db.list("item")[0].enrichmentGaps, undefined);
  assert.equal(db.list("item")[0].expectedChocolate, 0);
});

test("A versioned policy can exempt individual fields, artwork or an entire collection, never required facts", (t) => {
  const { designDomain, migrateDomain, prepare, commit, db } = fixture(t);
  const collection = "lenses";
  const definition = {
    id: collection,
    label: "Lenses",
    unit: "lens",
    purpose: "Pick a lens",
    fields: [
      { key: "brand", label: "Brand", kind: "text", source: "research", required: true },
      { key: "mount", label: "Mount", kind: "text", source: "research" },
      { key: "use", label: "Best for", kind: "area", source: "suggest" },
      { key: "serial", label: "Serial", kind: "text", source: "owner" },
    ],
    experience: { layout: "list", artwork: true, detail: [] },
  };
  for (const key of ["brand", "serial", "bogus"]) {
    assert.throws(
      () =>
        designDomain({
          definition: { ...definition, enrichment: { optionalFields: [key] } },
        }),
      /exempted/,
    );
  }
  const apply = (draft) => commit({ draftId: draft.draftId });
  const design = designDomain({ definition });
  assert.deepEqual(design.preview.enrichment.targets, [
    "fields.mount",
    "fields.use",
    "artwork",
  ]);
  apply(design);
  const input = { collection, fields: { title: "Prime", brand: "Example" } };
  const incomplete = prepare(input);
  assert(!incomplete.ready && !incomplete.draftId);
  const old = prepare(explainFixture(input, incomplete));
  const revised = {
    ...definition,
    enrichment: { optionalFields: ["use"], artwork: false },
  };
  apply(migrateDomain({ collection, baseVersion: 1, definition: revised }));
  assert.throws(() => apply(old), /Collection changed/);
  assert.deepEqual(prepare(input).enrichment.unresolved, ["fields.mount"]);
  const saved = apply(
    prepare({
      ...input,
      omissions: [
        {
          target: "fields.mount",
          reason: "No mount listed on the manufacturer's data sheet.",
        },
      ],
    }),
  );
  const renamed = structuredClone(revised);
  renamed.fields[1].key = "fitting";
  apply(
    migrateDomain({
      collection,
      baseVersion: 2,
      definition: renamed,
      renames: [{ from: "mount", to: "fitting" }],
    }),
  );
  assert.equal(db.list("item")[0].enrichmentGaps[0].target, "fields.fitting");
  const update = { collection, operation: "update", itemId: saved.id, revision: 1 };
  apply(prepare({ ...update, fields: { fitting: "M" } }));
  assert(!db.list("item")[0].enrichmentGaps);
  apply(
    migrateDomain({
      collection,
      baseVersion: 3,
      definition: { ...renamed, enrichment: { enabled: false } },
    }),
  );
  assert(prepare({ collection, fields: { title: "Wide", brand: "Example" } }).ready);
  assert.deepEqual(prepare({ collection, fields: { title: "Wide" } }).missing, [
    "fields.brand",
  ]);
});

test("Legacy items allow personal edits without forcing research, while enrichment edits check the merged item", (t) => {
  const { db, prepare } = fixture(t);
  const collection = "movies";
  db.save(collection, {
    id: "old",
    type: collection,
    title: "An older film",
    year: 1990,
    status: "Watchlist",
  });
  const update = (fields) =>
    prepare({ collection, operation: "update", itemId: "old", revision: 1, fields });
  assert(update({ rating: 3 }).ready);
  const result = update({ director: "Example Director" });
  assert(!result.ready && !result.draftId);
  assert(result.enrichment.unresolved.includes("fields.runtime"));
  assert(!result.enrichment.unresolved.includes("fields.year"));
});
