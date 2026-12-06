import { describe, expect, it } from 'vitest'
import {
  FRAME_BLOCKS,
  INTERIOR_BLOCKS,
  netherLink,
  overworldLink,
  portalFrame,
  portalPlacements,
} from './frame.js'

const origin = { x: 0, y: 64, z: 0 }

describe('portalFrame', () => {
  it('builds a 14-block frame around a 2x3 interior on the x axis', () => {
    const portal = portalFrame(origin, 'x')
    expect(portal.frame).toHaveLength(FRAME_BLOCKS)
    expect(portal.interior).toHaveLength(INTERIOR_BLOCKS)
    expect(portal.frame).toContainEqual({ x: -1, y: 63, z: 0 })
    expect(portal.frame).toContainEqual({ x: 2, y: 67, z: 0 })
    expect(portal.frame).toContainEqual({ x: -1, y: 64, z: 0 })
    expect(portal.interior).toContainEqual({ x: 1, y: 66, z: 0 })
    expect(portal.ignition).toEqual({ x: 0, y: 63, z: 0 })
  })

  it('runs the width along z when asked', () => {
    const portal = portalFrame(origin, 'z')
    expect(portal.frame).toContainEqual({ x: 0, y: 63, z: -1 })
    expect(portal.frame).toContainEqual({ x: 0, y: 67, z: 2 })
    expect(portal.interior).toContainEqual({ x: 0, y: 66, z: 1 })
  })

  it('includes the four corners', () => {
    const frame = portalFrame(origin, 'x').frame
    for (const corner of [
      { x: -1, y: 63, z: 0 },
      { x: 2, y: 63, z: 0 },
      { x: -1, y: 67, z: 0 },
      { x: 2, y: 67, z: 0 },
    ]) {
      expect(frame).toContainEqual(corner)
    }
  })
})

describe('portalPlacements', () => {
  it('places every frame block against an already placed neighbour', () => {
    const placements = portalPlacements(origin, 'x')
    expect(placements).toHaveLength(FRAME_BLOCKS)
    expect(placements[0]).toEqual({
      target: { x: -1, y: 63, z: 0 },
      reference: { x: -1, y: 62, z: 0 },
      face: { x: 0, y: 1, z: 0 },
    })
    const targets = new Set(
      placements.map((placement) => `${placement.target.x},${placement.target.y},${placement.target.z}`),
    )
    expect(targets.size).toBe(FRAME_BLOCKS)
    const topMiddle = placements.find((placement) => placement.target.x === 0 && placement.target.y === 67)
    expect(topMiddle).toMatchObject({
      reference: { x: -1, y: 67, z: 0 },
      face: { x: 1, y: 0, z: 0 },
    })
  })
})

describe('coordinate links', () => {
  it('divides overworld X and Z by eight for the Nether', () => {
    expect(netherLink({ x: 800, y: 64, z: -161 })).toEqual({ x: 100, y: 64, z: -21 })
  })

  it('multiplies Nether X and Z by eight for the Overworld', () => {
    expect(overworldLink({ x: 100, y: 64, z: -21 })).toEqual({ x: 800, y: 64, z: -168 })
  })
})
