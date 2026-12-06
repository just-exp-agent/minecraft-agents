// Stronghold skills and triangulation: throw eyes, intersect their bearings, fill the portal
// frames. The math is pure and can be reused by scenario code.
import { z } from 'zod'
import { failed } from '../../../contracts/index.js'
import type { BodyContext } from '../../context.js'
import type { SkillRegistry } from '../../skill-registry.js'
import { openEndPortal } from './fill-frames.js'
import { throwEye } from './throw-eye.js'

const EmptyArgs = z.object({})
const THROW_SECONDS = 5
const PORTAL_SECONDS = 180

/** Registers the stronghold skills on the body's skill registry. */
export function registerStrongholdSkills(registry: SkillRegistry<BodyContext>) {
  return {
    throwEye: registry.register({
      name: 'throw_eye',
      description: 'Throw an eye of ender and return the bearing of its flight',
      args: EmptyArgs,
      preconditions: () => [],
      estimate: () => ({ seconds: THROW_SECONDS }),
      run: (ctx, _args, signal) => throwEye({ ...ctx, signal }),
    }),
    triangulate: registry.register({
      name: 'triangulate',
      description: 'Combine two recorded eye bearings into a stronghold estimate',
      args: EmptyArgs,
      preconditions: () => [],
      estimate: () => ({ seconds: 1 }),
      run: () => Promise.resolve(failed('TARGET_GONE', 'No two eye bearings have been recorded', 0)),
    }),
    openEndPortal: registry.register({
      name: 'open_end_portal',
      description: 'Insert eyes into the surrounding end portal frames',
      args: EmptyArgs,
      preconditions: () => [],
      estimate: () => ({ seconds: PORTAL_SECONDS }),
      run: (ctx, _args, signal) => openEndPortal({ ...ctx, signal }),
    }),
  }
}
