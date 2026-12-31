import type { Material } from "@babylonjs/core/Materials/material";
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { frame, type Ride, type Vector } from "@soap/physics";
import {
  BALL,
  FIELD_SIZE,
  ROW,
  type Obstacle,
  type Race,
} from "../../arcade/race";
import { thingOf } from "../../arcade/rooms";
import { Sculpt } from "../sculpt";
import { CM, type Hanging, type Plan, type Row } from "./plan";
import { shade } from "./scene";
import { shadowMaterial } from "./shadow";
import { UNDER } from "./track";

/** What swings hangs this far above its own road, and the road that it hangs
 * from is at least so far up. */
const LOW = 0.12;
const HEADROOM = 9;
/** Nearer to the lens than this, a thing would fill the screen. */
const LENS = 1.3;
/** A thing that was hit jumps up and out of the way for a moment, rocks from
 * side to side and settles where it was. What hangs swings down the road
 * instead. */
const JUMP = 1.5;
const AWAY = 2;
const JUMP_TIME = 0.4;
const ROCK = 0.62;
const SETTLED = 3;
const SWING = 0.1;
/** Half the width of what rocks, which is also about half its height. */
const HALF = 1.4;

/** The part of a race that its room is built for. */
export type Place = Pick<Race, "track" | "loop" | "features">;

const vector = (v: Readonly<Vector>) => new Vector3(...v);
/** The turn that faces something this way. */
export const turned = (right: Vector3, up: Vector3) =>
  Quaternion.RotationQuaternionFromAxis(right, up, Vector3.Cross(right, up));

/** Adds the pads, the ramps and the spills to the road, which shares its light
 * with them. Returns the water that the pads pour. */
export function buildThings(
  road: Sculpt,
  plan: Plan,
  { loop, features, track: { room } }: Place,
) {
  const streams: Sculpt[] = [];
  for (const [i, feature] of features.entries()) {
    const { kind } = feature;
    if (kind === "ramp") plan.ramp!(road, loop, feature);
    if (kind !== "sticky" && kind !== "pad") continue;
    const { name } = thingOf(room, feature, features);
    if (kind === "sticky") {
      plan.spills[name]!(road, loop, feature, i);
      continue;
    }
    const stream = plan.pads[name]!(road, loop, feature);
    if (stream) streams.push(stream);
  }
  return streams;
}

/** How high the ceiling is, or the lowest road in between. */
function above({ path, width }: Ride, ceiling: number, [x, y, z]: Vector) {
  const f = frame();
  let lowest = ceiling;
  for (let d = 0; d < path.length; d += 0.5) {
    const { at, right, forward } = path.sample(d, f);
    const dx = x - at[0],
      dz = z - at[2];
    if (Math.abs(dx * forward[0] + dz * forward[2]) > 0.5) continue;
    const side = dx * right[0] + dz * right[2];
    if (Math.abs(side) > width / 2) continue;
    const height = at[1] + side * right[1] + UNDER;
    if (height > y + HEADROOM) lowest = Math.min(lowest, height);
  }
  return lowest;
}

/** A soft shadow round each spill. It follows the road closely, because a spill
 * is thin. */
function spillShadows(ride: Ride, features: readonly Obstacle[]) {
  const s = new Sculpt();
  const COLUMNS = 6,
    ROWS = 10;
  const f = frame();
  for (const { kind, at, home } of features) {
    if (kind !== "sticky") continue;
    const first = s.size;
    for (let row = 0; row <= ROWS; row++)
      for (let column = 0; column <= COLUMNS; column++) {
        const u = column / COLUMNS,
          v = row / ROWS;
        ride.path.sample(
          at - 0.3 + (2 * v - 1) * 4.4,
          f,
          home + (2 * u - 1) * 3.2,
        );
        const point = f.at.map((x, j) => x + f.up[j]! * 0.015) as Vector;
        s.vertex(point, f.up, 0x0d0b0a, 0.45, u, v);
        const here = first + row * (COLUMNS + 1) + column;
        if (row && column)
          s.join(here - COLUMNS - 2, here - COLUMNS - 1, here, here - 1);
      }
  }
  return s;
}

