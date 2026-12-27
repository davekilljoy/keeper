export const styles = ["Cooperative", "Competitive"];
export const levels = ["Light", "Moderate", "Heavy"];
export function validateGame(i) {
  if (!!i.minMinutes !== !!i.maxMinutes || i.minMinutes > i.maxMinutes)
    return "Enter both ends of the play-time range, shortest first.";
  for (const link of [i.sourceUrl, i.rulesUrl]) {
    if (link && !/^https:\/\//i.test(link)) return "Use an HTTPS link for game references.";
  }
}
export function playTime(i) {
  const low = i.minMinutes || i.minutes;
  const high = i.maxMinutes || i.minutes;
  return high ? (low && low !== high ? low + "–" : "") + high + " min" : "";
}
export function gameFits(i, filters = {}) {
  const { players, maxMinutes, youngestAge, playStyle, complexity, kind } = filters;
  const deciding = players || maxMinutes || youngestAge || playStyle || complexity;
  if (
    kind === "expansion"
      ? !i.baseGameId
      : (kind === "base" || (!kind && deciding)) && i.baseGameId
  )
    return false;
  if (players && !(i.minPlayers <= +players && i.maxPlayers >= +players)) return false;
  if (maxMinutes && !((i.maxMinutes || i.minutes) <= +maxMinutes)) return false;
  if (youngestAge && !(i.minAge <= +youngestAge)) return false;
  return (
    (!playStyle || i.playStyle === playStyle) &&
    (!complexity || i.complexity === complexity)
  );
}
