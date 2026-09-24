import { type Medals, parseMedals } from "./progress";

/**
 * Track list and card metadata for the menus and results screen. The
 * deployed index and manifests are data, not something the client can
 * trust: everything is re-checked here and rendered as text only. Full
 * manifest validation still happens when a track actually loads.
 */

/** The menu failed to fetch or parse the track index. Nothing was shown. */
export class MenuLoadError extends Error {
  override readonly name = "MenuLoadError";
}

export const TRACK_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

/** Longest description shown on a card; longer text is cut. */
const MAX_DESCRIPTION = 180;

export interface TrackMeta {
  id: string;
  name: string;
  author: string;
  description: string;
  medals: Medals | null;
}

/** Validate the parsed `index.json`: a non-empty array of unique ids. */
export function parseTrackIndex(parsed: unknown): string[] {
  if (
    !Array.isArray(parsed) ||
    !parsed.every((id): id is string => typeof id === "string") ||
    !parsed.every((id) => TRACK_ID_PATTERN.test(id)) ||
    parsed.length === 0 ||
    new Set(parsed).size !== parsed.length
  ) {
    throw new MenuLoadError(
      "track index must be a non-empty array of unique track ids",
    );
  }
  return parsed;
}

const text = (value: unknown, fallback: string, max = 80): string => {
  if (typeof value !== "string") {
    return fallback;
  }
  const trimmed = value.trim();
  if (trimmed === "") {
    return fallback;
  }
  return trimmed.length > max ? `${trimmed.slice(0, max - 1)}…` : trimmed;
};

/** Display metadata from a parsed track.json; tolerant of anything. */
export function parseTrackMeta(id: string, manifest: unknown): TrackMeta {
  const root =
    typeof manifest === "object" && manifest !== null
      ? (manifest as Record<string, unknown>)
      : {};
  const metadata =
    typeof root["metadata"] === "object" && root["metadata"] !== null
      ? (root["metadata"] as Record<string, unknown>)
      : {};
  return {
    id,
    name: text(metadata["name"], id),
    author: text(metadata["author"], ""),
    description: text(metadata["description"], "", MAX_DESCRIPTION),
    medals: parseMedals(root["medals"]),
  };
}

/** Fetch `./index.json`; throws MenuLoadError on any failure. */
export async function fetchTrackIndex(): Promise<string[]> {
  let response: Response;
  try {
    response = await fetch(new URL("./index.json", window.location.href));
  } catch {
    throw new MenuLoadError("failed to fetch track index: network error");
  }
  if (!response.ok) {
    throw new MenuLoadError(
      `failed to fetch track index: HTTP ${response.status}`,
    );
  }
  let parsed: unknown;
  try {
    parsed = await response.json();
  } catch {
    throw new MenuLoadError("track index is not valid JSON");
  }
  return parseTrackIndex(parsed);
}

/** Card metadata is display-only: a failed fetch degrades to the id. */
export async function fetchTrackMeta(id: string): Promise<TrackMeta> {
  try {
    const response = await fetch(
      new URL(`./${id}/track.json`, window.location.href),
    );
    if (!response.ok) {
      return parseTrackMeta(id, null);
    }
    return parseTrackMeta(id, await response.json());
  } catch {
    return parseTrackMeta(id, null);
  }
}

/** Index plus every track's metadata, in index order. */
export async function fetchCatalog(): Promise<TrackMeta[]> {
  const ids = await fetchTrackIndex();
  return Promise.all(ids.map(fetchTrackMeta));
}
