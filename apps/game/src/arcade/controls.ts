import { racingInput, type Soap } from "@soap/physics";
import { clamp } from "@soap/shared";

export const driveKeys = new Set([
  "KeyA",
  "KeyW",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Space",
  "ShiftLeft",
  "ShiftRight",
  "KeyQ",
]);

/** Braking while steering at least this much throws the bar. Keys always do. A
 * mouse that's only near the middle doesn't, and lets it straighten up. */
const THROW_STEER = 0.25;

export class Driver {
  private keys = new Set<string>();
  private buttons = 0;
  private x = 0;
  private boostPress = false;
  private input = racingInput();
  /** The brake was held at the start or in the air. It brakes again once it's
   * let go and pressed. */
  spent = false;
  /** Whether the player last used the mouse to drive, and not the keys. */
  byMouse = false;

  private get boostHeld() {
    return (
      this.keys.has("ShiftLeft") ||
      this.keys.has("ShiftRight") ||
      !!(this.buttons & 4)
    );
  }
  private get brakeHeld() {
    return (
      this.keys.has("Space") ||
      this.keys.has("KeyS") ||
      this.keys.has("ArrowDown") ||
      !!(this.buttons & 2)
    );
  }

  /** Whether the brake slows the bar down, or would if it were on the road. */
  get braking() {
    return this.brakeHeld && !this.spent;
  }

  key(code: string, down: boolean) {
    if (down) {
      if (code.startsWith("Shift") && !this.boostHeld) this.boostPress = true;
      // A held key repeats, and that says nothing new.
      if (!this.keys.has(code)) this.byMouse = false;
      this.keys.add(code);
    } else this.keys.delete(code);
    if (!this.brakeHeld) this.spent = false;
  }

  pointer(buttons: number, position: number) {
    if (buttons & 4 && !this.boostHeld) this.boostPress = true;
    this.buttons = buttons;
    if (buttons) this.byMouse = true;
    if (!this.brakeHeld) this.spent = false;
    const normalized = clamp(position * 2 - 1, -1, 1);
    this.x =
      Math.sign(normalized) *
      clamp((Math.abs(normalized) - 0.041) * 1.91, 0, 1);
  }

  clear() {
    this.keys.clear();
    this.buttons = 0;
    this.x = 0;
    this.boostPress = this.spent = false;
  }
  /** Call at the green light. Space also starts the race, and a player who
   * still holds it wants to go. */
  go() {
    this.spent = this.brakeHeld;
  }
  get rear() {
    return this.keys.has("KeyQ");
  }
  get mouse() {
    return !!(this.buttons & 1);
  }
  get position() {
    return this.x;
  }

  /** The controls for one step. The bar accelerates by itself. The brake stops
   * that, and throws the bar sideways while it steers. Without steering the bar
   * straightens up as it slows. In the air the brake starts a roll instead, and
   * then doesn't brake after the landing, where the roll earns a boost. */
  read({ gap, flight }: Pick<Soap, "gap" | "flight">) {
    const k = this.keys;
    const air = gap || flight > 0;
    const left = k.has("ArrowLeft") || k.has("KeyA");
    const right = k.has("ArrowRight") || k.has("KeyD");
    const held = this.brakeHeld;
    if (air && held) this.spent = true;
    const brake = this.braking;
    this.input.steer =
      left || right ? Number(right) - Number(left) : this.mouse ? this.x : 0;
    this.input.throttle = brake ? 0 : 1;
    this.input.drift = air
      ? held
      : brake && Math.abs(this.input.steer) >= THROW_STEER;
    // Send a pulse per press. If the next tap arrived in the same frame
    // as the release, first let the controller see the button lifted.
    if (this.input.boost) this.input.boost = false;
    else {
      this.input.boost = this.boostPress;
      this.boostPress = false;
    }
    return this.input;
  }
}
