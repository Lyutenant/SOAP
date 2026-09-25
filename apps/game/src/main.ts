import "./ui/styles.css";
import { createGame, type GameEvent } from "./game";
import { BRAKE_DEAD_ZONE } from "./input";
import { showTrackMenu } from "./menu";
import { installZoomGuards } from "./preventZoom";
import { isBotStyle } from "./sim/botDriver";
import { bubbleField } from "./ui/bubbles";
import { fetchCatalog } from "./ui/catalog";
import { show } from "./ui/dom";
import { GameAudio } from "./ui/gameAudio";
import { menuHref, TRACKS_HASH } from "./ui/nav";
import { loadAudioPrefs, loadSkin, saveSkin } from "./ui/prefs";
import { mountRaceUi } from "./ui/raceScreen";
import { SettingsSheet } from "./ui/settingsSheet";
import { buildTitleScreen } from "./ui/title";

declare global {
  interface Window {
    /** Set once the track is loaded and Havok is initialized. Used by the e2e tests. */
    __SOAP_READY__?: boolean;
    /** Read-only probes for the e2e tests. */
    __SOAP_DEBUG__?: {
      horizontalSpeed(): number;
      position(): [number, number, number];
      surface(): string | null;
      stepStats(): {
        maxSpeed: number;
        surfaces: string[];
        mass: number;
        charges: number;
        manualRespawns: number;
      };
      wearOut(): void;
      race(): {
        passed: number;
        total: number;
        finished: boolean;
        elapsed: number;
        best: number | null;
      };
    };
  }
}

/** Tracks the title background may feature (one at random per visit). */
const TITLE_TRACKS = ["kitchen-01", "bathtub-01", "bathroom-01"];

installZoomGuards(document);

const params = new URLSearchParams(window.location.search);
if (params.get("touch") === "1") {
  document.body.classList.add("force-touch");
}
// The pad's glide line is drawn where input.ts starts braking.
document
  .getElementById("analog-pad")
  ?.style.setProperty("--brake-start", `${BRAKE_DEAD_ZONE * 100}%`);

const canvas = document.getElementById("game-canvas");
const gameRoot = document.getElementById("game-root");
const loadingScreen = document.getElementById("loading-screen");
const loadingText = document.getElementById("loading-text");
const hudElement = document.getElementById("hud");
const menuElement = document.getElementById("track-menu");
const titleElement = document.getElementById("title-screen");

if (
  !(canvas instanceof HTMLCanvasElement) ||
  gameRoot === null ||
  loadingScreen === null ||
  loadingText === null ||
  hudElement === null ||
  menuElement === null ||
  titleElement === null
) {
  throw new Error(
    "index.html is missing the game canvas, loading screen, HUD, or menus",
  );
}

const audio = new GameAudio(loadAudioPrefs());
audio.install(window, document);

// Back to the track list: drop only the track parameter so flags like
// ?debug=1 survive the round-trip.
const goToTracks = () => {
  window.location.assign(
    menuHref(window.location.pathname, window.location.search),
  );
};
document.getElementById("ctl-menu")?.addEventListener("click", () => {
  audio.back();
  goToTracks();
});

if (params.get("track") === null) {
  const background =
    params.get("bg") === "0" ? null : startTitleBackground(canvas);
  runMenu(titleElement, menuElement, loadingScreen, background);
} else {
  runRace(canvas, gameRoot, hudElement, loadingScreen, loadingText);
}

/**
 * Live title background: the track bot races a featured track in
 * attract mode behind the (then translucent) title. Pure decoration —
 * a failure just leaves the static title. `?bg=0` turns it off.
 */
function startTitleBackground(
  gameCanvas: HTMLCanvasElement,
): Promise<{ setPaused(paused: boolean): void }> {
  const trackId =
    TITLE_TRACKS[Math.floor(Math.random() * TITLE_TRACKS.length)]!;
  return createGame(gameCanvas, {
    attract: true,
    trackId,
    skin: loadSkin(),
  }).then((game) => {
    document.body.classList.add("title-live");
    return game;
  });
}

