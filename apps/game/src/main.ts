import { createGame } from "./game";

declare global {
  interface Window {
    /** Set once the scene renders and Havok is initialized. Used by the e2e smoke test. */
    __SOAP_READY__?: boolean;
  }
}

const canvas = document.getElementById("game-canvas");
const loadingScreen = document.getElementById("loading-screen");

if (!(canvas instanceof HTMLCanvasElement) || loadingScreen === null) {
  throw new Error("index.html is missing the game canvas or loading screen");
}

createGame(canvas)
  .then(() => {
    loadingScreen.classList.add("hidden");
    window.__SOAP_READY__ = true;
  })
  .catch((error: unknown) => {
    loadingScreen.textContent =
      "Soap Racer failed to start. See the console for details.";
    console.error(error);
  });
