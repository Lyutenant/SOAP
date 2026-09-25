import { describe, expect, it } from "vitest";
import {
  ConsumableSoapController,
  DEFAULT_CONSUMABLE_SOAP_CONFIG,
  SOAP_SIZE,
  isStalledStep,
} from "./consumable";
import { createSoapBodyState, createSoapForces } from "./controller";
import { NEUTRAL_SURFACE_MODIFIER } from "./surface";
import { COAST, SoapSim } from "./testing/soapSim";

const DT = 1 / 60;
const cfg = DEFAULT_CONSUMABLE_SOAP_CONFIG;
const DEG = Math.PI / 180;

const LEFT = { steer: -1, throttle: 0, brake: 0 };
const RIGHT = { steer: 1, throttle: 0, brake: 0 };
const BRAKE = { steer: 0, throttle: 0, brake: 1 };
const LIGHT_BRAKE = { steer: 0, throttle: 0, brake: 0.3 };

/** SoapSim integrating a consumable-soap controller. */
function makeSim(config = cfg) {
  const controller = new ConsumableSoapController(config);
  return { controller, sim: new SoapSim(controller, config.mass) };
}

const PAD = { ...NEUTRAL_SURFACE_MODIFIER, boostMultiplier: 1.5 };
const WET = { ...NEUTRAL_SURFACE_MODIFIER, lateralGripMultiplier: 0.3 };

// Round 5 supersedes the round-2 momentum-preservation rule: a fixed
// inherent acceleration against speed-proportional drag converges the
// soap to the emergent top speed cruiseAccel / forwardDrag from either
// side. Throttle still propels nothing (it is the boost button).
const TOP_SPEED = cfg.cruiseAccel / cfg.forwardDrag;

/** Heading of the horizontal velocity, radians (atan2(x, z)). */
const pathAngle = (sim: SoapSim) => Math.atan2(sim.velocity.x, sim.velocity.z);

describe("soap size", () => {
  it("is the 1.4× bar (owner device pass 2026-09-24)", () => {
    expect(SOAP_SIZE.width).toBeCloseTo(0.07, 10);
    expect(SOAP_SIZE.height).toBeCloseTo(0.035, 10);
    expect(SOAP_SIZE.depth).toBeCloseTo(0.112, 10);
  });
});

describe("auto-cruise", () => {
  it("cruises at 5.5 m/s, the launch speed", () => {
    expect(TOP_SPEED).toBeCloseTo(5.5, 10);
    expect(cfg.launchSpeed).toBe(TOP_SPEED);
  });

  it("from rest the soap cruises up to top speed on its own", () => {
    const { sim } = makeSim();
    sim.run(COAST, 6, DT);
    expect(sim.horizontalSpeed()).toBeGreaterThan(TOP_SPEED * 0.95);
    expect(sim.horizontalSpeed()).toBeLessThanOrEqual(TOP_SPEED * 1.01);
  });

  it("converges to top speed from below and from above", () => {
    const slow = makeSim().sim;
    slow.velocity.z = 2.5;
    slow.run(COAST, 2, DT);
    expect(slow.horizontalSpeed()).toBeGreaterThan(4.5);
    expect(slow.horizontalSpeed()).toBeLessThan(TOP_SPEED);

    const fast = makeSim().sim;
    fast.velocity.z = 8;
    fast.run(COAST, 2, DT);
    expect(fast.horizontalSpeed()).toBeLessThan(7.5);
    expect(fast.horizontalSpeed()).toBeGreaterThan(TOP_SPEED);

    slow.run(COAST, 8, DT);
    fast.run(COAST, 8, DT);
    expect(slow.horizontalSpeed()).toBeCloseTo(TOP_SPEED, 1);
    expect(fast.horizontalSpeed()).toBeCloseTo(TOP_SPEED, 1);
  });

  it("a braked corner entry self-recovers to cruise", () => {
    const { sim } = makeSim();
    sim.velocity.z = TOP_SPEED;
    sim.run(BRAKE, 0.6, DT);
    expect(sim.horizontalSpeed()).toBeLessThan(2);
    sim.run(COAST, 2, DT);
    expect(sim.horizontalSpeed()).toBeGreaterThan(TOP_SPEED * 0.85);
  });

  it("a full brake floors the speed but never stops", () => {
    const { sim } = makeSim();
    sim.velocity.z = TOP_SPEED;
    sim.run(BRAKE, 3, DT);
    const floor = sim.horizontalSpeed();
    expect(floor).toBeGreaterThan(0.5);
    expect(floor).toBeLessThan(1.2);
    sim.run(BRAKE, 2, DT);
    expect(sim.horizontalSpeed()).toBeGreaterThan(0.5);
    sim.run(COAST, 3, DT);
    expect(sim.horizontalSpeed()).toBeGreaterThan(4.5);
  });
});

