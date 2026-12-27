import { lstat, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { artworkSchema } from "../domains.mjs";

const inbox = fileURLToPath(new URL("../data/artwork-inbox/", import.meta.url));
export const localArtwork = {
  ...artworkSchema,
  required: ["sourceUrl"],
  description:
    "Supply one of fileName or base64 plus sourceUrl. Never fetch on Keeper's behalf using a URL field.",
  properties: {
    ...artworkSchema.properties,
    fileName: {
      type: "string",
      maxLength: 96,
      pattern: "^[A-Za-z0-9_-]+[.](?:jpeg|jpg|png|webp)$",
      description:
        "Preferred for local agents. Save the matching cover (up to 512 KiB) in " +
        inbox +
        " and pass just its filename. A URL alone is not artwork.",
    },
  },
};
export async function attach(input) {
  if (!input.artwork) return;
  const { fileName, base64, sourceUrl } = input.artwork;
  if (Boolean(fileName) === Boolean(base64))
    throw Error("Supply exactly one artwork filename or base64 value.");
  if (!fileName) return;
  // The schema limits this to one plain image filename in the staging directory.
  const path = join(inbox, fileName);
  const info = await lstat(path).catch(() => null);
  if (!info?.isFile() || info.size > 512 * 1024)
    throw Error(
      "Choose a regular image file up to 512 KiB from the Keeper artwork inbox.",
    );
  input.artwork = {
    sourceUrl,
    base64: (await readFile(path)).toString("base64"),
  };
}
