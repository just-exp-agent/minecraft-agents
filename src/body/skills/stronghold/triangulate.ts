// Stronghold triangulation: an eye of ender gives one bearing; two throws from different points
// intersect at the stronghold's staircase chunk. Pure math, testable without a server.
export interface XZ {
  readonly x: number
  readonly z: number
}

export interface ThrowSample extends XZ {
  /** Degrees from +x towards +z, the same convention as atan2(dz, dx). */
  readonly bearingDeg: number
}

export interface StrongholdEstimate {
  readonly x: number
  readonly z: number
  readonly distanceFromFirst: number
  readonly distanceFromSecond: number
}

/** Bearing from `from` to `to` in degrees, +x = 0, +z = 90. */
export function bearingDegrees(from: XZ, to: XZ): number {
  return (Math.atan2(to.z - from.z, to.x - from.x) * 180) / Math.PI
}

/** Bearing of a thrown eye from the first and last sampled positions. */
export function bearingFromSamples(points: readonly XZ[]): number | null {
  const first = points[0]
  const last = points.at(-1)
  if (!first || !last) return null
  if (first.x === last.x && first.z === last.z) return null
  return bearingDegrees(first, last)
}

/** Intersects the two eye-bearing rays; null when they are parallel or point away from each other. */
export function triangulate(first: ThrowSample, second: ThrowSample): StrongholdEstimate | null {
  const radians = (degrees: number) => (degrees * Math.PI) / 180
  const ux = Math.cos(radians(first.bearingDeg))
  const uz = Math.sin(radians(first.bearingDeg))
  const vx = Math.cos(radians(second.bearingDeg))
  const vz = Math.sin(radians(second.bearingDeg))
  const determinant = ux * vz - uz * vx
  if (Math.abs(determinant) < 1e-9) return null
  const dx = second.x - first.x
  const dz = second.z - first.z
  const alongFirst = (dx * vz - dz * vx) / determinant
  const alongSecond = (dx * uz - dz * ux) / determinant
  if (alongFirst <= 0 || alongSecond <= 0) return null
  return {
    x: first.x + alongFirst * ux,
    z: first.z + alongFirst * uz,
    distanceFromFirst: alongFirst,
    distanceFromSecond: alongSecond,
  }
}
