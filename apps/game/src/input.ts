import type { SoapInput } from "@soap/physics";
import { PHYSICS_STEP_SECONDS } from "@soap/physics";

interface TouchState {
  steerLeft: boolean;
  steerRight: boolean;
  throttle: boolean;
  brake: boolean;
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** Fraction of the pad half-width around the center seam with no steer. */
export const STEER_DEAD_ZONE = 0.07;
/**
 * Expo weight of the steering response curve `y = (1-k)·x + k·x³`
 * (the common racing-game "expo"): fine control near the center, full
 * lock at the edge. 0 is linear.
 */
export const STEER_EXPO = 0.55;
/** Fraction of the pad height from the top with no brake. */
export const BRAKE_DEAD_ZONE = 0.15;
/** Seconds for a held steer key to ramp from center to full lock. */
export const STEER_RAMP_SECONDS = 0.12;
/** Seconds for a released steer key to return from full lock to center. */
export const STEER_RETURN_SECONDS = 0.06;

/**
 * Racing-style steering response: dead zone around the center, the
 * rest rescaled to 0..1 and shaped by the expo curve. Odd-symmetric;
 * saturates at ±1.
 */
export function steerCurve(deflection: number): number {
  const x = clamp(
    (Math.abs(deflection) - STEER_DEAD_ZONE) / (1 - STEER_DEAD_ZONE),
    0,
    1,
  );
  return (
    Math.sign(deflection) * ((1 - STEER_EXPO) * x + STEER_EXPO * x * x * x)
  );
}

/**
 * Map a thumb position on the analog pad to steer and brake (2026-09-24
 * owner redesign: steering and braking are separate axes). Horizontal
 * distance from the center seam is the steer through `steerCurve`;
 * depth below the top glide band is the brake, rising linearly to 1 at
 * the bottom (the physics shapes it into friction — light is a gentle
 * scrub, full is hard and wears the bar). `xNorm`/`yNorm` are 0..1
 * across the pad rect (top-left origin); positions outside saturate.
 */
export function resolvePadPosition(
  xNorm: number,
  yNorm: number,
): { steer: number; brake: number } {
  const steer = steerCurve(clamp(xNorm * 2 - 1, -1, 1));
  const brake = clamp(
    (clamp(yNorm, 0, 1) - BRAKE_DEAD_ZONE) / (1 - BRAKE_DEAD_ZONE),
    0,
    1,
  );
  return { steer, brake };
}

/**
 * Advance a digital (key/button) steer by `dt` seconds toward the held
 * direction: ramps to full lock over STEER_RAMP_SECONDS instead of
 * snapping, and returns toward center (released, or reversing past
 * center) at the faster STEER_RETURN_SECONDS rate. Both sides held
 * cancel to center.
 */
export function rampDigitalSteer(
  current: number,
  left: boolean,
  right: boolean,
  dt: number,
): number {
  const target = (right ? 1 : 0) - (left ? 1 : 0);
  const returning = current !== 0 && target * current <= 0;
  const goal = returning ? 0 : target;
  const rate = returning ? 1 / STEER_RETURN_SECONDS : 1 / STEER_RAMP_SECONDS;
  const step = rate * dt;
  return clamp(current + clamp(goal - current, -step, step), -1, 1);
}

/**
 * Merge held sources into `out` without allocating. `digitalSteer` is
 * the ramped key/button steer (rampDigitalSteer); the analog pad's
 * continuous steer adds onto it and the sum clamps. Brake takes the
 * strongest source; a digital brake is a full brake.
 */
export function resolveSoapInput(
  digitalSteer: number,
  throttle: boolean,
  brake: boolean,
  analogSteer: number,
  analogBrake: number,
  out: SoapInput,
): SoapInput {
  out.steer = clamp(
    clamp(digitalSteer, -1, 1) + clamp(analogSteer, -1, 1),
    -1,
    1,
  );
  out.throttle = throttle ? 1 : 0;
  out.brake = Math.max(brake ? 1 : 0, clamp(analogBrake, 0, 1));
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
  /** Ramped key/button steer, advanced once per update(). */
  private digitalSteer = 0;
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
    this.digitalSteer = 0;
    this.boostQueued = false;
  }

  /**
   * Resolve this fixed step's input. Called exactly once per fixed step
   * (RaceSim.step), so the digital steer ramp advances by one step.
   */
  update(): SoapInput {
    const has = (code: string) => this.pressed.has(code);
    this.digitalSteer = rampDigitalSteer(
      this.digitalSteer,
      has("KeyA") || has("ArrowLeft") || this.touch.steerLeft,
      has("KeyD") || has("ArrowRight") || this.touch.steerRight,
      PHYSICS_STEP_SECONDS,
    );
    return resolveSoapInput(
      this.digitalSteer,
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
