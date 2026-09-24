import { SOAP_SKINS, type SoapSkin } from "./render/soapVisual";
import { loadBestTime } from "./track/storage";
import { bubbleField, soapBar } from "./ui/bubbles";
import { MenuLoadError, type TrackMeta } from "./ui/catalog";
import { button, h, icon, replay } from "./ui/dom";
import { formatTime } from "./ui/format";
import type { GameAudio } from "./ui/gameAudio";
import { ICONS } from "./ui/icons";
import { medalBadge, medalTargets } from "./ui/medal";
import { trackHref } from "./ui/nav";
import {
  isSkinUnlocked,
  type MedalTally,
  medalFor,
  SKIN_ORDER,
  tallyMedals,
  unlockRequirement,
} from "./ui/progress";

export { MenuLoadError } from "./ui/catalog";

/** Card accent colors, cycled by position in the index. */
const ACCENTS = ["#7cc8ff", "#ffd36e", "#ff8fb4", "#b9a4ff", "#5fe0b4"];

export interface TrackMenuDeps {
  catalog: Promise<TrackMeta[]>;
  audio: GameAudio;
  skin: SoapSkin;
  onSkin(skin: SoapSkin): void;
  onBack(): void;
  onSettings(): void;
}

/** Medal tally over every track, from stored best times. */
export function catalogTally(tracks: readonly TrackMeta[]): MedalTally {
  return tallyMedals(
    tracks.map((track) => medalFor(loadBestTime(track.id), track.medals)),
  );
}

function trackCard(track: TrackMeta, index: number): HTMLAnchorElement {
  const best = loadBestTime(track.id);
  const earned = medalFor(best, track.medals);
  const card = h(
    "a",
    {
      className: "track-card",
      style: {
        "--accent": ACCENTS[index % ACCENTS.length] ?? "#7cc8ff",
        "--n": String(index),
      },
    },
    [
      h("span", { className: "card-art", attrs: { "aria-hidden": "true" } }, [
        h("span", {
          className: "card-num",
          text: String(index + 1).padStart(2, "0"),
        }),
      ]),
      h("span", { className: "card-body" }, [
        h("span", { className: "track-name", text: track.name }),
        track.description === ""
          ? null
          : h("span", { className: "track-desc", text: track.description }),
        h("span", { className: "card-meta" }, [
          h("span", {
            className: `track-best${best === null ? " unset" : ""}`,
            text: best === null ? "No time yet" : `Best ${formatTime(best)}`,
          }),
          track.medals === null ? null : medalTargets(track.medals, earned),
        ]),
      ]),
      medalBadge(track.medals === null ? null : earned, "md"),
    ],
  );
  card.dataset.trackId = track.id;
  // Preserve flags like ?debug=1 or ?touch=1 across menu navigation.
  card.href = trackHref(window.location.search, track.id);
  return card;
}

function skinPicker(
  tally: MedalTally,
  selected: SoapSkin,
  deps: TrackMenuDeps,
): HTMLElement {
  const caption = h("p", {
    className: "skin-caption",
    attrs: { "aria-live": "polite" },
  });
  const describe = (skin: SoapSkin) => {
    caption.textContent = isSkinUnlocked(skin, tally)
      ? SOAP_SKINS[skin].name
      : `${SOAP_SKINS[skin].name} — ${unlockRequirement(skin)}`;
  };
  const swatches = SKIN_ORDER.map((skin) => {
    const unlocked = isSkinUnlocked(skin, tally);
    const swatch = h(
      "button",
      {
        className: `skin-swatch${unlocked ? "" : " locked"}`,
        attrs: {
          type: "button",
          "aria-pressed": String(skin === selected),
          "aria-label": unlocked
            ? SOAP_SKINS[skin].name
            : `${SOAP_SKINS[skin].name} (locked: ${unlockRequirement(skin)})`,
        },
      },
      [
        soapBar(SOAP_SKINS[skin].color, "soap-bar soap-bar-mini"),
        unlocked
          ? null
          : h("span", { className: "skin-lock" }, [icon(ICONS.lock)]),
      ],
    );
    swatch.dataset.skin = skin;
    swatch.addEventListener("click", () => {
      describe(skin);
      if (!unlocked) {
        deps.audio.back();
        replay(swatch, "nope");
        return;
      }
      deps.audio.tap();
      for (const other of swatches) {
        other.setAttribute("aria-pressed", String(other === swatch));
      }
      deps.onSkin(skin);
    });
    return swatch;
  });
  describe(selected);
  return h(
    "section",
    { className: "skin-picker glass", attrs: { "aria-label": "Soap skin" } },
    [
      h("div", { className: "section-head" }, [
        h("h2", { text: "Your soap" }),
        h("span", {
          className: "skin-count",
          text: `${SKIN_ORDER.filter((s) => isSkinUnlocked(s, tally)).length}/${SKIN_ORDER.length}`,
        }),
      ]),
      h("div", { className: "skin-row" }, swatches),
      caption,
    ],
  );
}

/**
 * Build the track-select screen inside `root`: header (back, settings),
 * one card per track (plain links to `?track=<id>`, so starting a track
 * goes through the normal boot-and-validate path) and the skin picker.
 * A bad index renders a readable `.menu-error` and rejects.
 */
export async function showTrackMenu(
  root: HTMLElement,
  deps: TrackMenuDeps,
): Promise<void> {
  const list = h(
    "section",
    { className: "track-list", attrs: { "aria-label": "Tracks" } },
    [
      h("div", { className: "list-loading" }, [
        h("span", { className: "spinner" }, [h("i"), h("i"), h("i")]),
      ]),
    ],
  );
  const content = h("div", { className: "menu-content" }, [
    h("header", { className: "menu-header" }, [
      button("", {
        className: "icon-btn",
        icon: ICONS.back,
        ariaLabel: "Back to title",
        onClick: () => {
          deps.audio.back();
          deps.onBack();
        },
      }),
      h("h1", { text: "Pick a track" }),
      button("", {
        className: "icon-btn",
        icon: ICONS.settings,
        ariaLabel: "Settings",
        onClick: () => {
          deps.audio.tap();
          deps.onSettings();
        },
      }),
    ]),
    list,
  ]);
  root.replaceChildren(bubbleField(10, 11), content);

  let tracks: TrackMeta[];
  try {
    tracks = await deps.catalog;
  } catch (error) {
    list.replaceChildren(
      h("p", {
        className: "menu-error glass",
        text:
          error instanceof MenuLoadError
            ? `Track list failed to load: ${error.message}`
            : "Soap Racer failed to start. See the console for details.",
      }),
    );
    throw error;
  }

  list.replaceChildren(...tracks.map(trackCard));
  for (const card of list.querySelectorAll("a")) {
    card.addEventListener("click", () => deps.audio.tap());
  }
  content.append(skinPicker(catalogTally(tracks), deps.skin, deps));
}
