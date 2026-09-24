/**
 * Inline SVG icons (24×24, currentColor). Constants only — these are the
 * sole strings ever assigned through innerHTML.
 */

const stroke = (body: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

const fill = (body: string) =>
  `<svg viewBox="0 0 24 24" fill="currentColor">${body}</svg>`;

export const ICONS = {
  pause: fill(
    '<rect x="6" y="5" width="4.2" height="14" rx="1.6"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.6"/>',
  ),
  play: fill(
    '<path d="M8.5 5.2c0-.9 1-1.5 1.8-1l9 6.1c.7.5.7 1.5 0 2l-9 6.1c-.8.5-1.8-.1-1.8-1Z"/>',
  ),
  restart: stroke(
    '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4.5H15"/>',
  ),
  respawn: stroke(
    '<path d="M9 14.5 4.5 10 9 5.5"/><path d="M4.5 10h10a5 5 0 0 1 0 10H11"/>',
  ),
  tracks: stroke(
    '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.5" cy="6.5" r=".6"/><circle cx="4.5" cy="12" r=".6"/><circle cx="4.5" cy="17.5" r=".6"/>',
  ),
  settings: stroke(
    '<path d="M4 7h9M19 7h1M4 17h3M13 17h7"/><circle cx="16" cy="7" r="2.6"/><circle cx="10" cy="17" r="2.6"/>',
  ),
  back: stroke('<path d="M15 5 8 12l7 7"/>'),
  next: stroke('<path d="m9 5 7 7-7 7"/>'),
  close: stroke('<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>'),
  lock: stroke(
    '<rect x="5" y="10.5" width="14" height="10" rx="2.6"/><path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5"/>',
  ),
} as const;
