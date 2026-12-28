import { contracts } from "./public/edition.js";
import { proposedSummary } from "./public/collective.js";
import { randomUUID } from "node:crypto";
import { describe, design } from "./domains.mjs";
import { domainExample, scaffold, designInput } from "./public/domain.js";
import { validate } from "./validation.mjs";
import { plexKey } from "./public/model.js";
import { axes } from "./public/whisky-model.js";
import { clean } from "./storage.mjs";

const validObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const normalized = (x) =>
  String(x ?? "")
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
const check = (condition, msg) => {
  if (!condition) throw Error(msg);
};
function duplicates(rows, record, identity, d) {
  return rows
    .filter((r) => {
      if (r.id === record.id) return false;
      if (
        d.poster &&
        record[d.poster] &&
        r[d.poster] &&
        plexKey(record[d.poster]) === plexKey(r[d.poster])
      )
        return true;
      if (d.sourceKey && record[d.sourceKey] && record[d.sourceKey] === r[d.sourceKey])
        return true;
      if (identity.includes("title") && normalized(r.title) !== normalized(record.title))
        return false;
      if (!identity.includes("title") && identity.some((k) => record[k] == null))
        return false;
      return identity.every(
        (k) =>
          r[k] == null || record[k] == null || normalized(r[k]) === normalized(record[k]),
      );
    })
    .map((r) =>
      Object.fromEntries(
        ["id", "title", "revision", "status", "archived", ...identity].map((k) => [
          k,
          r[k],
        ]),
      ),
    );
}

