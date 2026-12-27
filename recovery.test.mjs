import test, { after } from "node:test";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtempSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { once } from "node:events";
import { request } from "node:http";
import { start } from "./fixtures.mjs";
import { openStore } from "./fixtures.mjs";
import { verify, snapshot, restore } from "./recovery.mjs";

const folders = [];
after(() => {
  for (const dir of folders) rmSync(dir, { recursive: true, force: true });
});
function temp() {
  const dir = mkdtempSync(join(tmpdir(), "keeper-recovery-"));
  folders.push(dir);
  return dir;
}

test("Online backup and independent restore preserve links, artwork, sources and history", (t) => {
  const dir = temp(t);
  const file = join(dir, "keeper.sqlite"), copy = join(dir, "backup.sqlite");
  const target = join(dir, "restored");
  const db = openStore(file);
  t.after(() => db.close());
  const game = { type: "board_games", title: "Test", id: "base", status: "Owned" };
  const artwork = { bytes: Buffer.from("image"), mime: "image/jpeg", sourceUrl: "https://example.org/art" };
  db.save("board_games", game, { artwork });
  db.save("board_games", { ...game, title: "Extra", id: "extra", baseGameId: "base" });
  db.save("history", { type: game.type, title: game.title, id: "play", itemId: game.id, date: "2025-01-01" });
  const counts = { items: 2, events: 1, images: 1 };
  assert.deepEqual(snapshot(file, copy), counts);
  assert.throws(() => snapshot(file, copy), /exists/);
  db.save("board_games", { ...game, title: "Later", id: "later" });
  assert.deepEqual(restore(copy, target), counts);
  assert.throws(() => restore(copy, target), /new directory/);
  const restored = openStore(join(target, "keeper.sqlite"));
  t.after(() => restored.close());
  const items = restored.list("item");
  assert.equal(items.length, 2);
  assert.equal(items.find(r => r.id === "base").photoCredit, artwork.sourceUrl);
  assert.equal(items.find(r => r.id === "extra").baseGameId, game.id);
  assert.equal(restored.list("event")[0].itemId, game.id);
  assert.deepEqual(Buffer.from(restored.art(game.id).data), artwork.bytes);
  assert.equal(verify(file).items, 3);
});
test("Invalid snapshots and missing sources cannot create a restored library", (t) => {
  const dir = temp(t), bad = join(dir, "bad"), target = join(dir, "restore");
  assert.throws(() => snapshot(bad, target));
  assert(!existsSync(bad));
  writeFileSync(bad, "corrupt");
  assert.throws(() => restore(bad, target));
  assert(!existsSync(target));
  writeFileSync(bad, "");
  assert.throws(() => restore(bad, target), /schema/);
  assert(!existsSync(target));
});
test("Local profile checks request host and browser origin", async (t) => {
  const server = start({ directory: temp(t), localOnly: true });
  await once(server, "listening");
  t.after(() => new Promise(resolve => server.close(resolve)));
  const port = server.address().port;
  const status = headers => new Promise((resolve, reject) => {
    request({ host: "127.0.0.1", port, path: "/api/library", headers }, res => {
      res.resume();
      resolve(res.statusCode);
    }).on("error", reject).end();
  });
  assert.equal(await status({ origin: "http://127.0.0.1:" + port }), 200);
  assert.equal(await status({ host: "unrelated.example" }), 403);
  assert.equal(await status({ origin: "https://unrelated.example" }), 403);
  assert.equal(await status({ "sec-fetch-site": "cross-site" }), 403);
});
