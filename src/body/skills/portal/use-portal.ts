// use_portal: walk into a Nether portal, wait for the dimension change, and optionally come back
// through the linked portal. Returns both coordinates so the caller can remember the link.
import { failed, succeeded, type SkillResult } from '../../../contracts/index.js'
import type { BodyContext } from '../../context.js'
import { travelTo } from '../navigation/travel.js'
import { Vec3 } from 'vec3'
import type { Position } from '../../../runtime/index.js'

const SEARCH_RADIUS = 16
const POLL_MS = 250
// Vanilla blocks another Nether portal use for 15 s after a teleport.
const PORTAL_COOLDOWN_MS = 16_000

export interface UsePortalArgs {
  readonly both?: boolean
}

export interface UsePortalOut {
  readonly from: string
  readonly to: string
  readonly portal: Position
  readonly linked: Position
  readonly returned: boolean
}

function findPortal(ctx: BodyContext) {
  return ctx.bot.findBlock({
    matching: (block) => block.name === 'nether_portal' || block.name === 'end_portal',
    maxDistance: SEARCH_RADIUS,
  })
}

async function stepBack(ctx: BodyContext, portal: Position): Promise<void> {
  try {
    await ctx.bot.lookAt(new Vec3(portal.x + 0.5, portal.y + 1, portal.z + 0.5), true)
  } catch {
    return
  }
  ctx.bot.setControlState('back', true)
  await ctx.clock.sleep(700)
  ctx.bot.setControlState('back', false)
}

function insidePortal(ctx: BodyContext): boolean {
  const position = ctx.bot.entity.position
  const feet = ctx.bot.blockAt(position)
  const head = ctx.bot.blockAt(position.offset(0, 1, 0))
  return (
    feet?.name === 'nether_portal' ||
    head?.name === 'nether_portal' ||
    feet?.name === 'end_portal' ||
    head?.name === 'end_portal'
  )
}

async function standInPortal(ctx: BodyContext, from: string): Promise<boolean> {
  for (let elapsed = 0; elapsed < 12_000; elapsed += POLL_MS) {
    if (ctx.bot.game.dimension !== from) return true
    if (ctx.signal?.aborted) return false
    await ctx.clock.sleep(POLL_MS)
  }
  return ctx.bot.game.dimension !== from
}

async function pushInto(ctx: BodyContext, portal: Position, from: string): Promise<boolean> {
  try {
    await ctx.bot.lookAt(new Vec3(portal.x + 0.5, portal.y + 1, portal.z + 0.5), true)
  } catch {
    return false
  }
  ctx.bot.setControlState('forward', true)
  try {
    for (let elapsed = 0; elapsed < 6_000; elapsed += 100) {
      if (ctx.bot.game.dimension !== from) return true
      if (insidePortal(ctx)) break
      if (ctx.signal?.aborted) return false
      if (elapsed % 1_000 === 0) {
        ctx.bot.setControlState('jump', true)
        await ctx.clock.sleep(150)
        ctx.bot.setControlState('jump', false)
      }
      await ctx.clock.sleep(100)
    }
  } finally {
    ctx.bot.setControlState('forward', false)
    ctx.bot.setControlState('jump', false)
  }
  if (ctx.bot.game.dimension !== from) return true
  if (!insidePortal(ctx)) return false
  return standInPortal(ctx, from)
}

async function walkInto(ctx: BodyContext, portal: Position, from: string): Promise<boolean> {
  if (ctx.bot.game.dimension !== from) return true
  const here = ctx.bot.entity.position
  const distance = Math.hypot(here.x - portal.x, here.z - portal.z)
  if (distance < 2) await stepBack(ctx, portal)
  if (ctx.bot.game.dimension !== from) return true
  if (distance > 6) await travelTo(ctx, { x: portal.x + 0.5, y: portal.y, z: portal.z + 0.5 })
  if (ctx.bot.game.dimension !== from) return true
  return pushInto(ctx, portal, from)
}

/** Enters the nearest portal and optionally returns through the linked one. */
export async function usePortal(
  ctx: BodyContext,
  args: UsePortalArgs = {},
): Promise<SkillResult<UsePortalOut>> {
  const started = ctx.clock.now()
  const took = () => ctx.clock.now() - started
  if (ctx.signal?.aborted) return failed('CANCELLED', 'use_portal cancelled', 0)
  if (ctx.bot.game.dimension.endsWith('the_nether')) {
    await ctx.clock.sleep(PORTAL_COOLDOWN_MS)
  }
  const portalBlock = findPortal(ctx)
  if (!portalBlock) return failed('TARGET_GONE', `No portal within ${SEARCH_RADIUS} blocks`, took())
  const from = ctx.bot.game.dimension
  const portal = { x: portalBlock.position.x, y: portalBlock.position.y, z: portalBlock.position.z }
  if (!(await walkInto(ctx, portal, from))) {
    return failed('TIMEOUT', `Still in ${from} after entering the portal`, took())
  }
  const to = ctx.bot.game.dimension
  const here = ctx.bot.entity.position
  const linked = { x: here.x, y: here.y, z: here.z }
  let returned = false
  if (args.both === true) {
    const back = findPortal(ctx)
    if (!back) return failed('TARGET_GONE', 'The linked portal is not in sight', took())
    const backPosition = { x: back.position.x, y: back.position.y, z: back.position.z }
    returned = await walkInto(ctx, backPosition, to)
  }
  return succeeded({ from, to, portal, linked, returned }, took())
}
