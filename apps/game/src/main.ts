import { createGame } from "./game";
import { MenuLoadError, showTrackMenu } from "./menu";
import { installZoomGuards } from "./preventZoom";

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
        mass: number | null;
        charges: number | null;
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

installZoomGuards(document);

if (new URLSearchParams(window.location.search).get("touch") === "1") {
  document.body.classList.add("force-touch");
}

// Portrait one-hand prototype (plan 009): the class disables the
// auto-landscape rotation and swaps the corner buttons for the
// two-halves zone layout (see index.html).
if (new URLSearchParams(window.location.search).get("layout") === "portrait") {
  document.body.classList.add("layout-portrait");
}

const canvas = document.getElementById("game-canvas");
const loadingScreen = document.getElementById("loading-screen");
const hudElement = document.getElementById("hud");
const menuElement = document.getElementById("track-menu");

if (
  !(canvas instanceof HTMLCanvasElement) ||
  loadingScreen === null ||
  hudElement === null ||
  menuElement === null
) {
  throw new Error(
    "index.html is missing the game canvas, loading screen, HUD, or menu",
  );
}

// Back to the track menu: drop only the track parameter so flags like
// ?debug=1 survive the round-trip.
document.getElementById("ctl-menu")?.addEventListener("click", () => {
  const params = new URLSearchParams(window.location.search);
  params.delete("track");
  const query = params.toString();
  window.location.assign(
    query === ""
      ? window.location.pathname
      : `${window.location.pathname}?${query}`,
  );
});

if (new URLSearchParams(window.location.search).get("track") === null) {
  // No track requested: show the track-select menu instead of the game.
  document.body.classList.add("menu-open");
  menuElement.classList.remove("hidden");
  showTrackMenu(menuElement)
    .then(() => {
      loadingScreen.classList.add("hidden");
    })
    .catch((error: unknown) => {
      loadingScreen.classList.add("hidden");
      const message = document.createElement("p");
      message.className = "menu-error";
      message.textContent =
        error instanceof MenuLoadError
          ? `Track list failed to load: ${error.message}`
          : "Soap Racer failed to start. See the console for details.";
      menuElement.replaceChildren(message);
      console.error(error);
    });
} else {
  createGame(canvas, hudElement)
    .then((game) => {
      loadingScreen.classList.add("hidden");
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
      loadingScreen.textContent =
        error instanceof Error && error.name === "TrackLoadError"
          ? `Track failed to load: ${error.message}`
          : "Soap Racer failed to start. See the console for details.";
      console.error(error);
    });
}
