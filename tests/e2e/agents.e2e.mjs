// Claude, or another agent, let into one's spaces through our server. That it cannot be fooled is proved in server/tests/agents.test.ts: here is what a person sees.
import { Agent } from '../../server/tests/agent.ts'
import { connect, expect, openSettings, sync, test, together } from './served.mjs'

const enter = (server, google, who) => new Agent(server.url).enter((back) => google.code(who, back))
const written = (hands, text) => expect.poll(async () => (await hands.state()).items.some((i) => i.in === 'Vacanza' && i.text.includes(text)), { timeout: 12_000 })

test('agents: the address is one tap away, only for who has connected a storage', async ({ person, server }) => {
  const anna = await person('anna'), name = 'Copia l’indirizzo per Claude e altri agenti'
  await openSettings(anna); await expect(anna.button('Collega Google Drive')).toBeVisible(); await expect(anna.button(name)).toHaveCount(0); await anna.tap(anna.button('Chiudi le impostazioni'))
  await connect(anna); await anna.page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await openSettings(anna); anna.count = 0; await anna.tap(anna.button(name)); anna.within(1)
  await expect(anna.page.getByText('Copiato', { exact: true })).toBeVisible()
  expect(await anna.page.evaluate(() => navigator.clipboard.readText())).toBe(`${server.url}/mcp`)
})

test('agents: what an agent adds appears by itself to who has the space open, and what they add stays', async ({ person, google, server, drive }) => {
  const { anna, bea } = await together({ person, drive }), claude = await enter(server, google, 'anna')
  const { spaces } = await claude.call('spaces'), space = spaces.find((s) => s.name === 'Vacanza')
  expect(space.shared).toBe(true)
  const { item: card } = await claude.call('add', { space: space.id, type: 'list', text: 'Valigia', lines: ['costume'] })
  for (const who of [anna, bea]) await written(who, 'costume').toBe(true)
  await claude.call('change', { space: space.id, item: card, lines: [{ text: 'crema solare' }] })
  for (const who of [anna, bea]) await written(who, 'crema solare').toBe(true)
  await sync(anna); await sync(bea)
  expect(JSON.stringify(await claude.call('read', { space: space.id }))).toMatch(/costume.*crema solare/)
})

test('agents: the page where one says yes fits the screen, and only what one taps happens @layout', async ({ page, server, google }) => {
  const a = new Agent(server.url)
  await page.goto(a.question())
  await expect(page.getByRole('heading')).toHaveText('Claude chiede di usare i tuoi spazi')
  for (const b of ['Sì, entra con Google', 'Solo leggere', 'No']) { const box = await page.getByRole('button', { name: b, exact: true }).boundingBox(); expect(box.height).toBeGreaterThanOrEqual(44); expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize().height) }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  const asked = google.log.length
  // the site of the agent is not there: that the browser goes to ask it is what counts
  await Promise.all([page.waitForRequest(/^https:\/\/claude\.example\/api\/callback\?error=access_denied&state=its-own/), page.getByRole('button', { name: 'No', exact: true }).click()])
  expect(google.log.length).toBe(asked)
})
