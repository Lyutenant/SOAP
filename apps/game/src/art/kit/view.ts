import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import type { Engine } from "@babylonjs/core/Engines/engine";
import type { Material } from "@babylonjs/core/Materials/material";
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import {
  frame,
  PHYSICS_STEP_SECONDS,
  type Ride,
  type Soap,
  type Vector,
} from "@soap/physics";
import { clamp } from "@soap/shared";
import { bars } from "../../arcade/catalog";
import type { CameraView } from "../../arcade/profile";
import type { Race } from "../../arcade/race";
import type { Replay } from "../../arcade/replay";
import { barModel } from "../racer";
import { Bubbles } from "./bubbles";
import { BEADS } from "./foam";
import type { Plan } from "./plan";
import { buildScene, shade } from "./scene";
import { Things } from "./things";
import { EYE } from "./track";

/** Each view, in meters along the road from the bar and above the road. */
const CHASE = {
  /** How far behind the bar the camera sits, and how high. */
  reach: 9.5,
  eye: EYE,
  /** How far down the road it looks, and how high. */
  ahead: 7,
  aim: 1.4,
  /** Shares of the bar's offset that the camera and its aim follow. */
  eyeFollow: 0.53,
  aimFollow: 0.83,
  /** Share of the height of a jump that it rises with the bar. The hoops leave
   * little room above it. */
  rise: 0.42,
  /** Share of the road's bank that it leans into. */
  lean: 0.6,
  fov: 0.94,
  /** Furthest it looks away from the bar, in radians. In a dip the road ahead
   * is high above the bar, which would slip off the bottom of the screen. */
  sight: 0.37,
};
const SHOTS: Record<CameraView | "Rear", typeof CHASE> = {
  Chase: CHASE,
  // As high as fits under the hoops.
  Wide: { ...CHASE, reach: 12, eye: 6.3, rise: 0.18, fov: 0.98 },
  // Over the bar, which stays level with the road. It has no need to look at it.
  "Soap cam": {
    reach: 0.7,
    eye: 1.95,
    ahead: 9,
    aim: 0.9,
    eyeFollow: 1,
    aimFollow: 1,
    rise: 1,
    lean: 1,
    fov: 1.1,
    sight: Math.PI,
  },
  Rear: { ...CHASE, reach: -7.7, eye: 4.4, ahead: -3.7, aim: 1.6, fov: 0.99 },
};
/** On a phone held sideways. The screen is so low that the bar and the road
 * ahead need more room, and `sight` keeps the bar above the brake. Any higher,
 * and the camera would fly through the starting lights. */
const FAR = {
  ...CHASE,
  reach: 13,
  eye: 5.6,
  ahead: 30,
  aim: -2,
  eyeFollow: 0.42,
  rise: 0.3,
  fov: 1.1,
  sight: 0.3,
};
const SIDEWAYS: typeof SHOTS = {
  ...SHOTS,
  Chase: FAR,
  Wide: { ...FAR, reach: 14.5, eye: 5.7, fov: 1.2, sight: 0.33 },
};
/** On a screen that is taller than wide, such as a phone held upright. It shows
 * little beside the bar, so the camera looks far down the road, and `sight`
 * keeps the bar near the middle. */
const HIGH = {
  ...CHASE,
  reach: 14.5,
  eye: 5.6,
  ahead: 45,
  aim: 0,
  eyeFollow: 0.45,
  rise: 0.35,
  sight: 0.33,
};
const UPRIGHT: typeof SHOTS = {
  ...SHOTS,
  Chase: HIGH,
  Wide: { ...HIGH, reach: 17, eye: 5.7, eyeFollow: 0.4, rise: 0.18 },
  "Soap cam": { ...SHOTS["Soap cam"], ahead: 30 },
};
/** How far that screen shows to each side, as a share of the distance. Its lens
 * depends on the width, and not on the height like the others. */
const HALF_WIDE = 0.62;
/** The shot for a screen of this shape, which is its width over its height. */
export const shotOf = (
  view: CameraView | "Rear",
  phone: boolean,
  shape: number,
) => (shape < 1 ? UPRIGHT : phone ? SIDEWAYS : SHOTS)[view];
/** The finish camera swings from beside the bar to the front of it. Reduced
 * motion keeps the player's own view. */
const FINISH_FROM = 0.12;
const FINISH_FOV = 0.82;
/** How quickly the camera leans, per second. */
const LEAN_RATE = 6;
/** Share of the bar's direction that it follows. */
const HEADING = 0.45;
const HEADING_RATE = 7.5;
const FOLLOW_RATE = 8;
/** How far the bar tips in a full slide, in radians. */
const TIP = 0.32;
/** Speed of the water with reduced motion. */
const CALM_WATER = 0.2;
/** Speeds at which the streaks in the air start to show and stop growing. */
const STREAK_FROM = 28;
const STREAK_FULL = 52;
const STREAK_STRENGTH = 0.4;
/** A ghost closer than this would only cover the bar. */
const GHOST_GAP = 2.1;

