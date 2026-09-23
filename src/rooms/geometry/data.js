// Geometry room. Original vector art and local effects; no remote art or engine files.
// The host sends enemy state and small burst events. Each client draws its own sparks.
/** @type {Record<string, number[]>} */
export const GEO_SPECS = {
  geoDiamond: [1, 85, 10, 120],
  geoWander: [1, 48, 10, 100],
  geoWeaver: [1, 91, 11, 180],
  geoSpinner: [2, 63, 13, 240],
  geoShard: [1, 132, 6, 65],
  geoSnake: [2, 108, 10, 400],
  geoRepulsor: [3, 58, 13, 400],
  geoBlackhole: [10, 0, 16, 1000],
};
// This room's own enemy fields a co-op host sends, after the common ones (net/snapshot.js). Changing the list
// changes the wire format: bump COOP_BUILD (net/state.js).
export const GEO_NET_FIELDS = Object.freeze(
  'gvx gvy geoAge geoDash geoTurn geoActive geoEat geoOwner geoTail'.split(' '),
);
// The room's hints, in order: they flash one at a time over its first 30 seconds, the first during the countdown
// ("T:" becomes the player's room-action key).
export const GEO_HINTS = Object.freeze([
  'READ THE SHAPES',
  'Shoot snake heads. Flank red shields.',
  'Black holes pull enemies into chains.',
  'Survive 75 seconds, then clear the grid.',
]);
