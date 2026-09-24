import { SOAP_SKINS, type SoapSkin } from "../render/soapVisual";
import { soapBar } from "./bubbles";
import { button, h } from "./dom";
import { ICONS } from "./icons";

/** Letters of the logotype, each bobbing on its own phase. */
function logoWord(word: string, className: string): HTMLSpanElement {
  return h(
    "span",
    { className: `logo-word ${className}` },
    [...word].map((letter, i) =>
      h("span", {
        className: "logo-letter",
        text: letter,
        style: { "--i": String(i) },
      }),
    ),
  );
}

/**
 * The title screen (bare URL): bubbly logotype, the player's soap
 * gliding on a foam trail, tagline, Play. Built into `root` once.
 */
export function buildTitleScreen(
  root: HTMLElement,
  skin: SoapSkin,
  actions: { play(): void; settings(): void },
): { setSkin(skin: SoapSkin): void } {
  const bar = soapBar(SOAP_SKINS[skin].color, "soap-bar soap-bar-hero");
  root.replaceChildren(
    h("div", { className: "tile-floor", attrs: { "aria-hidden": "true" } }, [
      h("div", { className: "tile-floor-plane" }),
    ]),
    h("div", { className: "title-inner" }, [
      h("h1", { className: "logo", attrs: { "aria-label": "Soap Racer" } }, [
        logoWord("SOAP", "logo-soap"),
        logoWord("RACER", "logo-racer"),
      ]),
      h("div", { className: "hero-stage", attrs: { "aria-hidden": "true" } }, [
        h("div", { className: "foam-trail" }, [
          h("i"),
          h("i"),
          h("i"),
          h("i"),
          h("i"),
        ]),
        bar,
      ]),
      h("p", {
        className: "tagline",
        text: "Slide a bar of soap through giant rooms. Brake to steer. Don't wash away.",
      }),
      button("Play", {
        id: "title-play",
        className: "btn btn-primary btn-xl",
        icon: ICONS.play,
        onClick: actions.play,
      }),
    ]),
    button("", {
      className: "icon-btn corner-btn",
      icon: ICONS.settings,
      ariaLabel: "Settings",
      onClick: actions.settings,
    }),
  );
  return {
    setSkin(next) {
      bar.style.setProperty("--skin", SOAP_SKINS[next].color);
    },
  };
}
