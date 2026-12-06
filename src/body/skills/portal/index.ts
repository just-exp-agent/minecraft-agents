// Portal skills: build and light an obsidian Nether portal, then enter and leave it.
import { z } from 'zod'
import type { BodyContext } from '../../context.js'
import type { SkillRegistry } from '../../skill-registry.js'
import { buildPortal } from './build-portal.js'
import { usePortal } from './use-portal.js'

const SECONDS_PER_FRAME_BLOCK = 3
const SECONDS_PER_TRAVEL = 90

const BuildPortalArgs = z.object({
  axis: z.enum(['x', 'z']).optional(),
})

const UsePortalArgs = z.object({
  both: z.boolean().optional(),
})

/** Registers the portal skills on the body's skill registry. */
export function registerPortalSkills(registry: SkillRegistry<BodyContext>) {
  return {
    buildPortal: registry.register({
      name: 'build_portal_obsidian',
      description: 'Build and light a Nether portal from an obsidian frame',
      args: BuildPortalArgs,
      preconditions: () => [],
      estimate: () => ({ seconds: SECONDS_PER_FRAME_BLOCK * 14 }),
      run: (ctx, args, signal) => {
        const here = ctx.bot.entity.position
        const origin = {
          x: Math.floor(here.x) + 2,
          y: Math.floor(here.y) + 1,
          z: Math.floor(here.z),
        }
        return buildPortal({ ...ctx, signal }, origin, args.axis ?? 'x')
      },
    }),
    usePortal: registry.register({
      name: 'use_portal',
      description: 'Enter the nearest Nether portal and optionally come back',
      args: UsePortalArgs,
      preconditions: () => [],
      estimate: () => ({ seconds: SECONDS_PER_TRAVEL }),
      run: (ctx, args, signal) => usePortal({ ...ctx, signal }, args),
    }),
  }
}
