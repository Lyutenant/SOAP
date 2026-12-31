export function wrap(value: number, length: number) {
  return value - Math.floor(value / length) * length;
}
export function pose() {
  return { x: 0, y: 0, z: 0, yaw: 0, slope: 0, bend: 0 };
}
export type Pose = ReturnType<typeof pose>;
/** What a bar needs to know about the road it's on. */
export interface Road {
  readonly length: number;
  readonly width: number;
  /** Where a distance and an offset are, and how the road runs there. */
  sample(distance: number, out: Pose, offset?: number): Pose;
}
