import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { TrackManifest, Vec3Tuple } from "@soap/track-schema";

/** Gate slab half-thickness in meters; generous vs. ~7 cm of travel per step. */
const GATE_HALF_DEPTH = 0.2;

const DEG = Math.PI / 180;

/** Manifest rotations are Euler degrees applied yaw(Y), pitch(X), roll(Z). */
export function manifestRotationToQuaternion(
  rotation: Vec3Tuple,
  out: Quaternion,
): Quaternion {
  return Quaternion.RotationYawPitchRollToRef(
    rotation[1] * DEG,
    rotation[0] * DEG,
    rotation[2] * DEG,
    out,
  );
}

interface Gate {
  center: Vector3;
  inverseRotation: Quaternion;
  halfWidth: number;
  halfHeight: number;
}

export interface RespawnTarget {
  position: Vector3;
  rotation: Quaternion;
}

/**
 * Ordered-checkpoint progress and timing, advanced from the fixed physics
 * step so results are frame-rate independent. Only the next checkpoint in
 * sequence can register; skipped gates do not count.
 */
export class RaceState {
  private readonly gates: Gate[];
  private readonly respawnByCheckpointId = new Map<string, RespawnTarget>();
  private readonly startTarget: RespawnTarget;
  private readonly local = new Vector3();
  private nextIndex = 0;
  elapsedSeconds = 0;
  running = false;
  finished = false;
  finishSeconds: number | null = null;
  /** Below this height the soap is considered fallen off the track. */
  readonly failHeight: number;

  constructor(readonly manifest: TrackManifest) {
    this.gates = manifest.checkpoints.map((checkpoint) => ({
      center: Vector3.FromArray(checkpoint.position),
      inverseRotation: manifestRotationToQuaternion(
        checkpoint.rotation,
        new Quaternion(),
      ).conjugateInPlace(),
      halfWidth: checkpoint.width / 2,
      halfHeight: checkpoint.height / 2,
    }));
    for (const respawn of manifest.respawnPoints) {
      this.respawnByCheckpointId.set(respawn.checkpointId, {
        position: Vector3.FromArray(respawn.position),
        rotation: manifestRotationToQuaternion(
          respawn.rotation,
          new Quaternion(),
        ),
      });
    }
    const start = manifest.startGrid[0]!;
    this.startTarget = {
      position: Vector3.FromArray(start.position),
      rotation: manifestRotationToQuaternion(start.rotation, new Quaternion()),
    };
    const trackLow = Math.min(
      start.position[1],
      ...manifest.route.centerline.map((point) => point[1]),
    );
    this.failHeight = trackLow - 2;
  }

  get passedCount(): number {
    return this.nextIndex;
  }

  get totalCount(): number {
    return this.gates.length;
  }

  /** Call once per fixed physics step. */
  update(soapPosition: Vector3, throttleHeld: boolean, dt: number): void {
    if (this.finished) {
      return;
    }
    if (!this.running && throttleHeld) {
      this.running = true;
    }
    if (this.running) {
      this.elapsedSeconds += dt;
    }
    const gate = this.gates[this.nextIndex];
    if (gate === undefined) {
      return;
    }
    this.local.copyFrom(soapPosition).subtractInPlace(gate.center);
    this.local.rotateByQuaternionToRef(gate.inverseRotation, this.local);
    if (
      Math.abs(this.local.x) <= gate.halfWidth &&
      Math.abs(this.local.y) <= gate.halfHeight &&
      Math.abs(this.local.z) <= GATE_HALF_DEPTH
    ) {
      this.nextIndex += 1;
      if (this.nextIndex >= this.gates.length) {
        this.finished = true;
        this.finishSeconds = this.elapsedSeconds;
      }
    }
  }

  /** Where R / falling out returns the soap: last passed checkpoint, else the start. */
  respawnTarget(): RespawnTarget {
    const lastPassed = this.manifest.checkpoints[this.nextIndex - 1];
    if (lastPassed !== undefined) {
      const target = this.respawnByCheckpointId.get(lastPassed.id);
      if (target !== undefined) {
        return target;
      }
    }
    return this.startTarget;
  }

  restart(): void {
    this.nextIndex = 0;
    this.elapsedSeconds = 0;
    this.running = false;
    this.finished = false;
    this.finishSeconds = null;
  }
}
