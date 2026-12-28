import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

// https://github.com/davekilljoy/plyui/releases/tag/v0.3.5
const hashes = {
  "ply.global.js": "840a35443b4f90f36e871098bd11560fe975fb9b36ea6e79684a536550bc01bb",
  "styles.css": "1ab3d5364ab3adde2f8e6276d9d09e1a3b071121b28ff091e8bd1ccada1b0290",
};

test("bundled browser assets match Ply UI v0.3.5", () => {
  for (const [file, expected] of Object.entries(hashes)) {
    const bytes = readFileSync(new URL("./public/vendor/" + file, import.meta.url));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), expected, file);
  }
});
