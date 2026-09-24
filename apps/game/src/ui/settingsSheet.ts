import {
  initialQuality,
  type QualityTier,
  saveQuality,
} from "../render/quality";
import { button, h, show } from "./dom";
import type { GameAudio } from "./gameAudio";
import { ICONS } from "./icons";

const TIERS: { tier: QualityTier; label: string }[] = [
  { tier: "high", label: "High" },
  { tier: "medium", label: "Medium" },
  { tier: "low", label: "Low" },
];

/**
 * Settings bottom sheet (graphics tier, music, sound effects), shared
 * by the title, track select and pause menu. Volumes apply live and
 * persist; a tier change is saved and the page reloads to apply it
 * (the tier is read once at engine creation).
 */
export class SettingsSheet {
  readonly element: HTMLDivElement;
  private onClose: (() => void) | null = null;

  constructor(
    parent: HTMLElement,
    private readonly audio: GameAudio,
    inRace: boolean,
  ) {
    const current = initialQuality();
    const segmented = h(
      "div",
      {
        className: "segmented",
        attrs: { role: "group", "aria-label": "Graphics quality" },
      },
      TIERS.map(({ tier, label }) => {
        const option = button(label, {
          className: "segment",
          onClick: () => this.setQuality(tier),
        });
        option.dataset.tier = tier;
        option.setAttribute("aria-pressed", String(tier === current));
        return option;
      }),
    );

    const volumes = audio.volumes;
    const slider = (
      id: string,
      label: string,
      value: number,
      apply: (v: number) => void,
    ) => {
      const input = h("input", {
        id,
        className: "slider",
        attrs: {
          type: "range",
          min: "0",
          max: "100",
          step: "5",
          value: String(Math.round(value * 100)),
        },
      });
      const readout = h("span", {
        className: "setting-value",
        text: `${Math.round(value * 100)}%`,
      });
      const sync = () => {
        input.style.setProperty("--fill", `${input.value}%`);
        readout.textContent = `${input.value}%`;
      };
      sync();
      input.addEventListener("input", () => {
        sync();
        apply(Number(input.value) / 100);
      });
      return h("div", { className: "setting" }, [
        h("div", { className: "setting-head" }, [
          h("label", { text: label, attrs: { for: id } }),
          readout,
        ]),
        input,
      ]);
    };

    const panel = h("div", { className: "sheet-panel glass" }, [
      h("div", { className: "sheet-grip", attrs: { "aria-hidden": "true" } }),
      h("header", { className: "sheet-head" }, [
        h("h2", { text: "Settings" }),
        button("", {
          className: "icon-btn",
          icon: ICONS.close,
          ariaLabel: "Close settings",
          onClick: () => this.close(),
        }),
      ]),
      h("div", { className: "setting" }, [
        h("div", { className: "setting-head" }, [
          h("span", { className: "setting-label", text: "Graphics" }),
        ]),
        segmented,
        h("p", {
          className: "setting-note",
          text: inRace
            ? "Changing graphics restarts the track."
            : "Lower it if the game stutters.",
        }),
      ]),
      slider("set-music", "Music", volumes.music, (music) => {
        this.audio.setVolumes({ ...this.audio.volumes, music });
      }),
      slider("set-sfx", "Sound effects", volumes.sfx, (sfx) => {
        this.audio.setVolumes({ ...this.audio.volumes, sfx });
        this.audio.tap();
      }),
      button("Done", {
        className: "btn btn-primary btn-block",
        onClick: () => this.close(),
      }),
    ]);

    const scrim = h("div", { className: "sheet-scrim" });
    scrim.addEventListener("click", () => this.close());
    this.element = h(
      "div",
      {
        id: "settings-sheet",
        className: "sheet hidden",
        attrs: {
          role: "dialog",
          "aria-modal": "true",
          "aria-label": "Settings",
        },
      },
      [scrim, panel],
    );
    parent.append(this.element);
  }

  get isOpen(): boolean {
    return !this.element.classList.contains("hidden");
  }

  open(onClose?: () => void): void {
    this.onClose = onClose ?? null;
    show(this.element, true);
    requestAnimationFrame(() => this.element.classList.add("open"));
  }

  close(): void {
    if (!this.isOpen) {
      return;
    }
    this.audio.back();
    this.element.classList.remove("open");
    show(this.element, false);
    const done = this.onClose;
    this.onClose = null;
    done?.();
  }

  private setQuality(tier: QualityTier): void {
    this.audio.tap();
    if (tier === initialQuality()) {
      return;
    }
    saveQuality(tier);
    // The ?quality= override would win over the saved tier: drop it.
    const url = new URL(window.location.href);
    url.searchParams.delete("quality");
    window.location.replace(url.toString());
  }
}
