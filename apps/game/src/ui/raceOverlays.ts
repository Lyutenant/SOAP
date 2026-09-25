import { button, h, isTouchLayout, nodes, replay, show } from "./dom";
import { formatDelta, formatTime } from "./format";
import { ICONS } from "./icons";
import { medalBadge, medalTargets } from "./medal";
import { hintSeen, markHintSeen } from "./prefs";
import type { MedalTier, Medals } from "./progress";

/** Big animated 3-2-1-GO!, driven by the countdown/go game events. */
export class CountdownOverlay {
  readonly element: HTMLDivElement;
  private readonly number: HTMLSpanElement;
  private hideTimer = 0;

  constructor(parent: HTMLElement) {
    this.number = h("span", { className: "countdown-num" });
    this.element = h(
      "div",
      {
        id: "countdown",
        className: "countdown hidden",
        attrs: { "aria-live": "assertive" },
      },
      [this.number],
    );
    parent.append(this.element);
  }

  show(value: number | "GO"): void {
    window.clearTimeout(this.hideTimer);
    show(this.element, true);
    this.number.textContent = value === "GO" ? "GO!" : String(value);
    this.number.dataset.value = String(value);
    replay(this.number, "pop");
    this.hideTimer = window.setTimeout(
      () => this.hide(),
      value === "GO" ? 900 : 1200,
    );
  }

  hide(): void {
    window.clearTimeout(this.hideTimer);
    show(this.element, false);
  }
}

export interface GateInfo {
  trackName: string;
  best: number | null;
  medals: Medals | null;
  earned: MedalTier | null;
}

/**
 * "Tap to start" card shown over the frozen first frame when a track
 * loads with a countdown. The tap is the user gesture iOS needs before
 * any sound can play, so the countdown and music start audible. Keys
 * pressed to dismiss it never reach the game.
 */
export class StartGate {
  readonly element: HTMLDivElement;
  private readonly details: HTMLDivElement;
  private done = false;
  private readonly onKey = (event: KeyboardEvent) => {
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    event.stopPropagation();
    event.preventDefault();
    this.start();
  };

  constructor(
    parent: HTMLElement,
    trackName: string,
    private readonly onStart: () => void,
  ) {
    this.details = h("div", { className: "gate-details" });
    const touch = isTouchLayout();
    this.element = h(
      "div",
      {
        id: "start-gate",
        className: "gate",
        attrs: { role: "button", "aria-label": `Start ${trackName}` },
      },
      [
        h("div", { className: "gate-card glass" }, [
          h("p", { className: "kicker", text: "Ready?" }),
          h("h2", { className: "gate-title", text: trackName }),
          this.details,
          h("p", { className: "gate-cta" }, [
            h("span", {
              className: "tap-ring",
              attrs: { "aria-hidden": "true" },
            }),
            h("span", {
              text: touch ? "Tap to start" : "Click or press any key",
            }),
          ]),
        ]),
      ],
    );
    // pointerup (touchend on iOS) counts as the audio-unlocking gesture.
    this.element.addEventListener("pointerup", () => this.start());
    window.addEventListener("keydown", this.onKey, { capture: true });
    parent.append(this.element);
  }

  /** Fill in best time and medal targets once the catalog arrives. */
  setInfo(info: GateInfo): void {
    this.details.replaceChildren(
      ...nodes([
        h("div", { className: "gate-best" }, [
          medalBadge(info.medals === null ? null : info.earned, "sm"),
          h("span", {
            text:
              info.best === null
                ? "No time yet"
                : `Best ${formatTime(info.best)}`,
          }),
        ]),
        info.medals === null ? null : medalTargets(info.medals, info.earned),
      ]),
    );
  }

  private start(): void {
    if (this.done) {
      return;
    }
    this.done = true;
    window.removeEventListener("keydown", this.onKey, { capture: true });
    this.element.classList.add("leaving");
    window.setTimeout(() => this.element.remove(), 260);
    this.onStart();
  }
}

/**
 * First-run controls hint (once per browser): the thumb pad at a glance
 * on touch, the key map on desktop. Never blocks input; the first
 * pointer or key press after it appears dismisses it for good.
 */
