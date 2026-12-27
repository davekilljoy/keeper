import { types } from "./model.js";
async function request(path, options = {}) {
  const r = await fetch("./api/" + path, options);
  const result = await r.json();
  if (!r.ok) throw Error(result.error || "Keeper is unavailable.");
  return result;
}
export const read = () => request("library");
export const lookups = {
  plex: (q, signal) => request("lookup?q=" + encodeURIComponent(q), { signal }),
};
export const uid = () => crypto.randomUUID();
export const save = (collection, row) =>
  request(collection, {
    method: "PUT",
    headers: {
      "content-type": "application/json",
      "x-keeper": "1",
      "x-keeper-version": String(types[row.type]?.version || 1),
    },
    body: JSON.stringify(row),
  });
export const markWatched = (movie) =>
  save(movie.type, {
    ...movie,
    status: types[movie.type].onLog,
    recorded: new Date().toISOString(),
  });
export const uploadArt = (id, file) =>
  request("art/" + encodeURIComponent(id), {
    method: "PUT",
    headers: { "x-keeper": "1" },
    body: file,
  });
