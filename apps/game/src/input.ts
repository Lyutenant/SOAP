import type { SoapInput } from "@soap/physics";

interface TouchState {
  steerLeft: boolean;
  steerRight: boolean;
  throttle: boolean;
  brake: boolean;
}

/**
 * Merge held sources into `out` without allocating. With `comboBrake`
 * (portrait one-hand layout, plan 009) both steer sides held becomes a
 * straight brake; without it they cancel to nothing, as always.
 */
export function resolveSoapInput(
  left: boolean,
  right: boolean,
  throttle: boolean,
  brake: boolean,
  comboBrake: boolean,
  out: SoapInput,
): SoapInput {
  const both = left && right;
  out.steer = both ? 0 : (right ? 1 : 0) - (left ? 1 : 0);
  out.throttle = throttle ? 1 : 0;
  out.brake = brake || (comboBrake && both) ? 1 : 0;
  return out;
}

/**
 * Merges keyboard state and on-screen touch controls into one SoapInput.
 * `update()` recomputes in place so the fixed-step loop reads it without
 * allocating. Touch elements are wired via `data-control` attributes.
 */
export class PlayerInput {
  constructor(private readonly comboBrake = false) {}
  private readonly pressed = new Set<string>();
  private readonly touch: TouchState = {
    steerLeft: false,
    steerRight: false,
    throttle: false,
    brake: false,
  };
  private resetQueued = false;
  private restartQueued = false;
  readonly input: SoapInput = { steer: 0, throttle: 0, brake: 0 };

  attachKeyboard(target: Window): void {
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
      this.clear();
    });
  }

  /**
   * Wire pointer events on every element with a `data-control` attribute:
   * steerLeft, steerRight, throttle, brake (held), respawn, restart
   * (momentary). Multitouch-safe: each element reacts to its own pointer.
   */
  attachTouchControls(root: ParentNode): void {
    for (const element of Array.from(
      root.querySelectorAll<HTMLElement>("[data-control]"),
    )) {
      const control = element.dataset["control"] ?? "";
      const press = (active: boolean) => {
        if (control === "respawn") {
          this.resetQueued = this.resetQueued || active;
          return;
        }
        if (control === "restart") {
          this.restartQueued = this.restartQueued || active;
          return;
        }
        if (control in this.touch) {
          this.touch[control as keyof TouchState] = active;
        }
      };
      element.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        try {
          element.setPointerCapture(event.pointerId);
        } catch {
          // Synthetic events (tests) have no active pointer to capture.
        }
        press(true);
      });
      element.addEventListener("pointerup", () => press(false));
      element.addEventListener("pointercancel", () => press(false));
      element.addEventListener("contextmenu", (event) =>
        event.preventDefault(),
      );
    }
  }

  /** Release everything held; used on blur and when the page is hidden. */
  clear(): void {
    this.pressed.clear();
    this.touch.steerLeft = false;
    this.touch.steerRight = false;
    this.touch.throttle = false;
    this.touch.brake = false;
  }

  update(): SoapInput {
    const has = (code: string) => this.pressed.has(code);
    return resolveSoapInput(
      has("KeyA") || has("ArrowLeft") || this.touch.steerLeft,
      has("KeyD") || has("ArrowRight") || this.touch.steerRight,
      has("KeyW") || has("ArrowUp") || this.touch.throttle,
      has("KeyS") || has("ArrowDown") || has("Space") || this.touch.brake,
      this.comboBrake,
      this.input,
    );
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
