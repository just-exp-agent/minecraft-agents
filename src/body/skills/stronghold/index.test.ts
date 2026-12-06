import { describe, expect, it } from 'vitest'
import type { BodyContext } from '../../context.js'
import { createSkillRegistry } from '../../skill-registry.js'
import { registerStrongholdSkills } from './index.js'

describe('registerStrongholdSkills', () => {
  const registry = createSkillRegistry<BodyContext>()
  const skills = registerStrongholdSkills(registry)

  it('registers throw_eye, triangulate and open_end_portal', () => {
    expect(Object.keys(skills)).toEqual(['throwEye', 'triangulate', 'openEndPortal'])
    expect(registry.get('throw_eye')?.name).toBe('throw_eye')
    expect(registry.get('triangulate')?.name).toBe('triangulate')
    expect(registry.get('open_end_portal')?.name).toBe('open_end_portal')
  })

  it('accepts an empty argument object', () => {
    expect(skills.throwEye.prepare({}).success).toBe(true)
    expect(skills.openEndPortal.prepare({}).success).toBe(true)
  })
})
