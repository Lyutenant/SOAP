import type { GameEvent, GameHandles } from "../game";
import { Hud } from "../hud";
import { catalogTally } from "../menu";
import { SOAP_SKINS } from "../render/soapVisual";
import { loadBestTime } from "../track/storage";
import { type TrackMeta, fetchCatalog } from "./catalog";
import type { GameAudio } from "./gameAudio";
import { nextTrackId, trackHref } from "./nav";
import { medalFor, newlyUnlocked, tallyMedals } from "./progress";
import {
  CountdownOverlay,
  PauseMenu,
  ResultsScreen,
  StartGate,
  showFirstRunHint,
} from "./raceOverlays";
import { SettingsSheet } from "./settingsSheet";

/** Delay between crossing the line and the results card, ms. */
const RESULTS_DELAY = 750;

export interface RaceUiOptions {
  audio: GameAudio;
  /** Container for overlays (shares the game's stacking context). */
  root: HTMLElement;
  hud: HTMLElement;
  skipCountdown: boolean;
  goToTracks(): void;
}

/**
 * Everything drawn over a running race: HUD, countdown, start gate,
 * first-run hint, pause menu, settings and results. Consumes only the
 * public game handles, snapshot and events.
 */
export function mountRaceUi(
  game: GameHandles,
  options: RaceUiOptions,
): { handle(event: GameEvent): void } {
  const { audio, root } = options;
  const body = document.body;
  const hud = new Hud(options.hud, document.getElementById("ctl-boost"));
  const countdown = new CountdownOverlay(root);
  const settings = new SettingsSheet(root, audio, true);
  let tracks: TrackMeta[] | null = null;
  let hint: { dismiss(): void } | null = null;
  let gate: StartGate | null = null;
  let resultsTimer = 0;

  const pause = new PauseMenu(root, game.trackName, {
    resume: () => resume(),
    restart: () => {
      audio.tap();
      resume();
      restart();
    },
    tracks: () => {
      audio.tap();
      options.goToTracks();
    },
    settings: () => {
      audio.tap();
      settings.open();
    },
  });
  const results = new ResultsScreen(root, {
    retry: () => {
      audio.tap();
      restart();
    },
    next: () => {
      const next =
        tracks === null
          ? null
          : nextTrackId(
              tracks.map((t) => t.id),
              game.trackId,
            );
      if (next !== null) {
        audio.tap();
        window.location.assign(trackHref(window.location.search, next));
      }
    },
    tracks: () => {
      audio.tap();
      options.goToTracks();
    },
  });

  const restart = () => {
    window.clearTimeout(resultsTimer);
    results.hide();
    game.restart();
  };

  const canPause = () =>
    gate === null &&
    !pause.isOpen &&
    !results.isOpen &&
    game.snapshot().phase !== "finished";

  const openPause = () => {
    if (!canPause()) {
      return;
    }
    audio.tap();
    game.setPaused(true);
    audio.frame(null);
    body.classList.add("paused");
    pause.open();
  };

  function resume(): void {
    if (!pause.isOpen) {
      return;
    }
    settings.close();
    pause.close();
    body.classList.remove("paused");
    game.setPaused(false);
  }

  document.getElementById("ctl-pause")?.addEventListener("click", openPause);

  // Capture phase on window runs before the game's keyboard listener:
  // while a menu is up, keys drive the menu and never reach the soap.
  window.addEventListener(
    "keydown",
    (event) => {
      const toggle = event.code === "Escape" || event.code === "KeyP";
      if (pause.isOpen) {
        event.stopPropagation();
        if (event.code === "Escape" && settings.isOpen) {
          settings.close();
        } else if (toggle && !event.repeat) {
          event.preventDefault();
          resume();
        }
        return;
      }
      if (toggle && !event.repeat && canPause()) {
        event.stopPropagation();
        event.preventDefault();
        openPause();
      }
    },
    { capture: true },
  );

  const medalsFor = (id: string) =>
    tracks?.find((track) => track.id === id)?.medals ?? null;

  fetchCatalog()
    .then((catalog) => {
      tracks = catalog;
      const medals = medalsFor(game.trackId);
      const best = loadBestTime(game.trackId);
      gate?.setInfo({
        trackName: game.trackName,
        best,
        medals,
        earned: medalFor(best, medals),
      });
    })
    .catch(() => {
      // Display-only extras (medals, next track); the race runs anyway.
    });

  const startHint = () => {
    hint = showFirstRunHint(root);
  };

  // Frame-driven presentation. A paused game renders no frames, so the
  // drive layer is silenced explicitly when pausing (openPause).
  game.engine.onEndFrameObservable.add(() => {
    const snapshot = game.snapshot();
    hud.update(snapshot);
    audio.frame(snapshot);
  });

  audio.music("race");
  if (options.skipCountdown) {
    startHint();
  } else {
    // Render one frame of the start grid, then hold it under the gate
    // until the player taps (the gesture that unlocks audio on iOS).
    body.classList.add("gated");
    game.engine.onEndFrameObservable.addOnce(() => {
      if (gate !== null) {
        game.setPaused(true);
      }
    });
    const bestNow = loadBestTime(game.trackId);
    gate = new StartGate(root, game.trackName, () => {
      gate = null;
      body.classList.remove("gated");
      game.setPaused(false);
      const snapshot = game.snapshot();
      if (snapshot.phase === "countdown" && snapshot.countdown > 0) {
        // The first countdown event fired under the gate; show it now.
        countdown.show(snapshot.countdown);
        audio.sound.play("countdown-tick");
      }
      startHint();
    });
    gate.setInfo({
      trackName: game.trackName,
      best: bestNow,
      medals: null,
      earned: null,
    });
  }

  const showResults = (event: Extract<GameEvent, { type: "finish" }>) => {
    const medals = medalsFor(game.trackId);
    let unlocks: string[] = [];
    if (tracks !== null) {
      const after = catalogTally(tracks);
      const before = tallyMedals(
        tracks.map((track) =>
          medalFor(
            track.id === game.trackId
              ? event.previousBest
              : loadBestTime(track.id),
            track.medals,
          ),
        ),
      );
      unlocks = newlyUnlocked(before, after).map(
        (skin) => SOAP_SKINS[skin].name,
      );
    }
    results.show({
      trackName: game.trackName,
      seconds: event.seconds,
      previousBest: event.previousBest,
      medals,
      medal: medalFor(event.seconds, medals),
      previousMedal: medalFor(event.previousBest, medals),
      unlocks,
      hasNext:
        tracks !== null &&
        nextTrackId(
          tracks.map((t) => t.id),
          game.trackId,
        ) !== null,
    });
  };

  return {
    handle(event) {
      if (gate !== null && event.type === "countdown") {
        return; // shown when the gate lifts
      }
      audio.handle(event);
      hud.handle(event);
      switch (event.type) {
        case "countdown":
          countdown.show(event.value);
          break;
        case "go":
          countdown.show("GO");
          break;
        case "restart":
          window.clearTimeout(resultsTimer);
          results.hide();
          countdown.hide();
          break;
        case "finish":
          hint?.dismiss();
          window.clearTimeout(resultsTimer);
          resultsTimer = window.setTimeout(
            () => showResults(event),
            RESULTS_DELAY,
          );
          break;
        default:
          break;
      }
    },
  };
}
