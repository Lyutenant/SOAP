import { describe, expect, it } from "vitest";
import { Path } from "./path";
import { Ride } from "./ride";
import { bump, CLASSIC, racingInput, Soap } from "./soap";

// Long parallel straights, so a bar can slide for seconds without a bend.
const straights = new Path([
  [0, 0, 0, 0],
  [0, 150, 0, 0],
  [0, 300, 0, 0],
  [0, 450, 0, 0],
  [80, 490, 0, 0],
  [160, 450, 0, 0],
  [160, 150, 0, 0],
  [160, 0, 0, 0],
  [80, -40, 0, 0],
]);
const road = new Ride(straights, 24);
// Bends, hills and rails, like a real circuit.
const circuit = new Ride(
  new Path([
    [0, 0, 0, 0],
    [0, 70, 0, 0],
    [0, 140, 0, 0],
    [40, 180, 5, 0],
    [80, 140, 4, 0],
    [80, 0, 0, 0],
    [40, -70, 3, 0],
    [0, -70, 0, 0],
  ]),
  19,
);
// Wide enough that no rail interrupts a long swing.
const floor = new Ride(straights, 400);
const START = 120;
const go = { ...racingInput(), throttle: 1 };
const glide = racingInput();
function bar(yaw = 0) {
  const soap = new Soap(CLASSIC);
  soap.distance = START;
  soap.along = 30;
  soap.yaw = yaw;
  return soap;
}

describe("a bar with no front", () => {
  it("keeps going the same way while it turns past broadside", () => {
    const soap = bar();
    let widest = 0;
    for (let i = 0; i < 40; i++) {
      soap.step(road, { ...glide, drift: true, steer: 1 });
      widest = Math.max(widest, soap.yaw);
    }
    expect(widest).toBeGreaterThan(Math.PI / 2);
    expect(Math.abs(soap.travel)).toBeLessThan(0.5);
    expect(soap.distance).toBeGreaterThan(START + 8);
  });
  it("slides the same with either end leading", () => {
    const a = bar(0),
      b = bar(Math.PI);
    for (let i = 0; i < 90; i++) {
      const input = { ...go, steer: i < 30 ? 1 : -0.5, drift: i > 50 };
      a.step(road, input);
      b.step(road, input);
    }
    expect(b.distance).toBeCloseTo(a.distance, 6);
    expect(b.offset).toBeCloseTo(a.offset, 6);
    expect(b.yaw - a.yaw).toBeCloseTo(Math.PI, 6);
  });
  it("runs fast end-on and scrubs speed broadside", () => {
    const straight = bar(0),
      wide = bar(Math.PI / 2);
    for (let i = 0; i < 30; i++) {
      straight.step(road, { ...glide, drift: true });
      wide.step(road, { ...glide, drift: true });
    }
    expect(straight.speed).toBeGreaterThan(25);
    expect(wide.speed).toBeLessThan(21);
  });
  it("falls back into line with its nearest end when Space is released", () => {
    const soap = bar(2.2);
    for (let i = 0; i < 90; i++) soap.step(road, go);
    expect(soap.broadside).toBeLessThan(0.05);
    expect(soap.yaw).toBeCloseTo(Math.PI, 0);
  });
});

describe("swinging", () => {
  // Swing the bar with Space, then see how far it goes once let go.
  function letGo(counter = 0) {
    const soap = bar();
    for (let i = 0; i < 18; i++)
      soap.step(floor, { ...go, steer: 1, drift: true });
    const start = soap.yaw - soap.travel;
    let peak = start,
      swinging = 0,
      path = 0;
    for (let i = 1; i <= 120; i++) {
      soap.step(floor, { ...go, steer: i <= 12 ? counter : 0 });
      const angle = soap.yaw - soap.travel;
      peak = Math.max(peak, angle);
      if (Math.abs(angle) > 0.12) swinging = i / 60;
      if (i === 30) path = soap.travel;
    }
    return { over: peak - start, swinging, path };
  }
  it("keeps swinging until it is caught", () => {
    const free = letGo();
    expect(free.swinging).toBeGreaterThan(0.7);
    expect(free.over).toBeGreaterThan(0.15);
    expect(letGo(-1).over).toBeLessThan(free.over * 0.85);
  });
  it("bends its path when thrown, without stopping dead", () => {
    expect(letGo().path).toBeGreaterThan(0.52);
    const soap = bar(Math.PI / 2);
    for (let i = 0; i < 30; i++) soap.step(floor, { ...go, drift: true });
    expect(soap.speed).toBeGreaterThan(15);
  });
  it("always finds its way back down the road", () => {
    for (let at = 20; at < circuit.length; at += 65)
      for (const speed of [10, 30])
        for (let yaw = 0; yaw < 3.1; yaw += 0.5)
          for (const lean of [-0.6, 0, 0.6]) {
            const soap = bar(yaw);
            soap.distance = at;
            soap.along = -speed * Math.cos(lean);
            soap.slip = speed * Math.sin(lean);
            let steps = 0;
            while (soap.along <= 0 && steps < 300) {
              soap.step(circuit, go);
              steps++;
            }
            expect(steps).toBeLessThan(180);
          }
  });
});

