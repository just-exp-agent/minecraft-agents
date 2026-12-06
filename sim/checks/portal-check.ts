// Live check for build_portal_obsidian and use_portal: builds a 10-obsidian frame on a platform,
// lights it, goes to the Nether and comes back with two use_portal calls.
// Needs the server on 25565/25575.
import { errorMessage } from '../../src/runtime/index.js'
import { startCheck } from './index.js'

const X = 400
const Y = 70
const Z = 400

const kit = await startCheck('Porter')
const run = (command: string) => kit.world.console.query(command)

try {
  await run('gamemode survival Porter')
  await run('clear Porter')
  await run('give Porter obsidian 10')
  await run('give Porter flint_and_steel 1')
  await run('give Porter iron_pickaxe 1')
  await run(`forceload add ${X} ${Z}`)
  await run(`tp Porter ${X} ${Y} ${Z}`)
  await kit.world.clock.sleep(2000)
  await run(`forceload remove ${X} ${Z}`)
  await run(`fill ${X - 5} ${Y - 4} ${Z - 5} ${X + 7} ${Y - 2} ${Z + 5} stone`)
  await run(`fill ${X - 4} ${Y - 1} ${Z - 4} ${X + 6} ${Y + 6} ${Z + 4} air`)
  await kit.world.clock.sleep(1000)

  const built = await kit.handle.executeSkill('build_portal_obsidian', {}, { timeoutMs: 180_000 })
  const portalBlocks = kit.handle.bot.findBlocks({
    matching: (block) => block.name === 'nether_portal',
    maxDistance: 16,
    count: 16,
  }).length
  console.log(`portal blocks=${portalBlocks} build=${JSON.stringify(built)}`)

  const entered = await kit.handle.executeSkill('use_portal', {}, { timeoutMs: 5 * 60_000 })
  const inNether = kit.handle.bot.game.dimension.endsWith('the_nether')
  const returned = await kit.handle.executeSkill('use_portal', {}, { timeoutMs: 5 * 60_000 })
  const inOverworld = kit.handle.bot.game.dimension.endsWith('overworld')
  const ok = built.ok && portalBlocks >= 6 && entered.ok && inNether && returned.ok && inOverworld
  console.log(
    `RESULT portal-check ok=${ok} dimensions=${inNether}/${inOverworld} enter=${JSON.stringify(entered)} return=${JSON.stringify(returned)}`,
  )
} catch (err) {
  console.error(`portal-check failed: ${errorMessage(err)}`)
  process.exitCode = 1
} finally {
  kit.handle.bot.quit()
  await kit.world.console.close()
}
