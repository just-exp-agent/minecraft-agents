// build_portal_obsidian: place a 4x5 obsidian frame and light it. The 14-block frame includes the
// corners so every block can be placed against an already-placed neighbour.
import { Vec3 } from 'vec3'
import { failed, succeeded, type SkillResult } from '../../../contracts/index.js'
import { errorMessage, withTimeout, type Position } from '../../../runtime/index.js'
import { countItems, noteBodyIssue, type BodyContext } from '../../context.js'
import { awaitAbortable } from '../prototype/abortable.js'
import { travelTo } from '../navigation/travel.js'
import {
  FRAME_BLOCKS,
  INTERIOR_BLOCKS,
  portalCorners,
  portalFrame,
  portalPlacements,
  type PortalAxis,
} from './frame.js'

const PLACE_TIMEOUT_MS = 5_000
const LIGHT_WAIT_MS = 3_000
const POLL_MS = 100
const STAND_DISTANCE_BLOCKS = 3
const PORTAL_OBSIDIAN = 10
const TEMP_NEEDED = 4
const TEMP_BLOCK = /^(dirt|cobblestone|stone|netherrack|grass_block)$/
const TEMP_COLLECT_TIMEOUT_MS = 10_000

export interface BuildPortalOut {
  readonly axis: PortalAxis
  readonly origin: Position
  readonly frameBlocks: number
  readonly portalBlocks: number
}

function exact(name: string): RegExp {
  return new RegExp(`^${name}$`)
}

function blockAt(ctx: BodyContext, position: Position) {
  return ctx.bot.blockAt(new Vec3(position.x, position.y, position.z))
}

async function equip(ctx: BodyContext, name: string): Promise<boolean> {
  const item = ctx.bot.inventory.items().find((entry) => entry.name === name)
  if (!item) return false
  if (ctx.bot.heldItem?.name === name) return true
  try {
    await awaitAbortable(
      () => withTimeout(ctx.bot.equip(item, 'hand'), PLACE_TIMEOUT_MS, `equip ${name}`),
      ctx.signal,
    )
    return true
  } catch {
    return false
  }
}

type PlaceResult = { readonly ok: true } | { readonly ok: false; readonly error: string }

async function placeAt(
  ctx: BodyContext,
  target: Position,
  reference: Position,
  face: Vec3,
): Promise<PlaceResult> {
  const targetBlock = blockAt(ctx, target)
  if (targetBlock && targetBlock.name !== 'air' && targetBlock.name !== 'cave_air') {
    return { ok: false, error: `target is ${targetBlock.name}` }
  }
  const referenceBlock = blockAt(ctx, reference)
  if (!referenceBlock || referenceBlock.name === 'air' || referenceBlock.name === 'cave_air') {
    return { ok: false, error: 'no reference block' }
  }
  try {
    await ctx.bot.lookAt(new Vec3(target.x + 0.5, target.y + 0.5, target.z + 0.5), true)
    await awaitAbortable(
      () => withTimeout(ctx.bot.placeBlock(referenceBlock, face), PLACE_TIMEOUT_MS, 'place portal block'),
      ctx.signal,
    )
    return { ok: true }
  } catch (err) {
    return { ok: false, error: errorMessage(err) }
  }
}

function standSpot(origin: Position, axis: PortalAxis): Position {
  return axis === 'x'
    ? { x: origin.x, y: origin.y, z: origin.z + STAND_DISTANCE_BLOCKS }
    : { x: origin.x + STAND_DISTANCE_BLOCKS, y: origin.y, z: origin.z }
}

function positionKey(position: Position): string {
  return `${position.x},${position.y},${position.z}`
}

function inventoryTemps(ctx: BodyContext): string[] {
  return ctx.bot.inventory
    .items()
    .filter((item) => TEMP_BLOCK.test(item.name))
    .flatMap((item) => Array.from({ length: item.count }, () => item.name))
}

async function ensureTemps(ctx: BodyContext, took: () => number): Promise<SkillResult<string[]>> {
  let temps = inventoryTemps(ctx)
  if (temps.length >= TEMP_NEEDED) return succeeded(temps.slice(0, TEMP_NEEDED), took())
  const feet = ctx.bot.entity.position
  const positions = ctx.bot
    .findBlocks({
      matching: (block) => TEMP_BLOCK.test(block.name),
      maxDistance: 8,
      count: TEMP_NEEDED * 2,
    })
    .filter((position) => position.distanceTo(feet) >= 2)
    .slice(0, TEMP_NEEDED)
  for (const position of positions) {
    const block = blockAt(ctx, position)
    if (!block) continue
    try {
      await withTimeout(
        ctx.bot.collectBlock.collect(block),
        TEMP_COLLECT_TIMEOUT_MS,
        'collect temporary frame block',
      )
    } catch (err) {
      noteBodyIssue(ctx, 'portal.temp', err)
    }
  }
  temps = inventoryTemps(ctx)
  if (temps.length < TEMP_NEEDED) {
    return failed('NO_MATERIAL', 'Need four temporary blocks for the frame corners', took())
  }
  return succeeded(temps.slice(0, TEMP_NEEDED), took())
}

