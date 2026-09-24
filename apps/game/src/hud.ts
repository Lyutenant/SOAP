import type { GameSnapshot } from "./game";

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

  update(snapshot: GameSnapshot): void {
    const status =
      snapshot.phase === "finished"
        ? `FINISH ${formatTime(snapshot.elapsed)} (Enter restarts)`
        : formatTime(snapshot.elapsed);
    const best =
      snapshot.best === null ? "--:--.--" : formatTime(snapshot.best);
    const soap = `  Soap ${Math.round(snapshot.massFraction * 100)}%`;
    const boost = `  Boost×${snapshot.charges}`;
    const text = `${this.trackName}\n${status}  CP ${snapshot.passed}/${snapshot.total}  Best ${best}${soap}${boost}`;
    if (text !== this.lastText) {
      this.element.textContent = text;
      this.lastText = text;
    }
  }
}
