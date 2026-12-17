/** GEO_LADDER=off restores the old behavior (sheet district + first ward mentioned, no coast rule).
 *  Lives in its own module so placement.ts can use it without importing resolveLocation.ts (which imports placement.ts). */
export function geoLadderOn(): boolean { return process.env.GEO_LADDER !== 'off'; }
