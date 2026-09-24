import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { PhysicsRaycastResult } from "@babylonjs/core/Physics/physicsRaycastResult";
import type { IRaycastQuery } from "@babylonjs/core/Physics/physicsRaycastResult";
import type { PhysicsBody } from "@babylonjs/core/Physics/v2/physicsBody";
import type { HavokPlugin } from "@babylonjs/core/Physics/v2/Plugins/havokPlugin";
import type { SurfaceModifier } from "@soap/physics";
import { NEUTRAL_SURFACE_MODIFIER } from "@soap/physics";
import type { TrackSurface } from "@soap/track-schema";
import { TRACK_FILTER_GROUP } from "../collisionGroups";

/**
 * Ray length below the soap center. Long enough to reach the ground through
 * any resting tilt (half diagonal ≈ 0.047 m), short enough that airborne
 * hops read as "no surface".
 */
const RAY_LENGTH = 0.1;

const RAY_QUERY: IRaycastQuery = {
  membership: 0xffffffff,
  collideWith: TRACK_FILTER_GROUP,
};

/**
 * Resolves which declared surface the soap is over, with one downward
 * physics raycast per fixed step. update() is allocation-free; the result
 * lives in `modifier`, which callers pass straight to the controller.
 */
export class SurfaceTracker {
  readonly modifier: SurfaceModifier = { ...NEUTRAL_SURFACE_MODIFIER };
  private current: TrackSurface | null = null;
  private readonly result = new PhysicsRaycastResult();
  private readonly from = new Vector3();
  private readonly to = new Vector3();

  constructor(
    private readonly plugin: HavokPlugin,
    private readonly bodies: ReadonlyMap<PhysicsBody, TrackSurface>,
  ) {}

  update(soapPosition: Vector3): void {
    this.from.copyFrom(soapPosition);
    this.to.copyFrom(soapPosition);
    this.to.y -= RAY_LENGTH;
    this.plugin.raycast(this.from, this.to, this.result, RAY_QUERY);
    const surface = this.result.hasHit
      ? (this.bodies.get(this.result.body as PhysicsBody) ?? null)
      : null;
    if (surface !== this.current) {
      this.current = surface;
      this.modifier.lateralGripMultiplier = surface?.lateralGripMultiplier ?? 1;
      this.modifier.forwardDragMultiplier = surface?.forwardDragMultiplier ?? 1;
      this.modifier.steeringMultiplier = surface?.steeringMultiplier ?? 1;
      this.modifier.boostMultiplier = surface?.boostMultiplier ?? 1;
    }
  }

  /** True when the last ray found track geometry under the soap. */
  get grounded(): boolean {
    return this.result.hasHit;
  }

  /** The id of the surface under the soap, or null (none declared / airborne). */
  surfaceId(): string | null {
    return this.current?.id ?? null;
  }
}
