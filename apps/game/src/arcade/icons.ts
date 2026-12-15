// UI artwork uses a shared viewBox and inherits the focus/selection color.
const drawings = {
  race: `<path d="M4 28 8.8 4M9 5c7-5 12 4 20-.5l-3 15c-7 4.5-13-4.4-20 .4" />
    <g fill="currentColor" stroke="none"><path d="M8 5 13.5 4l-.9 5-5 .4M12.6 9 18 10l-1 5-5.5-1.5M17 5l6 1-1 5-5-1M22 11l6-1-1 5-6 1M6 14l5.5-.5-1 5-5 1M17 15l4 1-1 5-5-2"/></g>`,
  trophy: `<path d="M10 27.8h12M16 20v7M8 7H3q0 9 8 9m13-9h5q0 9-8 9"/><path d="M8 4h16q-.1 16-8 16T8 4Z" fill="currentColor"/>`,
  timer: `<circle cx="16" cy="18" r="11"/><path d="M13 2.5h6m-3 0V6m0 12 4.5-5M25 9l2-2"/><circle cx="16" cy="18" r="1.2" fill="currentColor"/>`,
  soap: `<g transform="rotate(-14 16 18)"><rect x="3" y="11" rx="5" width="26" height="16"/><path d="M3 16q0 6 6 6h14q6 0 6-6M9 16h5"/></g><circle cx="12" cy="6" r="2.8"/><circle cx="19.5" cy="3.5" r="1" fill="currentColor"/>`,
  sound: `<path d="M3 12h5l7-6v20l-7-6H3z" fill="currentColor"/><path d="M20 11q5 5 0 10m4-15q10 10 0 20"/>`,
  mute: `<path d="M3 12h5l7-6v20l-7-6H3z" fill="currentColor"/><path d="m21 12 8 8m0-8-8 8"/>`,
  fullscreen: `<path d="M5 12V5h7m8 0h7v7m0 8v7h-7m-8 0H5v-7"/>`,
  shrink: `<path d="M12 5v7H5m22 0h-7V5M5 20h7v7m8 0v-7h7"/>`,
  gear: `<path fill="currentColor" fill-rule="evenodd" d="M13 2h6l1 4 3 1 4-1 3 6-3 2v4l3 2-3 6-4-1-3 1-1 4h-6l-1-4-3-1-4 1-3-6 3-2v-4l-3-2 3-6 4 1 3-1Zm3 8a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z" stroke-width="1.5"/>`,
  next: `<path d="m12 6 10 10-10 10" stroke-width="4.5"/>`,
  fast: `<path d="m4 7 9 9-9 9m13-18 9 9-9 9" stroke-width="4.5"/>`,
  back: `<path d="M28 16H5m10-10L5 16l10 10" stroke-width="4"/>`,
  keys: `<rect x="1.8" y="6.2" width="28.4" height="19.6" rx="3"/><path d="M7 11h.2m5.8 0h.2m5.8 0h.2m5.8 0h.2M7 16h.2m5.8 0h.2m5.8 0h.2m5.8 0h.2M10 21h12"/>`,
  pause: `<path d="M11 7v18M21 7v18" stroke-width="6"/>`,
  start: `<path d="M8 4 27 16 8 28Z" fill="currentColor"/>`,
  refresh: `<path d="M25 9a11.6 11.6 0 1 0 2.5 11M26 3v8h-8"/>`,
  cross: `<path d="m7 7 18 18M25 7 7 25" stroke-width="4"/>`,
  home: `<path d="M3 15 16 4l13 11M7 12v15h6v-9h6v9h6V12"/>`,
  lock: `<rect x="6" y="13" width="20" height="15" rx="3"/><path d="M10 12V9a6 6 0 0 1 12 0v3m-6 6v4"/>`,
  check: `<path d="m4 16 8 8L28 7" stroke-width="4.2"/>`,
  bolt: `<path d="M15 2h11l-9 11h10L8 30l5-13H5z" fill="currentColor"/>`,
  star: `<path d="m16 2 4.2 9 10 1-7.5 7 2.2 10-8.9-5-8.9 5 2.2-10-7.5-7 10-1z" fill="currentColor"/>`,
  medal: `<circle cx="16" cy="20.5" r="9"/><path d="M13 11 8 3H3l6 11m10-3 5-8h5l-6 11M16 17v7m-2-5 2-2"/>`,
  ghost: `<path d="M5 27V14a11 11 0 1 1 22 0v13l-5-4-6 4-6-4Z"/><path d="M12 13v2m8-2v2"/>`,
  camera: `<rect x="3" y="9" width="26" height="18" rx="4"/><path d="m9 9 3-5h8l3 5"/><circle cx="16" cy="18" r="5"/>`,
  sparkle: `<path d="M16 0C18 13 19 14 32 16 19 18 18 19 16 32 14 19 13 18 0 16 13 14 14 13 16 0" stroke="none" fill="currentColor"/>`,
};
export type Icon = keyof typeof drawings;
export function icon(name: Icon) {
  return `<svg aria-hidden="true" class="icon ${name}" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">${drawings[name]}</svg>`;
}
