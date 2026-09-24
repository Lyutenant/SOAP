/**
 * Page routes. Starting a track is a full navigation to `?track=<id>`
 * (the normal boot-and-validate path); the menu is the bare page, with
 * `#tracks` selecting the track list over the title screen. Every other
 * query flag (debug, touch, countdown, quality…) survives the trip.
 */

export const TRACKS_HASH = "#tracks";

/** Relative href that starts `id`, keeping the other query flags. */
export function trackHref(search: string, id: string): string {
  const params = new URLSearchParams(search);
  params.set("track", id);
  return `?${params.toString()}`;
}

/** Href back to the track list: drops only the track parameter. */
export function menuHref(pathname: string, search: string): string {
  const params = new URLSearchParams(search);
  params.delete("track");
  const query = params.toString();
  return `${pathname}${query === "" ? "" : `?${query}`}${TRACKS_HASH}`;
}

/** The id after `id` in the index, wrapping; null with nowhere to go. */
export function nextTrackId(ids: readonly string[], id: string): string | null {
  const index = ids.indexOf(id);
  if (ids.length < 2 || index === -1) {
    return ids.length > 0 && index === -1 ? (ids[0] ?? null) : null;
  }
  return ids[(index + 1) % ids.length] ?? null;
}
