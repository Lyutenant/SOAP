import { icon } from "./icons";
import type { Icon } from "./icons";

function wordmark() {
  const line = (
    value: string,
    x: number,
    y: number,
    w: number,
    size: number,
    face: string,
    side: string,
  ) => {
    const text = (dy: number, stroke: string, width: number, color: string) =>
      `<text x="${x}" y="${y + dy}" font-size="${size}" textLength="${w}" lengthAdjust="spacingAndGlyphs" stroke="${stroke}" stroke-width="${width}" fill="${color}">${value}</text>`;
    return (
      text(14, "#04134d", 26, "#04134d") +
      text(1, "#042369", 24, "#042369") +
      text(8, side, 4, side) +
      text(0, face, 3, face)
    );
  };
  return `<h1 aria-label="Soap Racer">
    <svg viewBox="0 0 580 314" aria-hidden="true" class="wordmark">
      <defs>
        <linearGradient id="ice" x2="0%" y2="87%">
          <stop stop-color="#fff"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#85eeff"/>
        </linearGradient>
        <linearGradient id="sun" x2="0%" y2="87%">
          <stop stop-color="#fff778"/><stop offset=".54" stop-color="#ffde1d"/><stop offset="1" stop-color="#ff8d06"/>
        </linearGradient>
      </defs>
      <g transform="translate(0 36) rotate(-6 278 124) skewX(-15)" stroke-linejoin="round" font-family="Luckiest Guy, sans-serif">
        <path d="M32 40h126v19H72L16 49zm-3 36h142v11H58zM20 154h125v23H49L3 162zm-7 39h95v10H40z" fill="#e0fdff"/>
        ${line("SOAP", 112, 123, 390, 164, "url(#ice)", "#139de3")}
        ${line("RACER", 80, 235, 477, 154, "url(#sun)", "#f4520b")}
      </g>
    </svg>
    ${icon("sparkle")}${icon("sparkle")}${icon("sparkle")}
  </h1>`;
}
export const homeActions = [
  ["race", "Quick Race"],
  ["trophy", "Grand Prix"],
  ["timer", "Time Trial"],
  ["soap", "Garage"],
] as const;
export function round(action: string, label: string, glyph: Icon) {
  return `<button type="button" class="round" data-action="${action}" aria-label="${label}" title="${label}">${icon(glyph)}</button>`;
}

export function title() {
  return `<div class="title screen">
    <div class="splash" aria-hidden="true">${splash()}</div>
    <div class="tools">
      ${round("sound", "Mute sound", "sound")}
      ${round("settings", "Settings", "gear")}
      ${round("fullscreen", "Full screen", "fullscreen")}
    </div>
    <div class="main-stack">${wordmark()}
      <nav class="modes" aria-label="Main menu">
        ${homeActions
          .map(
            (
              [action, label],
              i,
            ) => `<button class="mode ${i === 0 ? "selected" : ""}" data-action="${action}">
          ${icon(action)} <span>${label}</span> ${icon("fast")}
        </button>`,
          )
          .join("")}
      </nav>
    </div>
    <div class="foot">
      <div class="nav-hints"><kbd>↑</kbd><kbd>↓</kbd> Navigate <kbd>Enter</kbd> Select</div>
      <button data-action="help" class="guide">${icon("keys")} How to play</button>
    </div>
  </div>`;
}

function splash() {
  const bubbles = [
    [1, 49, 4.5],
    [42, 14, 2],
    [47, 10, 4.5],
    [86, 8, 3.5],
    [95, 23, 6],
    [48, 61, 2.8],
    [94, 74, 4.7],
    [89, 83, 2],
    [55, 82, 5],
    [63, 89, 1.9],
    [38, 78, 2.4],
    [32, 89, 7.7],
    [4, 84, 2],
    [81, 20, 1.7],
    [92, 69, 1.6],
    [54, 18, 1.1],
    [48, 74, 1.4],
    [70, 79, 2],
    [98, 58, 1.9],
    [16, 7, 2.7],
  ];
  const sparks = [
    [60, 27, 2.65],
    [82, 28, 2.2],
    [86, 30, 1],
    [48, 55, 1.6],
    [91, 65, 3.1],
    [90, 68, 1],
    [57, 76, 1.6],
    [45, 26, 1.4],
    [69, 95, 1.5],
    [44, 85, 2.2],
  ];
  const style = ([x, y, r]: number[], i: number) =>
    `style="left:${x}%;top:${y}%;width:${r}vmin;animation-delay:-${i * 0.84}s"`;
  return (
    bubbles.map((b, i) => `<i class="bubble" ${style(b, i)}></i>`).join("") +
    sparks
      .map((b, i) => `<i class="shine" ${style(b, i)}>${icon("sparkle")}</i>`)
      .join("")
  );
}