describe("hitting a rail", () => {
  it("never sends the bar back and forth between the rails", () => {
    for (const speed of [22, 34])
      for (const angle of [0.2, 0.5, 0.7])
        for (const nose of [-0.4, 0, 0.4, 1.1]) {
          const soap = bar(angle + nose);
          soap.offset = road.width / 2 - 3;
          soap.along = speed * Math.cos(angle);
          soap.slip = speed * Math.sin(angle);
          const sides: number[] = [];
          for (let i = 0; i < 270; i++) {
            soap.step(road, go);
            if (soap.wallHit) sides.push(Math.sign(soap.offset));
          }
          expect(sides[0]).toBe(1);
          // It may drift across once, but it must not come back.
          const first = sides.indexOf(-1);
          expect(first < 0 || !sides.includes(1, first)).toBe(true);
        }
  });
  it("gets going again after running into one square on", () => {
    for (let at = 20; at < circuit.length; at += 40)
      for (const side of [-1, 1])
        for (const angle of [1, 1.3, 1.57])
          for (let yaw = 0; yaw < 3.1; yaw += 0.4) {
            const soap = bar(yaw);
            soap.distance = at;
            soap.offset = side * 5;
            soap.along = 25 * Math.cos(angle);
            soap.slip = side * 25 * Math.sin(angle);
            let steps = 0;
            while ((steps < 30 || soap.along < 14) && steps < 300) {
              soap.step(circuit, go);
              steps++;
            }
            expect(steps).toBeLessThan(180);
          }
  });
});

describe("boosts, spills and jumps", () => {
  it("spends only one charge for a held Shift key", () => {
    const soap = bar();
    soap.boosts = 3;
    for (let j = 0; j < 75; j++) soap.step(road, { ...go, boost: true });
    expect(soap.boosts).toBe(2);
    soap.step(road, go);
    soap.step(road, { ...go, boost: true });
    expect(soap.boosts).toBe(1);
  });
  it("boosts down the road from any angle, and a spill ends it", () => {
    for (const yaw of [0, 1.2, Math.PI]) {
      const plain = bar(yaw),
        soap = bar(yaw);
      for (let i = 0; i < 40; i++) {
        plain.step(road, go);
        soap.step(road, { ...go, boost: true });
      }
      expect(soap.along).toBeGreaterThan(plain.along + 4);
      soap.spill(14, 3.8);
      expect(soap.turbo).toBe(0);
      for (let i = 0; i < 40; i++) soap.step(road, go);
      expect(soap.speed).toBeLessThan(19);
    }
  });
  it("counts one throw per press, once the bar is well across its path", () => {
    const soap = bar();
    let throws = 0;
    const run = (steps: number, drift: boolean, steer: number) => {
      for (let i = 0; i < steps; i++) {
        soap.step(floor, { ...go, drift, steer });
        if (soap.thrown) throws++;
      }
    };
    run(30, true, 0);
    expect(throws).toBe(0);
    run(40, true, 1);
    expect(throws).toBe(1);
    run(60, false, 0);
    run(40, true, -1);
    expect(throws).toBe(2);
  });
  it("awards one landing boost for a timely roll and ignores late presses", () => {
    for (const tick of [4, 38]) {
      const soap = bar();
      soap.jump();
      let landed = 0;
      for (let i = 0; i < 60; i++) {
        soap.step(road, { ...go, drift: tick === i, steer: -1 });
        if (i === tick && tick === 4) expect(soap.trickDirection).toBe(-1);
        if (soap.landedTrick) landed++;
      }
      expect(landed).toBe(tick === 4 ? 1 : 0);
      expect(soap.turbo > 0).toBe(tick === 4);
      expect(soap.trickStart).toBe(0);
    }
  });
  it("follows a bend in the air", () => {
    const soap = bar();
    soap.distance = 150;
    soap.jump();
    for (let i = 0; i < 50; i++) soap.step(circuit, go);
    expect(soap.flight).toBeGreaterThan(0);
    expect(Math.abs(soap.offset)).toBeLessThan(0.5);
  });
  it("comes back to the center without losing progress", () => {
    const soap = bar(2);
    soap.offset = 6;
    const { distance } = soap;
    soap.recenter();
    expect(soap.offset).toBe(0);
    expect(soap.distance).toBe(distance);
    expect(soap.speed).toBeCloseTo(11);
  });
});

describe("contact between two bars", () => {
  it("separates them even when one is pinned to a rail", () => {
    const a = new Soap(),
      b = new Soap();
    a.offset = road.width * 0.5 - 1.02;
    b.offset = a.offset - 0.5;
    a.distance = road.length;
    for (let i = 0; i < 6; i++) bump(a, b, road.length, road.width);
    expect(a.offset).toBeCloseTo(road.width * 0.5 - 1.02);
    expect(a.offset - b.offset).toBeCloseTo(2.32);
    expect(a.distance).toBe(road.length);
    expect(b.distance).toBe(0);
  });
  it("passes speed forward on the ground and misses in the air", () => {
    const a = bar(),
      b = bar();
    b.distance = a.distance - 1.5;
    a.along = 20;
    a.jump();
    for (let j = 0; j < 28; j++) a.step(road, go);
    expect(a.altitude).toBeGreaterThan(3);
    b.distance = a.distance - 1.5;
    expect(bump(a, b, road.length, road.width)).toBe(false);
    a.flight = 0;
    a.along = 20;
    expect(bump(a, b, road.length, road.width)).toBe(true);
    expect(a.along).toBeGreaterThan(20);
    expect(a.along + b.along).toBeCloseTo(50);
    expect(a.slip + b.slip).toBeCloseTo(0);
  });
});
