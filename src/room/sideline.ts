// World origin of the rim, the playable floor and its walk-in opening.
export const court = { x: 14.1, y: 0.064, z: -9.84 };
export const gateX = court.x - 8.86;
export const gateZ = court.z + 7.96;
export const atCourt = (x: number, z: number) =>
  x > gateX + 0.25 && z > court.z + 5.55 && z < court.z + 9.9;
