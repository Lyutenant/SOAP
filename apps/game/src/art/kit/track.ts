import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import type { Scene } from "@babylonjs/core/scene";
import {
  frame,
  wrap,
  type Frame,
  type Ride,
  type Stretch,
} from "@soap/physics";
import {
  rgb,
  seedRandom,
  Sculpt,
  TAU,
  type Paint,
  type Point,
} from "../sculpt";
import type { Flow } from "../../arcade/audio";
import type { Clearance } from "./clearance";
import type { Plan, Section } from "./plan";
import { GLOW, METAL, roadFinish } from "./surface";

const CHROME = 0xcfd2d4;
const LIP = 0xe0a21c;
const half = (ride: Ride) => ride.width / 2;
/** Width of the curb, and how far down the edge of the road goes. */
const CURB = 0.56;
export const UNDER = -1.2;
/** Distance between hoops. */
const HOOPS = 18;
/** Distance of the first one, which carries the starting lights. */
const FIRST_HOOP = HOOPS / 2;
/** Tall and square enough to pass over the camera, wherever it swings. */
const HOOP_HEIGHT = 7.8;
/** Distance between the rods that hold the road up. */
const RODS = 46;
/** Distance between streaks in the air. */
const STREAKS = 0.8;
/** Height of the camera above the road. */
export const EYE = 5.3;
/** The road starts this far before the landing, dipping away below the bar.
 * Otherwise the bar seems to fly into the front of the road. */
const APRON = 14;
const APRON_DIP = 3.2;
/** Longest panel of road. */
const PANEL = 0.65;
/** Length of a block along the edge. */
const BLOCK = 5.2;
/** Panels on each side of the middle. */
const COLUMNS = 4;

/** A point `x` to the right of the middle of the road and `y` above it. */
function place(f: Frame, x: number, y: number): Point {
  const { at, right, up } = f;
  return [
    at[0] + right[0] * x + up[0] * y,
    at[1] + right[1] * x + up[1] * y,
    at[2] + right[2] * x + up[2] * y,
  ];
}

/** The pieces of road, each from just before a landing to the next leap. */
export function pieces(ride: Ride) {
  return ride.leaps.map((leap, i) => {
    const next = ride.leaps[i + 1];
    const from = ride.path.marks[leap[1]]! - APRON,
      to = next
        ? ride.path.marks[next[0]]!
        : ride.path.marks[ride.leaps[0]![0]]! + ride.length;
    return { from, to };
  });
}
type Piece = ReturnType<typeof pieces>[number];

/** What the road is made of, from a plan. */
type Materials = Pick<Plan, "sections" | "troughs" | "under">;
function section(
  ride: Ride,
  { sections, troughs }: Materials,
  distance: number,
) {
  const jet = ride.path.find(distance, ride.jets);
  if (jet) return troughs[ride.jets.indexOf(jet) % troughs.length]!;
  const share = wrap(distance, ride.length) / ride.length;
  return sections[Math.floor(share * sections.length)]!;
}

/** The road, with the apron dipping away before the landing. */
function surface(ride: Ride, piece: Piece, distance: number, out: Frame) {
  ride.path.sample(distance, out);
  const before = piece.from + APRON - distance;
  const dip = Math.max(0, before / APRON) ** 2 * APRON_DIP;
  for (let j = 0; j < 3; j++) out.at[j]! -= out.up[j]! * dip;
  return out;
}

/** Points across the road, and which way the surface faces there. */
type Profile = { x: number; y: number; out: number; up: number }[];
/** Draws a profile along part of a piece. */
function extrude(
  s: Sculpt,
  ride: Ride,
  piece: Piece,
  from: number,
  to: number,
  profile: Profile,
  paint: Paint,
  finish: number,
  uv: (x: number, distance: number) => [number, number],
  panel = PANEL,
) {
  const f = frame();
  const panels = Math.max(1, Math.ceil((to - from) / panel - 1e-6));
  const row = profile.length;
  const first = s.size;
  for (let i = 0; i <= panels; i++) {
    const distance = from + ((to - from) * i) / panels;
    surface(ride, piece, distance, f);
    for (const [j, { x, y, out, up }] of profile.entries()) {
      const [u, v] = uv(x, distance);
      const normal = f.up.map((k, n) => k * up + f.right[n]! * out) as Point;
      s.vertex(place(f, x, y), normal, paint, finish, u, v);
      const at = first + i * row + j;
      if (i && j) s.join(at - row - 1, at - row, at, at - 1);
    }
  }
}
const level = (ride: Ride, y: number): Profile =>
  Array.from({ length: 2 * COLUMNS + 1 }, (_, j) => ({
    x: half(ride) * (j / COLUMNS - 1),
    y,
    out: 0,
    up: 1,
  }));

