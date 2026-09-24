import type { SoapInput } from "@soap/physics";

interface TouchState {
  steerLeft: boolean;
  steerRight: boolean;
  throttle: boolean;
  brake: boolean;
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** Fraction of the pad half-width around the center seam with no steer. */
export const STEER_DEAD_ZONE = 0.12;
/** Fraction of the pad height from the top with no brake. */
export const BRAKE_DEAD_ZONE = 0.25;

/**
 * Map a thumb position on the analog pad to analog forces (plan 009
 * round 2): horizontal distance from the center seam toward an edge is
 * that side's steer/brake force, depth below the top dead band is the
 * symmetric brake force — which Model B turns into faster soap wear
 * for free. `xNorm`/`yNorm` are 0..1 across the pad rect (top-left
 * origin); positions outside saturate at full force.
 */
export function resolvePadPosition(
  xNorm: number,
  yNorm: number,
): { steer: number; brake: number } {
  const centered = clamp(xNorm * 2 - 1, -1, 1);
  const magnitude = clamp(
    (Math.abs(centered) - STEER_DEAD_ZONE) / (1 - STEER_DEAD_ZONE),
    0,
    1,
  );
  const steer = Math.sign(centered) * magnitude;
  const brake = clamp(
    (clamp(yNorm, 0, 1) - BRAKE_DEAD_ZONE) / (1 - BRAKE_DEAD_ZONE),
    0,
    1,
  );
  return { steer, brake };
}

/**
 * Merge held sources into `out` without allocating. Both steer sides
 * held is a straight brake — steering is differential braking, so
 * left+right means both brakes down. The analog pad's continuous forces
 * add onto the digital sources: steer sums and clamps, brake takes the
 * strongest source.
 */
export function resolveSoapInput(
  left: boolean,
  right: boolean,
  throttle: boolean,
  brake: boolean,
  analogSteer: number,
  analogBrake: number,
  out: SoapInput,
): SoapInput {
  const both = left && right;
  const digitalSteer = both ? 0 : (right ? 1 : 0) - (left ? 1 : 0);
  out.steer = clamp(digitalSteer + clamp(analogSteer, -1, 1), -1, 1);
  out.throttle = throttle ? 1 : 0;
  const digitalBrake = brake || both ? 1 : 0;
  out.brake = Math.max(digitalBrake, clamp(analogBrake, 0, 1));
  return out;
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
  private readonly analog = { steer: 0, brake: 0 };
  private resetQueued = false;
  private restartQueued = false;
  /**
   * A boost press queued until the fixed step consumes it. Boosting on
   * the held level alone misses presses the step never sees: a tap
   * shorter than one step, or a release and re-press landing between
   * the same two steps (the step still sees "held" and treats the new
   * press as the old one).
   */
  private boostQueued = false;
  readonly input: SoapInput = { steer: 0, throttle: 0, brake: 0 };

  attachKeyboard(target: Window): void {
    target.addEventListener("keydown", (event) => {
      this.pressed.add(event.code);
      if (
        !event.repeat &&
        (event.code === "KeyW" || event.code === "ArrowUp")
      ) {
        this.boostQueued = true;
      }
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
        if (control === "throttle" && active) {
          this.boostQueued = true;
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

  /**
   * Wire the portrait analog pad (plan 009 round 2): thumb position on
   * the pad maps continuously to steer/brake via resolvePadPosition.
   * First pointer wins; later touches are ignored until it lifts. The
   * optional indicator element follows the thumb (CSS margins center
   * it on the point) so the commanded position is visible.
   */
  attachAnalogPad(pad: HTMLElement, indicator?: HTMLElement): void {
    let activePointer: number | null = null;
    const apply = (event: PointerEvent) => {
      const rect = pad.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        return;
      }
      const force = resolvePadPosition(
        (event.clientX - rect.left) / rect.width,
        (event.clientY - rect.top) / rect.height,
      );
      this.analog.steer = force.steer;
      this.analog.brake = force.brake;
      // Live feedback: the pad's fill bars read these custom
      // properties (index.html), so the commanded forces are visible.
      pad.style.setProperty("--steer", String(force.steer));
      pad.style.setProperty("--brake", String(force.brake));
      if (indicator !== undefined) {
        indicator.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
      }
    };
    const release = (event: PointerEvent) => {
      if (event.pointerId !== activePointer) {
        return;
      }
      activePointer = null;
      this.analog.steer = 0;
      this.analog.brake = 0;
      pad.style.setProperty("--steer", "0");
      pad.style.setProperty("--brake", "0");
      indicator?.classList.remove("active");
    };
    pad.addEventListener("pointerdown", (event) => {
      if (activePointer !== null) {
        return;
      }
      activePointer = event.pointerId;
      event.preventDefault();
      try {
        pad.setPointerCapture(event.pointerId);
      } catch {
        // Synthetic events (tests) have no active pointer to capture.
      }
      indicator?.classList.add("active");
      apply(event);
    });
    pad.addEventListener("pointermove", (event) => {
      if (event.pointerId === activePointer) {
        apply(event);
      }
    });
    pad.addEventListener("pointerup", release);
    pad.addEventListener("pointercancel", release);
    pad.addEventListener("contextmenu", (event) => event.preventDefault());
  }

  /** Release everything held; used on blur and when the page is hidden. */
  clear(): void {
    this.pressed.clear();
    this.touch.steerLeft = false;
    this.touch.steerRight = false;
    this.touch.throttle = false;
    this.touch.brake = false;
    this.analog.steer = 0;
    this.analog.brake = 0;
    this.boostQueued = false;
  }

  update(): SoapInput {
    const has = (code: string) => this.pressed.has(code);
    return resolveSoapInput(
      has("KeyA") || has("ArrowLeft") || this.touch.steerLeft,
      has("KeyD") || has("ArrowRight") || this.touch.steerRight,
      has("KeyW") || has("ArrowUp") || this.touch.throttle,
      has("KeyS") || has("ArrowDown") || has("Space") || this.touch.brake,
      this.analog.steer,
      this.analog.brake,
      this.input,
    );
  }

  /** True once per boost press (key or GO button) since the last call. */
  consumeBoostPress(): boolean {
    const queued = this.boostQueued;
    this.boostQueued = false;
    return queued;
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
