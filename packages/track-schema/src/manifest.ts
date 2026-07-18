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

export interface TrackScene {
  visualModel: string;
  collisionModel: string;
  units: "meters";
  upAxis: "Y";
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

export interface TrackManifest {
  format: "soaptrack";
  formatVersion: string;
  metadata: TrackMetadata;
  scene: TrackScene;
  startGrid: TrackTransform[];
  route: TrackRoute;
  checkpoints: TrackCheckpoint[];
  respawnPoints: TrackRespawnPoint[];
  /** Reserved in format 1.0; validated structurally but never interpreted. */
  surfaces?: unknown[];
  hazards?: unknown[];
  bounds?: unknown;
  performance?: unknown;
}
