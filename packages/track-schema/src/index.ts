import soaptrackSchema from "../../../schemas/soaptrack.schema.json";

export const SOAPTRACK_FORMAT = "soaptrack";

/** The JSON Schema for track.json manifests. Source of truth: schemas/soaptrack.schema.json. */
export { soaptrackSchema };

export type {
  TrackManifest,
  TrackMetadata,
  TrackScene,
  TrackRoute,
  TrackTransform,
  TrackCheckpoint,
  TrackRespawnPoint,
  TrackSurface,
  Vec3Tuple,
} from "./manifest";
export type { TrackValidationError, TrackValidationResult } from "./validate";
export {
  SUPPORTED_FORMAT_MAJOR,
  formatValidationErrors,
  isSafeAssetPath,
  validateTrackManifest,
} from "./validate";
export { parseCircuits } from "./circuit";
export type { Room, Feature, Circuit } from "./circuit";