interface FramePlan {
  readonly origin: Position
  readonly axis: PortalAxis
  readonly temps: readonly string[]
  readonly started: number
}

async function placeFrame(ctx: BodyContext, plan: FramePlan): Promise<SkillResult<BuildPortalOut> | null> {
  const { origin, axis, temps } = plan
  const took = () => ctx.clock.now() - plan.started
  const corners = new Set(portalCorners(origin, axis).map(positionKey))
  const queue = [...temps]
  for (const placement of portalPlacements(origin, axis)) {
    const material =
      corners.has(positionKey(placement.target)) && queue.length > 0 ? queue.shift() : 'obsidian'
    if (!material || !(await equip(ctx, material))) {
      return failed('NO_MATERIAL', `Could not equip ${material ?? 'a frame material'}`, took())
    }
    const face = new Vec3(placement.face.x, placement.face.y, placement.face.z)
    const placed = await placeAt(ctx, placement.target, placement.reference, face)
    if (!placed.ok) {
      return failed(
        'NO_PATH',
        `Could not place a frame block at ${placement.target.x} ${placement.target.y} ${placement.target.z}: ${placed.error}`,
        took(),
      )
    }
  }
  for (const corner of portalCorners(origin, axis)) {
    const block = blockAt(ctx, corner)
    if (!block || block.name === 'obsidian') continue
    try {
      await withTimeout(ctx.bot.dig(block), PLACE_TIMEOUT_MS, 'remove temporary corner')
    } catch (err) {
      noteBodyIssue(ctx, 'portal.corner', err)
    }
  }
  return null
}

async function lightPortal(
  ctx: BodyContext,
  frame: ReturnType<typeof portalFrame>,
  took: () => number,
): Promise<SkillResult<number>> {
  if (!(await equip(ctx, 'flint_and_steel'))) {
    return failed('NO_MATERIAL', 'Could not equip flint and steel', took())
  }
  const ignition = blockAt(ctx, frame.ignition)
  if (!ignition) return failed('TARGET_GONE', 'The ignition block disappeared', took())
  try {
    await ctx.bot.lookAt(
      new Vec3(frame.ignition.x + 0.5, frame.ignition.y + 0.5, frame.ignition.z + 0.5),
      true,
    )
    await awaitAbortable(() => ctx.bot.activateBlock(ignition), ctx.signal)
  } catch (err) {
    return failed('INTERNAL', `Could not light the portal: ${errorMessage(err)}`, took())
  }
  const deadline = ctx.clock.now() + LIGHT_WAIT_MS
  let lit = 0
  while (ctx.clock.now() < deadline) {
    lit = frame.interior.filter((position) => blockAt(ctx, position)?.name === 'nether_portal').length
    if (lit >= INTERIOR_BLOCKS) break
    await ctx.clock.sleep(POLL_MS)
  }
  return lit >= INTERIOR_BLOCKS
    ? succeeded(lit, took())
    : failed('TARGET_GONE', `Only ${lit} portal blocks lit`, took())
}

/** Places and lights a portal whose bottom-left interior cell is `origin`. */
export async function buildPortal(
  ctx: BodyContext,
  origin: Position,
  axis: PortalAxis,
): Promise<SkillResult<BuildPortalOut>> {
  const started = ctx.clock.now()
  const took = () => ctx.clock.now() - started
  if (ctx.signal?.aborted) return failed('CANCELLED', 'build_portal cancelled', 0)
  const obsidian = countItems(ctx.bot, exact('obsidian'))
  if (obsidian < PORTAL_OBSIDIAN) {
    return failed('NO_MATERIAL', `Need ${PORTAL_OBSIDIAN} obsidian`, took())
  }
  if (countItems(ctx.bot, exact('flint_and_steel')) < 1) {
    return failed('NO_MATERIAL', 'Need flint and steel', took())
  }
  const temps = obsidian >= FRAME_BLOCKS ? succeeded<string[]>([], took()) : await ensureTemps(ctx, took)
  if (!temps.ok) return temps
  const walked = await travelTo(ctx, standSpot(origin, axis))
  if (!walked.ok) return failed(walked.code, walked.detail, took())

  const frame = portalFrame(origin, axis)
  const placementFailure = await placeFrame(ctx, {
    origin,
    axis,
    temps: temps.out,
    started,
  })
  if (placementFailure) return placementFailure
  const lit = await lightPortal(ctx, frame, took)
  if (!lit.ok) return lit
  return succeeded(
    {
      axis,
      origin,
      frameBlocks: frame.frame.length - temps.out.length,
      portalBlocks: lit.out,
    },
    took(),
  )
}
