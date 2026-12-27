import test from "node:test";
import assert from "node:assert/strict";
import { openStore } from "./fixtures.mjs";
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
  const save = (input) => {
    const draft = api.prepare(input);
    assert.equal(draft.ready, true, JSON.stringify(draft));
    const receipt = api.commit({ draftId: draft.draftId });
    assert(receipt.saved);
    return receipt;
  };
  return { ...api, db, save, expire: () => (time += 901000) };
};
test("Every domain has a typed write contract, a matching read projection, a purpose and an example that saves", (t) => {
  const { db, prepare, save } = fixture(t);
  assert.deepEqual(Object.keys(domains).sort(), Object.keys(types).sort());
  for (const [k, d] of Object.entries(types)) {
    const spec = describe(k);
    assert((spec.experience.sections?.length||spec.experience.detail.length) && spec.purpose);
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
      for (const field of [
        ...c.research,
        ...c.suggest,
        ...c.owner,
        ...c.fields.required,
      ])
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
  const { db, prepare, commit, save, expire } = fixture(t);
  const game = describe("board_games").example;
  const stage = (fields) =>
    prepare({ ...game, fields: { ...game.fields, ...fields } });
  assert.throws(() => stage({ foo: true }), /Unknown/);
  assert.throws(() => stage({ archived: true }), /read-only/);
  assert.throws(() => stage({ minPlayers: 5, maxPlayers: 2 }), /Minimum/);
  assert.throws(() => stage({ minMinutes: 20 }), /both ends/);
  assert.throws(() => stage({ sourceUrl: "file:///tmp" }), /sourceUrl/);
  assert.throws(
    () => stage({ gameKind: "expansion", baseGameId: "x" }),
    /base game/,
  );
  assert.deepEqual(stage({ gameKind: "expansion" }).missing, [
    "fields.baseGameId",
  ]);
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
  const flavourScores = Object.fromEntries(
    axes.map((k) => [k, k === "Sweet" ? 4 : 0]),
  );
  save({ ...malt, fields: { ...malt.fields, flavourScores } });
  assert.match(db.list("item")[0].profile, /Sweet 4/);
});