/** Beads of foam for each rival. */
const RIVAL_BEADS = 170;

const vector = ([x, y, z]: Vector, out: Vector3) => out.set(x, y, z);

/** A bar of soap, turning on the road's surface. */
class Bar {
  distance = 0;
  offset = 0;
  yaw = 0;
  /** Height above the road. */
  height = 0;
  /** The road under it. */
  readonly here = frame();
  private readonly mesh;
  private readonly shade?;
  private readonly up = new Vector3();
  private readonly nose = new Vector3();
  private readonly side = new Vector3();
  private readonly tip = new Quaternion();
  // The last step's pose, for displays faster than the simulation.
  private lastDistance = 0;
  private lastOffset = 0;
  private lastYaw = 0;
  private lastRoll = 0;
  private lastHeight = 0;

  constructor(scene: Scene, material: Material, skin: number, solid: boolean) {
    const { livery } = bars[skin]!;
    this.mesh = barModel(livery).mesh(scene, material, "soap");
    this.mesh.scaling.set(0.84, 0.94, 1.237);
    this.mesh.rotationQuaternion = new Quaternion();
    if (!solid) return;
    this.shade = shade(scene);
    this.shade.rotationQuaternion = new Quaternion();
  }
  set visible(on: boolean) {
    this.mesh.isVisible = on;
    if (this.shade) this.shade.isVisible = on;
  }
  remember(ride: Ride, soap: Soap) {
    this.lastDistance = soap.distance;
    this.lastOffset = soap.offset;
    this.lastYaw = soap.yaw;
    this.lastRoll = ride.rolled(soap);
    this.lastHeight = soap.altitude;
  }
  /** `coast` is the time since the finish. The bar glides on for a moment, which
   * is only for show. */
  move(ride: Ride, soap: Soap, alpha: number, coast: number, calm: boolean) {
    const { here, up, nose, side, tip } = this;
    const slow = Math.exp(-coast * 1.64);
    this.distance =
      this.lastDistance +
      (soap.distance - this.lastDistance) * alpha +
      soap.speed * (1 - slow) * 0.471;
    this.offset =
      (this.lastOffset + (soap.offset - this.lastOffset) * alpha) *
      (0.61 + 0.39 * slow);
    // Either end can lead, so settle whichever is nearer the road ahead.
    const turned = this.lastYaw + (soap.yaw - this.lastYaw) * alpha;
    const straight = Math.PI * Math.round(turned / Math.PI);
    this.yaw = straight + (turned - straight) * slow;

    const { at, right, forward } = ride.path.sample(
      this.distance,
      here,
      this.offset,
    );
    vector(here.up, up);
    // The model faces backwards.
    const sin = Math.sin(this.yaw),
      cos = Math.cos(this.yaw);
    nose.set(
      -cos * forward[0] - sin * right[0],
      -cos * forward[1] - sin * right[1],
      -cos * forward[2] - sin * right[2],
    );
    Vector3.CrossToRef(up, nose, side);
    const pose = this.mesh.rotationQuaternion!;
    Quaternion.RotationQuaternionFromAxisToRef(side, up, nose, pose);
    const { altitude, flight } = soap;
    this.height = this.lastHeight + (altitude - this.lastHeight) * alpha;
    if (this.shade) {
      if (soap.gap) this.shade.isVisible = false;
      this.shade.rotationQuaternion!.copyFrom(pose);
      // High enough that the flat shadow clears a road that curves up. It stays
      // on the road while the bar jumps, but on a ramp it goes up too.
      const lift = 0.18 + (flight ? 0 : this.height);
      vector(at, this.shade.position).addInPlace(up.scaleToRef(lift, side));
    }
    // Off a ramp the bar points where it flies.
    const run = soap.distance - this.lastDistance;
    if (altitude && run > 0) {
      const climb = Math.atan2(altitude - this.lastHeight, run);
      Quaternion.RotationAxisToRef(vector(right, side), -climb, tip);
      tip.multiplyToRef(pose, pose);
    }
    // Tip away from the slide, about the bar's own long axis.
    const slide =
      Math.sin(soap.yaw - soap.travel) * Math.min(1, soap.speed / 25) * TIP;
    // Once round in the air, easing in and out. It ends with the landing.
    const last = this.lastRoll,
      share = ride.rolled(soap);
    const t = last + ((share < last ? 1 : share) - last) * alpha;
    const roll = calm ? 0 : t * t * (3 - 2 * t) * 2 * Math.PI;
    Quaternion.RotationYawPitchRollToRef(
      0,
      0,
      slide * slow + roll * soap.trickDirection,
      tip,
    );
    pose.multiplyInPlace(tip);
    vector(at, this.mesh.position).addInPlace(up.scaleToRef(0.564, side));
    vector(here.up, side).scaleInPlace(this.height);
    this.mesh.position.addInPlace(side);
  }
  dispose() {
    this.mesh.dispose();
    // The shadow has a material of its own.
    this.shade?.dispose(false, true);
  }
}

