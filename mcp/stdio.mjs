import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { mkdirSync } from "node:fs";
import { parseArgs } from "node:util";
import { protocol } from "./protocol.mjs";
import { catalog } from "./catalog.mjs";

// Keeper is local. A caller must explicitly opt into the draft commit capability.
const { values } = parseArgs({
  options: { write: { type: "boolean" }, collection: { type: "string" } },
});
const keeper = catalog(process.env.KEEPER_LOCAL_URL, values.collection);
mkdirSync(new URL("../data/artwork-inbox/", import.meta.url), { recursive: true, mode: 0o700 });
await protocol(keeper, values.write).connect(new StdioServerTransport());