/** Where the road's surface changes. */
function joints(ride: Ride, { sections }: Materials, piece: Piece) {
  const marks = sections.map((_, i) => (i * ride.length) / sections.length);
  marks.push(...ride.jets.flat().map((i) => ride.path.marks[i]!));
  const inside = [0, 1]
    .flatMap((lap) => marks.map((m) => m + lap * ride.length))
    .filter((m) => m > piece.from + 0.1 && m < piece.to - 0.1);
  return [piece.from, ...inside.sort((a, b) => a - b), piece.to];
}

/** The road with its edges. Everything follows the road's own directions, so it
 * stays in one piece on banks and climbs. */
export function buildRoad(s: Sculpt, ride: Ride, materials: Materials) {
  for (const piece of pieces(ride)) {
    const marks = joints(ride, materials, piece);
    for (let i = 1; i < marks.length; i++) {
      const [from, to] = [marks[i - 1]!, marks[i]!];
      const made = section(ride, materials, (from + to) / 2);
      extrude(
        s,
        ride,
        piece,
        from,
        to,
        level(ride, 0),
        made.paint,
        roadFinish(made.road),
        (x, d) => [x + half(ride) + 22, d],
      );
      const below: Profile = [-1, -0.5, 0, 0.5, 1].map((x) => ({
        x: x * (half(ride) + CURB),
        y: UNDER,
        out: 0,
        up: -1,
      }));
      extrude(
        s,
        ride,
        piece,
        from,
        to,
        below,
        materials.under.paint,
        materials.under.look,
        (x, d) => [(x + half(ride) + CURB) / 2.89, d / 20.8],
        2 * PANEL,
      );
      edges(s, ride, piece, from, to, made);
    }
    ends(s, ride, piece);
    tape(s, ride, piece.from + APRON);
    tape(s, ride, piece.to - 0.8);
  }
  start(s, ride);
}

/** Stone blocks along both sides with a rounded metal cap. */
function edges(
  s: Sculpt,
  ride: Ride,
  piece: Piece,
  from: number,
  to: number,
  { curb, metal, rough }: Section,
) {
  const top = 0.66;
  for (const side of [-1, 1]) {
    const inner: Profile = [
      { x: side * half(ride), y: 0, out: -side, up: 0 },
      { x: side * half(ride), y: top, out: -side, up: 0 },
    ];
    const outer: Profile = [top, -0.3, UNDER].map((y) => ({
      x: side * (half(ride) + CURB),
      y,
      out: side,
      up: 0,
    }));
    const cap: Profile = Array.from({ length: 6 }, (_, i) => {
      const a = Math.PI * (i / 5);
      return {
        x: side * (half(ride) + CURB / 2 - Math.cos(a) * (CURB / 2 + 0.03)),
        y: top - 0.02 + Math.sin(a) * 0.24,
        out: -side * Math.cos(a),
        up: Math.sin(a),
      };
    });
    extrude(
      s,
      ride,
      piece,
      from,
      to,
      cap,
      metal,
      METAL + rough,
      () => [0, 0],
      2 * PANEL,
    );
    for (let at = from; at < to - 0.01;) {
      const block = Math.floor(at / BLOCK + 1e-6);
      const end = Math.min(to, (block + 1) * BLOCK);
      for (const face of [inner, outer])
        extrude(
          s,
          ride,
          piece,
          at,
          end,
          face,
          curb[block & 1]!,
          0.22,
          () => [0, 0],
          2 * PANEL,
        );
      at = end;
    }
  }
}

