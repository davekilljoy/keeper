import { createRequire } from "node:module";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { start } from "./fixtures.mjs";
import assert from "node:assert/strict";
import { once } from "node:events";
const { chromium } = createRequire(import.meta.url)("playwright");
const server = start({
  localOnly: true,
  directory: mkdtempSync(path.join(tmpdir(), "keeper-ui-")),
});
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port + "/";
const browser = await chromium.launch();
const p = await browser.newPage({
  viewport: { width: 1280, height: 820 },
  reducedMotion: "reduce",
});
p.setDefaultTimeout(3000);
const errors = [];
p.on("pageerror", (e) => {
  errors.push(e);
  console.error(e);
});
const click = (s) => p.locator(s).first().click();
const fill = (k, v) => p.fill('[name="' + k + '"]', String(v));
const submit = async () => {
  await click("[type=submit]");
  await p.waitForSelector("#dialog[open]", { state: "hidden" });
  await p.waitForSelector("header [data-action=log]");
};
const close = async () => {
  await click("[data-action=return]");
  await p.waitForSelector(".shelf");
};
try {
  await p.goto(base);
  await p.waitForSelector(".blank");
  await click("#add");
  await fill("title", "discard");
  await p.keyboard.press("Escape");
  for (const [type, title, k, v, logKey, logVal] of [
    ["coffee", "Chelelektu", "roaster", "Test Roast", "method", "V60"],
    ["scotch", "Islay test", "abv", 46, "palate", "Spice"],
    ["commander", "Five colours", "commander", "Test Commander", "players", 4],
    ["board_games", "Azul", "minPlayers", 2, "winner", "P1"],
    ["runs", "Evening run", "distanceKm", 5.05, "notes", "Easy finish"],
    ["movies", "Test Movie", "year", 2018, "reaction", "Great"],
  ]) {
    await click('nav [href="#' + type + '"]');
    await p.waitForSelector('nav [href="#' + type + '"][aria-current]');
    await click("#add");
    assert.equal(await p.inputValue("[name=title]"), "");
    await fill("title", title);
    await fill(k, v);
    if (type === "coffee") {
      await fill("weight", 340);
      await fill("roasted", "2024-02-03");
      await p.setViewportSize({ width: 320, height: 510 });
      await p.setViewportSize({ width: 844, height: 390 });
    }
    if (type === "commander") {
      await fill("speed", 5);
      await fill("complexity", 2);
      await fill("plan", "Play a test hand");
      await fill("decklist", "1 Sol Ring\n98 Island");
      assert.match(await p.innerText("#dialog output"), /100 \/ 100/);
    }
    if (type === "runs") {
      await fill("runDate", "2025-03-07");
      await fill("movingSeconds", "29:42");
      await fill("elapsedSeconds", "28:59");
      await click("[type=submit]");
      await p.waitForSelector("#error:not(:empty)");
      await fill("elapsedSeconds", "30:04");
      await fill("stravaId", "10002");
    }
    if (type === "board_games") {
      await fill("maxPlayers", 1);
      await click("[type=submit]");
      await p.waitForSelector("#error:not(:empty)");
      await fill("maxPlayers", 4);
      await fill("minMinutes", 30);
      await fill("maxMinutes", 45);
      await click(".gameEditor summary");
      await fill("setup", "Place all tiles in a bag.");
    }
    if (type === "scotch") {
      await click(".scoring summary");
      await p.selectOption('[name="score2"]', "4");
    }
    await submit();
    assert.equal(await p.locator("#dialog[open]").count(), 0);
    assert.ok(p.url().includes("#" + type + "/"));
    if (type === "runs") {
      assert.match(await p.innerText(".runDetail"), /5:53\/km/);
      await click("[data-action=edit]");
      assert.equal(await p.inputValue("[name=movingSeconds]"), "29:42");
      await p.keyboard.press("Escape");
    }
    if (type === "commander") {
      await p.waitForSelector(".face");
      assert.equal(await p.locator(".face").count(), 3);
      await p.selectOption(".deckView", "1");
      assert.equal(await p.locator(".deckMeters [role=meter]").count(), 2);
      assert.match(await p.innerText(".lesson"), /Play a test hand/);
      await p.setInputFiles("#photo", {
        name: "test.png",
        mimeType: "image/png",
        buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64"),
      });
      await p.waitForSelector(".deckPanel img");
    }
    if (type === "scotch") {
      assert.equal(
        await p
          .locator('.radar [role=meter][aria-label="Smoky"]')
          .getAttribute("aria-valuenow"),
        "4",
      );
      await p.goBack();
      await p.waitForSelector(".record");
      await p.goForward();
      await p.waitForSelector(".radar");
    }
    if (type === "coffee") {
      await p.setViewportSize({ width: 1280, height: 820 });
      await click('[data-action=bag][data-id=""]');
      await fill("weight", 250);
      await submit();
      assert.equal(await p.locator(".event[data-action=bag]").count(), 2);
    }
    await click("[data-action=log]");
    await fill(logKey, logVal);
    await fill("rating", 4.5);
    await submit();
    await close();
    await p.setViewportSize({ width: 375, height: 568 });
    assert.equal(await p.locator("#mast .eyebrow").count(), 0);
    await p.waitForSelector('#refinements[data-presentation="sheet"]', {
      state: "attached",
    });
    await p.waitForSelector(".refineTrigger");
    const first = await p.locator(".record").first().boundingBox();
    for (const selector of [
      "#mast h1",
      "header button",
      "#resultCount",
      ".record",
    ]) {
      assert.match(
        await p
          .locator(selector)
          .first()
          .evaluate((el) => getComputedStyle(el).fontFamily),
        /system-ui/,
      );
    }
    assert(first && first.y < 245);
    if (type === "commander") {
      await p.waitForSelector("header [data-action=pickDomain]");
      assert(first.y < 160);
      const glass = await p.locator("[data-search-open] svg").boundingBox();
      assert(glass && glass.width >= 16);
      await click("[data-search-open]");
      await p.waitForSelector("#query:focus");
      assert((await p.locator("#query").boundingBox()).width > 210);
      await p.keyboard.press("Escape");
      await p.waitForSelector("[data-search-open]:focus");
      await p.keyboard.press("Control+k");
      await p.waitForSelector("#query:focus");
      await click("[data-search-close]");
      await p.waitForSelector("header [data-action=pickDomain]");
    }
    await click(".refineTrigger");
    await p.waitForSelector("#refinements:modal");
    await p.selectOption("#sort", "Name");
    if (type === "commander") await p.selectOption("#preference", "2");
    await click("#showItems");
    await p.waitForSelector(".refineTrigger:focus");
    await p.setViewportSize({ width: 1440, height: 820 });
    if (type === "board_games") {
      await p.waitForSelector(".refineTrigger");
      await click(".refineTrigger");
      await p.selectOption('[data-facet="players"]', "4");
      await click("#showItems");
      await p.waitForSelector('[data-clear="players"]');
      await click('[data-clear="players"]');
      await p.waitForSelector(".record");
    } else if (type === "scotch") {
      await click(".refineTrigger");
      await p.selectOption('[data-facet="predominant"]', "Smoky");
      await click("#showItems");
      assert.match(await p.innerText(".whiskyCard .leading"), /Smoky/);
      await click('[data-clear="predominant"]');
    } else await p.waitForSelector('#refinements[data-presentation="inline"]');
    assert.equal(await p.inputValue("#sort"), "Name");
    await click(".heart");
    await p.waitForSelector(".heart[aria-pressed=true]");
    if (type === "board_games") {
      const baseId = await p.locator(".record").getAttribute("data-id");
      await click("[data-action=pickDomain]");
      await p.waitForSelector(".gameGuide");
      assert.match(await p.innerText(".gameGuide"), /Place all tiles/);
      await close();
      await click("#add");
      await fill("title", "Extra tiles");
      await p.selectOption("[name=baseGameId]", baseId);
      await submit();
      assert.equal(await p.innerText("#familyTitle"), "Base game");
      await click("[data-ply-grouped] a");
      await p.waitForSelector("#familyTitle");
      assert.equal(await p.innerText("#familyTitle"), "Expansions");
      assert.equal(await p.innerText("[data-ply-grouped] a"), "Extra tiles");
      await p.goBack();
      await p.waitForSelector("[data-ply-grouped] a:focus");
      await click("[data-action=edit]");
      assert.equal(await p.inputValue("[name=baseGameId]"), baseId);
      await p.selectOption("[name=baseGameId]", "");
      await submit();
      assert.equal(await p.locator("#familyTitle").count(), 0);
      await close();
    }
    console.log(type, "saved + logged");
  }
  await p.reload();
  await click('nav [href="#favourites"]');
  await p.waitForSelector('nav [href="#favourites"][aria-current]');
  assert.equal(await p.locator(".record").count(), 6);
  await p.fill("#query", "V60");
  assert.equal(await p.locator(".record").count(), 1);
  await click(".record");
  await click("[data-action=edit]");
  await fill("title", "Revised");
  await submit();
  await click("[data-action=archive]");
  await p.waitForSelector(".entryPage", { state: "hidden" });
  await click('nav [href="#archive"]');
  await p.waitForSelector('nav [href="#archive"][aria-current]');
  await p.waitForSelector(".record");
  await click(".record");
  await click("[data-action=archive]");
  await p.waitForSelector(".blank");
  await click('nav [href="#activity"]');
  await p.waitForSelector(".events");
  assert.equal(await p.locator(".events [data-action=event]").count(), 6);
  assert.deepEqual(errors, []);
  console.log("PASS");
} catch (e) {
  console.log((await p.innerText("body")).slice(-680));
  throw e;
} finally {
  await browser.close();
  server.close();
}
