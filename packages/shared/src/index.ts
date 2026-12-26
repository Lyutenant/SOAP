/** A three-component vector. Loop control points use X, Z, elevation order. */
export type Vec3 = readonly [number, number, number];

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