describe("corner-exit recovery boost", () => {
  const noBoost = { ...cfg, recoveryAccelBoost: 0 };

  it("recovers from a scrub faster than the plain cruise pair", () => {
    const boosted = makeSim().sim;
    boosted.velocity.z = 1;
    boosted.run(COAST, 1, DT);
    const plain = makeSim(noBoost).sim;
    plain.velocity.z = 1;
    plain.run(COAST, 1, DT);
    expect(boosted.horizontalSpeed()).toBeGreaterThan(
      plain.horizontalSpeed() + 0.5,
    );
  });

  it("does not move the cruise equilibrium", () => {
    const { sim } = makeSim();
    sim.run(COAST, 12, DT);
    expect(sim.horizontalSpeed()).toBeGreaterThan(TOP_SPEED * 0.98);
    expect(sim.horizontalSpeed()).toBeLessThanOrEqual(TOP_SPEED * 1.01);
  });

  it("leaves decay from above cruise (boost tails) bit-identical", () => {
    const tail = (config = cfg) => {
      const { sim } = makeSim(config);
      sim.velocity.z = 8;
      sim.run(COAST, 2, DT);
      return sim.horizontalSpeed();
    };
    expect(tail()).toBe(tail(noBoost));
  });

  it("leaves the full-brake floor where it always was", () => {
    const floor = (config = cfg) => {
      const { sim } = makeSim(config);
      sim.velocity.z = 3;
      sim.run(BRAKE, 4, DT);
      return sim.horizontalSpeed();
    };
    expect(floor()).toBeCloseTo(floor(noBoost), 6);
  });
});

describe("acceleration pads (boost surfaces)", () => {
  it("a pad accelerates the soap from rest and caps its speed", () => {
    const { sim } = makeSim();
    sim.run(COAST, 1, DT, PAD);
    expect(sim.horizontalSpeed()).toBeGreaterThan(0.5);
    sim.run(COAST, 30, DT, PAD);
    expect(sim.horizontalSpeed()).toBeGreaterThan(TOP_SPEED * 1.2);
    expect(sim.horizontalSpeed()).toBeLessThanOrEqual(
      cfg.maxPadSpeed * PAD.boostMultiplier * 1.01,
    );
  });

  it("a pad accelerates harder than plain auto-cruise", () => {
    const onPad = makeSim().sim;
    onPad.run(COAST, 1, DT, PAD);
    const plain = makeSim().sim;
    plain.run(COAST, 1, DT);
    expect(onPad.horizontalSpeed()).toBeGreaterThan(plain.horizontalSpeed());
  });
});

