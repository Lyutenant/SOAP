/**
 * Collision filter membership bits. Filtering exists only so the surface
 * raycast (which starts inside the soap) can ignore the soap's own body;
 * every group still collides with every other group.
 */
export const TRACK_FILTER_GROUP = 1;
export const SOAP_FILTER_GROUP = 2;
