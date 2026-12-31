import { Ajv2020 } from "ajv/dist/2020";

export type Room = "bathroom" | "kitchen" | "office";
export type Feature = "bubble" | "pad" | "ramp" | "sticky" | "block" | "sweep";

/** A circuit that climbs, banks and leaps. */
export interface Circuit {
  id: string;
  title: string;
  room: Room;
  width: number;
  laps: number;
  /** Full race times, in seconds, for gold, silver and bronze. */
  targets: [number, number, number];
  /** Control points: X, Z, elevation and the bank in degrees. A positive bank
   * lowers the right side. The final point connects to the first. */
  points: [number, number, number, number][];
  ride: {
    /** Cruising speed and grip for every soap. Their own are about 30 and 1. */
    speed: number;
    grip: number;
    /** Water that carries the bar, from one control point to another. */
    jets: [number, number][];
    /** Gaps with no road. */
    leaps: [number, number][];
  };
  /** Distance in thousandths of one lap, lateral position in half widths. */
  features: [Feature, number, number][];
}

const number = (minimum: number, maximum: number) => ({
  type: "number",
  minimum,
  maximum,
});
const rooms: Room[] = ["bathroom", "kitchen", "office"];
const tuple = (...items: object[]) => ({
  type: "array",
  minItems: items.length,
  maxItems: items.length,
  prefixItems: items,
});
const stretches = {
  type: "array",
  maxItems: 12,
  items: tuple(
    { type: "integer", minimum: 0, maximum: 255 },
    { type: "integer", minimum: 0, maximum: 255 },
  ),
};
/** Building the road and its light takes longer for each metre. */
const LONGEST = 4096;
/** Road around the line that the grid and the camera behind it need. */
const GRID = 30;
/** Road that a thing needs behind it and ahead of it. A bar off a ramp flies
 * this far at full speed, and the water of a pad runs on down the road. */
const CLEAR = 10;
const FLIGHT = 70;
const STREAM = 40;
const schema = new Ajv2020().compile<Circuit[]>({
  type: "array",
  minItems: 1,
  maxItems: 24,
  items: {
    type: "object",
    additionalProperties: false,
    required: [
      "id",
      "title",
      "room",
      "width",
      "laps",
      "targets",
      "points",
      "ride",
      "features",
    ],
    properties: {
      id: { type: "string", pattern: "^[a-z][a-z0-9-]{1,39}$" },
      title: { type: "string", pattern: "^[a-zA-Z0-9 ]{2,32}$" },
      room: { enum: rooms },
      laps: { type: "integer", minimum: 1, maximum: 5 },
      width: number(12, 26),
      targets: {
        type: "array",
        minItems: 3,
        maxItems: 3,
        items: number(10, 1800),
      },
      points: {
        type: "array",
        minItems: 6,
        maxItems: 256,
        items: tuple(
          number(-500, 500),
          number(-500, 500),
          number(-20, 100),
          number(-70, 70),
        ),
      },
      ride: {
        type: "object",
        additionalProperties: false,
        required: ["speed", "grip", "jets", "leaps"],
        properties: {
          speed: number(20, 60),
          grip: number(0.5, 4),
          jets: stretches,
          // The road is built from one landing to the next leap.
          leaps: { ...stretches, minItems: 1 },
        },
      },
      features: {
        type: "array",
        maxItems: 100,
        items: {
          type: "array",
          minItems: 3,
          maxItems: 3,
          prefixItems: [
            {
              type: "string",
              enum: ["bubble", "pad", "ramp", "sticky", "block", "sweep"],
            },
            number(10, 970),
            number(-0.84, 0.84),
          ],
        },
      },
    },
  },
});

function checkRoad({ points, ride, features }: Circuit, at: string) {
  let length = 0;
  const marks: number[] = [];
  for (const [j, p] of points.entries()) {
    const q = points[(j + 1) % points.length]!;
    const flat = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const gap = Math.hypot(flat, q[2] - p[2]);
    if (gap < 10 || gap > 30 || Math.abs(q[2] - p[2]) > flat * 1.5)
      throw new Error(`Unsafe spacing or slope at ${at}/points/${j}`);
    marks.push(length);
    length += gap;
  }
  if (length > LONGEST) throw new Error(`Too long at ${at}/points`);
  const taken = [...ride.jets, ...ride.leaps].sort((a, b) => a[0] - b[0]);
  for (const [j, [from, to]] of taken.entries())
    if (from >= to || to >= points.length || from < (taken[j - 1]?.[1] ?? 0))
      throw new Error(`Unsafe jet or leap at ${at}/ride, point ${from}`);
  // The road is built from one landing to the next, in this order.
  for (const [j, [from, to]] of ride.leaps.entries()) {
    if (from < (ride.leaps[j - 1]?.[1] ?? 0))
      throw new Error(`Unordered leaps at ${at}/ride/leaps/${j}`);
    if (marks[from]! < GRID || marks[to]! > length - GRID)
      throw new Error(`No road for the grid at ${at}/ride/leaps/${j}`);
  }
  for (const [j, [kind, place]] of features.entries()) {
    const d = (place / 1000) * length;
    const ahead = kind === "ramp" ? FLIGHT : kind === "pad" ? STREAM : CLEAR;
    if (
      ride.leaps.some(
        ([from, to]) => d + ahead > marks[from]! && d - CLEAR < marks[to]!,
      )
    )
      throw new Error(`Too near a leap at ${at}/features/${j}`);
  }
}

/** Circuit recipes contain data only. No asset paths, URLs or executable code. */
export function parseCircuits(input: unknown): Circuit[] {
  if (!schema(input)) {
    const issue = schema.errors![0]!;
    throw new Error(
      `Invalid circuit at ${issue.instancePath || "/"} ${issue.message}`,
    );
  }
  const ids = new Set<string>();
  for (const [i, course] of input.entries()) {
    if (ids.has(course.id)) throw new Error(`Duplicate circuit /${i}/id`);
    ids.add(course.id);
    const [gold, silver, bronze] = course.targets;
    if (gold >= silver || silver >= bronze)
      throw new Error(`Unordered targets at /${i}/targets`);
    checkRoad(course, "/" + i);
  }
  return input;
}