describe("steering: a direct turn, decoupled from the brake", () => {
  it("steer left yaws the nose left, steer right yaws it right", () => {
    const left = makeSim().sim;
    left.velocity.z = TOP_SPEED;
    left.run(LEFT, 0.3, DT);
    expect(left.yaw).toBeGreaterThan(0);
    expect(pathAngle(left)).toBeGreaterThan(0);

    const right = makeSim().sim;
    right.velocity.z = TOP_SPEED;
    right.run(RIGHT, 0.3, DT);
    expect(right.yaw).toBeLessThan(0);
    expect(pathAngle(right)).toBeLessThan(0);
  });

  it("steering neither brakes nor wears the bar", () => {
    const { controller, sim } = makeSim();
    sim.velocity.z = TOP_SPEED;
    sim.run(LEFT, 2, DT);
    // A held full-lock turn keeps most of the cruise (only the drift's
    // own slide costs a little), and costs no soap at all.
    expect(sim.horizontalSpeed()).toBeGreaterThan(TOP_SPEED * 0.85);
    expect(controller.massFraction).toBe(1);

    // No brake-drag force either: pure steer vs coast differ only in
    // the torque on the first step.
    const forces = (steer: number) => {
      const c = new ConsumableSoapController(cfg);
      const state = createSoapBodyState();
      const out = createSoapForces();
      state.linearVelocity.z = TOP_SPEED;
      c.step(state, { steer, throttle: 0, brake: 0 }, out);
      return out;
    };
    const steered = forces(-1);
    const coasting = forces(0);
    expect(steered.force.z).toBe(coasting.force.z);
    expect(steered.force.x).toBe(coasting.force.x);
    expect(steered.torque.y).toBeGreaterThan(0);
  });

  it("is agile: ~90% of the target yaw rate within 0.12 s at cruise", () => {
    const { sim } = makeSim();
    sim.velocity.z = TOP_SPEED;
    sim.run(LEFT, 0.12, DT);
    const early = sim.yawRate;
    sim.run(LEFT, 1.5, DT);
    const steady = sim.yawRate;
    expect(early / steady).toBeGreaterThan(0.85);
    // Well above the brake-steer model's ~130°/s peak.
    expect(steady).toBeGreaterThan(165 * DEG);
    expect(steady).toBeLessThan(200 * DEG);
  });

  it("full lock at cruise holds a 1.5–2.5 m turn radius", () => {
    const { sim } = makeSim();
    sim.velocity.z = TOP_SPEED;
    sim.run(LEFT, 1.5, DT);
    const before = pathAngle(sim);
    sim.run(LEFT, 0.25, DT);
    const turned = pathAngle(sim) - before;
    const radius = (sim.horizontalSpeed() * 0.25) / turned;
    expect(radius).toBeGreaterThan(1.5);
    expect(radius).toBeLessThan(2.5);
  });

  it("carries the soap through a 90° corner in well under a second", () => {
    const { sim } = makeSim();
    sim.velocity.z = TOP_SPEED;
    let t = 0;
    while (pathAngle(sim) < Math.PI / 2 && t < 2) {
      sim.step(LEFT, DT);
      t += DT;
    }
    expect(t).toBeLessThan(0.8);
    expect(sim.horizontalSpeed()).toBeGreaterThan(TOP_SPEED * 0.85);
  });

  it("has no authority at standstill", () => {
    const controller = new ConsumableSoapController(cfg);
    const state = createSoapBodyState();
    const out = createSoapForces();
    controller.step(state, LEFT, out);
    expect(out.torque.y).toBe(0);
  });

  it("authority peaks at steerPeakSpeed and tapers gently above it", () => {
    const torqueAt = (speed: number) => {
      const controller = new ConsumableSoapController(cfg);
      const state = createSoapBodyState();
      const out = createSoapForces();
      state.forward.z = 1;
      state.linearVelocity.z = speed;
      controller.step(state, LEFT, out);
      return out.torque.y;
    };
    const slow = torqueAt(cfg.steerPeakSpeed / 4);
    const atPeak = torqueAt(cfg.steerPeakSpeed);
    const fast = torqueAt(cfg.steerPeakSpeed * 2);
    expect(slow).toBeGreaterThan(0);
    expect(slow).toBeLessThan(atPeak);
    expect(fast).toBeLessThan(atPeak);
    // Gentle: twice the peak speed keeps 80% of the authority.
    expect(fast / atPeak).toBeCloseTo(0.8, 6);
  });

  it("releasing the steer stops the rotation quickly", () => {
    const { sim } = makeSim();
    sim.velocity.z = TOP_SPEED;
    sim.run(LEFT, 0.5, DT);
    sim.run(COAST, 0.15, DT);
    expect(Math.abs(sim.yawRate)).toBeLessThan(40 * DEG);
  });
});

