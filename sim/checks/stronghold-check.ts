// Live check for open_end_portal: builds a 12-frame ring on the test platform, gives the bot eyes
// and asks it to fill the frames. Needs the server on 25565/25575.
import { errorMessage } from '../../src/runtime/index.js'
import { startCheck } from './index.js'

const CX = 200
const CY = 70
const CZ = 200

function frameRing(cx: number, cz: number) {
  const frames: { x: number; z: number; facing: string }[] = []
  for (let x = cx - 2; x <= cx + 2; x++) {
    for (let z = cz - 2; z <= cz + 2; z++) {
      if (Math.abs(x - cx) !== 2 && Math.abs(z - cz) !== 2) continue
      const facing = z === cz - 2 ? 'south' : z === cz + 2 ? 'north' : x === cx - 2 ? 'east' : 'west'
      frames.push({ x, z, facing })
    }
  }
  return frames
}

const kit = await startCheck('Seeker')
const run = (command: string) => kit.world.console.query(command)

try {
  await run('gamemode survival Seeker')
  await run('clear Seeker')
  await run('give Seeker ender_eye 12')
  await run(`tp Seeker ${CX} ${CY} ${CZ + 5}`)
  await kit.world.clock.sleep(2000)
  await run(`fill ${CX - 4} ${CY - 1} ${CZ - 4} ${CX + 4} ${CY - 1} ${CZ + 4} stone`)
  await run(`fill ${CX - 3} ${CY} ${CZ - 3} ${CX + 3} ${CY + 4} ${CZ + 3} air`)
  for (const frame of frameRing(CX, CZ)) {
    await run(
      `setblock ${frame.x} ${CY} ${frame.z} minecraft:end_portal_frame[facing=${frame.facing},eye=false]`,
    )
  }
  await kit.world.clock.sleep(1000)
  console.log(`frames placed, bot at ${kit.handle.bot.entity.position.toString()}`)

  const opened = await kit.handle.executeSkill('open_end_portal', {}, { timeoutMs: 5 * 60_000 })
  const frames = kit.handle.bot
    .findBlocks({ matching: (block) => block.name === 'end_portal_frame', maxDistance: 16, count: 16 })
    .map((position) => kit.handle.bot.blockAt(position))
    .filter((block) => block !== null)
  const eyes = frames.filter((block) => {
    const properties = block.getProperties() as Record<string, string | boolean>
    return properties.eye === true || properties.eye === 'true'
  }).length
  const active = kit.handle.bot.findBlock({
    matching: (block) => block.name === 'end_portal',
    maxDistance: 16,
  })
  const ok = opened.ok && eyes === 12 && active !== null
  console.log(
    `RESULT stronghold-check ok=${ok} eyes=${eyes}/12 active=${active !== null} skill=${JSON.stringify(opened)}`,
  )
} catch (err) {
  console.error(`stronghold-check failed: ${errorMessage(err)}`)
  process.exitCode = 1
} finally {
  kit.handle.bot.quit()
  await kit.world.console.close()
}
