import { racingInput } from "@soap/physics";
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

export class Driver {
  private keys = new Set<string>();
  private buttons = 0;
  private x = 0;
  private boostPress = false;
  private input = racingInput();

  private get boostHeld() {
    return (
      this.keys.has("ShiftLeft") ||
      this.keys.has("ShiftRight") ||
      !!(this.buttons & 4)
    );
  }

  key(code: string, down: boolean) {
    if (down) {
      if (code.startsWith("Shift") && !this.boostHeld) this.boostPress = true;
      this.keys.add(code);
    } else this.keys.delete(code);
  }

  pointer(buttons: number, position: number) {
    if (buttons & 4 && !this.boostHeld) this.boostPress = true;
    this.buttons = buttons;
    const normalized = clamp(position * 2 - 1, -1, 1);
    this.x =
      Math.sign(normalized) *
      clamp((Math.abs(normalized) - 0.041) * 1.91, 0, 1);
  }

  clear() {
    this.keys.clear();
    this.buttons = 0;
    this.x = 0;
    this.boostPress = false;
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

  read(cruise: boolean) {
    const k = this.keys;
    const left = k.has("ArrowLeft") || k.has("KeyA");
    const right = k.has("ArrowRight") || k.has("KeyD");
    const throttle = k.has("KeyW") || k.has("ArrowUp") || this.mouse || cruise;
    this.input.steer =
      left || right ? Number(right) - Number(left) : this.mouse ? this.x : 0;
    this.input.throttle = throttle ? 1 : 0;
    this.input.brake = k.has("ArrowDown") || k.has("KeyS");
    this.input.drift = k.has("Space") || !!(this.buttons & 2);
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
