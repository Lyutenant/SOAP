import { createGame } from "./game";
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

const canvas = document.getElementById("game-canvas");
const loadingScreen = document.getElementById("loading-screen");
const hudElement = document.getElementById("hud");

if (
  !(canvas instanceof HTMLCanvasElement) ||
  loadingScreen === null ||
  hudElement === null
) {
  throw new Error(
    "index.html is missing the game canvas, loading screen, or HUD",
  );
}

createGame(canvas, hudElement)
  .then((game) => {
    loadingScreen.classList.add("hidden");
    window.__SOAP_DEBUG__ = {
      horizontalSpeed: game.horizontalSpeed,
      position: game.position,
      surface: game.surface,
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
