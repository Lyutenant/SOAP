/** A position or Euler rotation as [x, y, z], matching the track format. */
export type Vec3 = readonly [number, number, number];

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
