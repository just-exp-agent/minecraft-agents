// open_end_portal: find the twelve end portal frames in a stronghold room, insert an eye into each
// empty frame, and report when the portal activates.
import { Vec3 } from 'vec3'
import { failed, succeeded, type SkillResult } from '../../../contracts/index.js'
import { type Block, type BodyContext } from '../../context.js'
import { travelTo } from '../navigation/travel.js'
import type { Position } from '../../../runtime/index.js'

const FRAME_RADIUS = 32
const FRAME_COUNT = 12
const INTERACT_WAIT_MS = 250
const ACTIVATION_WAIT_MS = 1_500
const OUTSIDE_DISTANCE = 1

export interface OpenPortalOut {
  readonly frames: number
  readonly filled: number
  readonly active: boolean
}

function hasEye(block: Block): boolean {
  // getProperties returns block-state values; the eye state is a bool in minecraft-data.
  const properties = block.getProperties() as Record<string, string | boolean>
  return properties.eye === true || properties.eye === 'true'
}

function centreOf(blocks: readonly Block[]): Position {
  const x = blocks.reduce((sum, block) => sum + block.position.x, 0) / blocks.length
  const y = blocks.reduce((sum, block) => sum + block.position.y, 0) / blocks.length
  const z = blocks.reduce((sum, block) => sum + block.position.z, 0) / blocks.length
  return { x, y, z }
}

function outsidePoint(centre: Position, frame: Block): Position {
  const dx = Math.sign(frame.position.x - centre.x)
  const dz = Math.sign(frame.position.z - centre.z)
  return {
    x: frame.position.x + dx * OUTSIDE_DISTANCE,
    y: frame.position.y,
    z: frame.position.z + dz * OUTSIDE_DISTANCE,
  }
}

async function portalActive(ctx: BodyContext): Promise<boolean> {
  await ctx.clock.sleep(ACTIVATION_WAIT_MS)
  return (
    ctx.bot.findBlocks({
      matching: (block) => block.name === 'end_portal',
      maxDistance: FRAME_RADIUS,
      count: 1,
    }).length > 0
  )
}

/** Inserts eyes into every empty frame of the nearest portal room. */
export async function openEndPortal(ctx: BodyContext): Promise<SkillResult<OpenPortalOut>> {
  const started = ctx.clock.now()
  const took = () => ctx.clock.now() - started
  if (ctx.signal?.aborted) return failed('CANCELLED', 'open_end_portal cancelled', 0)
  const positions = ctx.bot.findBlocks({
    matching: (block) => block.name === 'end_portal_frame',
    maxDistance: FRAME_RADIUS,
    count: FRAME_COUNT,
  })
  const frames = positions
    .map((position) => ctx.bot.blockAt(position))
    .filter((block): block is Block => block !== null && block.name === 'end_portal_frame')
  if (frames.length < FRAME_COUNT) {
    return failed('TARGET_GONE', `Found ${frames.length} of ${FRAME_COUNT} portal frames`, took())
  }
  const centre = centreOf(frames)
  let filled = 0
  for (const frame of frames) {
    if (hasEye(frame)) {
      filled += 1
      continue
    }
    if (ctx.signal?.aborted) return failed('CANCELLED', 'open_end_portal cancelled', took())
    const eye = ctx.bot.inventory.items().find((item) => item.name === 'ender_eye')
    if (!eye) return failed('NO_MATERIAL', `Need ${FRAME_COUNT} eyes of ender`, took())
    try {
      await ctx.bot.equip(eye, 'hand')
      await travelTo(ctx, outsidePoint(centre, frame))
      await ctx.bot.lookAt(
        new Vec3(frame.position.x + 0.5, frame.position.y + 1, frame.position.z + 0.5),
        true,
      )
      await ctx.bot.activateBlock(frame, new Vec3(0, 1, 0))
      await ctx.clock.sleep(INTERACT_WAIT_MS)
      const updated = ctx.bot.blockAt(frame.position)
      if (updated && hasEye(updated)) filled += 1
    } catch {
      return failed(
        'INTERNAL',
        `Could not fill the frame at ${frame.position.x} ${frame.position.y} ${frame.position.z}`,
        took(),
      )
    }
  }
  await ctx.clock.sleep(ACTIVATION_WAIT_MS)
  const active = await portalActive(ctx)
  return filled >= FRAME_COUNT && active
    ? succeeded({ frames: frames.length, filled, active }, took())
    : failed('TARGET_GONE', `Filled ${filled} of ${FRAME_COUNT}; active=${active}`, took())
}
