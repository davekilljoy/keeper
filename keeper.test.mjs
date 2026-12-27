import test from "node:test";
import { strict as assert } from "node:assert";
import { openStore } from "./fixtures.mjs";
import { start } from "./fixtures.mjs";
import { tools } from "./fixtures.mjs";
import { once } from "node:events";
import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {deckSize} from "./public/model.js";
import {types} from "./fixtures.mjs";
const coffee = {
  type: "coffee",
  title: "Lima",
  id: "bean",
  bags: [
    { id: "a", status: "Finished" },
    { id: "b", status: "Open" },
  ],
};
test("Inventory validation, activity references and stale edits", (t) => {
  const s = openStore(":memory:");
  t.after(() => s.close());
  const item = s.save("coffee", coffee);
  assert.equal(item.status, "Open");
  assert.throws(() => s.save("coffee", coffee), /changed/);
  assert.throws(
    () => s.save("coffee", { ...item, bags: item.bags.slice(0, 1) }),
    /Preserve/,
  );
  assert.throws(
    () =>
      s.save("coffee", {
        ...item,
        bags: [
          ...item.bags,
          { id: "bad", status: "Sealed", opened: "2025-01-01" },
        ],
      }),
    /dates/,
  );
  const brew = {
    id: "brew",
    type: "coffee",
    itemId: item.id,
    title: item.title,
    date: "2025-01-01",
    method: "V60",
    dose: 18,
    water: 300,
  };
  assert.throws(() => s.save("history", { ...brew, bagId: "missing" }), /bag/);
  assert.equal(s.save("history", { ...brew, bagId: "b" }).event, "Brew");
  assert.throws(
    () =>
      s.save("board_games", {
        type: "board_games",
        id: "bad",
        title: "X",
        status: "Owned",
        minPlayers: 3,
        maxPlayers: 1,
      }),
    /Minimum/,
  );
  assert.throws(
    () =>
      s.save("scotch", {
        type: "scotch",
        id: "bad",
        title: "X",
        status: "Owned",
        abv: 101,
      }),
    /ABV/,
  );
  assert.equal(
    deckSize({
      commander: "One",
      partner: "Two",
      decklist: "1x Card\n97 Island\n// notes",
    }),
    100,
  );
});
test("Duplicate Plex IDs and atomic watchlist transition", (t) => {
  const s = openStore(":memory:");
  t.after(() => s.close());
  const film = {
    type: "movies",
    id: "film",
    title: "Film",
    plexId: "23",
    status: "Watchlist",
  };
  s.save("movies", film);
  assert.throws(
    () => s.save("movies", { ...film, id: "dup", plexId: "1:23" }),
    /already/,
  );
  s.save("history", {
    title: "Film",
    type: "movies",
    itemId: "film",
    id: "watch",
    date: "2025-01-01",
  });
  assert.equal(s.list("item")[0].status, "Watched");
  assert.equal(s.list("event").length, 1);
});
test("Board games derive reverse links and reject broken or circular links", async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), "keeper-games-"));
  const server = start({ directory });
  await once(server, "listening");
  t.after(() => server.close());
  const api = "http://127.0.0.1:" + server.address().port + "/api/";
  const read = async (id) =>
    (await (await fetch(api + "board_games?id=" + id)).json())[0];
  const save = async (row, expected = 200) => {
    const value = {
      title: row.id,
      type: "board_games",
      status: "Owned",
      ...row,
    };
    const res = await fetch(api + value.type, {
      method: "PUT",
      headers: { "x-keeper": "1" },
      body: JSON.stringify(value),
    });
    const data = await res.json();
    assert.equal(res.status, expected, data.error);
    return data;
  };
  await save({
    id: "a",
    minPlayers: 2,
    maxPlayers: 4,
    minMinutes: 30,
    maxMinutes: 60,
    minAge: 10,
    playStyle: "Competitive",
    complexity: "Light",
    setup: "Deal cards.",
  });
  await save({ id: "b", expansionIds: ["fake"] });
  await save({
    id: "c",
    baseGameId: "a",
    minPlayers: 2,
    maxPlayers: 4,
    minMinutes: 15,
    maxMinutes: 30,
  });
  const find = async (query) =>
    (await (await fetch(api + "board_games?" + query)).json()).map((r) => r.id);
  assert.deepEqual(
    await find(
      "players=4&maxMinutes=60&youngestAge=10&playStyle=Competitive&complexity=Light",
    ),
    ["a"],
  );
  assert.deepEqual(await find("players=4&maxMinutes=45"), []);
  assert.deepEqual(await find("players=5"), []);
  assert.deepEqual(await find("youngestAge=9"), []);
  assert.deepEqual(await find("players=4&kind=expansion"), ["c"]);
  assert.equal((await fetch(api + "board_games?maxMinutes=-5")).status, 400);
  await save({ id: "invalid", minMinutes: 90, maxMinutes: 30 }, 400);
  await save({ id: "d", baseGameId: "a" });
  assert.deepEqual((await read("a")).expansionIds.sort(), ["c", "d"]);
  assert.deepEqual((await read("b")).expansionIds, []);
  await save({ id: "movie", type: "movies", status: "Watchlist" });
  for (const id of ["b", "missing", "movie", "c"])
    await save({ ...(await read("b")), baseGameId: id }, 400);
  await save({ ...(await read("a")), baseGameId: "b" }, 400);
  await save({ ...(await read("c")), baseGameId: "b" });
  assert.deepEqual((await read("a")).expansionIds, ["d"]);
  assert.deepEqual((await read("b")).expansionIds, ["c"]);
  await save({ ...(await read("c")), baseGameId: "" });
  assert.deepEqual((await read("b")).expansionIds, []);
  assert.equal((await read("c")).baseGameId, undefined);
  const reader = tools.find((t) => t.name === "board_games");
  assert(reader.result.fields.includes("expansionIds"));
});
test("Standalone API persists every vertical across restart. Generated readers cover each schema.", async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), "keeper-test-"));
  const run = async () => {
    const s = start({ directory });
    await once(s, "listening");
    return s;
  };
  let server = await run();
  t.after(() => server.close());
  const api = (key, opts) =>
    fetch("http://127.0.0.1:" + server.address().port + "/api/" + key, opts);
  assert.equal(tools.length, Object.keys(types).length + 9);
  for (const [type, d] of Object.entries(types)) {
    const item = {
      id: type,
      title: type,
      status: d.states[0],
      type,
      ...(type === "runs" && {
        runDate: "2020-01-02",
        distanceKm: 5,
        movingSeconds: 1513,
      }),
      commander: "P",
      bags: coffee.bags,
      privateKey: "excluded",
    };
    const result = await api(type, {
      method: "PUT",
      headers: { "x-keeper": "1" },
      body: JSON.stringify(item),
    });
    assert.equal(result.status, 200);
    const tool = tools.find((t) => t.name === type);
    assert.equal(tool.source.method, "GET");
    for (const [key] of d.fields) assert.ok(tool.result.fields.includes(key));
  }
  server.close();
  await once(server, "close");
  server = await run();
  const lib = await (await api("library")).json();
  assert.equal(lib.items.length, Object.keys(types).length);
  assert.equal(lib.plex, false);
  const january = await (
    await api("runs?after=2020-01-02&before=2020-02-01")
  ).json();
  assert.equal(january.length, 1);
  assert.equal(january[0].paceSecondsPerKm, 303);
  assert.deepEqual(await (await api("runs?before=2020-01-02")).json(), []);
  assert.equal((await api("runs?after=2020-02-31")).status, 400);
  assert.ok(lib.items.every((r) => !r.privateKey));
  assert.equal((await api("scotch", { method: "PUT" })).status, 403);
});
import { scores, meanProfile, axes } from "./public/whisky.js";
test("Scotch axes follow the original order and include only profiled, owned bottles in the shelf mean", () => {
  const bottle = {
    profile: axes
      .map((a, n) => a + " " + (n % 5))
      .reverse()
      .join(" · "),
    status: "Owned",
  };
  const vector = axes.map((a, n) => n % 5);
  assert.deepEqual(scores(bottle), vector);
  assert.equal(scores({ profile: "Smoky 9" }), null);
  const low = { profile: axes.map((a) => a + " 0").join(" · ") };
  assert.deepEqual(
    meanProfile([
      bottle,
      { ...low, status: "Tried" },
      { ...low, status: "Finished" },
      { ...low, status: "Owned", archived: true },
    ]),
    vector,
  );
  assert.deepEqual(
    meanProfile([bottle, { ...low, status: "Owned" }]),
    vector.map((n) => n / 2),
  );
  assert.equal(meanProfile([]), null);
});
import {
  whiskyProfile,
  whiskyFilterProperties,
  whiskyFacets,
  whiskyFits,
} from "./public/whisky-model.js";
const profileWith = (scores) =>
  axes.map((a) => a + " " + (scores[a] ?? 0)).join(" · ");
