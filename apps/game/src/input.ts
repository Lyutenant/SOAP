import type { SoapInput } from "@soap/physics";

/**
 * Keyboard state tracked from window events. `update()` recomputes the
 * SoapInput in place so the fixed-step loop reads it without allocating.
 * Touch controls arrive with the mobile pass (out of scope for Plan 002).
 */
export class KeyboardInput {
  private readonly pressed = new Set<string>();
  private resetQueued = false;
  private restartQueued = false;
  readonly input: SoapInput = { steer: 0, throttle: 0, brake: 0 };

  attach(target: Window): void {
    target.addEventListener("keydown", (event) => {
      this.pressed.add(event.code);
      if (event.code === "KeyR") {
        this.resetQueued = true;
      }
      if (event.code === "Enter") {
        this.restartQueued = true;
      }
    });
    target.addEventListener("keyup", (event) => {
      this.pressed.delete(event.code);
    });
    target.addEventListener("blur", () => {
      this.pressed.clear();
    });
  }

  update(): SoapInput {
    const has = (code: string) => this.pressed.has(code);
    this.input.steer =
      (has("KeyD") || has("ArrowRight") ? 1 : 0) -
      (has("KeyA") || has("ArrowLeft") ? 1 : 0);
    this.input.throttle = has("KeyW") || has("ArrowUp") ? 1 : 0;
    this.input.brake = has("KeyS") || has("ArrowDown") || has("Space") ? 1 : 0;
    return this.input;
  }

  consumeReset(): boolean {
    const queued = this.resetQueued;
    this.resetQueued = false;
    return queued;
  }

  consumeRestart(): boolean {
    const queued = this.restartQueued;
    this.restartQueued = false;
    return queued;
  }
}
