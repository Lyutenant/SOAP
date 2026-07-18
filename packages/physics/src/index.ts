/** Fixed physics step rate. See docs/technical/PHYSICS.md. */
export const PHYSICS_STEP_HZ = 60;

/** Fixed physics step duration in seconds. */
export const PHYSICS_STEP_SECONDS = 1 / PHYSICS_STEP_HZ;

/** World gravity in m/s^2, Y-up. */
export const GRAVITY: readonly [number, number, number] = [0, -9.81, 0];
