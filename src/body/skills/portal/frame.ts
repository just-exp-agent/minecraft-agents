// Nether portal frame geometry and coordinate links. A 4x5 frame with its four corners is used so
// every block has a neighbour to place against; the interior is 2x3.
import type { Position } from '../../../runtime/index.js'

export const FRAME_BLOCKS = 14
export const INTERIOR_BLOCKS = 6

export type PortalAxis = 'x' | 'z'

export interface PortalFrame {
  readonly axis: PortalAxis
  /** Bottom-left interior block; the frame is one block outside it on each side. */
  readonly origin: Position
  readonly frame: readonly Position[]
  readonly interior: readonly Position[]
  /** Bottom frame block that is struck with flint and steel. */
  readonly ignition: Position
}

function at(origin: Position, axis: PortalAxis, along: number, y: number): Position {
  return axis === 'x'
    ? { x: origin.x + along, y: origin.y + y, z: origin.z }
    : { x: origin.x, y: origin.y + y, z: origin.z + along }
}

/** Geometry for a portal whose width runs along `axis`, at the given bottom-left interior cell. */
export function portalFrame(origin: Position, axis: PortalAxis): PortalFrame {
  const frame: Position[] = []
  for (let along = -1; along <= 2; along++) {
    frame.push(at(origin, axis, along, -1))
    frame.push(at(origin, axis, along, 3))
  }
  for (const side of [-1, 2]) {
    for (let y = 0; y <= 2; y++) frame.push(at(origin, axis, side, y))
  }
  const interior: Position[] = []
  for (let along = 0; along <= 1; along++) {
    for (let y = 0; y <= 2; y++) interior.push(at(origin, axis, along, y))
  }
  return {
    axis,
    origin,
    frame,
    interior,
    ignition: at(origin, axis, 0, -1),
  }
}

export interface PortalPlacement {
  readonly target: Position
  readonly reference: Position
  readonly face: { readonly x: number; readonly y: number; readonly z: number }
}

/** Placement order with a support block for every frame block (bottom, sides, corners, top middle). */
export function portalPlacements(origin: Position, axis: PortalAxis): readonly PortalPlacement[] {
  const up = { x: 0, y: 1, z: 0 }
  const alongFace = axis === 'x' ? { x: 1, y: 0, z: 0 } : { x: 0, y: 0, z: 1 }
  const placements: PortalPlacement[] = []
  for (let along = -1; along <= 2; along++) {
    const target = at(origin, axis, along, -1)
    placements.push({ target, reference: { x: target.x, y: target.y - 1, z: target.z }, face: up })
  }
  for (const side of [-1, 2]) {
    for (let y = 0; y <= 2; y++) {
      const target = at(origin, axis, side, y)
      placements.push({ target, reference: { x: target.x, y: target.y - 1, z: target.z }, face: up })
    }
  }
  for (const side of [-1, 2]) {
    const target = at(origin, axis, side, 3)
    placements.push({ target, reference: at(origin, axis, side, 2), face: up })
  }
  for (let along = 0; along <= 1; along++) {
    const target = at(origin, axis, along, 3)
    placements.push({ target, reference: at(origin, axis, along - 1, 3), face: alongFace })
  }
  return placements
}

/** The four corners, which a 10-obsidian frame may leave out. */
export function portalCorners(origin: Position, axis: PortalAxis): readonly Position[] {
  return [at(origin, axis, -1, -1), at(origin, axis, 2, -1), at(origin, axis, -1, 3), at(origin, axis, 2, 3)]
}

/** Nether X/Z are Overworld X/Z divided by 8; Y is unchanged. */
export function netherLink(overworld: Position): Position {
  return {
    x: Math.floor(overworld.x / 8),
    y: overworld.y,
    z: Math.floor(overworld.z / 8),
  }
}

/** Overworld X/Z are Nether X/Z multiplied by 8; Y is unchanged. */
export function overworldLink(nether: Position): Position {
  return { x: Math.floor(nether.x * 8), y: nether.y, z: Math.floor(nether.z * 8) }
}
