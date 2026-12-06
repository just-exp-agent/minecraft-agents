// throw_eye: throw an eye of ender, sample the eye entity's flight and return its bearing. The
// caller combines two throws with triangulate().
import { failed, succeeded, type SkillResult } from '../../../contracts/index.js'
import { withTimeout } from '../../../runtime/index.js'
import { awaitAbortable } from '../prototype/abortable.js'
import { type BodyContext } from '../../context.js'
import { bearingFromSamples, type XZ } from './triangulate.js'

const SAMPLE_MS = 100
const FLIGHT_MS = 2_500
const EQUIP_TIMEOUT_MS = 5_000

export interface ThrowEyeOut {
  readonly origin: XZ
  readonly bearingDeg: number
  readonly samples: number
}

/** Throws one eye of ender and returns the bearing of its flight. */
export async function throwEye(ctx: BodyContext): Promise<SkillResult<ThrowEyeOut>> {
  const started = ctx.clock.now()
  const took = () => ctx.clock.now() - started
  if (ctx.signal?.aborted) return failed('CANCELLED', 'throw_eye cancelled', 0)
  const eye = ctx.bot.inventory.items().find((item) => item.name === 'ender_eye')
  if (!eye) return failed('NO_MATERIAL', 'Need an eye of ender', 0)
  try {
    await awaitAbortable(
      () => withTimeout(ctx.bot.equip(eye, 'hand'), EQUIP_TIMEOUT_MS, 'equip eye of ender'),
      ctx.signal,
    )
  } catch {
    return failed('NO_TOOL', 'Could not equip the eye of ender', took())
  }
  const origin = { x: Math.floor(ctx.bot.entity.position.x), z: Math.floor(ctx.bot.entity.position.z) }
  const before = new Set(Object.keys(ctx.bot.entities))
  ctx.bot.activateItem()
  const points: XZ[] = []
  for (let elapsed = 0; elapsed < FLIGHT_MS; elapsed += SAMPLE_MS) {
    const flight = Object.entries(ctx.bot.entities).find(
      ([id, entity]) => !before.has(id) && entity.name === 'eye_of_ender',
    )?.[1]
    if (flight) points.push({ x: flight.position.x, z: flight.position.z })
    await ctx.clock.sleep(SAMPLE_MS)
  }
  const bearingDeg = bearingFromSamples(points)
  if (bearingDeg === null) {
    return failed('TARGET_GONE', `The eye broke before ${points.length} samples`, took())
  }
  return succeeded({ origin, bearingDeg, samples: points.length }, took())
}
