import type { SoapInput } from "@soap/physics";

interface TouchState {
  steerLeft: boolean;
  steerRight: boolean;
  throttle: boolean;
  brake: boolean;
}

/**
 * Merges keyboard state and on-screen touch controls into one SoapInput.
 * `update()` recomputes in place so the fixed-step loop reads it without
 * allocating. Touch elements are wired via `data-control` attributes.
 */
export class PlayerInput {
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
    const right =
      has("KeyD") || has("ArrowRight") || this.touch.steerRight ? 1 : 0;
    const left =
      has("KeyA") || has("ArrowLeft") || this.touch.steerLeft ? 1 : 0;
    this.input.steer = right - left;
    this.input.throttle =
      has("KeyW") || has("ArrowUp") || this.touch.throttle ? 1 : 0;
    this.input.brake =
      has("KeyS") || has("ArrowDown") || has("Space") || this.touch.brake
        ? 1
        : 0;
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
