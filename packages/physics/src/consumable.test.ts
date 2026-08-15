import { describe, expect, it } from "vitest";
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

describe("auto-cruise", () => {
  it("from rest the soap cruises up to top speed on its own", () => {
    const { sim } = makeSim();
    sim.run(COAST, 6, DT);
    expect(sim.horizontalSpeed()).toBeGreaterThan(TOP_SPEED * 0.85);
    expect(sim.horizontalSpeed()).toBeLessThanOrEqual(TOP_SPEED * 1.01);
  });

  it("converges to top speed from below and from above", () => {
    const slow = makeSim().sim;
    slow.velocity.z = 2;
    slow.run(COAST, 2, DT);
    expect(slow.horizontalSpeed()).toBeGreaterThan(2.5);
    expect(slow.horizontalSpeed()).toBeLessThan(TOP_SPEED);

    const fast = makeSim().sim;
    fast.velocity.z = 6;
    fast.run(COAST, 2, DT);
    expect(fast.horizontalSpeed()).toBeLessThan(5.5);
    expect(fast.horizontalSpeed()).toBeGreaterThan(TOP_SPEED);

    slow.run(COAST, 6, DT);
    fast.run(COAST, 6, DT);
    expect(slow.horizontalSpeed()).toBeCloseTo(TOP_SPEED, 1);
    expect(fast.horizontalSpeed()).toBeCloseTo(TOP_SPEED, 1);
  });

  it("a scrubbed turn self-recovers to cruise (the stranding fix)", () => {
    const { sim } = makeSim();
    sim.velocity.z = TOP_SPEED;
    sim.run(LEFT_BRAKE, 1, DT);
    expect(sim.horizontalSpeed()).toBeLessThan(2.5);
    sim.run(COAST, 3, DT);
    expect(sim.horizontalSpeed()).toBeGreaterThan(TOP_SPEED * 0.8);
  });

  it("full both-sided braking floors the speed but never stops", () => {
    const { sim } = makeSim();
    sim.velocity.z = TOP_SPEED;
    sim.run(BOTH_BRAKES, 3, DT);
    const floor = sim.horizontalSpeed();
    expect(floor).toBeGreaterThan(0.4);
    expect(floor).toBeLessThan(1.2);
    sim.run(BOTH_BRAKES, 2, DT);
    expect(sim.horizontalSpeed()).toBeGreaterThan(0.4);
    sim.run(COAST, 3, DT);
    expect(sim.horizontalSpeed()).toBeGreaterThan(3);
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
      sim.velocity.z = 6;
      sim.run(COAST, 2, DT);
      return sim.horizontalSpeed();
    };
    expect(tail()).toBe(tail(noBoost));
  });

  it("leaves the full both-brake floor where it always was", () => {
    const floor = (config = cfg) => {
      const { sim } = makeSim(config);
      sim.velocity.z = 3;
      sim.run(BOTH_BRAKES, 4, DT);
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
  it("only braking wears the bar; coasting wears nothing", () => {
    const rolling = makeSim();
    rolling.sim.velocity.z = 3;
    rolling.sim.run(COAST, 1, DT);
    expect(rolling.controller.massFraction).toBe(1);

    const grinding = makeSim();
    grinding.sim.velocity.z = 3;
    grinding.sim.run(BOTH_BRAKES, 1, DT);
    expect(grinding.controller.massFraction).toBeLessThan(1);

    // Round 5: "parked with brakes held" no longer exists on open
    // ground — the cruise acceleration creeps the soap at the floor
    // speed, so a held brake grinds slowly instead of resting free.
    const creeping = makeSim();
    creeping.sim.run(BOTH_BRAKES, 1, DT);
    expect(creeping.controller.massFraction).toBeLessThan(1);
    expect(creeping.controller.massFraction).toBeGreaterThan(
      grinding.controller.massFraction,
    );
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

  it("overheld drift deepens with speed and is never clamped", () => {
    // Round 5's cruise drag bleeds speed during a hold, so drift
    // practically tops out near ~50° instead of spinning free — but
    // the mechanism has no clamp: more entry speed always digs deeper.
    const maxDriftFrom = (entrySpeed: number) => {
      const { sim } = makeSim();
      sim.velocity.z = entrySpeed;
      let maxDrift = 0;
      for (let t = 0; t < 2; t += DT) {
        sim.step(LEFT_BRAKE, DT);
        maxDrift = Math.max(maxDrift, sim.driftAngle());
      }
      return maxDrift;
    };
    const fromCruise = maxDriftFrom(cfg.launchSpeed);
    const fromBoosted = maxDriftFrom(8);
    expect(fromCruise).toBeGreaterThan((30 * Math.PI) / 180);
    expect(fromBoosted).toBeGreaterThan((45 * Math.PI) / 180);
    expect(fromBoosted).toBeGreaterThan(fromCruise);
  });

  it("releasing or gripping recovers a drift; a held one-sided brake digs it", () => {
    // Two recovery tools since round 5: coasting weathervanes the nose
    // to the path, the both-sided brake grips the path to the nose.
    // Either beats holding the drift open with a one-sided brake.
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
    expect(gripped.driftAngle()).toBeLessThan((5 * Math.PI) / 180);
    expect(coasted.driftAngle()).toBeLessThan((5 * Math.PI) / 180);
    expect(gripped.driftAngle()).toBeLessThan(steered.driftAngle());
    expect(coasted.driftAngle()).toBeLessThan(steered.driftAngle());
  });

  it("a knocked nose weathervanes back while coasting; braking hands it to the player", () => {
    // A contact knock leaves the nose 30° off the velocity. Coasting,
    // the align torque plus grip converge nose and path (the cruise
    // acceleration would otherwise drive the soap off-line).
    const knocked = (config = cfg) => {
      const { sim } = makeSim(config);
      sim.velocity.z = 3;
      sim.yaw = (30 * Math.PI) / 180;
      return sim;
    };
    // Compare mid-recovery (0.5 s): by 1 s lateral grip has both runs
    // near-converged and the margin is noise (the recovery boost's
    // extra along-heading push closed most of the visible gap).
    const aligned = knocked();
    aligned.run(COAST, 0.5, DT);
    const noAlign = knocked({ ...cfg, alignTorque: 0 });
    noAlign.run(COAST, 0.5, DT);
    expect(aligned.driftAngle()).toBeLessThan(noAlign.driftAngle());

    aligned.run(COAST, 0.5, DT);
    expect(aligned.driftAngle()).toBeLessThan((10 * Math.PI) / 180);

    // Any full brake press disables the weathervane: a held one-sided
    // brake must keep digging the drift, not fight it (round 4 feel).
    const steered = knocked();
    steered.run(LEFT_BRAKE, 0.5, DT);
    const steeredNoAlign = knocked({ ...cfg, alignTorque: 0 });
    steeredNoAlign.run(LEFT_BRAKE, 0.5, DT);
    expect(steered.yaw).toBeCloseTo(steeredNoAlign.yaw, 10);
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
