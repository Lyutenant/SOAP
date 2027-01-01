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

/** What a finger can hold on the screen, and which way that steers. */
const ways = { left: -1, right: 1, brake: 0, boost: 0 };
export type Hold = keyof typeof ways;

export class Driver {
  private keys = new Set<string>();
  private buttons = 0;
  private x = 0;
  private boostPress = false;
  private input = racingInput();
  private fingers = new Map<number, { hold: Hold; way: number }>();
  /** What all the fingers do together. */
  private touch = { way: 0, brake: false, boost: false };
  /** The brake was held at the start or in the air. It brakes again once it's
   * let go and pressed. */
  spent = false;
  /** Whether the player last used the mouse to drive, and not the keys. */
  byMouse = false;

  private get boostHeld() {
    return (
      this.keys.has("ShiftLeft") ||
      this.keys.has("ShiftRight") ||
      !!(this.buttons & 4) ||
      this.touch.boost
    );
  }
  private get brakeHeld() {
    return (
      this.keys.has("Space") ||
      this.keys.has("KeyS") ||
      this.keys.has("ArrowDown") ||
      !!(this.buttons & 2) ||
      this.touch.brake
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

  /** A finger lands on something. */
  press(finger: number, hold: Hold) {
    if (hold === "boost" && !this.boostHeld) this.boostPress = true;
    // A side takes over from a finger that slid to the brake.
    if (ways[hold])
      for (const other of this.fingers.values())
        if (other.hold === "brake") other.way = 0;
    this.fingers.set(finger, { hold, way: ways[hold] });
    this.feel();
  }
  /** A finger slides to something else. From a side to the brake it goes on
   * steering, so that one thumb can throw the bar. Boost has to be tapped. */
  slide(finger: number, hold: Hold) {
    const held = this.fingers.get(finger);
    if (!held || held.hold === "boost" || hold === "boost") return;
    held.hold = hold;
    held.way = ways[hold] || held.way;
    this.feel();
  }
  lift(finger: number) {
    this.fingers.delete(finger);
    this.feel();
  }
  private feel() {
    const { touch } = this;
    touch.way = 0;
    touch.brake = touch.boost = false;
    for (const { hold, way } of this.fingers.values()) {
      touch.way += way;
      touch.brake ||= hold === "brake";
      touch.boost ||= hold === "boost";
    }
    if (!this.brakeHeld) this.spent = false;
  }

  clear() {
    this.keys.clear();
    this.buttons = 0;
    this.fingers.clear();
    this.feel();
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
  /** The way that the fingers steer: left is below zero. Both sides at once
   * are neither, as with the keys. */
  get way() {
    return this.touch.way;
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
    const left = k.has("ArrowLeft") || k.has("KeyA") || this.way < 0;
    const right = k.has("ArrowRight") || k.has("KeyD") || this.way > 0;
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
