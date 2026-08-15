import type { RaceState } from "./track/race";

export function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest.toFixed(2).padStart(5, "0")}`;
}

/** Minimal DOM race HUD; updates only when the rendered text changes. */
export class Hud {
  private lastText = "";

  constructor(
    private readonly element: HTMLElement,
    private readonly trackName: string,
  ) {}

  update(
    race: RaceState,
    bestSeconds: number | null,
    /** Remaining soap, 1 (fresh bar) down to 0. */
    massFraction: number,
    /** Boost charges in hand. */
    charges: number,
  ): void {
    const status = race.finished
      ? `FINISH ${formatTime(race.finishSeconds ?? 0)} (Enter restarts)`
      : formatTime(race.elapsedSeconds);
    const best = bestSeconds === null ? "--:--.--" : formatTime(bestSeconds);
    const soap = `  Soap ${Math.round(massFraction * 100)}%`;
    const boost = `  Boost×${charges}`;
    const text = `${this.trackName}\n${status}  CP ${race.passedCount}/${race.totalCount}  Best ${best}${soap}${boost}`;
    if (text !== this.lastText) {
      this.element.textContent = text;
      this.lastText = text;
    }
  }
}
