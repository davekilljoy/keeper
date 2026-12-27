const validObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);
function check(ok, message) {
  if (!ok) throw Error(message);
}
export function validate(value, s, path, missing) {
  if (s.type === "object") {
    check(validObject(value), "Expected an object at " + path);
    for (const k of s.required)
      if (!Object.hasOwn(value, k)) missing.push(path + "." + k);
    for (const [key, v] of Object.entries(value)) {
      check(
        Object.hasOwn(s.properties, key),
        "Unknown or read-only field " + path + "." + key,
      );
      validate(v, s.properties[key], path + "." + key, missing);
    }
  } else if (s.type === "array") {
    check(
      Array.isArray(value) &&
        value.length <= s.maxItems &&
        value.length >= (s.minItems || 0) &&
        new Set(value).size === value.length,
      "Check " + path,
    );
    value.forEach((v) => validate(v, s.items, path, missing));
  } else {
    const ok = s.type === "integer" ? Number.isInteger(value) : typeof value === s.type;
    check(ok, "Expected " + s.type + " at " + path);
    if (s.enum)
      check(s.enum.includes(value), "Choose " + path + " from " + s.enum.join(", "));
    if (typeof value === "number") {
      const step = s.multipleOf;
      check(
        Number.isFinite(value) &&
          value >= s.minimum &&
          value <= s.maximum &&
          (!step || Math.abs(value / step - Math.round(value / step)) < 1e-6),
        "Check " + path + " range and precision.",
      );
    }
    if (typeof value === "string") {
      check(
        value.trim() &&
          (!s.maxLength || value.length <= s.maxLength) &&
          (!s.pattern || new RegExp(s.pattern).test(value)),
        "Check " + path,
      );
      if (s.pattern?.startsWith("^https:"))
        check(
          URL.canParse(value) && !new URL(value).username && !new URL(value).password,
          "Use a public HTTPS reference without credentials.",
        );
    }
  }
}
