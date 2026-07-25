import { describe, expect, it } from "vitest";
import { DEFAULT_SOAP_CONTROLLER_CONFIG } from "./config";
import {
  SoapController,
  createSoapBodyState,
  createSoapForces,
} from "./controller";
import { COAST, SoapSim } from "./testing/soapSim";

const DT = 1 / 60;
const cfg = DEFAULT_SOAP_CONTROLLER_CONFIG;

const FULL_THROTTLE = { steer: 0, throttle: 1, brake: 0 };

describe("propulsion and speed cap", () => {
  it("accelerates from rest and settles below the configured cap", () => {
    const sim = new SoapSim(cfg);
    sim.run(FULL_THROTTLE, 1, DT);
    const speedAfter1s = sim.horizontalSpeed();
    expect(speedAfter1s).toBeGreaterThan(1);

    sim.run(FULL_THROTTLE, 14, DT);
    const terminal = sim.horizontalSpeed();
    expect(terminal).toBeGreaterThan(speedAfter1s);
    expect(terminal).toBeLessThanOrEqual(cfg.maxForwardSpeed * 1.01);
    expect(terminal).toBeGreaterThan(cfg.maxForwardSpeed * 0.6);
  });

  it("coasts down under drag when throttle is released", () => {
    const sim = new SoapSim(cfg);
    sim.run(FULL_THROTTLE, 5, DT);
    const cruising = sim.horizontalSpeed();
    sim.run(COAST, 3, DT);
    expect(sim.horizontalSpeed()).toBeLessThan(cruising);
  });
});

describe("steering produces torque, never velocity rotation", () => {
  it("a single steer step changes yaw rate but not the velocity vector's direction", () => {
    const sim = new SoapSim(cfg);
    sim.velocity.z = 3; // moving straight ahead, facing +Z
    sim.step({ steer: 1, throttle: 0, brake: 0 }, DT);
    expect(sim.yawRate).not.toBe(0);
    // Velocity aligned with heading has no lateral component, so only drag
    // acted on it: direction must be unchanged.
    expect(sim.velocity.x).toBe(0);
    expect(sim.velocity.z).toBeGreaterThan(0);
  });

  it("with grip and drag disabled, steering never changes speed", () => {
    const frictionless = { ...cfg, baseLateralGrip: 0, forwardDrag: 0 };
    const sim = new SoapSim(frictionless);
    sim.velocity.z = 3;
    sim.run({ steer: 1, throttle: 0, brake: 0 }, 2, DT);
    expect(sim.yaw).not.toBeCloseTo(0, 2);
    expect(sim.horizontalSpeed()).toBeCloseTo(3, 6);
    // Without grip the velocity vector itself never rotated.
    expect(sim.velocity.x).toBeCloseTo(0, 10);
  });

  it("steering authority is lower at high speed", () => {
    const controller = new SoapController(cfg);
    const state = createSoapBodyState();
    const out = createSoapForces();
    const input = { steer: 1, throttle: 0, brake: 0 };

    controller.step(state, input, out);
    const torqueAtRest = Math.abs(out.torque.y);

    state.linearVelocity.z = 4;
    controller.step(state, input, out);
    const torqueAtSpeed = Math.abs(out.torque.y);

    expect(torqueAtSpeed).toBeGreaterThan(0);
    expect(torqueAtSpeed).toBeLessThan(torqueAtRest * 0.6);
  });

  it("steering right turns the nose right (regression: sign was inverted)", () => {
    // Right-handed Y-up world: facing +Z, the soap's right side is -X, and
    // a right turn is a negative (clockwise-from-above) yaw.
    const right = new SoapSim(cfg);
    right.velocity.z = 3;
    right.run({ steer: 1, throttle: 0, brake: 0 }, 0.5, DT);
    expect(right.yaw).toBeLessThan(0);
    expect(right.state.forward.x).toBeLessThan(0);
    expect(right.velocity.x).toBeLessThan(0);

    const left = new SoapSim(cfg);
    left.velocity.z = 3;
    left.run({ steer: -1, throttle: 0, brake: 0 }, 0.5, DT);
    expect(left.yaw).toBeGreaterThan(0);
    expect(left.state.forward.x).toBeGreaterThan(0);
    expect(left.velocity.x).toBeGreaterThan(0);
  });
});

