/** Local best times, keyed by track id. Tolerates blocked storage (Safari private mode). */

const keyFor = (trackId: string) => `soap-racer:best-time:${trackId}`;

export function loadBestTime(trackId: string): number | null {
  try {
    const raw = localStorage.getItem(keyFor(trackId));
    const value = raw === null ? NaN : Number(raw);
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

/** Records the time if it beats the stored best; returns the current best. */
export function recordTime(trackId: string, seconds: number): number {
  const best = loadBestTime(trackId);
  const newBest = best === null ? seconds : Math.min(best, seconds);
  try {
    localStorage.setItem(keyFor(trackId), String(newBest));
  } catch {
    // Storage unavailable; the session still shows the in-memory best.
  }
  return newBest;
}
