import { parseArgs } from "node:util";
import { homedir } from "node:os";
import { resolve, join } from "node:path";
import { once } from "node:events";
import { mkdirSync, existsSync } from "node:fs";
import { start } from "./server.mjs";
import { snapshot, restore, verify } from "./recovery.mjs";
import { types } from "./public/model.js";
import { readRegistry } from "./storage.mjs";
import { DatabaseSync } from "node:sqlite";

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { write: { type: "boolean" }, collection: { type: "string" } },
  });
  const [action = "start", file, destination] = positionals;
  const directory = resolve(process.env.KEEPER_HOME || join(homedir(), ".keeper-library"));
  const db = join(directory, "keeper.sqlite");
  const port = Number(process.env.KEEPER_PORT || 5188);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error("Invalid KEEPER_PORT.");
  const url = "http://127.0.0.1:" + port;
  if (action !== "config" && Object.keys(values).length) throw Error("Options apply to config only.");
  if (action === "config" && !file) {
    const args = [join(import.meta.dirname, "mcp", "stdio.mjs")];
    if (values.collection !== undefined) {
      let available = types;
      if (existsSync(db)) {
        const database = new DatabaseSync(db, {readOnly:true});
        try { available = readRegistry(database).types; } finally { database.close(); }
      }
      if (!Object.hasOwn(available, values.collection))
        throw Error("Choose a collection from " + Object.keys(available).join(", "));
      args.push("--collection", values.collection);
    }
    if (values.write) args.push("--write");
    console.log(JSON.stringify({mcpServers: {keeper: {
      command: process.execPath, args, env: {KEEPER_LOCAL_URL: url},
    }}}, null, 2));
    return;
  }
  if (action === "backup" && file && !destination) return console.log(snapshot(db, file));
  if (action === "verify" && !destination) return console.log(verify(file || db));
  if (action === "restore" && file && destination) {
    console.log(restore(file, destination));
    console.log("Restored to", resolve(destination), "Set KEEPER_HOME to this folder to use it.");
    return;
  }
  if (action !== "start" || file)
    throw Error("Use start, config [--collection ID] [--write], backup FILE, verify [FILE] or restore FILE NEW_FOLDER.");
  process.umask(0o077);
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  if (existsSync(db)) verify(db);
  const server = start({ directory, port, localOnly: true });
  await once(server, "listening");
  console.log("Open", url, "\nLibrary", db, "\nStop with Ctrl+C.");
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () => server.close());
}
main().catch(error => {
  console.error("Keeper:", error.code === "EADDRINUSE"
    ? "Port already in use. Choose another KEEPER_PORT and regenerate your agent config."
    : error.message);
  process.exitCode = 1;
});