describe("drift", () => {
  it("momentum persists through a turn, producing a visible drift angle", () => {
    const sim = new SoapSim(cfg);
    sim.velocity.z = 3;
    sim.run({ steer: 1, throttle: 0, brake: 0 }, 0.5, DT);
    expect(sim.driftAngle()).toBeGreaterThan((10 * Math.PI) / 180);
  });

  it("lateral grip realigns velocity with heading after the turn", () => {
    const sim = new SoapSim(cfg);
    sim.velocity.z = 3;
    sim.run({ steer: 1, throttle: 0, brake: 0 }, 0.5, DT);
    sim.run(COAST, 3, DT);
    expect(sim.driftAngle()).toBeLessThan((5 * Math.PI) / 180);
  });

  it("brake/grip recovers from drift faster than coasting", () => {
    const makeDrifting = () => {
      const sim = new SoapSim(cfg);
      sim.velocity.z = 3;
      sim.run({ steer: 1, throttle: 0, brake: 0 }, 0.5, DT);
      return sim;
    };
    const coasting = makeDrifting();
    const braking = makeDrifting();
    coasting.run(COAST, 0.5, DT);
    braking.run({ steer: 0, throttle: 0, brake: 1 }, 0.5, DT);
    expect(braking.driftAngle()).toBeLessThan(coasting.driftAngle());
  });
});

describe("reverse", () => {
  const BRAKE_ONLY = { steer: 0, throttle: 0, brake: 1 };

  it("held brake from rest backs out and settles within the reverse cap", () => {
    const sim = new SoapSim(cfg);
    sim.run(BRAKE_ONLY, 4, DT);
    // Facing +Z, reversing is negative z motion.
    expect(sim.velocity.z).toBeLessThan(-0.1);
    expect(sim.horizontalSpeed()).toBeLessThanOrEqual(
      cfg.maxReverseSpeed * 1.01,
    );
  });

  it("adds no reverse propulsion above the engage speed or beyond the cap", () => {
    // With drags zeroed and velocity aligned with heading, any force the
    // controller outputs under brake can only be reverse propulsion.
    const inert = { ...cfg, forwardDrag: 0, brakeDrag: 0 };
    const controller = new SoapController(inert);
    const state = createSoapBodyState();
    const out = createSoapForces();

    state.linearVelocity.z = inert.reverseEngageSpeed + 0.01;
    controller.step(state, BRAKE_ONLY, out);
    expect(out.force.z).toBe(0);

    state.linearVelocity.z = -inert.maxReverseSpeed;
    controller.step(state, BRAKE_ONLY, out);
    expect(out.force.z).toBe(0);

    state.linearVelocity.z = 0;
    controller.step(state, BRAKE_ONLY, out);
    expect(out.force.z).toBeLessThan(0);
  });

  it("no brake means no reverse at standstill", () => {
    const controller = new SoapController(cfg);
    const state = createSoapBodyState();
    const out = createSoapForces();
    controller.step(state, COAST, out);
    expect(out.force.z).toBe(0);
  });
});

describe("upright stabilization", () => {
  it("recovers gradually from a moderate roll", () => {
    const sim = new SoapSim(cfg);
    sim.roll = (30 * Math.PI) / 180;
    let maxRoll = Math.abs(sim.roll);
    for (let t = 0; t < 3; t += DT) {
      sim.step(COAST, DT);
      maxRoll = Math.max(maxRoll, Math.abs(sim.roll));
    }
    expect(Math.abs(sim.roll)).toBeLessThan((5 * Math.PI) / 180);
    // Gradual: recovery must not overshoot into a wilder tilt than it started with.
    expect(maxRoll).toBeLessThanOrEqual((33 * Math.PI) / 180);
  });

  it("does not snap upright from beyond the recovery angle", () => {
    const sim = new SoapSim(cfg);
    sim.roll = (85 * Math.PI) / 180;
    sim.run(COAST, 1, DT);
    expect(Math.abs(sim.roll)).toBeGreaterThan((70 * Math.PI) / 180);
  });
});

describe("determinism", () => {
  it("identical runs produce bit-identical trajectories", () => {
    const run = () => {
      const sim = new SoapSim(cfg);
      sim.run(FULL_THROTTLE, 1, DT);
      sim.run({ steer: -0.7, throttle: 0.8, brake: 0 }, 1, DT);
      sim.run({ steer: 0.3, throttle: 0, brake: 1 }, 1, DT);
      return [sim.position.x, sim.position.z, sim.yaw, sim.horizontalSpeed()];
    };
    expect(run()).toEqual(run());
  });
});

describe("degenerate orientations", () => {
  it("produces no propulsion or steering when the soap points straight up", () => {
    const controller = new SoapController(cfg);
    const state = createSoapBodyState();
    const out = createSoapForces();
    state.forward.x = 0;
    state.forward.y = 1;
    state.forward.z = 0;
    state.up.x = 0;
    state.up.y = 0;
    state.up.z = -1;
    controller.step(state, { steer: 1, throttle: 1, brake: 0 }, out);
    expect(out.force.x).toBe(0);
    expect(out.force.z).toBe(0);
    expect(out.torque.y).toBe(0);
    expect(Number.isFinite(out.torque.x)).toBe(true);
  });
});
