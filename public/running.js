// Keeper distances use km. Durations are integer seconds, even when entered as m:ss.
export function clock(value) {
  if (!Number.isFinite(value)) return "";
  const s = Math.round(value);
  const pad = (n) => String(n).padStart(2, "0");
  const minutes = Math.floor(s / 60);
  return (
    (minutes >= 60 ? Math.floor(minutes / 60) + ":" + pad(minutes % 60) : minutes) +
    ":" +
    pad(s % 60)
  );
}
export function seconds(text) {
  if (!text) return "";
  if (!/^(?:\d+:)?\d+:[0-5]\d$/.test(text)) return NaN;
  const parts = text.split(":").map(Number);
  if (parts.length === 3 && parts[1] >= 60) return NaN;
  return parts.reduce((total, v) => total * 60 + v, 0);
}
export const pace = (r) =>
  r.distanceKm > 0 && r.movingSeconds > 0 ? r.movingSeconds / r.distanceKm : undefined;
export const distance = (km) =>
  km.toLocaleString("en-CA", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }) + " km";
export const paceMetric = (r) =>
  pace(r) ? distance(r.distanceKm) + " · " + clock(pace(r)) + "/km" : "";
export function validateTime(r) {
  if (r.stravaId && !/^[1-9]\d{0,19}$/.test(r.stravaId))
    return "Check the Strava activity ID.";
  if (
    !Number.isInteger(r.movingSeconds) ||
    r.movingSeconds < 1 ||
    (r.elapsedSeconds !== "" &&
      r.elapsedSeconds != null &&
      !Number.isInteger(r.elapsedSeconds))
  )
    return "Use m:ss or h:mm:ss for the run times.";
  if (
    r.elapsedSeconds !== "" &&
    r.elapsedSeconds != null &&
    r.elapsedSeconds < r.movingSeconds
  )
    return "Elapsed time cannot be shorter than moving time.";
  if (r.maxHeartRate && r.avgHeartRate > r.maxHeartRate)
    return "Average heart rate cannot exceed the maximum.";
}