function ends(s: Sculpt, ride: Ride, piece: Piece) {
  const f = frame();
  for (const [d, sign] of [
    [piece.from, -1],
    [piece.to, 1],
  ] as const) {
    surface(ride, piece, d, f);
    s.quad(
      place(f, -half(ride) - CURB, UNDER),
      place(f, half(ride) + CURB, UNDER),
      place(f, half(ride) + CURB, 0),
      place(f, -half(ride) - CURB, 0),
      f.forward.map((v) => v * sign) as Point,
      0x8d8f90,
      METAL + 0.35,
    );
  }
}

/** Part of a stripe across the road. */
function stripe(
  s: Sculpt,
  ride: Ride,
  from: number,
  to: number,
  left: number,
  right: number,
  paint: Paint,
) {
  const a = ride.path.sample(from, frame()),
    b = ride.path.sample(to, frame());
  s.quad(
    place(a, left, 0.03),
    place(a, right, 0.03),
    place(b, right, 0.03),
    place(b, left, 0.03),
    a.up,
    paint,
    0.35,
  );
}
/** Warning tape at the edges of a leap. */
function tape(s: Sculpt, ride: Ride, distance: number) {
  stripe(s, ride, distance - 0.8, distance + 0.8, -half(ride), half(ride), LIP);
}
/** Black and white tiles at the start. */
function start(s: Sculpt, ride: Ride) {
  const wide = ride.width / 12;
  for (let row = 0; row < 2; row++)
    for (let i = 0; i < 12; i++)
      stripe(
        s,
        ride,
        (row - 1) * wide,
        row * wide,
        -half(ride) + i * wide,
        -half(ride) + (i + 1) * wide,
        (i + row) % 2 ? 0x1c1c1d : 0xf4f3ef,
      );
}

/** Starting lights below the first hoop, as three lamps in a row. The last set
 * is the green one. Returns what lights up; the case joins the road. */
export function startLights(s: Sculpt, ride: Ride) {
  const f = ride.path.sample(FIRST_HOOP, frame());
  const y = HOOP_HEIGHT - 1.25;
  const back = f.forward.map((v) => -v) as Point;
  /** A point on the side that faces the grid. */
  const front = (x: number, up: number, out: number) =>
    place(f, x, up).map((v, j) => v + back[j]! * out) as Point;
  const bar = (out: number, r: number, color: number, look: number) =>
    s.tube([front(-2.4, y, out), front(2.4, y, out)], r, color, look, 20);
  bar(0, 0.62, CHROME, METAL + 0.12);
  // A dark face, so the lamps stand out.
  bar(0.24, 0.5, 0x141516, 0.5);
  for (const x of [-1.9, 1.9])
    s.tube(
      [place(f, x, y + 0.5), place(f, x, HOOP_HEIGHT - 0.1)],
      0.07,
      CHROME,
      METAL + 0.12,
      8,
    );
  return [0xff2a1c, 0xff2a1c, 0xffa21c, 0x35ff7a].map((color, i) => {
    const lamp = new Sculpt();
    for (const [j, x] of [-1.7, 0, 1.7].entries())
      if (i === 3 || i === j)
        lamp.ball(front(x, y, 0.62), 0.34, color, GLOW + 0.16, 18);
    return lamp;
  });
}

/** Hoops over the road, like curtain rails. They pass close to the camera, so
 * they show how fast it moves, and which way the road goes past a crest. */
export function buildHoops(s: Sculpt, ride: Ride, materials: Materials) {
  const f = frame();
  const count = Math.round(ride.length / HOOPS);
  for (let i = 0; i < count; i++) {
    const distance = ((i + 0.5) * ride.length) / count;
    if (ride.path.find(distance, ride.leaps)) continue;
    ride.path.sample(distance, f);
    const { metal, rough } = section(ride, materials, distance);
    const points: Point[] = [];
    for (let j = 0; j <= 24; j++) {
      const a = (Math.PI * j) / 24;
      const x = Math.sign(Math.cos(a)) * Math.sqrt(Math.abs(Math.cos(a)));
      points.push(
        place(
          f,
          x * (half(ride) + CURB / 2),
          0.6 + (HOOP_HEIGHT - 0.6) * Math.sqrt(Math.sin(a)),
        ),
      );
    }
    s.tube(points, 0.15, metal, METAL + rough, 8);
    for (const side of [-1, 1]) {
      const foot = place(f, side * (half(ride) + CURB / 2), 0.7),
        to = place(f, side * (half(ride) + CURB / 2), 1.2);
      s.tube([foot, to], 0.27, metal, METAL + rough, 12);
    }
  }
}

