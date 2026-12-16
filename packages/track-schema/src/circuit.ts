import { Ajv2020 } from "ajv/dist/2020";
import type { Vec3Tuple } from "./manifest";

export type Room =
  "bath" | "kitchen" | "office" | "laundry" | "toys" | "arcade";
export type Feature = "bubble" | "pad" | "ramp" | "sticky" | "block" | "sweep";

export interface Circuit {
  id: string;
  title: string;
  room: Room;
  width: number;
  laps: number;
  /** Full race times, in seconds, for gold, silver and bronze. */
  targets: [number, number, number];
  /** Control points in X, Z, elevation order. The final point connects to the first. */
  points: Vec3Tuple[];
  /** Distance in thousandths of one lap, lateral position in half widths. */
  features: [Feature, number, number][];
}

const number = (minimum: number, maximum: number) => ({
  type: "number",
  minimum,
  maximum,
});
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
      "features",
    ],
    properties: {
      id: { type: "string", pattern: "^[a-z][a-z0-9-]{1,39}$" },
      title: { type: "string", pattern: "^[a-zA-Z0-9 ]{2,32}$" },
      room: {
        type: "string",
        enum: ["bath", "kitchen", "office", "laundry", "toys", "arcade"],
      },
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
        maxItems: 56,
        items: {
          type: "array",
          minItems: 3,
          maxItems: 3,
          prefixItems: [number(-500, 500), number(-500, 500), number(-20, 45)],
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

/** Built-in circuits have no asset paths, URLs or code. These compact recipes
 * are separate from the public, versioned .soaptrack interchange format. */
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
    for (const [j, p] of course.points.entries()) {
      const q = course.points[(j + 1) % course.points.length]!;
      const gap = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (gap < 15 || gap > 180 || Math.abs(q[2] - p[2]) > gap * 0.38)
        throw new Error(`Unsafe spacing or slope at /${i}/points/${j}`);
    }
  }
  return input;
}
