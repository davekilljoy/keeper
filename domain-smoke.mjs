import { chromium } from "playwright";
import { start } from "./fixtures.mjs";
import { catalog } from "./mcp/catalog.mjs";
import { once } from "node:events";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const server = start({
  directory: mkdtempSync(join(tmpdir(), "keeper-domain-ui-")),
  localOnly: true,
});
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port;
const tools = catalog(base);
const call = async (name, args = {}) =>
  (await tools.call("keeper__" + name, args, { allowWrite: true })).data;
const browser = await chromium.launch();
const p = await browser.newPage({ reducedMotion: "reduce" });
const errors = [];
p.on("pageerror", (e) => {
  errors.push(e);
  console.error(e);
});
p.setDefaultTimeout(4000);
const capture = process.env.KEEPER_SHOTS;
const shot = async (name) => {
  if (capture) await p.screenshot({ path: join(capture, name + ".png"), fullPage: true });
};
const fill = (key, value) => p.fill('[name="' + key + '"]', String(value));
const submit = async () => {
  await p.click("form [type=submit]");
  await p.waitForSelector("#dialog", { state: "hidden" });
};
const commit = (draft) => call("commit", { draftId: draft.draftId });
const width = async (w) => {
  await p.setViewportSize({ width: w, height: w < 600 ? 700 : 870 });
  await p.waitForTimeout(230);
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    "Overflow " + p.url() + " at " + w,
  );
};
try {
  const definition = (await call("design_domain")).example;
  definition.experience.pick = "Pick a board";
  definition.experience.measure = "comfort";
  const draft = await call("design_domain", { definition });
  await p.goto(draft.previewUrl);
  await p.waitForSelector("#structure h2");
  await shot("schema");
  await width(320);
  await p.getByText("Sample record", { exact: true }).click();
  await p.waitForSelector(".ply-radar");
  await p.click("#example summary");
  await p.fill('[data-field="sound"]', "");
  assert.equal(await p.locator(".ply-radar").count(), 0);
  await p.fill('[data-field="sound"]', "0");
  await p.waitForSelector(".ply-radar");
  await p.getByText("JSON", { exact: true }).click();
  assert.deepEqual(JSON.parse(await p.innerText("pre")), definition);
  await commit(draft);
  const collection = "keyboards";
  const fields = {
    title: "Model M",
    layout: "TKL",
    maker: "IBM",
    switches: "Buckling spring",
    sound: 4,
    comfort: 3,
    response: 5,
    feel: "A firm click and a long return.",
  };
  const omissions = [{ target: "artwork", reason: "No photo exists for this fictional keyboard." }];
  const a = await commit(await call("prepare", { collection, fields, omissions }));
  const b = await commit(
    await call("prepare", {
      collection, omissions,
      fields: {
        ...fields,
        title: "Workshop build",
        maker: "Custom",
        layout: "Full",
        comfort: 5,
        donor: a.id,
      },
    }),
  );
  await p.goto(base + "/#keyboards");
  await p.waitForSelector(".shelf .record");
  assert.equal(await p.locator(".shelf .recordSummary").first().innerText(), fields.feel);
  assert.equal(await p.locator(".recordPreview .ply-radar").count(), 2);
  for (const w of [320, 768, 1400]) await width(w);
  await p.click("#resultCount");
  await p.waitForSelector(".collectivePlot");
  await p.click("#drill summary");
  assert.match(await p.innerText("#statistics"), /Average\s*4/);
  await p.keyboard.press("Escape");
  await p.click("[data-filter-trigger]");
  await p.selectOption('[data-facet="layout"]', { label: "Full (1)" });
  await p.click("#showItems");
  assert.equal(await p.locator(".shelf .record").count(), 1);
  await p.click('[data-action="pickDomain"]');
  await p.waitForSelector(".domainBlock .ply-radar");
  await shot("detail");
  await p.reload();
  await p.waitForSelector(".domainBlock .ply-radar");
  await width(375);
  await shot("phone");
  await p.click('.domainBlock [data-action="detail"]');
  await p.waitForSelector('.tail [data-id="' + b.id + '"]');
  await p.click('[data-action="return"]');
  await p.waitForSelector('.domainBlock [data-id="' + a.id + '"]');
  await p.click('[data-action="log"]');
  await fill("work", "Replaced cable");
  await submit();
  await p
    .getByText(/Replaced cable/)
    .first()
    .waitFor();
  await p.click('[data-action="edit"]');
  await fill("title", "Repaired");
  await submit();
  await p.waitForSelector('h1:text("Repaired")');
  await p.click('[data-action="return"]');
  await p.waitForSelector(".shelf");
  await width(1280);
  await p.click("#add");
  await p.keyboard.press("Escape");
  await p.fill("#query", "zzzzzz");
  await p.waitForSelector(".blank");
  await p.click('[data-action="reset"]');
  const basic = {
    id: "plants",
    unit: "plant",
    label: "Indoor plants",
    purpose: "Where to water",
    fields: [{ key: "room", kind: "text", label: "Room" }],
  };
  await commit(await call("design_domain", { definition: basic }));
  await p.click("#refresh");
  await p.click('nav a[href="#plants"]');
  await p.waitForSelector(".blank");
  await p.click("#add");
  await fill("title", "Fern");
  await fill("room", "Bedroom");
  await submit();
  await p.waitForSelector(".domainBlock");
  assert.equal(await p.locator('[data-action="log"]').count(), 0);
  assert.equal((await call("plants"))[0].room, "Bedroom");
  const current = await call("migrate_domain", { collection: "plants" });
  const amended = structuredClone(current.definition);
  amended.label = "Houseplants";
  amended.experience.layout = "grid";
  amended.fields[0].key = "location";
  amended.experience.detail = [
    { title: "Location", kind: "facts", fields: ["location"] },
  ];
  amended.experience.byline = ["location"];
  amended.summary.breakdowns = ["location"];
  const revision = await call("migrate_domain", {
    collection: "plants",
    definition: amended,
    baseVersion: current.version,
    renames: [{ from: "room", to: "location" }],
  });
  const review = await browser.newPage();
  await review.goto(revision.previewUrl);
  await review.getByText(/Version 1 → 2/).waitFor({ timeout: 4000 });
  await review.close();
  await commit(revision);
  await p.click("#refresh");
  await p.getByText("Houseplants", { exact: true }).first().waitFor();
  assert.match(await p.innerText(".domainBlock"), /Bedroom/);
  await p.click('[data-action="edit"]');
  await fill("location", "Kitchen");
  await submit();
  assert.equal((await call("plants"))[0].location, "Kitchen");
  await commit(
    await call("migrate_domain", {
      collection: "plants",
      baseVersion: 2,
      restoreVersion: 1,
    }),
  );
  await p.reload();
  await p.waitForSelector(".domainBlock");
  assert.match(await p.innerText(".domainBlock"), /Kitchen/);
  assert.equal((await call("plants"))[0].room, "Kitchen");
  assert.deepEqual(errors, []);
  console.log(
    "PASS: domain builder, sample, overview, typed filters, links, responsive details, Back, edit, log, search and live registration",
  );
} catch (e) {
  console.log(p.url(), (await p.innerText("body")).slice(-550));
  await shot("error");
  throw e;
} finally {
  await browser.close();
  server.close();
}