/** Thin rods from the floor or the ceiling that hold the road up, wherever they
 * miss every other road. `taken` says whether something stands at X, Z. */
export function buildRods(
  s: Sculpt,
  ride: Ride,
  materials: Materials & Pick<Plan, "light">,
  clearance: Clearance,
  taken: (x: number, z: number) => boolean,
) {
  const f = frame();
  const [, floor] = materials.light.low,
    [, ceiling] = materials.light.high;
  const count = Math.round(ride.length / RODS);
  for (let i = 0; i < count; i++) {
    const distance = ((i + 0.25) * ride.length) / count;
    if (ride.path.find(distance, ride.leaps)) continue;
    ride.path.sample(distance, f);
    for (const side of [-1, 1]) {
      const [x, y, z] = place(f, side * (half(ride) + 1.05), -0.75);
      if (taken(x, z)) continue;
      const free = (to: number) => {
        const way = Math.sign(to - y);
        for (let h = y; (to - h) * way > 0; h += way)
          if (clearance.blocks([x, h, z], 0.12)) return false;
        return true;
      };
      const ways =
        y > (floor + ceiling) / 2 ? [ceiling, floor] : [floor, ceiling];
      const to = ways.find(free);
      if (to === undefined) continue;

      const { metal, rough } = section(ride, materials, distance);
      const finish = METAL + rough;
      const thick = to === floor ? 0.34 : 0.16;
      const steps = Math.max(1, Math.ceil(Math.abs(to - y) / 5));
      s.tube(
        Array.from({ length: steps + 1 }, (_, k): Point => [
          x,
          y + ((to - y) * k) / steps,
          z,
        ]),
        thick,
        metal,
        finish,
        8,
      );
      s.tube(
        [place(f, side * (half(ride) + 0.3), -0.75), [x, y, z]],
        0.24,
        metal,
        finish,
        8,
      );
      s.ball([x, y, z], thick + 0.16, metal, finish, 10);
      s.cylinder(
        [x, to + (to === floor ? 0.12 : -0.12), z],
        thick * 3.4,
        0.24,
        metal,
        0.06,
        finish,
        18,
      );
    }
  }
}

/** A layer just above the road. All layers share the road's grid, so none sinks
 * into another where the road twists. */
function layer(
  s: Sculpt,
  ride: Ride,
  lift: number,
  uv: (x: number, distance: number) => [number, number],
  only?: Stretch,
  paint: Paint = 0xffffff,
) {
  for (const piece of pieces(ride)) {
    if (!only) {
      extrude(
        s,
        ride,
        piece,
        piece.from,
        piece.to,
        level(ride, lift),
        paint,
        0,
        uv,
      );
      continue;
    }
    const [from, to] = only.map((i) => ride.path.marks[i]!) as [number, number];
    // The last piece goes on past the start line.
    for (const lap of [0, ride.length])
      if (from + lap >= piece.from && to + lap <= piece.to)
        extrude(
          s,
          ride,
          piece,
          from + lap,
          to + lap,
          level(ride, lift),
          paint,
          0,
          (x, distance) => uv(x, distance - lap),
        );
  }
}
/** Finds out how light the road is. Nothing draws it. */
export function lightSheet(ride: Ride) {
  const s = new Sculpt();
  layer(s, ride, 0.035, () => [0, 0]);
  return s;
}
/** Heights of the layers above the road. */
const AIR = [0.1, 0.7, 1.4, 2.2, 3.1];
const LAYERS: Record<Flow, number[]> = {
  water: [0.06],
  rollers: [0.06],
  steam: AIR,
  wind: AIR,
};
export function jetSheet(ride: Ride, jet: Stretch, flow: Flow) {
  const s = new Sculpt();
  const from = ride.path.marks[jet[0]]!;
  for (const [i, lift] of LAYERS[flow].entries())
    layer(
      s,
      ride,
      lift,
      (x, distance) => [(2 * x) / ride.width, distance - from],
      jet,
      [i / AIR.length, 1, 1],
    );
  return s;
}