test("Leading notes exclude body, keep ties and distinguish missing profiles from zero", () => {
  for (const profile of [
    undefined,
    "Smoky 4",
    profileWith({ Sweet: 5 }),
    profileWith({}) + " · Sweet 2",
  ]) {
    const item = whiskyProfile({ profile });
    assert.equal(item.flavourScores, null);
    assert.deepEqual(item.predominantFlavours, []);
    assert(!whiskyFits(item, { smoke: "none" }));
    assert(!whiskyFits(item, { body: "light" }));
  }
  const plain = whiskyProfile({ profile: profileWith({ Body: 4 }) });
  assert.deepEqual(plain.predominantFlavours, []);
  assert(whiskyFits(plain, { smoke: "none", body: "full", rating: "unrated" }));
  const tied = whiskyProfile({
    profile: profileWith({ Body: 4, Smoky: 2, Sweet: 2, Malty: 1 }),
  });
  assert.deepEqual(tied.predominantFlavours, ["Sweet", "Smoky"]);
  assert(whiskyFits(tied, { predominant: "Sweet", smoke: "moderate" }));
  assert(!whiskyFits({ ...tied, rating: 0 }, { rating: "unrated" }));
  assert(!whiskyFits(tied, { predominant: "Malty" }));
});
test("Scotch filters share a vocabulary across Keeper and MCP and recompute after editing", async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), "keeper-whisky-"));
  const s = start({ directory });
  await once(s, "listening");
  t.after(() => s.close());
  const api = "http://127.0.0.1:" + s.address().port + "/api/scotch";
  const put = async (row) => {
    const r = await fetch(api, {
      method: "PUT",
      body: JSON.stringify(row),
      headers: { "x-keeper": "1" },
    });
    assert.equal(r.status, 200);
    return r.json();
  };
  const item = {
    type: "scotch",
    title: "Test bottle",
    id: "a",
    status: "Owned",
    whiskyType: "Single malt",
    country: "Scotland",
    distillery: "Test",
    region: "islay",
    age: 15,
    cask: "Bourbon and Oloroso sherry",
    rating: 4.5,
    profile: profileWith({ Body: 2, Smoky: 4, Sweet: 4 }),
  };
  await put(item);
  await put({ ...item, id: "b", status: "Tried" });
  await put({ ...item, id: "c", profile: "" });
  const filters = {
    status: "Owned",
    whiskyType: "Single malt",
    country: "scotland",
    region: "Islay",
    distillery: "test",
    predominant: "smoky",
    smoke: "strong",
    body: "medium",
    caskStyle: "Sherry",
    ageBand: "15-19",
    rating: "4.5+",
  };
  const get = async (params) =>
    (await fetch(api + "?" + new URLSearchParams(params))).json();
  const result = await get(filters);
  assert.deepEqual(
    result.map((x) => x.id),
    ["a"],
  );
  assert.deepEqual(result[0].predominantFlavours, ["Sweet", "Smoky"]);
  assert.equal(result[0].flavourScores.Smoky, 4);
  assert.equal((await get({ ...filters, caskStyle: "Bourbon" })).length, 1);
  const tool = tools.find((t) => t.name === "scotch");
  for (const [key] of whiskyFacets(result)) {
    assert.deepEqual(
      tool.inputSchema.properties[key],
      whiskyFilterProperties[key],
    );
    assert.equal(tool.source.query[key], "$" + key);
  }
  for (const key of [
    "whiskyType",
    "flavourScores",
    "predominantFlavours",
    "country",
    "bottleReference",
  ])
    assert(tool.result.fields.includes(key));
  for (const q of [
    "smoke=loud",
    "predominant=Body",
    "whiskyType=bad",
    "rating=6",
    "body=light&body=full",
  ])
    assert.equal((await fetch(api + "?" + q)).status, 400);
  await put({ ...result[0], profile: profileWith({ Fruity: 3 }) });
  assert.deepEqual(await get(filters), []);
  assert.deepEqual(
    (await get({ smoke: "none", predominant: "Fruity" })).map((x) => x.id),
    ["a"],
  );
});
test("Commander guide scores stay independent of bracket, decklist and owner rating", (t) => {
  const s = openStore(":memory:");
  t.after(() => s.close());
  const input = {
    type: "commander",
    id: "example",
    title: "Example",
    status: "Built",
    commander: "Lead",
    strategy: "Tokens",
    plan: "Build a board",
    meta: "Keep mana open",
    combo: "Two triggers",
    watch: "Sweepers",
    complexity: 2,
    speed: 5,
  };
  const saved = s.save("commander", input);
  const fields = tools.find((x) => x.name === "commander").result.fields;
  for (const k of [
    "plan",
    "meta",
    "combo",
    "watch",
    "speed",
    "complexity",
    "strategy",
  ]) {
    assert.equal(saved[k], input[k]);
    assert.ok(fields.includes(k));
  }
  assert.equal(types.commander.metric(saved), "");
  for (const k of ["bracket", "rating", "decklist"])
    assert.equal(saved[k], undefined);
  for (const speed of [0, 6, 1.5, "3"])
    assert.throws(() => s.save("commander", { ...saved, speed }), /Speed/i);
  assert.throws(
    () => s.save("commander", { ...saved, complexity: 6 }),
    /Complexity/i,
  );
});
test("Visual decklists respect edited counts, deck-specific printings and multi-type cards", async () => {
  const { deckCards } = await import("./public/cards.js");
  const item = {
    id: "demo",
    commander: "Captain",
    partner: "Partner",
    decklist: "// keep\n1x Engine\n3 Island\n1 island\n2 Unknown",
  };
  const index = {
    other: [{ id: "old", name: "Engine", count: 1 }],
    demo: [
      {
        id: "face",
        name: "Captain",
        count: 1,
        type: "Legendary Creature — Pilot",
      },
      {
        id: "new",
        name: "Engine",
        count: 1,
        type: "Artifact Creature — Vehicle",
      },
      { id: "a", name: "Island", count: 2, type: "Basic Land — Island" },
      { id: "b", name: "Island", count: 5, type: "Basic Land — Island" },
      { id: "gone", name: "Removed", count: 1 },
    ],
  };
  const cards = deckCards(item, index);
  assert.deepEqual(
    cards.map((x) => x.id),
    ["face", undefined, "new", "a", "b", undefined],
  );
  assert.deepEqual(cards[2].types, ["Creature", "Artifact"]);
  assert.deepEqual(
    cards.map((x) => x.count),
    [1, 1, 1, 2, 2, 2],
  );
  for (const pool of [index, {}])
    assert.equal(
      deckCards(item, pool).reduce((n, c) => n + c.count, 0),
      deckSize(item),
    );
  assert.equal(
    deckCards({ id: "demo", commander: "Captain" }, index).length,
    1,
  );
});
