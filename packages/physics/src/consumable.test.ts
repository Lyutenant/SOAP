import { describe, expect, it } from "vitest";
import { DEFAULT_SOAP_CONTROLLER_CONFIG } from "./config";
import {
  ConsumableSoapController,
  DEFAULT_CONSUMABLE_SOAP_CONFIG,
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

  it("momentum decays under baseline drag, throttle or not", () => {
    const { sim } = makeSim();
    sim.velocity.z = 3;
    sim.run({ steer: 0, throttle: 1, brake: 0 }, 2, DT);
    expect(sim.horizontalSpeed()).toBeLessThan(3);
    expect(sim.horizontalSpeed()).toBeGreaterThan(0);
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
  it("braking wears the bar faster than rolling; standing still wears nothing", () => {
    const rolling = makeSim();
    rolling.sim.velocity.z = 3;
    rolling.sim.run(COAST, 1, DT);
    const rollingWear = 1 - rolling.controller.massFraction;
    expect(rollingWear).toBeGreaterThan(0);

    const grinding = makeSim();
    grinding.sim.velocity.z = 3;
    grinding.sim.run(BOTH_BRAKES, 1, DT);
    expect(1 - grinding.controller.massFraction).toBeGreaterThan(rollingWear);

    const parked = makeSim();
    parked.sim.run(BOTH_BRAKES, 1, DT);
    expect(parked.controller.massFraction).toBe(1);
  });

  it("wet terrain wears slower than dry (lateral grip as the friction proxy)", () => {
    const dry = makeSim();
    dry.sim.velocity.z = 3;
    dry.sim.run(COAST, 1, DT);

    const wet = makeSim();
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
