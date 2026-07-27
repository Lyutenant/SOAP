import { describe, expect, it } from "vitest";
import { DEFAULT_SOAP_CONTROLLER_CONFIG } from "./config";
import {
  ConsumableSoapController,
  DEFAULT_CONSUMABLE_SOAP_CONFIG,
  isStalledStep,
} from "./consumable";
import { createSoapBodyState, createSoapForces } from "./controller";
import { NEUTRAL_SURFACE_MODIFIER } from "./surface";
import { COAST, SoapSim } from "./testing/soapSim";

const DT = 1 / 60;
const cfg = DEFAULT_CONSUMABLE_SOAP_CONFIG;

const LEFT_BRAKE = { steer: -1, throttle: 0, brake: 0 };
const RIGHT_BRAKE = { steer: 1, throttle: 0, brake: 0 };
const BOTH_BRAKES = { steer: 0, throttle: 0, brake: 1 };

/** SoapSim integrating a Model B controller; body mass comes from the default config. */
function makeSim(config = cfg) {
  const controller = new ConsumableSoapController(config);
  return {
    controller,
    sim: new SoapSim(DEFAULT_SOAP_CONTROLLER_CONFIG, undefined, controller),
  };
}

const PAD = { ...NEUTRAL_SURFACE_MODIFIER, boostMultiplier: 1.5 };
const WET = { ...NEUTRAL_SURFACE_MODIFIER, lateralGripMultiplier: 0.3 };

describe("no self-propulsion", () => {
  it("full throttle from rest goes nowhere", () => {
    const { sim } = makeSim();
    sim.run({ steer: 0, throttle: 1, brake: 0 }, 2, DT);
    expect(sim.horizontalSpeed()).toBe(0);
    expect(sim.position.z).toBe(0);
  });

  it("momentum is preserved on a neutral surface (zero baseline drag)", () => {
    const { sim } = makeSim();
    sim.velocity.z = 3;
    sim.run({ steer: 0, throttle: 1, brake: 0 }, 2, DT);
    expect(sim.horizontalSpeed()).toBeCloseTo(3, 6);
  });
});

describe("acceleration pads (boost surfaces)", () => {
  it("a pad accelerates the soap from rest and caps its speed", () => {
    const { sim } = makeSim();
    sim.run(COAST, 1, DT, PAD);
    expect(sim.horizontalSpeed()).toBeGreaterThan(0.5);
    sim.run(COAST, 30, DT, PAD);
    expect(sim.horizontalSpeed()).toBeLessThanOrEqual(
      cfg.maxPadSpeed * PAD.boostMultiplier * 1.01,
    );
  });

  it("a neutral surface at rest imparts nothing", () => {
    const { sim } = makeSim();
    sim.run(COAST, 1, DT);
    expect(sim.horizontalSpeed()).toBe(0);
  });
});

describe("differential friction steering", () => {
  it("left brake yaws the nose left, right brake right, both slow the soap", () => {
    const left = makeSim().sim;
    left.velocity.z = 3;
    left.run(LEFT_BRAKE, 0.5, DT);
    expect(left.yaw).toBeGreaterThan(0);

    const right = makeSim().sim;
    right.velocity.z = 3;
    right.run(RIGHT_BRAKE, 0.5, DT);
    expect(right.yaw).toBeLessThan(0);

    const coast = makeSim().sim;
    coast.velocity.z = 3;
    coast.run(COAST, 0.5, DT);
    expect(left.horizontalSpeed()).toBeLessThan(coast.horizontalSpeed());
  });

  it("equal braking is straight braking: no yaw, more slowdown than coasting", () => {
    const braking = makeSim().sim;
    braking.velocity.z = 3;
    braking.run(BOTH_BRAKES, 1, DT);
    expect(braking.yaw).toBeCloseTo(0, 10);

    const coasting = makeSim().sim;
    coasting.velocity.z = 3;
    coasting.run(COAST, 1, DT);
    expect(braking.horizontalSpeed()).toBeLessThan(coasting.horizontalSpeed());
  });

  it("friction steering has no authority at standstill", () => {
    const controller = new ConsumableSoapController(cfg);
    const state = createSoapBodyState();
    const out = createSoapForces();
    controller.step(state, LEFT_BRAKE, out);
    expect(out.torque.y).toBe(0);
  });
});

