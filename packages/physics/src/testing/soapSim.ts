import type { SoapControllerConfig } from "../config";
import {
  SoapController,
  createSoapBodyState,
  createSoapForces,
} from "../controller";
import type { SoapInput, SoapStepper } from "../controller";
import { NEUTRAL_SURFACE_MODIFIER, type SurfaceModifier } from "../surface";
import { vec3 } from "../vec3";

/**
 * Deterministic semi-implicit Euler integrator used only by regression
 * tests. It integrates the controller's force/torque outputs for a planar
 * (yaw) rigid body plus an independent roll axis for upright tests. It is
 * intentionally simpler than Havok; tests assert behavioral relationships
 * with tolerances, not engine-exact trajectories.
 */
export class SoapSim {
  readonly position = vec3();
  readonly velocity = vec3();
  yaw = 0;
  yawRate = 0;
  roll = 0;
  rollRate = 0;

  readonly state = createSoapBodyState();
  readonly forces = createSoapForces();
  readonly controller: SoapStepper;
  /** Yaw inertia of the soap box, kg·m^2. */
  readonly yawInertia: number;
  readonly rollInertia: number;

  constructor(
    /** Source of body mass for integration; also configures the default controller. */
    readonly config: SoapControllerConfig,
    soapSize = { width: 0.05, height: 0.025, depth: 0.08 },
    controller?: SoapStepper,
  ) {
    this.controller = controller ?? new SoapController(config);
    const { width, height, depth } = soapSize;
    this.yawInertia = (config.mass * (width * width + depth * depth)) / 12;
    this.rollInertia = (config.mass * (width * width + height * height)) / 12;
  }

  step(
    input: SoapInput,
    dt: number,
    surface: Readonly<SurfaceModifier> = NEUTRAL_SURFACE_MODIFIER,
  ): void {
    // Body axes from yaw and roll (right-handed, Y-up, forward +Z at yaw 0,
    // matching the game scene's glTF convention).
    this.state.forward.x = Math.sin(this.yaw);
    this.state.forward.y = 0;
    this.state.forward.z = Math.cos(this.yaw);
    this.state.up.x = -Math.sin(this.roll);
    this.state.up.y = Math.cos(this.roll);
    this.state.up.z = 0;
    this.state.linearVelocity.x = this.velocity.x;
    this.state.linearVelocity.y = 0;
    this.state.linearVelocity.z = this.velocity.z;
    this.state.angularVelocity.x = 0;
    this.state.angularVelocity.y = this.yawRate;
    this.state.angularVelocity.z = this.rollRate;

    this.controller.step(this.state, input, this.forces, surface);

    this.velocity.x += (this.forces.force.x / this.config.mass) * dt;
    this.velocity.z += (this.forces.force.z / this.config.mass) * dt;
    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;
    this.yawRate += (this.forces.torque.y / this.yawInertia) * dt;
    this.yaw += this.yawRate * dt;
    this.rollRate += (this.forces.torque.z / this.rollInertia) * dt;
    this.roll += this.rollRate * dt;
  }

  run(
    input: SoapInput,
    seconds: number,
    dt: number,
    surface: Readonly<SurfaceModifier> = NEUTRAL_SURFACE_MODIFIER,
  ): void {
    const steps = Math.round(seconds / dt);
    for (let i = 0; i < steps; i++) {
      this.step(input, dt, surface);
    }
  }

  horizontalSpeed(): number {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }

  /** Angle in radians between heading and velocity; the drift angle. */
  driftAngle(): number {
    const speed = this.horizontalSpeed();
    if (speed < 1e-6) {
      return 0;
    }
    const dot =
      (this.velocity.x * Math.sin(this.yaw) +
        this.velocity.z * Math.cos(this.yaw)) /
      speed;
    return Math.acos(Math.min(1, Math.max(-1, dot)));
  }
}

export const COAST: SoapInput = { steer: 0, throttle: 0, brake: 0 };