export function showFirstRunHint(parent: HTMLElement): { dismiss(): void } {
  if (hintSeen()) {
    return { dismiss() {} };
  }
  const touch = isTouchLayout();
  const key = (label: string) => h("kbd", { text: label });
  const row = (keys: string[], text: string) =>
    h("div", { className: "key-row" }, [
      h("span", { className: "keys" }, keys.map(key)),
      h("span", { text }),
    ]);
  const element = h(
    "div",
    {
      id: "first-hint",
      className: `first-hint ${touch ? "touch" : "keys"}`,
      attrs: { "aria-live": "polite" },
    },
    touch
      ? [
          h("div", { className: "hint-card glass" }, [
            h("p", { className: "hint-title", text: "One thumb drives" }),
            h("p", { className: "hint-text" }, [
              "Slide left/right to ",
              h("b", { className: "hint-steer-word", text: "steer" }),
              " · Pull down to ",
              h("b", { className: "hint-brake-word", text: "brake" }),
              " ",
              h("span", {
                className: "hint-cost",
                text: "(braking wears your soap)",
              }),
            ]),
          ]),
          h("div", { className: "hint-boost" }, [
            h("span", { text: "Tap for a burst" }),
          ]),
          h(
            "div",
            { className: "hint-pad", attrs: { "aria-hidden": "true" } },
            [
              h("span", { className: "hint-steer left", text: "steer" }),
              h("span", { className: "hint-steer right", text: "steer" }),
              h("span", {
                className: "hint-brake",
                text: "pull down to brake",
              }),
              h("span", { className: "ghost-thumb" }),
            ],
          ),
        ]
      : [
          h("div", { className: "hint-card glass" }, [
            h("p", { className: "hint-title", text: "Steer & brake" }),
            h("div", { className: "key-grid" }, [
              row(["A", "←"], "steer left"),
              row(["D", "→"], "steer right"),
              row(["S", "↓", "Space"], "brake · wears your soap"),
              row(["W", "↑"], "boost burst"),
              row(["R"], "respawn"),
              row(["Enter"], "restart"),
              row(["Esc"], "pause"),
            ]),
          ]),
        ],
  );
  parent.append(element);

  let gone = false;
  const dismiss = () => {
    if (gone) return;
    gone = true;
    markHintSeen();
    window.removeEventListener("pointerdown", dismiss, { capture: true });
    window.removeEventListener("keydown", dismiss, { capture: true });
    element.classList.add("leaving");
    window.setTimeout(() => element.remove(), 400);
  };
  // Armed a beat later so the gesture that revealed it doesn't close it.
  window.setTimeout(() => {
    if (gone) return;
    window.addEventListener("pointerdown", dismiss, {
      capture: true,
      passive: true,
    });
    window.addEventListener("keydown", dismiss, {
      capture: true,
      passive: true,
    });
  }, 600);
  return { dismiss };
}

export interface PauseActions {
  resume(): void;
  restart(): void;
  tracks(): void;
  settings(): void;
}

/** Pause card: resume, restart, tracks, settings. */
export class PauseMenu {
  readonly element: HTMLDivElement;
  private readonly resumeButton: HTMLButtonElement;

  constructor(parent: HTMLElement, trackName: string, actions: PauseActions) {
    this.resumeButton = button("Resume", {
      id: "pause-resume",
      className: "btn btn-primary btn-lg btn-block",
      icon: ICONS.play,
      onClick: actions.resume,
    });
    this.element = h(
      "div",
      {
        id: "pause-menu",
        className: "overlay hidden",
        attrs: { role: "dialog", "aria-modal": "true", "aria-label": "Paused" },
      },
      [
        h("div", { className: "overlay-card glass" }, [
          h("p", { className: "kicker", text: trackName }),
          h("h2", { className: "overlay-title", text: "Paused" }),
          this.resumeButton,
          h("div", { className: "btn-grid" }, [
            button("Restart", {
              id: "pause-restart",
              icon: ICONS.restart,
              onClick: actions.restart,
            }),
            button("Tracks", {
              id: "pause-tracks",
              icon: ICONS.tracks,
              onClick: actions.tracks,
            }),
            button("Settings", {
              id: "pause-settings",
              className: "btn btn-wide",
              icon: ICONS.settings,
              onClick: actions.settings,
            }),
          ]),
        ]),
      ],
    );
    parent.append(this.element);
  }

  get isOpen(): boolean {
    return !this.element.classList.contains("hidden");
  }

  open(): void {
    show(this.element, true);
    replay(this.element, "enter");
    this.resumeButton.focus({ preventScroll: true });
  }

  close(): void {
    show(this.element, false);
    (document.activeElement as HTMLElement | null)?.blur?.();
  }
}

