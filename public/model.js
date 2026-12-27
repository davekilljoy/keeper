// This registry is populated solely from the current library.
export const types = Object.create(null);
export function today() {
  const d = new Date();
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
export function deckSize(item) {
  return (
    Number(!!item.commander) +
    Number(!!item.partner) +
    (item.decklist || "").split(/\r?\n/).reduce((n, line) => {
      const s = line.trim();
      if (!s || s.startsWith("//")) return n;
      return n + Number(s.match(/^(\d+)x?\s+/i)?.[1] || 1);
    }, 0)
  );
}
export function validate(item, registry = types) {
  const typesForItem = registry[item.type];
  if (!item.title.trim()) return "Enter a name.";
  if (typesForItem.states.length && !typesForItem.states.includes(item.status))
    return "Choose a valid status.";
  const [low, high] = typesForItem.range || [];
  if (low && item[low] && item[high] && item[low] > item[high])
    return "Minimum players cannot exceed maximum players.";
  const missing = typesForItem.required?.find(
    (k) => item[k] == null || String(item[k]).trim() === "",
  );
  if (missing)
    return (
      "Enter " + typesForItem.fields.find(([key]) => key === missing)[1].toLowerCase() + "."
    );
  const error = typesForItem.validate?.(item);
  if (error) return error;
  if (typesForItem.stock?.dates) {
    for (const b of item.bags) {
      const [first, opened, finished] = typesForItem.stock.dates.map((k) => b[k]);
      const dates = [first, opened, finished].filter(Boolean);
      if (dates.some((d, i) => d > today() || (i && dates[i - 1] > d)))
        return "Check the roast, open and finish dates. Use chronological dates through today.";
      if (
        (b.status === typesForItem.states[1] && (opened || finished)) ||
        (b.status === typesForItem.states[0] && finished)
      )
        return "Check the dates against the bag status.";
    }
  }
}
export function bagStatus(bags, d) {
  return d.stock.states.find((s) => bags.some((b) => b.status === s));
}
export function activityFor(items, logs, registry = types) {
  const rows = [];
  for (const item of items) {
    const add = (date, event, bagId) => {
      if (date)
        rows.push({
          itemId: item.id,
          type: item.type,
          title: item.title,
          date: date.slice(0, 10),
          event,
          bagId,
        });
    };
    const d = registry[item.type];
    if (d?.has("pace")) {
      add(d.bind(item).runDate, "Ran " + d.metric(item));
      continue;
    }
    add(item.recorded || item.created_at, item.recorded ? "Recorded as watched" : "Added");
    if (d?.has("tastingVector")) add(d.bind(item).finishedAt, "Bottle finished");
    for (const b of item.bags || []) {
      if (d.stock?.dates) {
        const [, opened, finished] = d.stock.dates;
        add(b[opened], d.stock.name + " opened", b.id);
        add(b[finished], d.stock.name + " finished", b.id);
      }
    }
  }
  return [...logs, ...rows].sort((a, b) => b.date.localeCompare(a.date));
}
export function plexKey(id) {
  return String(id || "")
    .split(":")
    .pop();
}
