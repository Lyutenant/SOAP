import { describe, expect, it } from "vitest";
import {
  ConsumableSoapController,
  DEFAULT_CONSUMABLE_SOAP_CONFIG,
} from "./consumable";
import { NEUTRAL_SURFACE_MODIFIER, type SurfaceModifier } from "./surface";
import { COAST, SoapSim } from "./testing/soapSim";

const DT = 1 / 60;
const cfg = DEFAULT_CONSUMABLE_SOAP_CONFIG;

const LEFT_BRAKE = { steer: -1, throttle: 0, brake: 0 };

function makeSim(config = cfg) {
  return new SoapSim(new ConsumableSoapController(config), config.mass);
}

function modifier(overrides: Partial<SurfaceModifier>): SurfaceModifier {
  return { ...NEUTRAL_SURFACE_MODIFIER, ...overrides };
}

describe("neutral modifier", () => {
  it("produces trajectories bit-identical to omitting the modifier", () => {
    const run = (withModifier: boolean) => {
      const sim = makeSim();
      const surface = withModifier ? NEUTRAL_SURFACE_MODIFIER : undefined;
      sim.velocity.z = cfg.launchSpeed;
      sim.run(COAST, 2, DT, surface);
      sim.run({ steer: -0.7, throttle: 0, brake: 0 }, 1, DT, surface);
      sim.run({ steer: 0.3, throttle: 0, brake: 1 }, 1, DT, surface);
      return [sim.position.x, sim.position.z, sim.yaw, sim.horizontalSpeed()];
    };
    expect(run(true)).toEqual(run(false));
  });
});

describe("boost (acceleration pads)", () => {
  it("raises steady-state speed above the plain cruise speed", () => {
    const cruise = cfg.cruiseAccel / cfg.forwardDrag;
    const sim = makeSim();
    sim.run(COAST, 20, DT, modifier({ boostMultiplier: 1.5 }));
    expect(sim.horizontalSpeed()).toBeGreaterThan(cruise);
  });

  it("decays gracefully back to cruise after leaving the surface", () => {
    const cruise = cfg.cruiseAccel / cfg.forwardDrag;
    const sim = makeSim();
    sim.run(COAST, 20, DT, modifier({ boostMultiplier: 1.5 }));
    const boosted = sim.horizontalSpeed();
    sim.run(COAST, 10, DT);
    expect(sim.horizontalSpeed()).toBeLessThan(boosted);
    expect(sim.horizontalSpeed()).toBeLessThanOrEqual(cruise * 1.01);
  });

  it("a dead surface (zero boost) keeps every force finite", () => {
    const sim = makeSim();
    sim.velocity.z = cfg.launchSpeed;
    sim.run(COAST, 2, DT, modifier({ boostMultiplier: 0 }));
    expect(Number.isFinite(sim.position.z)).toBe(true);
    expect(Number.isFinite(sim.horizontalSpeed())).toBe(true);
  });
});

describe("lateral grip multiplier", () => {
  it("low grip drifts wider and realigns slower than neutral", () => {
    const drift = (surface?: SurfaceModifier) => {
      const sim = makeSim();
      sim.velocity.z = 3;
      sim.run(LEFT_BRAKE, 0.5, DT, surface);
      return sim;
    };
    const slippery = drift(modifier({ lateralGripMultiplier: 0.25 }));
    const neutral = drift();
    expect(slippery.driftAngle()).toBeGreaterThan(neutral.driftAngle());

    slippery.run(COAST, 1, DT, modifier({ lateralGripMultiplier: 0.25 }));
    neutral.run(COAST, 1, DT);
    expect(slippery.driftAngle()).toBeGreaterThan(neutral.driftAngle());
  });
});

describe("steering multiplier", () => {
  it("scales the brake-steer yaw response", () => {
    const turn = (surface?: SurfaceModifier) => {
      const sim = makeSim();
      sim.velocity.z = 3;
      sim.run(LEFT_BRAKE, 0.5, DT, surface);
      return Math.abs(sim.yaw);
    };
    expect(turn(modifier({ steeringMultiplier: 0.5 }))).toBeLessThan(turn());
  });
});

describe("forward drag multiplier", () => {
  it("higher drag lowers the emergent cruise speed", () => {
    const cruise = (surface?: SurfaceModifier) => {
      const sim = makeSim();
      sim.run(COAST, 15, DT, surface);
      return sim.horizontalSpeed();
    };
    expect(cruise(modifier({ forwardDragMultiplier: 2 }))).toBeLessThan(
      cruise(),
    );
  });
});