describe("wear", () => {
  it("only braking wears the bar; coasting and standing still wear nothing", () => {
    const rolling = makeSim();
    rolling.sim.velocity.z = 3;
    rolling.sim.run(COAST, 1, DT);
    expect(rolling.controller.massFraction).toBe(1);

    const grinding = makeSim();
    grinding.sim.velocity.z = 3;
    grinding.sim.run(BOTH_BRAKES, 1, DT);
    expect(grinding.controller.massFraction).toBeLessThan(1);

    const parked = makeSim();
    parked.sim.run(BOTH_BRAKES, 1, DT);
    expect(parked.controller.massFraction).toBe(1);
  });

  it("with rolling wear configured, wet terrain wears slower than dry", () => {
    // Rolling wear defaults to 0 (neutral surfaces); the surface-scaled
    // wear path stays tunable for special terrain.
    const worn = { ...cfg, rollingWearRate: 0.01 };
    const dry = makeSim(worn);
    dry.sim.velocity.z = 3;
    dry.sim.run(COAST, 1, DT);
    expect(dry.controller.massFraction).toBeLessThan(1);

    const wet = makeSim(worn);
    wet.sim.velocity.z = 3;
    wet.sim.run(COAST, 1, DT, WET);

    expect(wet.controller.massFraction).toBeGreaterThan(
      dry.controller.massFraction,
    );
  });

  it("restore clamps at a fresh bar and resetMass sets the fraction", () => {
    const { controller, sim } = makeSim();
    sim.velocity.z = 3;
    sim.run(BOTH_BRAKES, 2, DT);
    const worn = controller.massFraction;
    expect(worn).toBeLessThan(1);

    controller.restore(0.01);
    expect(controller.massFraction).toBeCloseTo(worn + 0.01, 10);
    controller.restore(2);
    expect(controller.massFraction).toBe(1);

    controller.resetMass(0.5);
    expect(controller.massFraction).toBe(0.5);
    controller.resetMass();
    expect(controller.massFraction).toBe(1);
  });
});

describe("stall-death predicate", () => {
  it("counts only a genuine stop with no rescue in hand", () => {
    // Stopped, no charges: stalled.
    expect(isStalledStep(cfg, 0.05, 0, 0)).toBe(true);
    // Stopped but holding a boost charge: the player can burst out.
    expect(isStalledStep(cfg, 0.05, 0, 1)).toBe(false);
    // Rolling at speed: not stalled.
    expect(isStalledStep(cfg, 3, 0, 0)).toBe(false);
    // Falling (or bouncing) with low horizontal speed: not stalled —
    // the failHeight respawn owns falls.
    expect(isStalledStep(cfg, 0.05, -3, 0)).toBe(false);
    expect(isStalledStep(cfg, 0.05, 0.8, 0)).toBe(false);
    // Threshold edges: exactly at the configured speeds is not below.
    expect(isStalledStep(cfg, cfg.stallSpeed, 0, 0)).toBe(false);
    expect(isStalledStep(cfg, 0.05, cfg.stallVerticalSpeed, 0)).toBe(false);
  });
});

describe("determinism", () => {
  it("identical runs produce bit-identical trajectories and wear", () => {
    const run = () => {
      const { controller, sim } = makeSim();
      sim.velocity.z = cfg.launchSpeed;
      sim.run(COAST, 1, DT, PAD);
      sim.run(LEFT_BRAKE, 1, DT);
      sim.run(BOTH_BRAKES, 1, DT);
      return [
        sim.position.x,
        sim.position.z,
        sim.yaw,
        sim.horizontalSpeed(),
        controller.massFraction,
      ];
    };
    expect(run()).toEqual(run());
  });
});

describe("degenerate orientations", () => {
  it("no pad force or friction steering when the soap points straight up", () => {
    const controller = new ConsumableSoapController(cfg);
    const state = createSoapBodyState();
    const out = createSoapForces();
    state.forward.x = 0;
    state.forward.y = 1;
    state.forward.z = 0;
    state.up.x = 0;
    state.up.y = 0;
    state.up.z = -1;
    controller.step(state, LEFT_BRAKE, out, PAD);
    expect(out.force.x).toBe(0);
    expect(out.force.z).toBe(0);
    expect(out.torque.y).toBe(0);
    expect(Number.isFinite(out.torque.x)).toBe(true);
  });
});

