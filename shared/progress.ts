/** Safely parse a completedChapters JSON column into a number array. */
export function parseCompletedChapters(raw: string | null | undefined): number[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(n => typeof n === "number") : [];
  } catch {
    return [];
  }
}