/** Title screen and track select (bare URL; `#tracks` picks the list). */
function runMenu(
  title: HTMLElement,
  menu: HTMLElement,
  loading: HTMLElement,
  background: Promise<{ setPaused(paused: boolean): void }> | null,
): void {
  document.body.classList.add("menu-open");
  show(loading, false);
  audio.music("menu");

  let skin = loadSkin();
  const settings = new SettingsSheet(document.body, audio, false);
  const titleScreen = buildTitleScreen(title, skin, {
    play: () => {
      audio.tap();
      window.location.hash = TRACKS_HASH;
    },
    settings: () => {
      audio.tap();
      settings.open();
    },
  });
  title.prepend(bubbleField(18, 3));

  const catalog = fetchCatalog();
  // Failures render inside the track list (showTrackMenu).
  catalog.catch(() => undefined);

  let menuBuilt = false;
  const route = () => {
    const onTracks = window.location.hash === TRACKS_HASH;
    show(title, !onTracks);
    show(menu, onTracks);
    // The live background only runs behind the title; the opaque track
    // list pauses it (no hidden rendering on a phone).
    document.body.classList.toggle("title-live-paused", onTracks);
    background?.then((game) => game.setPaused(onTracks)).catch(() => undefined);
    if (onTracks && !menuBuilt) {
      menuBuilt = true;
      showTrackMenu(menu, {
        catalog,
        audio,
        skin,
        onSkin: (next) => {
          skin = next;
          saveSkin(next);
          titleScreen.setSkin(next);
        },
        onBack: () => {
          history.pushState(
            null,
            "",
            `${window.location.pathname}${window.location.search}`,
          );
          route();
        },
        onSettings: () => settings.open(),
      }).catch((error: unknown) => {
        console.error(error);
      });
    }
  };
  window.addEventListener("hashchange", route);
  window.addEventListener("popstate", route);
  route();
}

/** A `?track=<id>` page: boot the game, then mount the race UI. */
function runRace(
  gameCanvas: HTMLCanvasElement,
  root: HTMLElement,
  hud: HTMLElement,
  loading: HTMLElement,
  loadingLabel: HTMLElement,
): void {
  // ?countdown=0 starts racing immediately (e2e timing specs).
  // ?autopilot=1 (or =<style>: racer, careful, steady, coast) lets the
  // track bot drive; ?attract=1 is the self-restarting demo loop.
  const autopilot = params.get("autopilot");
  const attract = params.get("attract") === "1";
  const skipCountdown = params.get("countdown") === "0" || attract;
  let handle: ((event: GameEvent) => void) | null = null;
  createGame(gameCanvas, {
    skipCountdown,
    autopilot: autopilot !== null && autopilot !== "0",
    autopilotStyle:
      autopilot !== null && isBotStyle(autopilot) ? autopilot : undefined,
    attract,
    skin: loadSkin(),
    onEvent: (event) => handle?.(event),
  })
    .then((game) => {
      handle = mountRaceUi(game, {
        audio,
        root,
        hud,
        skipCountdown,
        goToTracks,
      }).handle;
      loading.classList.add("leaving");
      window.setTimeout(() => show(loading, false), 350);
      window.__SOAP_DEBUG__ = {
        horizontalSpeed: game.horizontalSpeed,
        position: game.position,
        surface: game.surface,
        stepStats: game.stepStats,
        wearOut: game.wearOut,
        race: game.race,
      };
      window.__SOAP_READY__ = true;
    })
    .catch((error: unknown) => {
      loading.classList.add("error");
      const back = document.getElementById("loading-back");
      if (back instanceof HTMLAnchorElement) {
        back.href = menuHref(window.location.pathname, window.location.search);
      }
      loadingLabel.textContent =
        error instanceof Error && error.name === "TrackLoadError"
          ? `Track failed to load: ${error.message}`
          : "Soap Racer failed to start. See the console for details.";
      console.error(error);
    });
}