export interface ResultInfo {
  trackName: string;
  seconds: number;
  previousBest: number | null;
  medals: Medals | null;
  medal: MedalTier | null;
  previousMedal: MedalTier | null;
  /** Names of soap skins this run unlocked. */
  unlocks: string[];
  hasNext: boolean;
}

export interface ResultActions {
  retry(): void;
  next(): void;
  tracks(): void;
}

/** Radiating bubble burst behind the results card. */
function burst(count: number): HTMLDivElement {
  return h(
    "div",
    { className: "burst", attrs: { "aria-hidden": "true" } },
    Array.from({ length: count }, (_, i) =>
      h("i", {
        style: {
          "--a": `${((360 / count) * i + (i % 2) * 9).toFixed(0)}deg`,
          "--d": `${120 + (i % 3) * 46}px`,
          "--s": `${10 + (i % 4) * 6}px`,
          "--t": `${(i % 5) * 40}ms`,
        },
      }),
    ),
  );
}

/** Finish screen: time, delta vs best, medal, unlocks, next steps. */
export class ResultsScreen {
  readonly element: HTMLDivElement;
  private readonly card: HTMLDivElement;
  private readonly effects: HTMLDivElement;

  constructor(
    parent: HTMLElement,
    private readonly actions: ResultActions,
  ) {
    this.card = h("div", { className: "overlay-card glass results-card" });
    this.effects = h("div", { className: "results-effects" });
    this.element = h(
      "div",
      {
        id: "results",
        className: "overlay results hidden",
        attrs: { role: "dialog", "aria-label": "Results" },
      },
      [this.effects, this.card],
    );
    parent.append(this.element);
  }

  get isOpen(): boolean {
    return !this.element.classList.contains("hidden");
  }

  show(info: ResultInfo): void {
    const newBest =
      info.previousBest === null || info.seconds < info.previousBest;
    const medalUp =
      info.medal !== null && info.medal !== info.previousMedal && newBest;
    const delta =
      info.previousBest === null
        ? h("p", { className: "results-delta first", text: "First finish!" })
        : h("p", {
            className: `results-delta ${info.seconds < info.previousBest ? "good" : "bad"}`,
            text: `${formatDelta(info.seconds - info.previousBest)} vs best`,
          });

    let medalBlock: HTMLElement | null = null;
    if (info.medals !== null) {
      medalBlock = h(
        "div",
        { className: `results-medal${medalUp ? " fresh" : ""}` },
        [
          medalBadge(info.medal, "xl"),
          h("p", {
            className: "medal-label",
            text:
              info.medal === null
                ? `Beat ${formatTime(info.medals.bronze)} for bronze`
                : medalUp
                  ? `${capitalize(info.medal)} medal!`
                  : `${capitalize(info.medal)} pace`,
          }),
        ],
      );
    }

    this.card.replaceChildren(
      ...nodes([
        h("p", { className: "kicker", text: info.trackName }),
        h("h2", { className: "overlay-title results-title", text: "Finish!" }),
        medalBlock,
        h("div", { className: "results-time-row" }, [
          h("div", {
            id: "results-time",
            className: "results-time",
            text: formatTime(info.seconds),
          }),
          newBest
            ? h("span", { className: "new-best", text: "NEW BEST" })
            : null,
        ]),
        delta,
        info.medals === null ? null : medalTargets(info.medals, info.medal),
        ...info.unlocks.map((name) =>
          h("p", { className: "results-unlock" }, [
            h("span", { className: "unlock-tag", text: "Unlocked" }),
            h("span", { text: `${name} soap` }),
          ]),
        ),
        h("div", { className: "results-actions" }, [
          button("Retry", {
            id: "results-retry",
            className: "btn btn-primary btn-lg",
            icon: ICONS.restart,
            onClick: this.actions.retry,
          }),
          info.hasNext
            ? button("Next track", {
                id: "results-next",
                className: "btn btn-lg",
                icon: ICONS.next,
                onClick: this.actions.next,
              })
            : null,
          button("Tracks", {
            id: "results-tracks",
            className: "btn btn-lg",
            icon: ICONS.tracks,
            onClick: this.actions.tracks,
          }),
        ]),
      ]),
    );
    this.effects.replaceChildren(newBest || medalUp ? burst(22) : "");
    this.element.classList.toggle("celebrate", newBest || medalUp);
    show(this.element, true);
    replay(this.element, "enter");
  }

  hide(): void {
    show(this.element, false);
  }
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
