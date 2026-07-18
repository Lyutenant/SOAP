/**
 * Minimal mutable vector math for the fixed-step simulation.
 * All operations write in place so the physics loop allocates nothing.
 */
export interface MutableVec3 {
  x: number;
  y: number;
  z: number;
}

export function vec3(x = 0, y = 0, z = 0): MutableVec3 {
  return { x, y, z };
}

export function set(
  out: MutableVec3,
  x: number,
  y: number,
  z: number,
): MutableVec3 {
  out.x = x;
  out.y = y;
  out.z = z;
  return out;
}

export function copy(out: MutableVec3, a: MutableVec3): MutableVec3 {
  return set(out, a.x, a.y, a.z);
}

/** out += a * s */
export function addScaled(
  out: MutableVec3,
  a: MutableVec3,
  s: number,
): MutableVec3 {
  out.x += a.x * s;
  out.y += a.y * s;
  out.z += a.z * s;
  return out;
}

export function scale(out: MutableVec3, s: number): MutableVec3 {
  out.x *= s;
  out.y *= s;
  out.z *= s;
  return out;
}

export function dot(a: MutableVec3, b: MutableVec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function length(a: MutableVec3): number {
  return Math.sqrt(dot(a, a));
}
