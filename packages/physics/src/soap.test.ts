import { describe, expect, it } from "vitest";
import { Film } from "./film";
import { Loop } from "./loop";
import { bump, CLASSIC, racingInput, Soap } from "./soap";

// Long parallel straights, so a bar can slide for seconds without a bend.
const points: [number, number, number][] = [
  [0, 0, 0],
  [0, 150, 0],
  [0, 300, 0],
  [0, 450, 0],
  [80, 490, 0],
  [160, 450, 0],
  [160, 150, 0],
  [160, 0, 0],
  [80, -40, 0],
];
const loop = new Loop(points, 24);
// Bends, hills and rails, like a real circuit.
const circuit = new Loop(
  [
    [0, 0, 0],
    [0, 70, 0],
    [0, 140, 0],
    [40, 180, 5],
    [80, 140, 4],
    [80, 0, 0],
    [40, -70, 3],
    [0, -70, 0],
  ],
  19,
);
// Wide enough that no rail interrupts a long swing.
const floor = new Loop(points, 400);
const START = 120;
const go = { ...racingInput(), throttle: 1 };
const glide = racingInput();
function bar(yaw = 0, coat = 0, road = loop) {
  const film = new Film(road.length, road.width);
  film.cells.fill(coat);
  const soap = new Soap(CLASSIC, film);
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
      soap.step(loop, { ...glide, drift: true, steer: 1 });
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
      a.step(loop, input);
      b.step(loop, input);
    }
    expect(b.distance).toBeCloseTo(a.distance, 6);
    expect(b.offset).toBeCloseTo(a.offset, 6);
    expect(b.yaw - a.yaw).toBeCloseTo(Math.PI, 6);
  });
  it("runs fast end-on and scrubs speed broadside", () => {
    const straight = bar(0),
      wide = bar(Math.PI / 2);
    for (let i = 0; i < 30; i++) {
      straight.step(loop, { ...glide, drift: true });
      wide.step(loop, { ...glide, drift: true });
    }
    expect(straight.speed).toBeGreaterThan(25);
    expect(wide.speed).toBeLessThan(21);
  });
  it("falls back into line with its nearest end when Space is released", () => {
    const soap = bar(2.2);
    for (let i = 0; i < 90; i++) soap.step(loop, go);
    expect(soap.broadside).toBeLessThan(0.05);
    expect(soap.yaw).toBeCloseTo(Math.PI, 0);
  });
});

describe("soap film", () => {
  it("leaves the same coat at any speed and carries across the line", () => {
    const slow = new Film(100, 20),
      fast = new Film(100, 20);
    for (let d = 95; d < 105; d += 0.1) slow.smear(d, 0, 1, 0.1, 0.3);
    for (let d = 95; d < 105; d += 0.5) fast.smear(d, 0, 1, 0.5, 0.3);
    for (const d of [97, 99.9, 100.2, 103]) {
      expect(slow.sample(d, 0)).toBeCloseTo(0.3, 1);
      expect(fast.sample(d, 0)).toBeCloseTo(0.3, 1);
    }
    expect(slow.sample(99, 5)).toBe(0);
  });
  it("doesn't slide on the film it is laying", () => {
    const soap = bar();
    for (let i = 0; i < 60; i++) {
      soap.step(loop, go);
      expect(soap.film).toBe(0);
    }
    expect(soap.coat!.sample(START + 10, 0)).toBeGreaterThan(0.2);
  });
  it("adds speed on a straight and takes grip in a turn", () => {
    const run = (coat: number, steer: number) => {
      const soap = bar(0, coat);
      for (let i = 0; i < 45; i++) soap.step(loop, { ...go, steer });
      return soap;
    };
    expect(run(1, 0).speed).toBeGreaterThan(run(0, 0).speed + 2);
    expect(run(1, 1).travel).toBeLessThan(run(0, 1).travel * 0.8);
  });
});

