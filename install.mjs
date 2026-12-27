// A regular stdio MCP client. No SQL, server imports or bundled definitions.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
export async function session(url, fn) {
  const client = new Client({ name: "keeper-install", version: "1.0.0" });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [fileURLToPath(new URL("./mcp/stdio.mjs", import.meta.url)), "--write"],
      env: { ...process.env, KEEPER_LOCAL_URL: url },
    }),
  );
  const call = async (name, args = {}) => {
    const result = await client.callTool({ name: "keeper__" + name, arguments: args });
    if (result.isError) throw Error(name + ": " + result.content[0].text);
    return result.structuredContent.data;
  };
  try {
    return await fn(call, client);
  } finally {
    await client.close();
  }
}
export async function install(call, definition) {
  const draft = await call("design_domain", { definition });
  if (!draft.ready || !draft.draftId) throw Error("Invalid definition");
  await call("commit", { draftId: draft.draftId });
  return call("migrate_domain", { collection: definition.id });
}
if (import.meta.main) {
  const files = process.argv.slice(2);
  if (!files.length)
    throw Error("Supply one or more JSON definition files in dependency order.");
  await session(
    process.env.KEEPER_LOCAL_URL || "http://127.0.0.1:" + (process.env.KEEPER_PORT || 5188),
    async (call) => {
      for (const file of files) {
        const def = JSON.parse(readFileSync(file, "utf8"));
        const result = await install(call, def);
        console.log(result.collection, "v" + result.version);
      }
    },
  );
}