describe("drift: body yaws, velocity lags (round 4)", () => {
  it("a one-sided brake opens a visible drift window within half a second", () => {
    const { sim } = makeSim();
    sim.velocity.z = cfg.launchSpeed;
    sim.run(LEFT_BRAKE, 0.5, DT);
    // The nose leads the velocity vector: drift, not an on-rails turn.
    expect(sim.driftAngle()).toBeGreaterThan((10 * Math.PI) / 180);
    expect(Math.abs(sim.yaw)).toBeGreaterThan(sim.driftAngle() / 2);
  });

  it("one-sided braking does not boost lateral grip; both-sided does", () => {
    // Pure lateral motion: heading +Z, velocity +X. The lateral damping
    // force is then the only x-force, so it can be read directly.
    const lateralForceX = (input: {
      steer: number;
      throttle: number;
      brake: number;
    }) => {
      const controller = new ConsumableSoapController(cfg);
      const state = createSoapBodyState();
      const out = createSoapForces();
      state.forward.z = 1;
      state.linearVelocity.x = 3;
      controller.step(state, input, out);
      return out.force.x;
    };
    const coast = lateralForceX(COAST);
    const oneSided = lateralForceX(LEFT_BRAKE);
    const bothSided = lateralForceX(BOTH_BRAKES);
    expect(coast).toBeLessThan(0);
    expect(oneSided).toBeCloseTo(coast, 12);
    expect(bothSided).toBeLessThan(coast * 1.5);
  });

  it("overholding a one-sided brake at pad speed spins the soap out (no drift clamp)", () => {
    // From launch speed the brake starves the drift near ~50°; from pad
    // speed it grows past control — speed is what makes overholding risky.
    const { sim } = makeSim();
    sim.velocity.z = cfg.maxPadSpeed;
    let maxDrift = 0;
    for (let t = 0; t < 2; t += DT) {
      sim.step(LEFT_BRAKE, DT);
      maxDrift = Math.max(maxDrift, sim.driftAngle());
    }
    expect(maxDrift).toBeGreaterThan((60 * Math.PI) / 180);
  });

  it("the both-sided brake recovers a drift faster than coasting or steering", () => {
    const drifted = () => {
      const { sim } = makeSim();
      sim.velocity.z = 3;
      sim.yaw = (30 * Math.PI) / 180;
      return sim;
    };
    const gripped = drifted();
    gripped.run(BOTH_BRAKES, 0.5, DT);
    const coasted = drifted();
    coasted.run(COAST, 0.5, DT);
    const steered = drifted();
    steered.run(LEFT_BRAKE, 0.5, DT);
    expect(gripped.driftAngle()).toBeLessThan(coasted.driftAngle());
    expect(coasted.driftAngle()).toBeLessThan(steered.driftAngle());
  });

  it("steering authority peaks at brakeSteerPeakSpeed and tapers above it", () => {
    const torqueAt = (forwardSpeed: number) => {
      const controller = new ConsumableSoapController(cfg);
      const state = createSoapBodyState();
      const out = createSoapForces();
      state.forward.z = 1;
      state.linearVelocity.z = forwardSpeed;
      controller.step(state, LEFT_BRAKE, out);
      return out.torque.y;
    };
    const atPeak = torqueAt(cfg.brakeSteerPeakSpeed);
    const fast = torqueAt(cfg.brakeSteerPeakSpeed * 2);
    expect(atPeak).toBeGreaterThan(0);
    expect(fast).toBeGreaterThan(0);
    expect(fast).toBeLessThan(atPeak);
  });
});

describe("default model regression", () => {
  it("the default controller's trajectory is untouched by Model B's existence", () => {
    // Pinned from the default model before Model B landed (plan 008).
    const sim = new SoapSim(DEFAULT_SOAP_CONTROLLER_CONFIG);
    sim.run({ steer: 0, throttle: 1, brake: 0 }, 1, DT);
    sim.run({ steer: -0.7, throttle: 0.8, brake: 0 }, 1, DT);
    sim.run({ steer: 0.3, throttle: 0, brake: 1 }, 1, DT);
    expect(sim.position.x).toBeCloseTo(1.1742911929757007, 12);
    expect(sim.position.z).toBeCloseTo(5.144948634368808, 12);
    expect(sim.yaw).toBeCloseTo(1.2247425250070019, 12);
    expect(sim.horizontalSpeed()).toBeCloseTo(0.17135742467816095, 12);
  });
});