describe("swinging", () => {
  // Swing the bar with Space, then see how far it goes once let go.
  function letGo(counter = 0) {
    const soap = bar(0, 0, floor);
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
    const soap = bar(Math.PI / 2, 0, floor);
    for (let i = 0; i < 30; i++) soap.step(floor, { ...go, drift: true });
    expect(soap.speed).toBeGreaterThan(15);
  });
  it("always finds its way back down the road", () => {
    for (let at = 20; at < circuit.length; at += 65)
      for (const speed of [10, 30])
        for (let yaw = 0; yaw < 3.1; yaw += 0.5)
          for (const lean of [-0.6, 0, 0.6]) {
            const soap = bar(yaw, 0, circuit);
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
          soap.offset = loop.width / 2 - 3;
          soap.along = speed * Math.cos(angle);
          soap.slip = speed * Math.sin(angle);
          const sides: number[] = [];
          for (let i = 0; i < 270; i++) {
            soap.step(loop, go);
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
            const soap = bar(yaw, 0, circuit);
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
    for (let j = 0; j < 75; j++) soap.step(loop, { ...go, boost: true });
    expect(soap.boosts).toBe(2);
    soap.step(loop, go);
    soap.step(loop, { ...go, boost: true });
    expect(soap.boosts).toBe(1);
  });
  it("boosts down the road from any angle, and a spill ends it", () => {
    for (const yaw of [0, 1.2, Math.PI]) {
      const plain = bar(yaw),
        soap = bar(yaw);
      for (let i = 0; i < 40; i++) {
        plain.step(loop, go);
        soap.step(loop, { ...go, boost: true });
      }
      expect(soap.along).toBeGreaterThan(plain.along + 4);
      soap.spill();
      expect(soap.turbo).toBe(0);
      for (let i = 0; i < 40; i++) soap.step(loop, go);
      expect(soap.speed).toBeLessThan(19);
    }
  });
  it("counts one throw per press, once the bar is well across its path", () => {
    const soap = bar(0, 0, floor);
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
        soap.step(loop, { ...go, drift: tick === i, steer: -1 });
        if (i === tick && tick === 4) expect(soap.trickDirection).toBe(-1);
        if (soap.landedTrick) landed++;
      }
      expect(landed).toBe(tick === 4 ? 1 : 0);
      expect(soap.turbo > 0).toBe(tick === 4);
      expect(soap.trickStart).toBe(0);
    }
  });
  it("follows a bend in the air and leaves no film there", () => {
    const soap = bar(0, 0, circuit);
    soap.distance = 150;
    soap.jump();
    for (let i = 0; i < 50; i++) soap.step(circuit, go);
    expect(soap.flight).toBeGreaterThan(0);
    expect(Math.abs(soap.offset)).toBeLessThan(0.5);
    expect(soap.coat!.cells.every((cell) => cell === 0)).toBe(true);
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
    a.offset = loop.width * 0.5 - 1.02;
    b.offset = a.offset - 0.5;
    a.distance = loop.length;
    for (let i = 0; i < 6; i++) bump(a, b, loop.length, loop.width);
    expect(a.offset).toBeCloseTo(loop.width * 0.5 - 1.02);
    expect(a.offset - b.offset).toBeCloseTo(2.32);
    expect(a.distance).toBe(loop.length);
    expect(b.distance).toBe(0);
  });
  it("passes speed forward on the ground and misses in the air", () => {
    const a = bar(),
      b = bar();
    b.distance = a.distance - 1.5;
    a.along = 20;
    a.jump();
    for (let j = 0; j < 28; j++) a.step(loop, go);
    expect(a.altitude).toBeGreaterThan(3);
    b.distance = a.distance - 1.5;
    expect(bump(a, b, loop.length, loop.width)).toBe(false);
    a.flight = 0;
    a.along = 20;
    expect(bump(a, b, loop.length, loop.width)).toBe(true);
    expect(a.along).toBeGreaterThan(20);
    expect(a.along + b.along).toBeCloseTo(50);
    expect(a.slip + b.slip).toBeCloseTo(0);
  });
});
