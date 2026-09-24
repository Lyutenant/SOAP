import { h } from "./dom";

/** Small deterministic PRNG so the bubble layout is stable per load. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A layer of soap bubbles drifting upward (CSS transform animation;
 * `prefers-reduced-motion` freezes them in place — see styles.css).
 */
export function bubbleField(count: number, seed = 7): HTMLDivElement {
  const random = mulberry32(seed);
  const bubbles = Array.from({ length: count }, () => {
    const size = 10 + random() ** 2 * 70;
    return h("span", {
      className: "bubble",
      style: {
        "--x": `${(random() * 100).toFixed(1)}%`,
        "--y": `${(random() * 100).toFixed(1)}%`,
        "--size": `${size.toFixed(0)}px`,
        "--dur": `${(9 + random() * 12).toFixed(1)}s`,
        "--delay": `${(-random() * 20).toFixed(1)}s`,
        "--drift": `${((random() - 0.5) * 60).toFixed(0)}px`,
      },
    });
  });
  return h(
    "div",
    { className: "bubble-field", attrs: { "aria-hidden": "true" } },
    bubbles,
  );
}

/** A soap bar drawn in CSS, tinted by `color`. */
export function soapBar(color: string, className = "soap-bar"): HTMLDivElement {
  return h(
    "div",
    { className, style: { "--skin": color }, attrs: { "aria-hidden": "true" } },
    [h("span", { className: "soap-bar-emboss", text: "SOAP" })],
  );
}
