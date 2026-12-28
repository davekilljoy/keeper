import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

// https://github.com/davekilljoy/plyui/releases/tag/v0.3.4
const hashes = {
  "ply.global.js": "e98abf536a2b84c7aabf44bdf1515bac266b0b1499f4a13db8152206823602a9",
  "styles.css": "2d410903929c43d1034f6a61633845112858fcc8dc1d32e972ab3c09748d2621",
};

test("bundled browser assets match Ply UI v0.3.4", () => {
  for (const [file, expected] of Object.entries(hashes)) {
    const bytes = readFileSync(new URL("./public/vendor/" + file, import.meta.url));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), expected, file);
  }
});
