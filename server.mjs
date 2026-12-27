import { describe } from "./domains.mjs";
import { overview } from "./public/overview.js";
import { agentApi } from "./agent.mjs";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { dateOk, openStore } from "./storage.mjs";
import { gameFits, levels, styles } from "./public/game-model.js";
import { whiskyProfile, whiskyFits, parseWhiskyFilters } from "./public/whisky-model.js";
import { pace } from "./public/running.js";
import { plexKey } from "./public/model.js";
const root = path.join(import.meta.dirname, "public");
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
};
async function remote(url) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(3500),
    redirect: "error",
  });
  if (!res.ok) throw Error("Source unavailable");
  return res;
}
export function start({
  directory = "data",
  env = {},
  localOnly = false,
  adapter,
  host = "127.0.0.1",
  port = 0,
} = {}) {
  fs.mkdirSync(directory, { recursive: true });
  const db = openStore(path.join(directory, "keeper.sqlite"), adapter);
  const agents = agentApi(db);
  const { types, domains, definitions } = db.registry;
  const catalog = () =>
    Object.entries(types).map(([id, d]) => ({
      id,
      title: d.label,
      version: d.version || 1,
      purpose: domains[id].purpose,
      identity: domains[id].identity,
      statuses: d.states,
      fields: d.fields.map(([key, label]) => ({ key, label })),
      event: d.event,
      logFields: d.log.map(([key]) => key),
      inventory: d.stock?.fields.map(([key]) => key),
    }));
  function items() {
    const rows = db.list("item");
    // Read both directions from the same snapshot, before filtering by id.
    const byId = new Map(rows.map((row) => [row.id, row]));
    for (const row of rows) {
      const h = types[row.type].hierarchy;
      if (!h) continue;
      row[h.children] ??= [];
      const parent = byId.get(row[h.parent]);
      if (parent?.type === row.type) (parent[h.children] ??= []).push(row.id);
    }
    return rows.map((i) => ({
      ...i,
      metric: types[i.type].metric?.(i),
      ...(types[i.type].has("tableFit") && { coverUrl: i.photoCredit }),
      ...(types[i.type].has("tastingVector") && whiskyProfile(types[i.type].bind(i))),
      ...(types[i.type].has("pace") && {
        paceSecondsPerKm: Math.round(pace(types[i.type].bind(i))),
      }),
    }));
  }
  const server = http.createServer(async (req, res) => {
    const respond = (data, status = 200) => {
      res.writeHead(status, {
        "content-type": "application/json",
        "cache-control": "no-store",
      });
      res.end(JSON.stringify(data));
    };
    try {
      if (localOnly) {
        const port = server.address().port;
        const authority = req.headers.host;
        const origin = req.headers.origin;
        if (
          !["127.0.0.1:" + port, "localhost:" + port].includes(authority) ||
          (origin !== undefined && origin !== "http://" + authority) ||
          req.headers["sec-fetch-site"] === "cross-site"
        )
          return respond({ error: "Open Keeper on this computer." }, 403);
      }
      const u = new URL(req.url, "http://localhost"),
        route = u.pathname,
        resource = route.slice(5);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'self'; form-action 'self'",
      );
      if (req.method === "GET" && route === "/api/describe") {
        try {
          return respond(
            describe(
              u.searchParams.get("collection"),
              u.searchParams.get("operation") || "create",
              db.registry,
            ),
          );
        } catch (e) {
          return respond({ error: e.message });
        }
      }
      if (
        req.method === "POST" &&
        [
          "/api/prepare",
          "/api/commit",
          "/api/design_domain",
          "/api/migrate_domain",
          "/api/overview",
        ].includes(route)
      ) {
        const commit = route === "/api/commit";
        if (
          req.headers["sec-fetch-site"] === "cross-site" ||
          !/^application\/json(?:;|$)/i.test(req.headers["content-type"] || "") ||
          (commit && req.headers["x-keeper"] !== "1")
        )
          return respond({ error: "Use Keeper to save changes." }, 403);
        let n = 0,
          parts = [];
        for await (const bytes of req) {
          n += bytes.length;
          if (n > 850000) return respond({ error: "Draft too large." }, 413);
          parts.push(bytes);
        }
        try {
          const body = JSON.parse(Buffer.concat(parts));
          if (resource === "migrate_domain") return respond(agents.migrateDomain(body));
          if (resource === "overview") {
            if (!Object.hasOwn(types, body.collection))
              throw Error("Choose a registered collection.");
            return respond(
              overview(types[body.collection], items(), db.list("event"), body),
            );
          }
          return respond(
            commit
              ? agents.commit(body)
              : resource === "design_domain"
                ? agents.designDomain(body)
                : agents.prepare(body),
          );
        } catch (e) {
          return respond({ ready: false, saved: false, error: e.message });
        }
      }
      if (
        req.method === "PUT" &&
        route.startsWith("/api/") &&
        (resource === "history" || Object.hasOwn(types, resource))
      ) {
        if (
          req.headers["x-keeper"] !== "1" ||
          req.headers["sec-fetch-site"] === "cross-site"
        )
          return respond({ error: "Use Keeper to save changes." }, 403);
        let n = 0,
          parts = [];
        for await (const bytes of req) {
          n += bytes.length;
          if (n > 128000) return respond({ error: "Record too large." }, 413);
          parts.push(bytes);
        }
        const row = JSON.parse(Buffer.concat(parts));
        if (
          Number(req.headers["x-keeper-version"] || 1) !== (types[row.type]?.version || 1)
        )
          return respond({ error: "Collection changed. Refresh before saving." }, 409);
        const saved = db.save(resource, row);
        if (env.PLEXY_URL && saved.plexId && !row.revision) {
          const id = plexKey(saved.plexId);
          if (/^\d+$/.test(id))
            try {
              const image = await remote(env.PLEXY_URL + "/plex/posters/" + id);
              const mime = image.headers.get("content-type");
              if (/^image\/(png|jpeg|webp|avif)$/.test(mime))
                db.putArt(saved.id, mime, Buffer.from(await image.arrayBuffer()));
            } catch {
              /* The saved record is complete without artwork. */
            }
        }
        return respond(saved);
      }
      if (req.method === "PUT" && route.startsWith("/api/art/")) {
        const id = resource.slice(4);
        if (
          req.headers["x-keeper"] !== "1" ||
          req.headers["sec-fetch-site"] === "cross-site"
        )
          return respond({ error: "Use Keeper to attach artwork." }, 403);
        if (!db.list("item").some((row) => row.id === id && types[row.type]?.photoLabel))
          return respond({ error: "Item unavailable for artwork." }, 404);
        const parts = [];
        let size = 0;
        for await (const part of req) {
          size += part.length;
          if (size > 10 * 1024 * 1024)
            return respond({ error: "Maximum image size is 10 MB." }, 413);
          parts.push(part);
        }
        const bytes = Buffer.concat(parts);
        const type =
          bytes.subarray(0, 3).toString("hex") === "ffd8ff"
            ? "jpeg"
            : bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
              ? "png"
              : bytes.toString("ascii", 0, 4) === "RIFF" &&
                  bytes.toString("ascii", 8, 12) === "WEBP"
                ? "webp"
                : null;
        if (!type) return respond({ error: "Choose a JPEG, PNG or WebP image." }, 415);
        if (!db.putArt(id, "image/" + type, bytes).changes)
          return respond({ error: "This item already has artwork." }, 409);
        return respond({ saved: true });
      }
      if (req.method !== "GET") return respond({ error: "Method not allowed" }, 405);
      if (route === "/health") return respond({ ready: true });
      if (route.startsWith("/api/")) {
        if (resource.startsWith("domain-preview/")) {
          const preview = agents.previewDomain(resource.slice("domain-preview/".length));
          return preview
            ? respond(preview)
            : respond({ error: "Draft unavailable or expired." }, 404);
        }
        if (resource === "domains") return respond(definitions);
        if (resource === "collections") return respond(catalog());
        if (resource === "history") return respond(db.list("event"));
        if (resource === "lookup" && env.PLEXY_URL) {
          const q = u.searchParams.get("q")?.trim().slice(0, 160);
          if (!q) return respond([]);
          const data = await (
            await remote(
              env.PLEXY_URL +
                "/mentions/suggest?kind=movie&external=false&q=" +
                encodeURIComponent(q),
            )
          ).json();
          return respond(
            data.movies.slice(0, 10).map((m) => ({
              title: m.title,
              year: m.year,
              plexId: m.id || m.plexId,
            })),
          );
        }
        if (resource.startsWith("cards/")) {
          const name = resource.slice(6);
          if (!/^(?:index\.json|[a-f0-9-]{36}\.jpg)$/.test(name)) return respond({}, 404);
          const file = path.join(directory, "cards", name);
          if (!fs.existsSync(file)) return respond({}, 404);
          const index = name === "index.json";
          res.writeHead(200, {
            "content-type": index ? "application/json" : "image/jpeg",
            "cache-control": index
              ? "private,no-cache"
              : "private,max-age=31536000,immutable",
          });
          fs.createReadStream(file)
            .on("error", () => res.destroy())
            .pipe(res);
          return;
        }
        if (resource.startsWith("art/")) {
          const art = db.art(resource.slice(4));
          if (!art) return respond({}, 404);
          res.writeHead(200, {
            "content-type": art.mime,
            "cache-control": "private,max-age=3600",
          });
          return res.end(art.data);
        }
        if (resource === "library")
          return respond({
            ...(definitions.length && { definitions }),
            items: items(),
            history: db.list("event"),
            plex: !!env.PLEXY_URL,
          });
        if (resource === "search" || Object.hasOwn(types, resource)) {
          const id = u.searchParams.get("id"),
            status = u.searchParams.get("status");
          const d = types[resource],
            role = (r) => (d ? d.bind(r) : r);
          const after = d?.has("pace") && u.searchParams.get("after");
          const before = d?.has("pace") && u.searchParams.get("before");
          if (
            (after && !dateOk(after)) ||
            (before && !dateOk(before)) ||
            (after && before && before <= after)
          )
            return respond({ error: "Check the run date range." }, 400);
          let whiskyFilters;
          if (d?.has("tastingVector")) {
            try {
              whiskyFilters = parseWhiskyFilters(u.searchParams, domains[resource].filters);
            } catch (e) {
              return respond({ error: e.message }, 400);
            }
          }
          const filters = d?.has("tableFit") ? Object.fromEntries(u.searchParams) : null;
          if (filters) {
            for (const [k, max] of Object.entries({
              players: 1000,
              maxMinutes: 50000,
              youngestAge: 100,
            }))
              if (k in filters && (!/^[1-9]\d*$/.test(filters[k]) || +filters[k] > max))
                return respond({ error: "Invalid " + k }, 400);
            for (const [k, values] of Object.entries({
              kind: ["base", "expansion", "all"],
              playStyle: domains[resource].filters.playStyle?.enum || styles,
              complexity: domains[resource].filters.complexity?.enum || levels,
            }))
              if (k in filters && !values.includes(filters[k]))
                return respond({ error: "Invalid " + k }, 400);
          }
          const custom = types[resource]?.definition?.experience.filters || [];
          const rows = items().filter(
            (x) =>
              (resource === "search" || x.type === resource) &&
              (!id || id === x.id) &&
              custom.every(
                (k) =>
                  !u.searchParams.has(k) || String(x[k] ?? "") === u.searchParams.get(k),
              ) &&
              (!filters || gameFits(role(x), filters)) &&
              (!whiskyFilters || whiskyFits(role(x), whiskyFilters)) &&
              (!after || role(x).runDate >= after) &&
              (!before || role(x).runDate < before) &&
              (!status || x.status === status),
          );
          if (d?.has("pace"))
            rows.sort(
              (a, b) =>
                role(b).runDate.localeCompare(role(a).runDate) ||
                (b.strava?.start_date || "").localeCompare(a.strava?.start_date || ""),
            );
          return respond(rows);
        }
        return respond({ error: "Not found" }, 404);
      }
      const file = path.resolve(root, "." + (route === "/" ? "/index.html" : route)),
        type = mime[path.extname(file)];
      if (!file.startsWith(root + path.sep) || !type || !fs.existsSync(file))
        return respond({ error: "Not found" }, 404);
      res.writeHead(200, { "content-type": type, "cache-control": "no-cache" });
      fs.createReadStream(file)
        .on("error", () => res.destroy())
        .pipe(res);
    } catch (e) {
      respond({ error: e.message }, 400);
    }
  });
  server.on("close", () => db.close());
  return server.listen(port, host);
}
