import { DatabaseSync } from "node:sqlite";
import { linkSync, mkdirSync, mkdtempSync, rmSync, chmodSync, existsSync, statSync } from "node:fs";
import { resolve, join, dirname } from "node:path";
import { readRegistry } from "./storage.mjs";

const tables = {
  records: "id,kind,type,body,revision,created,updated",
  artwork: "id,mime,data",
  photo_origins: "id,url",
  originals: "id,origin,original_id,snapshot,imported",
};

function checked(db) {
  if (db.prepare("PRAGMA integrity_check").get().integrity_check !== "ok" ||
      db.prepare("PRAGMA foreign_key_check").get())
    throw Error("The database failed SQLite integrity checks.");
  for (const [name, columns] of Object.entries(tables)) {
    const actual = db.prepare("PRAGMA table_info(" + name + ")").all();
    if (actual.map(c => c.name).join(",") !== columns)
      throw Error("Unrecognized Keeper schema for " + name);
  }
  if (db.prepare("PRAGMA user_version").get().user_version !== 0)
    throw Error("This database needs a different Keeper version.");
  const {types} = readRegistry(db);
  const counts = { items: 0, events: 0, images: db.prepare("SELECT count(*) AS n FROM artwork").get().n };
  for (const {id, kind, type, body} of db.prepare("SELECT id,kind,type,body FROM records").iterate()) {
    const row = JSON.parse(body);
    if (!Object.hasOwn(types, type) || row.id !== id || row.type !== type ||
        !["item", "event"].includes(kind))
      throw Error("Unrecognized Keeper record.");
    counts[kind === "item" ? "items" : "events"]++;
  }
  return counts;
}
function open(file) {
  if (!statSync(file).isFile()) throw Error("Expected a database file.");
  const db = new DatabaseSync(file, { readOnly: true });
  db.exec("PRAGMA trusted_schema=OFF; PRAGMA busy_timeout=5000");
  return db;
}
export function verify(file) {
  const db = open(file);
  try {
    db.exec("BEGIN");
    return checked(db);
  } finally {
    db.close();
  }
}

// Write a complete snapshot in a private sibling directory. An exclusive link
// publishes it only after validation, even if a second backup races this one.
export function snapshot(source, destination) {
  const target = resolve(destination);
  if (["", "-wal", "-shm", "-journal"].some(s => existsSync(target + s)))
    throw Error("Destination already exists. Choose a fresh path.");
  const folder = mkdtempSync(join(dirname(target), ".keeper-copy-"));
  const temp = join(folder, "snapshot.sqlite");
  try {
    const db = open(source);
    try {
      db.prepare("VACUUM INTO ?").run(temp);
    } finally {
      db.close();
    }
    chmodSync(temp, 0o600);
    const counts = verify(temp);
    linkSync(temp, target);
    return counts;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

export function restore(file, directory) {
  verify(file);
  if (existsSync(directory)) throw Error("Restore requires a new directory.");
  mkdirSync(directory, { mode: 0o700 });
  return snapshot(file, join(directory, "keeper.sqlite"));
}
