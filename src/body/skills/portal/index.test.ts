import { describe, expect, it } from 'vitest'
import type { BodyContext } from '../../context.js'
import { createSkillRegistry } from '../../skill-registry.js'
import { registerPortalSkills } from './index.js'

describe('registerPortalSkills', () => {
  const registry = createSkillRegistry<BodyContext>()
  const skills = registerPortalSkills(registry)

  it('registers build_portal_obsidian and use_portal', () => {
    expect(Object.keys(skills)).toEqual(['buildPortal', 'usePortal'])
    expect(registry.get('build_portal_obsidian')?.name).toBe('build_portal_obsidian')
    expect(registry.get('use_portal')?.name).toBe('use_portal')
  })

  it('validates arguments at the registry boundary', () => {
    expect(skills.buildPortal.prepare({ axis: 'x' }).success).toBe(true)
    expect(skills.buildPortal.prepare({ axis: 'diagonal' }).success).toBe(false)
    expect(skills.usePortal.prepare({ both: true }).success).toBe(true)
    expect(skills.usePortal.prepare({ both: 'yes' }).success).toBe(false)
  })
})
