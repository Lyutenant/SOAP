import { describe, expect, it } from "vitest";
import { DEFAULT_SOAP_CONTROLLER_CONFIG } from "./config";
import { NEUTRAL_SURFACE_MODIFIER, type SurfaceModifier } from "./surface";
import { COAST, SoapSim } from "./testing/soapSim";

const DT = 1 / 60;
const cfg = DEFAULT_SOAP_CONTROLLER_CONFIG;

const FULL_THROTTLE = { steer: 0, throttle: 1, brake: 0 };
const STEER_ONLY = { steer: 1, throttle: 0, brake: 0 };

function modifier(overrides: Partial<SurfaceModifier>): SurfaceModifier {
  return { ...NEUTRAL_SURFACE_MODIFIER, ...overrides };
}

describe("neutral modifier", () => {
  it("produces trajectories bit-identical to omitting the modifier", () => {
    const run = (withModifier: boolean) => {
      const sim = new SoapSim(cfg);
      const surface = withModifier ? NEUTRAL_SURFACE_MODIFIER : undefined;
      sim.run(FULL_THROTTLE, 2, DT, surface);
      sim.run({ steer: -0.7, throttle: 0.8, brake: 0 }, 1, DT, surface);
      sim.run({ steer: 0.3, throttle: 0, brake: 1 }, 1, DT, surface);
      return [sim.position.x, sim.position.z, sim.yaw, sim.horizontalSpeed()];
    };
    expect(run(true)).toEqual(run(false));
  });
});

describe("boost", () => {
  it("raises steady-state speed above the unboosted cap", () => {
    const sim = new SoapSim(cfg);
    sim.run(FULL_THROTTLE, 15, DT, modifier({ boostMultiplier: 1.5 }));
    expect(sim.horizontalSpeed()).toBeGreaterThan(cfg.maxForwardSpeed);
    expect(sim.horizontalSpeed()).toBeLessThanOrEqual(
      cfg.maxForwardSpeed * 1.5 * 1.01,
    );
  });

  it("decays gracefully back under the cap after leaving the surface", () => {
    const sim = new SoapSim(cfg);
    sim.run(FULL_THROTTLE, 15, DT, modifier({ boostMultiplier: 1.5 }));
    const boosted = sim.horizontalSpeed();
    sim.run(FULL_THROTTLE, 10, DT);
    expect(sim.horizontalSpeed()).toBeLessThan(boosted);
    expect(sim.horizontalSpeed()).toBeLessThanOrEqual(
      cfg.maxForwardSpeed * 1.01,
    );
  });
});

describe("zero boost (dead surface)", () => {
  it("produces zero propulsion at a standstill, never NaN", () => {
    const sim = new SoapSim(cfg);
    sim.run(FULL_THROTTLE, 1, DT, modifier({ boostMultiplier: 0 }));
    expect(Number.isFinite(sim.position.z)).toBe(true);
    expect(sim.horizontalSpeed()).toBe(0);
  });

  it("keeps forces finite when entering at speed", () => {
    const sim = new SoapSim(cfg);
    sim.run(FULL_THROTTLE, 5, DT);
    sim.run(FULL_THROTTLE, 2, DT, modifier({ boostMultiplier: 0 }));
    expect(Number.isFinite(sim.horizontalSpeed())).toBe(true);
    expect(sim.horizontalSpeed()).toBeLessThan(cfg.maxForwardSpeed);
  });
});

describe("lateral grip multiplier", () => {
  it("low grip drifts wider and realigns slower than neutral", () => {
    const drift = (surface?: SurfaceModifier) => {
      const sim = new SoapSim(cfg);
      sim.velocity.z = 3;
      sim.run(STEER_ONLY, 0.5, DT, surface);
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
  it("scales yaw response", () => {
    const turn = (surface?: SurfaceModifier) => {
      const sim = new SoapSim(cfg);
      sim.velocity.z = 3;
      sim.run(STEER_ONLY, 0.5, DT, surface);
      return Math.abs(sim.yaw);
    };
    expect(turn(modifier({ steeringMultiplier: 0.5 }))).toBeLessThan(turn());
  });
});

describe("forward drag multiplier", () => {
  it("higher drag lowers cruise speed", () => {
    const cruise = (surface?: SurfaceModifier) => {
      const sim = new SoapSim(cfg);
      sim.run(FULL_THROTTLE, 15, DT, surface);
      return sim.horizontalSpeed();
    };
    expect(cruise(modifier({ forwardDragMultiplier: 2 }))).toBeLessThan(
      cruise(),
    );
  });
});