describe("brake: friction, grip, and the only wear", () => {
  it("a light brake is a gentle scrub, a full brake bites hard", () => {
    const after = (input: typeof BRAKE) => {
      const { sim } = makeSim();
      sim.velocity.z = TOP_SPEED;
      sim.run(input, 0.5, DT);
      return sim.horizontalSpeed();
    };
    const coast = after(COAST);
    const light = after(LIGHT_BRAKE);
    const full = after(BRAKE);
    expect(light).toBeLessThan(coast);
    expect(light).toBeGreaterThan(TOP_SPEED * 0.85);
    expect(full).toBeLessThan(TOP_SPEED * 0.4);
  });

  it("braking is straight: no yaw", () => {
    const { sim } = makeSim();
    sim.velocity.z = TOP_SPEED;
    sim.run(BRAKE, 1, DT);
    expect(sim.yaw).toBeCloseTo(0, 10);
  });

  it("the brake adds lateral grip", () => {
    // Pure lateral motion: heading +Z, velocity +X. The lateral damping
    // force is then the only x-force, so it can be read directly.
    const lateralForceX = (brake: number) => {
      const controller = new ConsumableSoapController(cfg);
      const state = createSoapBodyState();
      const out = createSoapForces();
      state.forward.z = 1;
      state.linearVelocity.x = 3;
      controller.step(state, { steer: 0, throttle: 0, brake }, out);
      return out.force.x;
    };
    const coast = lateralForceX(0);
    expect(coast).toBeLessThan(0);
    expect(lateralForceX(0.3)).toBeLessThan(coast);
    expect(lateralForceX(1)).toBeLessThan(coast * 2);
  });

  it("only braking wears the bar, harder at full brake", () => {
    const wearAfter = (input: typeof BRAKE, seconds = 1) => {
      const { controller, sim } = makeSim();
      sim.velocity.z = TOP_SPEED;
      sim.run(input, seconds, DT);
      return 1 - controller.massFraction;
    };
    expect(wearAfter(COAST)).toBe(0);
    expect(wearAfter(LEFT)).toBe(0);
    const light = wearAfter(LIGHT_BRAKE);
    const full = wearAfter(BRAKE);
    expect(light).toBeGreaterThan(0);
    expect(full).toBeGreaterThan(light * 2);

    // Full brake grinds brakeWearRate per meter: from rest there is
    // no distance, so the first step wears nothing.
    const parked = new ConsumableSoapController(cfg);
    parked.step(createSoapBodyState(), BRAKE, createSoapForces());
    expect(parked.massFraction).toBe(1);
  });

  it("the brake floor creeps, so a held brake still grinds slowly", () => {
    const { controller, sim } = makeSim();
    sim.run(BRAKE, 1, DT);
    expect(controller.massFraction).toBeLessThan(1);
    expect(controller.massFraction).toBeGreaterThan(0.97);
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
    sim.run(BRAKE, 2, DT);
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

describe("drift: velocity lags the nose", () => {
  it("a full-lock turn at cruise slides visibly", () => {
    const { sim } = makeSim();
    sim.velocity.z = TOP_SPEED;
    sim.run(LEFT, 0.5, DT);
    expect(sim.driftAngle()).toBeGreaterThan(10 * DEG);
    expect(sim.driftAngle()).toBeLessThan(30 * DEG);
  });

  it("the slide grows with speed", () => {
    const maxDriftFrom = (entrySpeed: number) => {
      const { sim } = makeSim();
      sim.velocity.z = entrySpeed;
      let maxDrift = 0;
      for (let t = 0; t < 0.5; t += DT) {
        sim.step(LEFT, DT);
        maxDrift = Math.max(maxDrift, sim.driftAngle());
      }
      return maxDrift;
    };
    expect(maxDriftFrom(9)).toBeGreaterThan(maxDriftFrom(TOP_SPEED));
    expect(maxDriftFrom(TOP_SPEED)).toBeGreaterThan(maxDriftFrom(3));
  });

  it("releasing or braking recovers a drift; holding the turn keeps it", () => {
    const drifted = () => {
      const { sim } = makeSim();
      sim.velocity.z = TOP_SPEED;
      sim.yaw = 30 * DEG;
      return sim;
    };
    const braked = drifted();
    braked.run(BRAKE, 0.3, DT);
    const coasted = drifted();
    coasted.run(COAST, 0.3, DT);
    const steered = drifted();
    steered.run(LEFT, 0.3, DT);
    expect(braked.driftAngle()).toBeLessThan(10 * DEG);
    expect(coasted.driftAngle()).toBeLessThan(10 * DEG);
    expect(braked.driftAngle()).toBeLessThan(steered.driftAngle());
    expect(coasted.driftAngle()).toBeLessThan(steered.driftAngle());
  });

  it("a knocked nose weathervanes back while coasting; a held turn keeps its drift", () => {
    const knocked = (config = cfg) => {
      const { sim } = makeSim(config);
      sim.velocity.z = 3;
      sim.yaw = 30 * DEG;
      return sim;
    };
    const aligned = knocked();
    aligned.run(COAST, 0.2, DT);
    const noAlign = knocked({ ...cfg, alignYawRate: 0 });
    noAlign.run(COAST, 0.2, DT);
    expect(aligned.driftAngle()).toBeLessThan(noAlign.driftAngle());
    // The weathervane turns the nose back toward the path, not the
    // path to the nose: less of the knock survives as a heading change.
    expect(aligned.yaw).toBeLessThan(noAlign.yaw);

    // Full steer fades the weathervane out entirely.
    const steered = knocked();
    steered.run(LEFT, 0.5, DT);
    const steeredNoAlign = knocked({ ...cfg, alignYawRate: 0 });
    steeredNoAlign.run(LEFT, 0.5, DT);
    expect(steered.yaw).toBeCloseTo(steeredNoAlign.yaw, 10);
  });
});

describe("stall-death predicate", () => {
  it("counts a genuine stop; falls are not stalls", () => {
    // Round 5: auto-cruise makes open-ground stops impossible, so any
    // sustained stop is a wall pin — death regardless of charges (the
    // round-3 charge gate would trap a pinned soap).
    expect(isStalledStep(cfg, 0.05, 0)).toBe(true);
    // Rolling at speed: not stalled.
    expect(isStalledStep(cfg, 3, 0)).toBe(false);
    // Falling (or bouncing) with low horizontal speed: not stalled —
    // the failHeight respawn owns falls.
    expect(isStalledStep(cfg, 0.05, -3)).toBe(false);
    expect(isStalledStep(cfg, 0.05, 0.8)).toBe(false);
    // Threshold edges: exactly at the configured speeds is not below.
    expect(isStalledStep(cfg, cfg.stallSpeed, 0)).toBe(false);
    expect(isStalledStep(cfg, 0.05, cfg.stallVerticalSpeed)).toBe(false);
  });
});

describe("determinism", () => {
  it("identical runs produce bit-identical trajectories and wear", () => {
    const run = () => {
      const { controller, sim } = makeSim();
      sim.velocity.z = cfg.launchSpeed;
      sim.run(COAST, 1, DT, PAD);
      sim.run(LEFT, 1, DT);
      sim.run(BRAKE, 1, DT);
      sim.run({ steer: 0.4, throttle: 0, brake: 0.5 }, 1, DT);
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
  it("no pad force or steering when the soap points straight up", () => {
    const controller = new ConsumableSoapController(cfg);
    const state = createSoapBodyState();
    const out = createSoapForces();
    state.forward.x = 0;
    state.forward.y = 1;
    state.forward.z = 0;
    state.up.x = 0;
    state.up.y = 0;
    state.up.z = -1;
    controller.step(state, LEFT, out, PAD);
    expect(out.force.x).toBe(0);
    expect(out.force.z).toBe(0);
    expect(out.torque.y).toBe(0);
    expect(Number.isFinite(out.torque.x)).toBe(true);
  });
});