/** Finds the light on the road in the light sheet's own list of corners. */
export function lightOnRoad(ride: Ride, light: Float32Array) {
  const row = 2 * COLUMNS + 1;
  let first = 0;
  const grids = pieces(ride).map(({ from, to }) => {
    const panels = Math.ceil((to - from) / PANEL - 1e-6);
    const grid = { from, to, panels, first };
    first += (panels + 1) * row;
    return grid;
  });
  return (distance: number, offset: number, channel: number) => {
    const d = wrap(distance, ride.length);
    // In a leap, take the light at the edge it left.
    let best = grids[0]!,
      at = 0,
      nearest = Infinity;
    for (const grid of grids)
      for (const lap of [d, d + ride.length]) {
        const inside = Math.min(grid.to, Math.max(grid.from, lap));
        const off = Math.abs(lap - inside);
        if (off >= nearest) continue;
        nearest = off;
        best = grid;
        at = ((inside - grid.from) / (grid.to - grid.from)) * grid.panels;
      }
    const i = Math.min(best.panels - 1, Math.floor(at)),
      t = at - i;
    const x = Math.min(
      row - 1.001,
      Math.max(0, (offset / half(ride) + 1) * COLUMNS),
    );
    const j = Math.floor(x),
      u = x - j;
    const get = (a: number, b: number) =>
      light[(best.first + a * row + b) * 4 + channel]!;
    const near = get(i, j) + (get(i, j + 1) - get(i, j)) * u,
      far = get(i + 1, j) + (get(i + 1, j + 1) - get(i + 1, j)) * u;
    return near + (far - near) * t;
  };
}

/** Fine spray hanging in the air round the camera's way. It stands still, so it
 * rushes past exactly as fast as the bar moves. */
export function streaks(scene: Scene, ride: Ride) {
  const material = new ShaderMaterial(
    "streaks",
    scene,
    {
      vertexSource: `
      precision highp float;
      attribute vec3 position;
      attribute vec4 color;
      attribute vec2 uv;
      uniform mat4 worldViewProjection;
      varying vec3 wp;
      varying vec3 paint;
      varying vec2 st;
      void main(){
        wp=position;
        paint=color.rgb;
        st=uv;
        gl_Position=worldViewProjection*vec4(position,1.);
      }`,
      fragmentSource: `
      precision highp float;
      varying vec3 wp;
      varying vec3 paint;
      varying vec2 st;
      uniform vec3 cameraPosition;
      uniform float strength;
      void main(){
        float d=length(cameraPosition-wp);
        float ends=smoothstep(0.,.3,st.y)*(1.-smoothstep(.7,1.,st.y));
        float far=1.-smoothstep(30.,65.,d);
        float near=smoothstep(.5,2.5,d);
        gl_FragColor=vec4(paint,strength*ends*far*near);
      }`,
    },
    {
      attributes: ["position", "color", "uv"],
      uniforms: ["worldViewProjection", "cameraPosition", "strength"],
      needAlphaBlending: true,
    },
  );
  material.backFaceCulling = false;
  material.setFloat("strength", 0);
  const s = new Sculpt();
  const rand = seedRandom(16);
  const a = frame(),
    b = frame();
  for (let d = 0; d < ride.length; d += STREAKS) {
    const angle = rand() * TAU,
      reach = 3 + rand() * 6,
      long = 3 + rand() * 4;
    const cos = Math.cos(angle),
      sin = Math.sin(angle);
    const x = cos * reach,
      y = EYE + sin * reach;
    if (y < 1) continue;
    ride.path.sample(d, a);
    ride.path.sample(d + long, b);
    // Each one faces the middle of the camera's way.
    const w = 0.03;
    s.quad(
      place(a, x - sin * w, y + cos * w),
      place(a, x + sin * w, y - cos * w),
      place(b, x + sin * w, y - cos * w),
      place(b, x - sin * w, y + cos * w),
      a.up,
      rgb(0xf6fafb),
    );
  }
  const mesh = s.mesh(scene, material, "streaks");
  mesh.freezeWorldMatrix();
  return { mesh, material };
}
