import { describe, expect, it } from 'vitest'
import { bearingDegrees, bearingFromSamples, triangulate } from './triangulate.js'

describe('bearingDegrees', () => {
  it('uses +x as zero and +z as ninety degrees', () => {
    expect(bearingDegrees({ x: 0, z: 0 }, { x: 10, z: 0 })).toBeCloseTo(0)
    expect(bearingDegrees({ x: 0, z: 0 }, { x: 0, z: 10 })).toBeCloseTo(90)
    expect(bearingDegrees({ x: 0, z: 0 }, { x: -10, z: 0 })).toBeCloseTo(180)
    expect(bearingDegrees({ x: 0, z: 0 }, { x: 0, z: -10 })).toBeCloseTo(-90)
  })
})

describe('bearingFromSamples', () => {
  it('uses the first and last sample', () => {
    expect(
      bearingFromSamples([
        { x: 0, z: 0 },
        { x: 5, z: 5 },
        { x: 10, z: 0 },
      ]),
    ).toBeCloseTo(0)
  })

  it('returns null for no movement', () => {
    expect(bearingFromSamples([{ x: 1, z: 1 }])).toBeNull()
    expect(
      bearingFromSamples([
        { x: 1, z: 1 },
        { x: 1, z: 1 },
      ]),
    ).toBeNull()
  })
})

describe('triangulate', () => {
  it('intersects two rays from different points', () => {
    const estimate = triangulate({ x: 0, z: 0, bearingDeg: 0 }, { x: 100, z: -100, bearingDeg: 90 })
    expect(estimate).not.toBeNull()
    expect(estimate?.x).toBeCloseTo(100)
    expect(estimate?.z).toBeCloseTo(0)
    expect(estimate?.distanceFromFirst).toBeCloseTo(100)
    expect(estimate?.distanceFromSecond).toBeCloseTo(100)
  })

  it('rejects parallel rays and rays pointing away from the intersection', () => {
    expect(triangulate({ x: 0, z: 0, bearingDeg: 0 }, { x: 10, z: 10, bearingDeg: 0 })).toBeNull()
    expect(triangulate({ x: 0, z: 0, bearingDeg: 0 }, { x: 100, z: 100, bearingDeg: 90 })).toBeNull()
  })
})
