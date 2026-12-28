import { once } from "node:events";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { session } from "./install.mjs";
import { start } from "./server.mjs";
import { examples, explainFixture } from "./fixtures.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const server = start({
  directory: mkdtempSync(join(tmpdir(), "keeper-platform-")),
  localOnly: true,
});
await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 375, height: 800 },
  reducedMotion: "reduce",
});
page.setDefaultTimeout(3000);
const errors = [];
page.on("pageerror", (err) => errors.push(err.message));
try {
  await page.goto(url);
  await page.getByText("Your library is empty").waitFor();
  assert(await page.locator("#add").isHidden());
  await session(url, async (call) => {
    for (const [n, original] of examples.entries()) {
      const id = "shelf_" + n;
      const draft = await call("design_domain", { definition: { ...original, id } });
      await page.goto(draft.previewUrl);
      await page.reload();
      await page.waitForSelector("#record h1", { state: "attached" });
      await call("commit", { draftId: draft.draftId });
      const spec = await call("describe", { collection: id });
      if (original.capabilities.includes("cardList"))
        spec.example.fields.decklist = "10 Forest\n4 Island";
      const item = await call("prepare", explainFixture(spec.example, await call("prepare", spec.example)));
      const saved = await call("commit", { draftId: item.draftId });
      await page.goto(url + "/#" + id);
      await page.reload();
      await page.waitForSelector(".record");
      if (original.experience.pick)
        await page.getByRole("button", { name: original.experience.pick }).waitFor();
      await page.locator(".record").first().click();
      await page.waitForSelector(".entryPage h1");
      assert(page.url().includes(saved.id));
      await page.reload();
      await page.waitForSelector(".entryPage h1");
      if (original.capabilities.includes("cardList")) {
        await page.locator("[data-face]").first().click();
        await page.waitForSelector(".toDeck");
        await page.reload();
        await page.locator(".toDeck").click();
        await page.waitForSelector(".deckView");
        assert(page.url().endsWith("#" + id + "/" + saved.id));
      }
      if (original.inventory) assert((await page.locator("[data-action=bag]").count()) > 0);
      assert.deepEqual(errors, []);
      console.log(
        original.id,
        "preview, install, alternate route, detail and reload passed",
      );
    }
  });
} catch (e) {
  console.log(page.url(), errors, (await page.innerText("body")).slice(-280));
  throw e;
} finally {
  await browser.close();
  server.close();
}
