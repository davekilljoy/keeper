// Only tests opt into example collections. Production never imports this module.
import { openStore as open } from "./storage.mjs";
import { start as serve } from "./server.mjs";
import { describe as contract, registryFor } from "./domains.mjs";
import { toolsFor } from "./manifest.mjs";
import { readFileSync } from "node:fs";
import { join } from "node:path";
export const examples = [
  "coffee",
  "scotch",
  "commander",
  "board_games",
  "runs",
  "movies",
].map((id) =>
  JSON.parse(readFileSync(new URL("./examples/" + id + ".json", import.meta.url))),
);
// Only for synthetic test items with no external evidence.
export function explainFixture(input, draft) {
  const omissions = draft.enrichment.unresolved.map((target) => ({
    target,
    reason: "The fictional test fixture provides no evidence for " + target,
  }));
  return omissions.length ? { ...input, omissions } : input;
}
const registry = registryFor(examples);
export const { types, domains } = registry;
export const describe = (id, op) => contract(id, op, registry);
export const tools = toolsFor(registry);
export function openStore(file) {
  const db = open(file);
  if (!db.registry.definitions.length)
    for (const def of examples) db.publish(structuredClone(def));
  return db;
}
export function start(options) {
  openStore(join(options.directory, "keeper.sqlite")).close();
  return serve(options);
}
