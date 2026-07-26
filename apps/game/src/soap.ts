import { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { Axis } from "@babylonjs/core/Maths/math.axis";
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { PhysicsBody } from "@babylonjs/core/Physics/v2/physicsBody";
import { PhysicsMotionType } from "@babylonjs/core/Physics/v2/IPhysicsEnginePlugin";
import { PhysicsShapeConvexHull } from "@babylonjs/core/Physics/v2/physicsShape";
import type {
  SoapControllerConfig,
  SoapInput,
  SoapStepper,
  SurfaceModifier,
} from "@soap/physics";
import {
  NEUTRAL_SURFACE_MODIFIER,
  SoapController,
  createSoapBodyState,
  createSoapForces,
} from "@soap/physics";
import { SOAP_FILTER_GROUP } from "./collisionGroups";

/**
 * Vertex cloud of a box with chamfered edges: each corner is inset by the
 * chamfer and re-expanded along each axis (24 points). A sharp box corner
 * flat against a wall locks yaw — the contact's counter-torque exceeds any
 * steering torque — so the soap could never steer away from a wall. The
 * bottom face stays flat and at the same plane, so rest height and the
 * downward surface raycast are unaffected.
 */
function chamferedBoxPositions(
  size: { width: number; height: number; depth: number },
  chamfer: number,
): number[] {
  const ex = size.width / 2 - chamfer;
  const ey = size.height / 2 - chamfer;
  const ez = size.depth / 2 - chamfer;
  const positions: number[] = [];
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * ex;
        const cy = sy * ey;
        const cz = sz * ez;
        positions.push(cx + sx * chamfer, cy, cz);
        positions.push(cx, cy + sy * chamfer, cz);
        positions.push(cx, cy, cz + sz * chamfer);
      }
    }
  }
  return positions;
}

/**
 * Binds the engine-agnostic SoapController to a Havok rigid body.
 * `applyStep` must be called once per fixed physics step and is
 * allocation-free.
 */
export class SoapRig {
  readonly body: PhysicsBody;
  private readonly controller: SoapStepper;
  private readonly state = createSoapBodyState();
  private readonly forces = createSoapForces();
  private readonly tmp = new Vector3();
  private readonly tmpForce = new Vector3();
  private readonly tmpTorque = new Vector3();
  private pendingLaunchSpeed: number | null = null;

  constructor(
    private readonly scene: Scene,
    readonly mesh: Mesh,
    /**
     * Also sets the Havok body mass — when passing an alternate
     * controller, config.mass must equal that controller's own mass or
     * its force scaling diverges from the body it pushes.
     */
    config: SoapControllerConfig,
    size: { width: number; height: number; depth: number },
    /** Alternate handling model; defaults to the accepted SoapController. */
    controller?: SoapStepper,
    /**
     * Soap-shape contact friction. Model B passes 0: neutral surfaces
     * must not bleed speed, and all handling friction comes from the
     * controller anyway.
     */
    contactFriction = 0.05,
  ) {
    this.controller = controller ?? new SoapController(config);

    const chamfer = Math.min(size.width, size.height, size.depth) * 0.3;
    const hullSource = new Mesh("soap-hull-source", scene);
    hullSource.setVerticesData(
      VertexBuffer.PositionKind,
      chamferedBoxPositions(size, chamfer),
    );
    const shape = new PhysicsShapeConvexHull(hullSource, scene);
    // Havok copies the vertices at shape creation; the source mesh is done.
    hullSource.dispose();
    // Handling comes from the controller, not contact friction.
    shape.material = { friction: contactFriction, restitution: 0.1 };
    // Membership lets the surface raycast (started inside the soap) skip it.
    shape.filterMembershipMask = SOAP_FILTER_GROUP;
    this.body = new PhysicsBody(mesh, PhysicsMotionType.DYNAMIC, false, scene);
    this.body.shape = shape;
    this.body.setMassProperties({ mass: config.mass });
  }

