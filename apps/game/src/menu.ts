import { formatTime } from "./hud";
import { loadBestTime } from "./track/storage";

/** The menu failed to fetch or parse the track index. Nothing was shown. */
export class MenuLoadError extends Error {
  override readonly name = "MenuLoadError";
}

const TRACK_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

/**
 * Fetch `./index.json` (an ordered array of track ids validated by
 * `pnpm validate:tracks`) and re-check it here: the deployed copy is
 * data, not something the client can trust.
 */
async function fetchTrackIds(): Promise<string[]> {
  const url = new URL("./index.json", window.location.href);
  const response = await fetch(url);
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

/** Card metadata is display-only; full validation happens on load. */
async function fetchTrackTitle(
  id: string,
): Promise<{ name: string; author: string }> {
  try {
    const response = await fetch(
      new URL(`./${id}/track.json`, window.location.href),
    );
    const manifest: unknown = await response.json();
    const metadata =
      typeof manifest === "object" && manifest !== null
        ? (manifest as { metadata?: { name?: unknown; author?: unknown } })
            .metadata
        : undefined;
    return {
      name: typeof metadata?.name === "string" ? metadata.name : id,
      author: typeof metadata?.author === "string" ? metadata.author : "",
    };
  } catch {
    return { name: id, author: "" };
  }
}

/**
 * A prototype-flag toggle: flips `?param=value` in the address bar, so
 * the cards' flag preservation carries it into the game and back — no
 * hand-typed query strings on the phone.
 */
function createFlagToggle(
  root: HTMLElement,
  id: string,
  captionText: string,
  param: string,
  value: string,
): HTMLLabelElement {
  const toggle = document.createElement("label");
  toggle.className = "menu-toggle";
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.id = id;
  checkbox.checked =
    new URLSearchParams(window.location.search).get(param) === value;
  const caption = document.createElement("span");
  caption.textContent = captionText;
  toggle.append(checkbox, caption);
  checkbox.addEventListener("change", () => {
    const params = new URLSearchParams(window.location.search);
    if (checkbox.checked) {
      params.set(param, value);
    } else {
      params.delete(param);
    }
    const query = params.toString();
    window.history.replaceState(
      null,
      "",
      query === "" ? window.location.pathname : `?${query}`,
    );
    for (const card of root.querySelectorAll<HTMLAnchorElement>(
      "a.track-card",
    )) {
      const cardParams = new URLSearchParams(window.location.search);
      cardParams.set("track", card.dataset.trackId ?? "");
      card.href = `?${cardParams.toString()}`;
    }
  });
  return toggle;
}

/**
 * Build the track-select screen inside `root`. Each card is a plain
 * link to `?track=<id>`, so starting a track goes through the normal
 * boot-and-validate path. Throws MenuLoadError on a bad index; the
 * caller owns showing the failure.
 */
export async function showTrackMenu(root: HTMLElement): Promise<void> {
  const ids = await fetchTrackIds();
  const titles = await Promise.all(ids.map(fetchTrackTitle));

  root.replaceChildren();
  const heading = document.createElement("h1");
  heading.textContent = "Soap Racer";
  const tagline = document.createElement("p");
  tagline.className = "menu-tagline";
  tagline.textContent = "Pick a track";

  root.append(
    heading,
    tagline,
    // Model B prototype (plan 008).
    createFlagToggle(
      root,
      "model-b-toggle",
      "Consumable-soap prototype (Model B)",
      "model",
      "b",
    ),
    // Portrait one-hand prototype (plan 009). Checked, the game runs
    // Model B regardless of the toggle above (the layout implies it).
    createFlagToggle(
      root,
      "portrait-toggle",
      "Portrait one-hand prototype",
      "layout",
      "portrait",
    ),
  );

  ids.forEach((id, i) => {
    const card = document.createElement("a");
    card.className = "track-card";
    card.dataset.trackId = id;
    // Preserve flags like ?debug=1 or ?touch=1 across menu navigation.
    const params = new URLSearchParams(window.location.search);
    params.set("track", id);
    card.href = `?${params.toString()}`;
    const name = document.createElement("span");
    name.className = "track-name";
    name.textContent = titles[i]?.name ?? id;
    card.append(name);
    const author = titles[i]?.author ?? "";
    if (author !== "") {
      const by = document.createElement("span");
      by.className = "track-author";
      by.textContent = `by ${author}`;
      card.append(by);
    }
    const best = loadBestTime(id);
    const bestLabel = document.createElement("span");
    bestLabel.className = "track-best";
    bestLabel.textContent =
      best === null ? "no time set" : `best ${formatTime(best)}`;
    card.append(bestLabel);
    root.append(card);
  });
}