/** Something on the road that a bar can hit. */
interface Thing {
  readonly feature: Obstacle;
  readonly index: number;
  readonly mesh: Mesh;
  readonly under: Mesh;
  readonly at: Vector3;
  readonly right: Vector3;
  readonly up: Vector3;
  readonly pose: Quaternion;
  /** From the pivot of what swings to its underside, or 0. */
  readonly length: number;
  /** From the middle of what rolls to the road, or 0. */
  readonly radius: number;
  /** For a ball in a row, the side that it swings out to, or 0 if it's between
   * others. */
  readonly end?: number;
  /** The last lap on which each racer hit it. */
  readonly hits: Int16Array;
  /** Time since the last hit, and the side it was pushed to. */
  since: number;
  side: number;
}

/** The obstacles: what stands on the road, and what swings or rolls across it. */
export class Things {
  private readonly made: Thing[] = [];
  private readonly turn = new Quaternion();
  private readonly step = new Vector3();

  /** `solid` takes its light from the mesh, like the furniture. */
  constructor(
    scene: Scene,
    { moving, standing, light: { high } }: Plan,
    { track, features, loop }: Place,
    solid: Material,
    lightAt: (distance: number, offset: number, channel: number) => number,
  ) {
    const dark = shade(scene, 0.45);
    for (const [index, feature] of features.entries()) {
      if (feature.kind !== "block" && feature.kind !== "sweep") continue;
      const light = [0, 1, 2, 3].map((i) =>
        lightAt(feature.at, feature.home, i),
      );
      const place = (shape: Sculpt, name: string) => {
        const mesh = shape.mesh(scene, solid, name);
        const lit = new Float32Array(mesh.getTotalVertices() * 4);
        for (let i = 0; i < lit.length; i++) lit[i] = light[i % 4]!;
        mesh.setVerticesData("lit", lit, false, 4);
        mesh.rotationQuaternion = new Quaternion();
        return mesh;
      };
      const here = loop.path.sample(feature.at, frame(), feature.home);
      const at = vector(here.at),
        right = vector(here.right);
      const { name } = thingOf(track.room, feature, features);
      const s = new Sculpt();
      let up = vector(here.up),
        length = 0,
        radius = 0;
      /** Hangs it straight down, whichever way the road leans. */
      const hang = ({ draw, hook, drop }: Hanging) => {
        up = Vector3.Up();
        right.y = 0;
        right.normalize();
        const top = above(loop, high[1], here.at);
        length = top - drop - here.at[1] - LOW;
        draw(s, length);
        const holder = new Sculpt();
        hook(holder);
        const fixed = place(holder, "hook");
        fixed.position.set(at.x, top, at.z);
        fixed.rotationQuaternion = turned(right, up);
      };
      const stand = (draw: (s: Sculpt) => void) =>
        s.group([0, 0, 0], [0, 0, 0], () => draw(s), CM);
      // As the road leans, also under what hangs straight down.
      const lying = turned(right, up);
      const add = (shape: Sculpt, at: Vector3, end?: number) => {
        const under = dark.clone("shadow");
        under.rotationQuaternion = lying.clone();
        if (end !== undefined) under.scaling.setAll(BALL / 2);
        this.made.push({
          feature,
          index,
          mesh: place(shape, name),
          under,
          at,
          right,
          up,
          pose: turned(right, up),
          length,
          radius,
          end,
          hits: new Int16Array(FIELD_SIZE).fill(-1),
          since: SETTLED,
          side: 1,
        });
      };
      /** Hangs balls side by side from a frame astride the road. */
      const row = ({ frame: draw, ball, length: long }: Row) => {
        length = long;
        const stand = new Sculpt();
        draw(stand);
        const fixed = place(stand, "frame");
        fixed.position.copyFrom(at).subtractInPlace(right.scale(feature.home));
        fixed.rotationQuaternion = turned(right, up);
        const last = (ROW - 1) / 2;
        for (let i = -last; i <= last; i++) {
          const one = new Sculpt();
          ball(one);
          add(one, at.add(right.scale(i * BALL)), Math.trunc(i / last));
        }
      };
      const mover = moving[name];
      if (mover && "frame" in mover) {
        row(mover);
        continue;
      }
      if (!mover) stand(standing[name]!);
      else if ("radius" in mover) {
        stand(mover.draw);
        radius = mover.radius * CM;
      } else hang(mover);
      add(s, at);
    }
    // Only its copies are shown.
    dark.isVisible = false;
    const spills = spillShadows(loop, features);
    spills.mesh(scene, shadowMaterial(scene), "smears").freezeWorldMatrix();
  }