type Rig = ReturnType<ReturnType<typeof buildScene>["rig"]>;

/** Shows a race in a room. */
export class RoomView {
  readonly scene;
  rear = false;
  /** Whether it's shown on a phone. */
  phone = false;
  private readonly parts;
  private readonly bubbles;
  private readonly things;
  private readonly camera: FreeCamera;
  /** One for each racer. They stay in the room, as it does. */
  private readonly rigs: Rig[] = [];
  private race!: Race;
  private replay?: Replay | null;
  /** The player's comes first, as in the field. */
  private bars: Bar[] = [];
  private ghost?: Bar;
  private behind = frame();
  private ahead = frame();
  private right = new Vector3();
  private up = new Vector3();
  private forward = new Vector3();
  private side = new Vector3();
  private lean = new Vector3();
  private heading = 0;
  private following = 0;
  private flow = 0;
  private endTime = 0;

  /** Call `enter` before anything else. */
  constructor(
    private engine: Engine,
    plan: Plan,
    race: Race,
  ) {
    this.parts = buildScene(engine, plan, race);
    this.scene = this.parts.scene;
    const { solid, bubble, lightAt } = this.parts;
    this.bubbles = new Bubbles(this.scene, race, solid, bubble, lightAt);
    this.things = new Things(this.scene, plan, race, solid, lightAt);
    this.camera = new FreeCamera("chase", new Vector3(), this.scene);
    this.camera.minZ = 0.125;
    this.camera.maxZ = 480;
    this.camera.rotationQuaternion = new Quaternion();
    // Without this the camera would keep the room's up while it leans.
    this.camera.updateUpVectorFromRotation = true;
  }

  /** Shows a race on the circuit that the room was built for. Building it takes
   * a second, so a restart enters the same room again. */
  enter(race: Race, replay?: Replay | null) {
    const { scene, rig, ghost } = this.parts;
    this.race = race;
    this.replay = replay;
    for (const bar of this.bars) bar.dispose();
    this.ghost?.dispose();
    this.bars = race.field.map(({ skin }, i) => {
      const { material } = (this.rigs[i] ??= rig(i ? RIVAL_BEADS : BEADS));
      return new Bar(scene, material, skin, true);
    });
    const { skin = race.player.skin } = replay ?? {};
    this.ghost = replay
      ? new Bar(scene, ghost, bars[skin] ? skin : 0, false)
      : undefined;
    this.heading = this.following = this.endTime = 0;
    this.lean.set(0, 1, 0);
    for (const { foam } of this.rigs) foam.clear();
    this.things.reset();
    this.remember();
  }

  /** Call before each step. */
  remember() {
    for (const [i, bar] of this.bars.entries())
      bar.remember(this.race.loop, this.race.field[i]!.bar);
  }

  render(
    dt: number,
    time: number,
    view: CameraView = "Chase",
    calm = false,
    alpha = 1,
    count = 0,
    showReplay = true,
  ) {
    const { race, parts, ghost, replay } = this;
    const player = this.bars[0]!;
    const { loop } = race;
    const { bar, finish } = race.player;
    this.endTime = finish ? this.endTime + dt : 0;
    for (const [i, shown] of this.bars.entries()) {
      const racer = race.field[i]!,
        { light } = this.rigs[i]!;
      const coast = i ? 0 : this.endTime;
      // The other bars may be on any deck in sight, so they always show.
      const racing = !racer.finish;
      shown.visible = racing || !i;
      shown.move(loop, racer.bar, alpha, coast, calm);
      light(shown.distance, shown.offset);
    }
    if (ghost && replay) {
      const { bar: past } = replay;
      ghost.visible =
        showReplay &&
        !finish &&
        replay.read(Math.max(0, race.ticks - 1 + alpha), race) &&
        Math.hypot(past.distance - bar.distance, past.offset - bar.offset) >
          GHOST_GAP;
      ghost.move(loop, past, 1, 0, calm);
      parts.lightGhost(ghost.distance, ghost.offset);
    }
    for (const [i, lamp] of parts.signals.entries())
      lamp.isVisible = count ? i <= 3 - count : i === 3;

    this.flow += dt * (calm ? CALM_WATER : 1);
    parts.flow(this.flow);
    const rush = (bar.speed - STREAK_FROM) / (STREAK_FULL - STREAK_FROM);
    parts.streaks.mesh.isVisible = !calm && !finish && rush > 0;
    parts.streaks.material.setFloat(
      "strength",
      STREAK_STRENGTH * Math.min(1, rush),
    );

    parts.ribbons.update(race.marks, this.bars, alpha, this.endTime, dt);
    const ending = this.endTime > FINISH_FROM && !calm;
    const rear = this.rear && !count && !finish;
    this.follow(bar, player, dt, calm, ending ? null : rear ? "Rear" : view);
    const { position: eye } = this.camera;
    this.bubbles.update(race, time, calm, eye);
    const clock = Math.max(0, race.ticks - 1 + alpha) * PHYSICS_STEP_SECONDS;
    this.things.update(race, clock, dt, calm, eye);
    for (const [i, { here, yaw }] of this.bars.entries()) {
      const { bar, finish } = race.field[i]!;
      this.rigs[i]!.foam.update(bar, here, yaw, dt, calm, !finish, eye);
    }
    this.scene.render();
  }

