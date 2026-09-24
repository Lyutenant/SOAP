/**
 * Typed model of a validated track.json. Produce values of these types only
 * through validateTrackManifest; never by casting raw input.
 * Source of truth: schemas/soaptrack.schema.json.
 */
export type Vec3Tuple = [number, number, number];

export interface TrackTransform {
  position: Vec3Tuple;
  /** Euler angles in degrees, YXZ order. See docs/technical/TRACK_FORMAT.md. */
  rotation: Vec3Tuple;
}

export interface TrackMetadata {
  id: string;
  name: string;
  author: string;
  description?: string;
  recommendedLaps?: number;
}

/**
 * Visual lighting/room preset (format 1.2). Presentation only; it never
 * changes gameplay. Without it the game picks a preset from the id prefix.
 */
export type TrackTheme =
  "bathroom" | "office" | "kitchen" | "bathtub" | "studio";

export interface TrackScene {
  visualModel: string;
  collisionModel: string;
  units: "meters";
  upAxis: "Y";
  /** Defined in format 1.2. */
  theme?: TrackTheme;
}

export interface TrackRoute {
  closedLoop: boolean;
  centerline: Vec3Tuple[];
  trackWidth: number;
}

export interface TrackCheckpoint {
  id: string;
  position: Vec3Tuple;
  rotation: Vec3Tuple;
  width: number;
  height: number;
}

export interface TrackRespawnPoint {
  checkpointId: string;
  position: Vec3Tuple;
  rotation: Vec3Tuple;
}

/**
 * A handling surface, defined in format 1.1: named collision meshes mapped
 * to physics-material friction and per-step handling multipliers. See
 * docs/game-design/SURFACES_AND_HAZARDS.md and docs/technical/TRACK_FORMAT.md.
 */
export interface TrackSurface {
  id: string;
  /** Node names in the collision model this surface applies to. */
  meshes: string[];
  /** Physics-material friction, replacing the loader default for these meshes. */
  friction?: number;
  lateralGripMultiplier?: number;
  forwardDragMultiplier?: number;
  steeringMultiplier?: number;
  boostMultiplier?: number;
}

/**
 * A collectible placed on the track (format 1.2). Driving through it
 * grants one boost charge. `kind` defaults to "boost", the only kind.
 */
export interface TrackPickup {
  position: Vec3Tuple;
  kind?: "boost";
}

/**
 * Medal target times in seconds (format 1.2); a finish at or under a
 * time earns that medal. Validated 0 < gold < silver < bronze.
 */
export interface TrackMedals {
  gold: number;
  silver: number;
  bronze: number;
}

export interface TrackManifest {
  format: "soaptrack";
  formatVersion: string;
  metadata: TrackMetadata;
  scene: TrackScene;
  startGrid: TrackTransform[];
  route: TrackRoute;
  checkpoints: TrackCheckpoint[];
  respawnPoints: TrackRespawnPoint[];
  /** Defined in format 1.1; requires formatVersion minor >= 1 to declare. */
  surfaces?: TrackSurface[];
  /** Defined in format 1.2; requires formatVersion minor >= 2 to declare. */
  pickups?: TrackPickup[];
  /** Defined in format 1.2; requires formatVersion minor >= 2 to declare. */
  medals?: TrackMedals;
  /** Reserved; validated structurally but never interpreted. */
  hazards?: unknown[];
  bounds?: unknown;
  performance?: unknown;
}
