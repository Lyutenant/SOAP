import type { GameEvent, GameSnapshot } from "./game";
import { h, replay } from "./ui/dom";
import { formatTime } from "./ui/format";

/** Boost charges the HUD draws pips for. */
export const MAX_CHARGE_PIPS = 3;

/**
 * Gauge hue for the remaining bar: fresh mint (160°) through lemon to
 * coral red (8°) as it wears. Pure, for tests.
 */
export function soapHue(massFraction: number): number {
  const f = Math.min(1, Math.max(0, (massFraction - 0.12) / 0.73));
  return Math.round(8 + 152 * f);
}

/**
 * The in-race HUD: timer + checkpoint pips + best (top-left), the soap
 * bar gauge and boost pips under it, and a toast line for splits and
 * respawns. Driven by main from the snapshot every rendered frame;
 * every DOM write is skipped unless the shown value changed.
 */
export class Hud {
  private readonly timer: HTMLElement;
  private readonly pips: HTMLElement;
  private readonly best: HTMLElement;
  private readonly gauge: HTMLElement;
  private readonly boost: HTMLElement;
  private readonly toastElement: HTMLElement;
  private lastCentis = -1;
  private lastTotal = -1;
  private lastPassed = -1;
  private lastBest: number | null | undefined = undefined;
  private lastMass = -1;
  private lastCharges = -1;
  private lastPhase = "";
  private toastTimer = 0;

  constructor(
    private readonly root: HTMLElement,
    /** The on-screen boost button (touch layout); mirrors the pips. */
    private readonly boostButton: HTMLElement | null,
  ) {
    this.timer = h("div", {
      id: "hud-timer",
      className: "hud-timer",
      text: "0:00.00",
    });
    this.pips = h("div", { id: "hud-pips", className: "cp-pips" });
    this.best = h("div", { id: "hud-best", className: "hud-best" });
    this.gauge = h(
      "div",
      {
        id: "hud-soap",
        className: "soap-gauge",
        attrs: {
          role: "meter",
          "aria-label": "Soap left",
          "aria-valuemin": "0",
          "aria-valuemax": "100",
        },
      },
      [
        h("div", { className: "soap-gauge-fill" }),
        h("div", { className: "soap-gauge-gloss" }),
        h("span", { className: "soap-gauge-label", text: "SOAP" }),
      ],
    );
    this.boost = h(
      "div",
      {
        id: "hud-boost",
        className: "boost-pips",
        attrs: { "aria-label": "Boost charges" },
      },
      Array.from({ length: MAX_CHARGE_PIPS }, () => h("i")),
    );
    this.toastElement = h("div", {
      id: "hud-toast",
      className: "hud-toast",
      attrs: { "aria-live": "polite" },
    });
    root.replaceChildren(
      h("div", { className: "hud-cluster" }, [
        h("div", { className: "hud-panel hud-time" }, [
          this.timer,
          this.pips,
          this.best,
        ]),
        h("div", { className: "hud-panel hud-soap" }, [this.gauge, this.boost]),
      ]),
      this.toastElement,
    );
  }

  update(snapshot: GameSnapshot): void {
    if (snapshot.phase !== this.lastPhase) {
      this.lastPhase = snapshot.phase;
      this.root.dataset.phase = snapshot.phase;
    }
    const centis = Math.round(snapshot.elapsed * 100);
    if (centis !== this.lastCentis) {
      this.lastCentis = centis;
      this.timer.textContent = formatTime(snapshot.elapsed);
    }
    if (snapshot.total !== this.lastTotal) {
      this.lastTotal = snapshot.total;
      this.lastPassed = -1;
      this.pips.replaceChildren(
        ...Array.from({ length: snapshot.total }, (_, i) =>
          h("i", { className: i === snapshot.total - 1 ? "finish" : "" }),
        ),
      );
    }
    if (snapshot.passed !== this.lastPassed) {
      this.lastPassed = snapshot.passed;
      Array.from(this.pips.children).forEach((pip, i) => {
        pip.classList.toggle("on", i < snapshot.passed);
      });
      this.pips.setAttribute(
        "aria-label",
        `Checkpoint ${snapshot.passed} of ${snapshot.total}`,
      );
    }
    if (snapshot.best !== this.lastBest) {
      this.lastBest = snapshot.best;
      this.best.textContent =
        snapshot.best === null ? "" : `BEST ${formatTime(snapshot.best)}`;
    }
    const mass = Math.round(snapshot.massFraction * 200) / 200;
    if (mass !== this.lastMass) {
      this.lastMass = mass;
      this.gauge.style.setProperty("--mass", String(mass));
      this.gauge.style.setProperty("--soap-hue", String(soapHue(mass)));
      this.gauge.classList.toggle("low", mass <= 0.25);
      this.gauge.setAttribute("aria-valuenow", String(Math.round(mass * 100)));
    }
    if (snapshot.charges !== this.lastCharges) {
      this.setCharges(snapshot.charges);
    }
  }

  /** Presentation reactions to game events (toasts, pip pops). */
  handle(event: GameEvent): void {
    switch (event.type) {
      case "checkpoint":
        this.toast(
          `Checkpoint ${event.index}/${event.total}`,
          formatTime(event.split),
        );
        break;
      case "pickup":
        this.setCharges(event.charges);
        replay(this.boost, "gain");
        if (this.boostButton !== null) replay(this.boostButton, "gain");
        break;
      case "boost":
        this.setCharges(event.charges);
        replay(this.boost, "spend");
        break;
      case "respawn":
        if (event.reason === "worn") {
          this.toast("Worn away!", "Fresh bar at the checkpoint", "warn");
          replay(this.gauge, "refill");
        } else if (event.reason === "fall") {
          this.toast("Splash!", "Back to the checkpoint", "warn");
        } else if (event.reason === "stall") {
          this.toast("Stuck!", "Back to the checkpoint", "warn");
        }
        break;
      case "restart":
        this.clearToast();
        break;
      default:
        break;
    }
  }

  private setCharges(charges: number): void {
    this.lastCharges = charges;
    const shown = String(Math.max(0, Math.min(MAX_CHARGE_PIPS, charges)));
    this.boost.dataset.charges = shown;
    Array.from(this.boost.children).forEach((pip, i) => {
      pip.classList.toggle("on", i < charges);
    });
    this.boost.setAttribute("aria-label", `Boost charges: ${charges}`);
    if (this.boostButton !== null) {
      this.boostButton.dataset.charges = shown;
    }
  }

  private toast(title: string, detail: string, kind = ""): void {
    window.clearTimeout(this.toastTimer);
    this.toastElement.replaceChildren(
      h("span", { className: "toast-title", text: title }),
      h("span", { className: "toast-detail", text: detail }),
    );
    this.toastElement.className = `hud-toast ${kind}`;
    replay(this.toastElement, "show");
    this.toastTimer = window.setTimeout(() => this.clearToast(), 1800);
  }

  private clearToast(): void {
    window.clearTimeout(this.toastTimer);
    this.toastElement.classList.remove("show");
  }
}