  private follow(
    { travel }: Soap,
    { distance, offset, here, height }: Bar,
    dt: number,
    calm: boolean,
    /** None once the race is over. */
    view: CameraView | "Rear" | null,
  ) {
    const { camera, right, up, forward, side, lean } = this;
    const shape = this.engine.getAspectRatio(camera);
    const shot = shotOf(view ?? "Chase", this.phone, shape);
    const { path } = this.race.loop;
    // Follow where the bar is going. It turns underneath the camera.
    const turn = clamp(travel, -0.7, 0.7) * HEADING;
    this.heading += (turn - this.heading) * (1 - Math.exp(-HEADING_RATE * dt));
    this.following +=
      (offset - this.following) * (1 - Math.exp(-FOLLOW_RATE * dt));
    const swing = Math.sin(this.heading);

    // On top of the bar any lag would show.
    const from = view === "Soap cam" ? offset : this.following;
    let { reach, eye, ahead, aim, fov } = shot;
    const rise = view ? shot.rise * height : 0;
    let eyeOffset = from * shot.eyeFollow - swing * reach,
      aimOffset = from * shot.aimFollow + swing * ahead;
    if (!view) {
      const glide = 1 - Math.exp(-this.endTime * 1.88);
      const out = 7.7 - 2.28 * glide,
        angle = 0.42 - 0.38 * glide;
      reach = -Math.cos(angle) * out;
      eye = 2.74 + 0.7 * glide;
      // From the side with more room.
      eyeOffset = offset + (offset > 0 ? -1 : 1) * Math.sin(angle) * out;
      ahead = 0;
      aim = 1.2;
      aimOffset = offset;
      fov = FINISH_FOV;
    }
    camera.fov = shape < 1 ? 2 * Math.atan(HALF_WIDE / shape) : fov;
    const { at, up: above } = path.sample(
      distance - reach,
      this.behind,
      eyeOffset,
    );
    const high = eye + rise;
    camera.position.set(
      at[0] + above[0] * high,
      at[1] + above[1] * high,
      at[2] + above[2] * high,
    );
    const target = path.sample(distance + ahead, this.ahead, aimOffset);
    vector(target.at, forward);
    vector(target.up, up);
    up.scaleInPlace(aim + rise);
    forward.addInPlace(up).subtractInPlace(camera.position);
    forward.normalize();
    vector(here.up, side).scaleInPlace(height);
    side.addInPlace(vector(here.at, up)).subtractInPlace(camera.position);
    side.normalize();
    const cos = Vector3.Dot(forward, side);
    if (cos < Math.cos(shot.sight)) {
      side.scaleToRef(-cos, up);
      forward.addInPlace(up).normalize().scaleInPlace(Math.sin(shot.sight));
      forward.addInPlace(side.scaleInPlace(Math.cos(shot.sight)));
    }

    // Lean part of the way with the bank, or keep the horizon level.
    const share = calm ? 0 : shot.lean;
    vector(here.up, up);
    up.scaleInPlace(share);
    up.y += 1 - share;
    const blend = 1 - Math.exp(-LEAN_RATE * dt);
    Vector3.LerpToRef(lean, up.normalize(), blend, lean);
    Vector3.CrossToRef(lean, forward, right);
    right.normalize();
    Vector3.CrossToRef(forward, right, up);
    Quaternion.RotationQuaternionFromAxisToRef(
      right,
      up,
      forward,
      camera.rotationQuaternion!,
    );
  }

  dispose() {
    this.scene.dispose();
  }
}