function readArtwork(input, schema) {
  check(schema, "This operation does not accept artwork.");
  const missing = [];
  validate(input, schema, "artwork", missing);
  check(!missing.length, "Supply image data and source credit.");
  const bytes = Buffer.from(input.base64, "base64");
  check(
    bytes.length <= 512 * 1024 && bytes.toString("base64") === input.base64,
    "Invalid or oversized artwork.",
  );
  const signature = bytes.toString("hex", 0, 8);
  const mime = signature.startsWith("ffd8ff")
    ? "image/jpeg"
    : signature === "89504e470d0a1a0a"
      ? "image/png"
      : bytes.toString("ascii", 0, 4) === "RIFF" &&
          bytes.toString("ascii", 8, 12) === "WEBP"
        ? "image/webp"
        : null;
  check(mime, "Supply JPEG, PNG or WebP image data.");
  return { mime, bytes, sourceUrl: input.sourceUrl };
}
function placeholder(value) {
  return (
    typeof value === "string" &&
    /^(?:n\/?a|tbd|unknown|unavailable|not (?:known|available|found|applicable)|no (?:data|information))[\s.!]*$/i.test(
      value.trim(),
    )
  );
}
function assessEnrichment(input, contract, type, prior, record, artwork) {
  const { fields = {}, omissions = [] } = input;
  const policy = contract.enrichment;
  const applies =
    !!policy?.enabled &&
    (contract.operation === "create" ||
      !!artwork ||
      Object.keys(fields).some((name) =>
        [...contract.identity, ...contract.research, ...contract.suggest].includes(name),
      ) ||
      Object.hasOwn(input, "omissions"));
  if (!applies) {
    check(
      Array.isArray(omissions) && !omissions.length,
      "This operation has no enrichment targets.",
    );
    return { applies: false, unresolved: [], explained: [] };
  }
  const missing = new Set();
  for (const [target, field] of type.enrichmentTargets) {
    if (field === null) {
      if (!artwork && !prior?.hasArt) missing.add(target);
      continue;
    }
    const name = target.slice(7);
    check(
      contract.fields.properties[name].enum || !placeholder(fields[name]),
      "Omit the placeholder and explain " + target,
    );
    if (record[field] == null) missing.add(target);
  }
  const reasons = new Map(
    (prior?.enrichmentGaps || [])
      .filter(({ target }) => missing.has(target))
      .map(({ target, reason }) => [target, reason]),
  );
  const invalid = [];
  validate(omissions, policy.omissions, "omissions", invalid);
  check(!invalid.length, "Missing " + invalid.join(", "));
  const seen = new Set();
  for (const { target, reason } of omissions) {
    check(missing.has(target), "Only explain missing enrichment targets: " + target);
    check(!seen.has(target), "Duplicate explanation for " + target);
    seen.add(target);
    check(
      reason.trim().length >= 12 && /\p{L}/u.test(reason) && !placeholder(reason),
      "Explain specifically why " + target + " could not be filled.",
    );
    reasons.set(target, reason.trim());
  }
  return {
    applies,
    unresolved: [...missing].filter((target) => !reasons.has(target)),
    explained: Array.from(reasons, ([target, reason]) => ({ target, reason })),
  };
}
// Drafts are temporary, bounded and never part of the library. Commit takes no
// replacement payload. Repeat delivery returns the original receipt.
export function agentApi(db, now = Date.now) {
  const drafts = new Map();
  const prune = () => {
    for (const [key, d] of drafts) if (d.expires <= now()) drafts.delete(key);
  };
  function plan(input) {
    check(
      validObject(input) && typeof input.collection === "string",
      "Supply a draft object with a collection.",
    );
    const {
      collection,
      operation = "create",
      itemId,
      revision,
      bagId,
      fields = {},
    } = input;
    const c = describe(collection, operation, db.registry),
      d = db.registry.types[collection],
      creating = operation === "create",
      log = operation === "log";
    for (const k of Object.keys(input))
      check(
        [
          "collection",
          "operation",
          "fields",
          "artwork",
          "omissions",
          ...c.target,
        ].includes(k),
        "Unexpected parameter " + k,
      );
    const artwork = Object.hasOwn(input, "artwork")
      ? readArtwork(input.artwork, c.artwork)
      : null;
    const missing = c.target.filter((k) => input[k] == null);
    validate(fields, c.fields, "fields", missing);
    const rows = db.list("item").filter((r) => r.type === collection);
    const prior = creating ? null : rows.find((r) => r.id === itemId);
    if (itemId != null)
      check(
        prior && !prior.archived,
        "Choose an existing active item in this collection.",
      );
    if (revision != null && prior)
      check(
        revision === prior.revision,
        "Record changed. Read it again before preparing.",
      );
    if (!creating && !log)
      check(
        artwork || input.omissions?.length || Object.keys(fields).length,
        "Supply the fields to change.",
      );
    if (fields.gameKind === "expansion" && !fields[d.hierarchy.parent])
      missing.push("fields." + d.hierarchy.parent);
    if (fields.gameKind === "base")
      check(!fields[d.hierarchy.parent], "A base game cannot have a parent.");
    const data = { ...fields };
    delete data.gameKind;
    if (data.flavourScores) {
      data[d.key("profile")] = axes
        .map((a) => a + " " + data.flavourScores[a])
        .join(" · ");
      delete data.flavourScores;
    }
    if (data.bag) {
      data.bags = [{ ...data.bag, id: randomUUID() }];
      delete data.bag;
    }
    const record = log
      ? {
          type: collection,
          id: randomUUID(),
          title: prior?.title,
          itemId,
          ...data,
        }
      : operation.endsWith("Bag")
        ? {
            ...prior,
            bags:
              operation === "addBag"
                ? [...(prior?.bags || []), { ...data, id: randomUUID() }]
                : prior?.bags.map((b) => (b.id === bagId ? { ...b, ...data } : b)),
          }
        : { ...(prior || { type: collection, id: randomUUID() }), ...data };
    if (prior && d.stock && (bagId || fields.bagId))
      check(
        prior.bags.some((b) => b.id === (bagId || fields.bagId)),
        "Choose a bag or inventory entry from this item.",
      );
    const candidates =
      !log &&
      record.title &&
      (creating || c.identity.some((k) => Object.hasOwn(fields, k)))
        ? duplicates(rows, record, c.identity, d)
        : [];
    const enrichment = assessEnrichment(input, c, d, prior, record, artwork);
    const absent = (k) => record[k === "flavourScores" ? d.key("profile") : k] == null;
    const research = c.research.filter(absent),
      suggest = c.suggest.filter(absent);
    const ask = [],
      resolve = [];
    for (const path of missing) {
      const [, key] = path.split(".");
      if (key === "title")
        ask.push("What’s the " + d.unit + " called? A photo or a link works too.");
      else if (key === "status")
        ask.push(
          "Which " +
            (d.stateLabel || "status").toLowerCase() +
            " applies? " +
            d.states.join(", ") +
            ".",
        );
      else if (path === "fields.bag" || path === "fields.bag.status")
        ask.push(
          "Which state applies to this " +
            d.stock.name +
            "? " +
            d.stock.states.join(", "),
        );
      else if (key === "date") ask.push("When did this happen?");
      else if (key === d.hierarchy?.parent)
        resolve.push(
          "Look up the existing base game in Keeper. If it is absent, ask how to handle the parent.",
        );
      else if (key === "gameKind")
        resolve.push("Check whether this edition is a base game or expansion.");
      else if (!key || key === "bagId")
        resolve.push("Read the target item to obtain " + path + ".");
      else if (c.owner.includes(key))
        ask.push("What is the " + c.fields.properties[key].description + "?");
      else resolve.push("Verify " + path + " before saving.");
    }
    const result = {
      collection,
      operation,
      missing,
      ask,
      resolve,
      research,
      suggest,
      candidates,
      enrichment,
      next: candidates.length
        ? "Compare matches before adding. Use update or addBag for an existing item. Disambiguate distinct editions."
        : missing.length
          ? "Resolve required fields and prepare again."
          : enrichment.unresolved.length
            ? "Research and fill enrichment.unresolved, or supply omissions with a target and specific reason for each remaining gap. Prepare again."
            : "Inspect the preview. Report explained gaps when confirming the save.",
    };
    if (missing.length || candidates.length)
      return { result: { ...result, ready: false } };
    const value = clean(record, log, db.registry);
    // Run the same relationship, uniqueness and revision checks as a real save.
    const key = log ? "history" : collection;
    db.save(key, record, { preview: true, artwork, omissions: enrichment.explained });
    if (enrichment.unresolved.length) return { result: { ...result, ready: false } };
    if (artwork)
      result.artwork = {
        mime: artwork.mime,
        bytes: artwork.bytes.length,
        sourceUrl: artwork.sourceUrl,
      };
    const effects = log && d.onLog && prior.status !== d.onLog ? { status: d.onLog } : {};
    return {
      key,
      record,
      artwork,
      result: { ...result, ready: true, preview: value, effects },
    };
  }
  function designDomain(input) {
    prune();
    check(
      validObject(input) && Object.keys(input).every((k) => k === "definition"),
      "Supply a definition only.",
    );
    if (!input.definition)
      return {
        ready: false,
        example: domainExample,
        capabilities: contracts,
        guidance:
          "Choose identity, evidence, activity and the decisions the interface should support. Classify owner, research and suggest fields. Research, suggestions and supported artwork default to fill or explain. Use enrichment.optionalFields or enrichment.artwork only for deliberate exemptions. Omit states or activity when irrelevant. No code or markup. Submit definition to preview, then commit its draftId only if requested.",
      };
    const missing = [];
    validate(input.definition, designInput, "definition", missing);
    check(!missing.length, "Missing " + missing.join(", "));
    const definition = scaffold(structuredClone(input.definition));
    const { type, guide } = design(db.registry, definition);
    const id = definition.id;
    if (!definition.summary) definition.summary = proposedSummary(id, type);
    const preview = describe(id, "create", {
      types: { [id]: type },
      domains: { [id]: guide },
    });
    const draftId = randomUUID(),
      expires = now() + 15 * 60 * 1000;
    if (drafts.size >= 128) drafts.delete(drafts.keys().next().value);
    drafts.set(draftId, { definition, expires });
    return {
      ready: true,
      draftId,
      expiresAt: new Date(expires).toISOString(),
      definition,
      preview,
      suggestions: [
        ...(!input.definition.summary
          ? [
              "Review the proposed collective dimensions. Which shared characteristics, units, scales, groupings and evidence should this collection compare? Specify summary.breakdowns, summary.measures and summary.question.",
            ]
          : []),
        ...(!input.definition.experience
          ? ["Keeper proposed this experience. Edit it and preview again if needed."]
          : []),
        ...(!definition.identity
          ? ["Identity defaults to title. Check whether editions need another field."]
          : []),
        ...(definition.fields.some((f) => !f.source)
          ? [
              "Unclassified fields default to owner input. Mark verifiable facts as research and editorial guidance as suggest.",
            ]
          : []),
        ...(guide.research.length && !definition.fields.some((f) => f.kind === "url")
          ? ["Consider a reference URL for researched facts."]
          : []),
      ],
      effects: { newReader: "keeper__" + id, shelf: "#" + id, records: 0 },
    };
  }
  function migrateDomain(input) {
    prune();
    if (!input.definition && !input.restoreVersion)
      return db.migrations.inspect(input.collection);
    const migration = structuredClone(input);
    const { stamp, ...result } = db.migrations.preview(migration);
    const draftId = randomUUID(),
      expires = now() + 15 * 60 * 1000;
    if (drafts.size >= 128) drafts.delete(drafts.keys().next().value);
    drafts.set(draftId, {
      migration,
      stamp,
      expires,
      definition: result.definition,
      effects: result.effects,
    });
    return {
      ready: true,
      draftId,
      expiresAt: new Date(expires).toISOString(),
      ...result,
    };
  }
  function prepare(input) {
    prune();
    const { result, key, record } = plan(input);
    if (!result.ready) return result;
    const draftId = randomUUID(),
      expires = now() + 15 * 60 * 1000;
    if (drafts.size >= 128) drafts.delete(drafts.keys().next().value);
    drafts.set(draftId, {
      input: structuredClone(input),
      version: db.registry.types[input.collection].version || 1,
      key,
      record,
      expires,
    });
    return { ...result, draftId, expiresAt: new Date(expires).toISOString() };
  }
  function commit({ draftId, ...extra }) {
    check(!Object.keys(extra).length, "Commit accepts only a draftId.");
    prune();
    const draft = drafts.get(draftId);
    check(draft, "Unknown or expired draft. Read Keeper before preparing again.");
    if (draft.receipt) return { ...draft.receipt, replayed: true };
    if (draft.migration) {
      draft.receipt = db.migrations.apply(draft.migration, draft.stamp);
      return draft.receipt;
    }
    if (draft.definition) {
      const { id, label } = draft.definition;
      db.publish(draft.definition);
      draft.receipt = {
        saved: true,
        operation: "createDomain",
        collection: id,
        id,
        title: label,
        readBack: "describe",
      };
      return draft.receipt;
    }
    const { key, record, input } = draft;
    check(
      draft.version === (db.registry.types[input.collection].version || 1),
      "Collection changed. Read its schema and preview again.",
    );
    const checkAgain = plan(input);
    check(
      checkAgain.result.ready,
      "A possible duplicate now exists. Search and prepare again.",
    );
    const omissions = checkAgain.result.enrichment.explained;
    const saved = db.save(key, record, { artwork: checkAgain.artwork, omissions });
    draft.receipt = {
      saved: true,
      collection: input.collection,
      id: saved.id,
      ...(omissions.length && { enrichmentGaps: omissions }),
      itemId: saved.itemId || saved.id,
      revision: saved.revision,
      title: saved.title,
      operation: input.operation || "create",
      readBack: key,
    };
    return draft.receipt;
  }
  function previewDomain(id) {
    prune();
    const draft = drafts.get(id);
    if (!draft?.definition) return null;
    return {
      definition: draft.definition,
      effects: draft.effects,
      expiresAt: new Date(draft.expires).toISOString(),
      saved: !!draft.receipt,
    };
  }
  return { prepare, commit, designDomain, previewDomain, migrateDomain };
}
