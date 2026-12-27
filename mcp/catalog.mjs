import { localArtwork, attach } from "./artwork.mjs";
import { registryFor } from "../domains.mjs";
import Ajv from "ajv";
import { toolsFor } from "../manifest.mjs";

function prepareTools(registry) {
  const ajv = new Ajv({ allErrors: true, useDefaults: true, ownProperties: true });
  const definitions = new Map(
    toolsFor(registry).map((tool) => {
      const inputSchema = structuredClone(tool.inputSchema);
      if (tool.name === "prepare") inputSchema.properties.artwork = localArtwork;
      return [
        "keeper__" + tool.name,
        { ...tool, inputSchema, validate: ajv.compile(inputSchema) },
      ];
    }),
  );
  return { ajv, definitions, types: registry.types };
}
const maxBytes = 200 * 1024;
function project(row, fields) {
  if (!row || typeof row !== "object" || Array.isArray(row))
    throw Error("Unexpected response from Keeper.");
  return Object.fromEntries(
    fields.filter((k) => Object.hasOwn(row, k)).map((k) => [k, row[k]]),
  );
}
function results(body, tool, args) {
  const pick = (row) => project(row, tool.result.fields);
  if (!Array.isArray(body)) return { data: pick(body) };
  const terms = args.query?.trim().toLowerCase().split(/\s+/).filter(Boolean) || [];
  const records = body.map(pick).filter((row) => {
    if (args.id && row.id !== args.id) return false;
    if (args.favourite != null && !!row.favourite !== args.favourite) return false;
    if (
      args.minRating != null &&
      !(Number.isFinite(row.rating) && row.rating >= args.minRating)
    )
      return false;
    if (!terms.length) return true;
    const text = tool.result.searchFields
      .map((key) => JSON.stringify(row[key] ?? ""))
      .join(" ")
      .toLowerCase();
    return terms.every((term) => text.includes(term));
  });
  const offset = args.offset ?? 0,
    page = records.slice(offset, offset + (args.limit ?? 30));
  while (page.length > 1 && Buffer.byteLength(JSON.stringify(page)) > maxBytes - 512)
    page.pop();
  const end = offset + page.length;
  return {
    data: page,
    matched: records.length,
    returned: page.length,
    nextOffset: end < records.length ? end : null,
  };
}
// The local transport exposes a closed set of Keeper operations. An agent
// cannot specify a destination, HTTP method, request headers or response fields.
export function catalog(base = "http://127.0.0.1:5188", collection) {
  let schema, signature;
  const accessible = (t) =>
    !collection ||
    (t.name !== "design_domain" &&
      t.name !== "migrate_domain" &&
      (!Object.hasOwn(schema.types, t.name) || t.name === collection));
  async function refresh() {
    const response = await fetch(new URL("/api/domains", origin), {
      signal: AbortSignal.timeout(5000),
      redirect: "error",
    });
    if (!response.ok)
      throw Error("Cannot load Keeper domains. Check the local Keeper version.");
    const raw = await response.text();
    if (signature === raw) return;
    const registry = registryFor(JSON.parse(raw));
    if (collection !== undefined && !Object.hasOwn(registry.types, collection))
      throw Error(
        "Unknown Keeper collection. Choose " + Object.keys(registry.types).join(", "),
      );
    schema = prepareTools(registry);
    signature = raw;
  }
  // A scoped client may only commit drafts prepared through this session.
  const drafts = new Set();
  const origin = new URL(base);
  if (
    origin.hostname !== "127.0.0.1" ||
    origin.protocol !== "http:" ||
    origin.pathname !== "/" ||
    origin.search ||
    origin.hash ||
    origin.username ||
    origin.password
  )
    throw Error("Invalid Keeper origin");
  async function list(allowWrite = false) {
    await refresh();
    const { definitions } = schema;
    const visible = [];
    for (const [name, t] of definitions) {
      const write = t.source.readOnly === false;
      if (!accessible(t) || (write && !allowWrite)) continue;
      const inputSchema = structuredClone(t.inputSchema);
      if (collection && inputSchema.properties.collection)
        inputSchema.properties.collection.enum = [collection];
      visible.push({
        name,
        description:
          !allowWrite && t.name === "collections"
            ? "Discover Keeper collections. Use keeper__describe and keeper__prepare for previews. Saving is disabled."
            : t.description,
        inputSchema,
        annotations: {
          readOnlyHint: !write,
          destructiveHint: write,
          idempotentHint: true,
          openWorldHint: false,
        },
      });
    }
    return visible;
  }
  async function call(name, input, { allowWrite = false, signal } = {}) {
    await refresh();
    const { definitions, ajv } = schema;
    const t = definitions.get(name);
    if (!t || !accessible(t)) throw Error("Unknown Keeper tool.");
    const src = t.source,
      write = src.readOnly === false;
    if (write && (src.path !== "/api/commit" || src.method !== "POST"))
      throw Error("Unsupported mutation.");
    if (write && !allowWrite)
      throw Error("Authorize Keeper writes by launching the local server with --write.");
    if (Buffer.byteLength(JSON.stringify(input ?? {})) > 1024 * 1024)
      throw Error("Keeper tool input exceeds 1 MiB.");
    const args = structuredClone(input ?? {});
    if (!t.validate(args)) throw Error(ajv.errorsText(t.validate.errors).slice(0, 800));
    if (
      collection &&
      t.inputSchema.properties.collection &&
      args.collection !== collection
    )
      throw Error("This session is limited to " + collection + ".");
    if (collection && write && !drafts.has(args.draftId))
      throw Error("Prepare this draft in the same scoped session before committing.");
    if (t.name === "prepare") await attach(args);
    const bind = (spec) =>
      Object.fromEntries(
        Object.entries(spec)
          .filter(([, ref]) => Object.hasOwn(args, ref.slice(1)))
          .map(([key, ref]) => [key, args[ref.slice(1)]]),
      );
    const url = new URL(src.path, origin);
    if (url.origin !== origin.origin || !url.pathname.startsWith("/api/"))
      throw Error("Invalid operation.");
    for (const [k, v] of Object.entries(bind(src.query || {})))
      url.searchParams.set(k, String(v));
    const timeout = AbortSignal.timeout(15000);
    const response = await fetch(url, {
      method: src.method,
      redirect: "error",
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      headers: {
        accept: "application/json",
        ...(src.body ? { "content-type": "application/json" } : {}),
        ...(write ? { "x-keeper": "1" } : {}),
      },
      body: src.body ? JSON.stringify(bind(src.body)) : undefined,
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw Error("Keeper returned HTTP " + response.status);
    }
    const body = await response.json();
    if (body.error) throw Error(body.error);
    if (t.name === "describe" && body.artwork) body.artwork = localArtwork;
    const rows =
      collection && Array.isArray(body)
        ? body.filter((r) => (t.name === "collections" ? r.id : r.type) === collection)
        : body;
    const output = results(rows, t, args);
    if (["design_domain", "migrate_domain"].includes(t.name) && output.data.draftId)
      output.data.previewUrl = new URL(
        "/design.html#" + output.data.draftId,
        origin,
      ).href;
    if (Buffer.byteLength(JSON.stringify(output)) > maxBytes)
      throw Error("Result too large. Narrow the selection.");
    if (collection && t.name === "prepare" && output.data.draftId) {
      if (drafts.size >= 128) drafts.delete(drafts.values().next().value);
      drafts.add(output.data.draftId);
    }
    if (write && ["createDomain", "migrateDomain"].includes(output.data?.operation))
      signature = undefined;
    return output;
  }
  return { call, list };
}
