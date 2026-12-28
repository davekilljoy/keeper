import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, readFileSync, writeFileSync, unlinkSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { start, explainFixture } from "../fixtures.mjs";
import { catalog } from "./catalog.mjs";

test("Local MCP: typed discovery, agent enrichment, atomic artwork, linked games, replay, paging and validation", async (t) => {
  assert.throws(() => catalog("https://example.org"), /Invalid/);
  const dir = mkdtempSync(join(tmpdir(), "keeper-stdio-"));
  const api = start({ directory: dir });
  await once(api, "listening");
  t.after(() => api.close());
  const url = "http://127.0.0.1:" + api.address().port;
  await assert.rejects(catalog(url, "bogus").list(), /Unknown Keeper collection/);
  async function connect(write, scope) {
    const c = new Client({ name: "test-agent", version: "1.0.0" });
    await c.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [
          fileURLToPath(new URL("stdio.mjs", import.meta.url)),
          ...(write ? ["--write"] : []),
          ...(scope ? ["--collection", scope] : []),
        ],
        env: { KEEPER_LOCAL_URL: url },
        cwd: dir,
      }),
    );
    t.after(() => c.close());
    const { tools } = await c.listTools();
    assert.equal(tools.length, (scope ? 7 : 14) + Number(write));
    if (scope) {
      assert(!tools.some((x) => x.name === "keeper__runs"));
      const tool = tools.find((x) => x.name === "keeper__prepare");
      assert.deepEqual(tool.inputSchema.properties.collection.enum, [scope]);
    }
    assert.deepEqual(
      tools.filter((x) => !x.annotations.readOnlyHint).map((x) => x.name),
      write ? ["keeper__commit"] : [],
    );
    return async (name, args = {}, err) => {
      const r = await c.callTool({ name: "keeper__" + name, arguments: args });
      if (err) {
        assert.equal(r.isError, true);
        assert.match(r.content[0].text, err);
        return;
      }
      assert(!r.isError, r.content[0].text);
      return r.structuredContent;
    };
  }
  const read = await connect(false),
    write = await connect(true);
  assert.equal((await read("collections")).matched, 6);
  const collection = "board_games",
    contract = (await read("describe", { collection })).data;
  assert(contract.artwork.properties.fileName && contract.research.includes("turn"));
  const partial = (await read("prepare", { collection, fields: { status: "Owned" } }))
    .data;
  assert.deepEqual(partial.missing, ["fields.title", "fields.gameKind"]);
  const fields = {
    title: "Table test",
    status: "Owned",
    gameKind: "base",
    minPlayers: 2,
    maxPlayers: 4,
    minMinutes: 20,
    maxMinutes: 30,
    vibe: "Tactics",
    turn: "Choose a tile.",
  };
  const sourceUrl = "https://example.org/cover.png";
  const fileName = randomUUID() + ".png",
    inbox = new URL("../data/artwork-inbox/", import.meta.url);
  mkdirSync(inbox, { recursive: true });
  const path = new URL(fileName, inbox);
  writeFileSync(
    path,
    Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "base64",
    ),
    { flag: "wx" },
  );
  t.after(() => unlinkSync(path));
  const artwork = { fileName, sourceUrl };
  await write(
    "prepare",
    { collection, fields, artwork: { ...artwork, fileName: "../cover.png" } },
    /pattern/,
  );
  const input = { collection, fields, artwork };
  const incomplete = (await read("prepare", input)).data;
  assert.equal(incomplete.ready, false);
  assert(
    !incomplete.draftId && incomplete.enrichment.unresolved.includes("fields.rulesUrl"),
  );
  assert(!incomplete.enrichment.unresolved.includes("artwork"));
  const draft = (await read("prepare", explainFixture(input, incomplete))).data;
  const id = draft.preview.id,
    commit = { draftId: draft.draftId };
  await read("commit", commit, /--write/);
  const games = await connect(true, collection);
  assert.deepEqual(
    (await games("collections")).data.map((c) => c.id),
    [collection],
  );
  await games("commit", commit, /same scoped session/);
  await games("runs", {}, /Unknown Keeper tool/);
  await games("describe", { collection: "coffee" }, /limited/);
  const movie = {
    collection: "movies",
    fields: { title: "Private film", status: "Watchlist" },
  };
  await games("prepare", movie, /limited/);
  const other = (
    await write("prepare", explainFixture(movie, (await write("prepare", movie)).data))
  ).data;
  await games("commit", { draftId: other.draftId }, /same scoped session/);
  await write("commit", { draftId: other.draftId });
  assert.equal((await games("search")).matched, 0);
  assert.equal((await read("search")).matched, 1);
  assert.equal((await read(collection)).matched, 0);
  assert.equal((await fetch(url + "/api/art/" + id)).status, 404);
  await write("commit", { ...commit, fields }, /additional/);
  assert.equal((await write("commit", commit)).data.id, id);
  assert((await write("commit", commit)).data.replayed);
  const base = (await read(collection, { id })).data[0];
  assert.deepEqual(base.enrichmentGaps, draft.enrichment.explained);
  assert(base.hasArt && base.coverUrl === sourceUrl);
  assert.deepEqual(
    Buffer.from(await (await fetch(url + "/api/art/" + id)).arrayBuffer()),
    readFileSync(path),
  );
  await write(
    "prepare",
    {
      collection,
      operation: "update",
      itemId: id,
      revision: 1,
      fields: { rating: 5 },
      artwork,
    },
    /already has artwork/,
  );
  assert.equal((await read(collection, { id })).data[0].revision, 1);
  const expansion = {
    title: "Table test extra",
    gameKind: "expansion",
    status: "Owned",
  };
  const prepare = async (fields) => (await games("prepare", { collection, fields })).data;
  assert.deepEqual((await prepare(expansion)).missing, ["fields.baseGameId"]);
  const extraInput = { collection, fields: { ...expansion, baseGameId: id } };
  const extra = (
    await games("prepare", explainFixture(extraInput, await prepare(extraInput.fields)))
  ).data;
  const saved = (await games("commit", { draftId: extra.draftId })).data;
  assert.deepEqual((await read(collection, { id })).data[0].expansionIds, [saved.id]);
  assert.equal((await read(collection, { id: saved.id })).data[0].baseGameId, id);
  assert.equal((await read(collection, { players: 3, maxMinutes: 30 })).matched, 1);
  assert.equal((await read("search", { query: "table test", limit: 1 })).nextOffset, 1);
  assert.equal((await prepare(fields)).candidates[0].id, id);
  await read(collection, { players: 0 }, /must be/);
});