  /** Puts everything back for a new race. */
  reset() {
    for (const thing of this.made) {
      thing.hits.fill(-1);
      thing.since = SETTLED;
    }
  }

  /** `clock` is the time in the race, which moves what swings. */
  update(
    { field }: Race,
    clock: number,
    dt: number,
    calm: boolean,
    eye: Vector3,
  ) {
    const { turn, step } = this;
    for (const thing of this.made) {
      const { feature, index, mesh, under, at, right, up, pose, hits } = thing;
      const { length, radius } = thing;
      thing.since += dt;
      for (const [i, { bar, taken }] of field.entries()) {
        if (taken[index] === hits[i]) continue;
        hits[i] = taken[index]!;
        thing.side = bar.offset > feature.lane(clock) ? -1 : 1;
        thing.since = 0;
      }
      const t = Math.min(SETTLED, thing.since);
      const swing = calm ? 0 : Math.exp(-2.6 * t) * (1 - t / SETTLED);
      if (length) {
        const lane = this.away(thing, clock);
        const across = Math.asin(lane / length),
          along = -SWING * swing * Math.sin(3.4 * t);
        Quaternion.RotationYawPitchRollToRef(0, along, across, turn);
        mesh.position.copyFrom(at);
        mesh.position.y += LOW + length;
        this.lay(under, thing, lane);
        mesh.isVisible = this.reach(thing, mesh.position, across, eye) > LENS;
      } else {
        // What rolls turns as far as it moves, and doesn't rock.
        const lane = radius ? feature.lane(clock) - feature.home : 0;
        const tip = radius ? 0 : -thing.side * ROCK * swing * Math.sin(8 * t);
        const rolled = radius ? -lane / radius : tip;
        Quaternion.RotationYawPitchRollToRef(0, 0, rolled, turn);
        const rise = Math.min(1, t / JUMP_TIME),
          arc = 4 * rise * (1 - rise),
          aside = lane + thing.side * AWAY * arc;
        // It stands on its lower edge as it rocks.
        const high =
          (calm ? 0 : JUMP * arc) + radius + Math.abs(Math.sin(tip)) * HALF;
        up.scaleToRef(high, step);
        at.addToRef(step, mesh.position);
        mesh.position.addInPlace(right.scaleToRef(aside, step));
        this.lay(under, thing, aside);
        up.scaleToRef(radius ? 0 : HALF, step).addInPlace(mesh.position);
        mesh.isVisible = Vector3.Distance(step, eye) > LENS;
      }
      pose.multiplyToRef(turn, mesh.rotationQuaternion!);
    }
  }

  /** How far it is from its place. In a row, only the ball at one end is, and
   * the others hang still. */
  private away({ feature, end }: Thing, clock: number) {
    const lane = feature.lane(clock) - feature.home;
    return end === undefined ? lane : Math.max(0, 2 * lane * end) * end;
  }

  /** Puts the soft shadow on the road, high enough to clear a road that curves
   * up. */
  private lay({ position }: Mesh, { at, right, up }: Thing, lane: number) {
    right.scaleToRef(lane, position);
    position.addInPlace(at).addInPlace(up.scaleToRef(LOW, this.step));
  }

  /** How far a point is from what swings, all the way up to its pivot. */
  private reach(
    { right, length }: Thing,
    pivot: Vector3,
    across: number,
    eye: Vector3,
  ) {
    const { step } = this;
    right.scaleToRef(Math.sin(across), step);
    step.y -= Math.cos(across);
    const { x, y, z } = step;
    eye.subtractToRef(pivot, step);
    const down = step.x * x + step.y * y + step.z * z;
    const k = Math.min(length, Math.max(0, down));
    return Math.hypot(step.x - k * x, step.y - k * y, step.z - k * z);
  }
}
