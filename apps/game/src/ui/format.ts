/** Race-time text for the HUD, menus and results. Pure; no DOM. */

/** `m:ss.cc`, rounded to the centisecond. Non-finite or negative → 0. */
export function formatTime(seconds: number): string {
  const total = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const centis = Math.round(total * 100);
  const minutes = Math.floor(centis / 6000);
  const rest = centis - minutes * 6000;
  const secs = Math.floor(rest / 100);
  const cs = rest - secs * 100;
  return `${minutes}:${String(secs).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
}

/**
 * Signed difference against a reference time, e.g. `−0.84` (faster) or
 * `+1.20` (slower). Uses a true minus sign so the digits stay aligned
 * with tabular numerals. Deltas of a minute or more switch to m:ss.cc.
 */
export function formatDelta(seconds: number): string {
  const value = Number.isFinite(seconds) ? seconds : 0;
  const centis = Math.round(Math.abs(value) * 100);
  const sign = centis === 0 ? "±" : value < 0 ? "−" : "+";
  const magnitude =
    centis >= 6000
      ? formatTime(centis / 100)
      : `${Math.floor(centis / 100)}.${String(centis % 100).padStart(2, "0")}`;
  return `${sign}${magnitude}`;
}