  /** Read body state, run the controller, and apply its force and torque. */
  applyStep(
    input: SoapInput,
    surface: Readonly<SurfaceModifier> = NEUTRAL_SURFACE_MODIFIER,
  ): void {
    // A queued launch waits out teleport's prestep window: while
    // disablePreStep is false the next prestep pushes the mesh
    // transform into the body and can clobber a directly-set velocity
    // (seen as a dead launch under long first frames).
    if (this.pendingLaunchSpeed !== null && this.body.disablePreStep) {
      this.mesh.getDirectionToRef(Axis.Z, this.tmp);
      this.tmp.scaleInPlace(this.pendingLaunchSpeed);
      this.body.setLinearVelocity(this.tmp);
      this.pendingLaunchSpeed = null;
    }
    this.mesh.getDirectionToRef(Axis.Z, this.tmp);
    this.state.forward.x = this.tmp.x;
    this.state.forward.y = this.tmp.y;
    this.state.forward.z = this.tmp.z;

    this.mesh.getDirectionToRef(Axis.Y, this.tmp);
    this.state.up.x = this.tmp.x;
    this.state.up.y = this.tmp.y;
    this.state.up.z = this.tmp.z;

    this.body.getLinearVelocityToRef(this.tmp);
    this.state.linearVelocity.x = this.tmp.x;
    this.state.linearVelocity.y = this.tmp.y;
    this.state.linearVelocity.z = this.tmp.z;

    this.body.getAngularVelocityToRef(this.tmp);
    this.state.angularVelocity.x = this.tmp.x;
    this.state.angularVelocity.y = this.tmp.y;
    this.state.angularVelocity.z = this.tmp.z;

    this.controller.step(this.state, input, this.forces, surface);

    this.tmpForce.set(
      this.forces.force.x,
      this.forces.force.y,
      this.forces.force.z,
    );
    this.body.applyForce(this.tmpForce, this.mesh.absolutePosition);
    this.tmpTorque.set(
      this.forces.torque.x,
      this.forces.torque.y,
      this.forces.torque.z,
    );
    this.body.applyTorque(this.tmpTorque);
  }

  /** Teleport to a transform with zeroed velocities (spawn and respawn). */
  teleport(position: Vector3, rotation: Quaternion): void {
    this.tmp.setAll(0);
    this.body.setLinearVelocity(this.tmp);
    this.body.setAngularVelocity(this.tmp);
    this.body.disablePreStep = false;
    this.mesh.position.copyFrom(position);
    // PhysicsBody's constructor initializes rotationQuaternion, but do not
    // let the rotation silently depend on that side effect.
    if (this.mesh.rotationQuaternion) {
      this.mesh.rotationQuaternion.copyFrom(rotation);
    } else {
      this.mesh.rotationQuaternion = rotation.clone();
    }
    this.scene.onAfterPhysicsObservable.addOnce(() => {
      this.body.disablePreStep = true;
    });
  }

  horizontalSpeed(): number {
    this.body.getLinearVelocityToRef(this.tmp);
    return Math.hypot(this.tmp.x, this.tmp.z);
  }

  /**
   * Queue a velocity along the soap's facing (Model B start launch and
   * respawn — the model has no self-propulsion). Applied by the next
   * applyStep that runs outside teleport's prestep window.
   */
  queueLaunch(speed: number): void {
    this.pendingLaunchSpeed = speed;
  }

  /**
   * True while a queued launch has not been applied yet. Boost spends
   * must wait it out: the launch's setLinearVelocity would wipe an
   * impulse applied in the same window (and eat the charge).
   */
  get launchPending(): boolean {
    return this.pendingLaunchSpeed !== null;
  }

  /**
   * Instant speed change along the soap's facing (Model B boost-charge
   * burst). An impulse, not a velocity write, so mid-collision physics
   * stays sane.
   */
  boostImpulse(deltaV: number, bodyMass: number): void {
    this.mesh.getDirectionToRef(Axis.Z, this.tmp);
    this.tmp.scaleInPlace(deltaV * bodyMass);
    this.body.applyImpulse(this.tmp, this.mesh.absolutePosition);
  }
}
