#!/usr/bin/env node
// Lets Claude, or any other assistant that speaks MCP, propose something for one's spaces. It opens a link with the thing in it: the app shows it, and the person puts it where they want.
// It signs in nowhere, keeps nothing, connects to nobody, and cannot read a space. MCP over stdin and stdout is one JSON message for each line: four of them are all there is to answer.
import { execFile } from 'node:child_process'
import { createInterface } from 'node:readline'

const APP = process.env['SPACES_URL'] ?? 'https://paperbackpear3.github.io/spaces/'
/** Longer links do not open everywhere. */
const LONGEST = 16_000
const VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05']

const TOOL = {
  name: 'add', title: 'Propose something for a space',
  description: 'Opens the spaces app in the browser with a card ready to be placed: a list of things to do when there are lines, otherwise a note. Nothing is written until the person taps "Put it here", in the space they choose. Use it once for each card. It cannot read the spaces, nor tell whether the card was kept.',
  inputSchema: {
    type: 'object', required: ['title'], additionalProperties: false,
    properties: {
      title: { type: 'string', description: 'The name of the list, at most 60 characters; without lines, the text of the note, at most 2000.' },
      lines: { type: 'array', maxItems: 200, items: { type: 'string' }, description: 'One thing to do for each line, short: about 40 characters show on the card.' },
    },
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
}

function linkOf({ title, lines = [] } = {}) {
  if (typeof title !== 'string' || !title.trim() || !Array.isArray(lines) || lines.some((l) => typeof l !== 'string')) throw new Error('"title" has to be a text, and "lines" a list of texts.')
  const q = new URLSearchParams([['add', title], ...lines.map((l) => ['line', l])]), link = `${APP}#${q}`
  if (link.length > LONGEST) throw new Error('Too much for one link: make more cards, or shorter lines.')
  return link
}
/** Without a shell: what is in the link is never a command. */
const open = (link) => new Promise((ok, no) => {
  const [how, ...first] = process.env['SPACES_OPEN']?.split(' ') ?? { darwin: ['open'], win32: ['rundll32', 'url.dll,FileProtocolHandler'] }[process.platform] ?? ['xdg-open']
  execFile(how, [...first, link], (e) => (e ? no(new Error(`The browser did not open. The link is: ${link}`)) : ok()))
})

async function answer({ method, params }) {
  if (method === 'initialize') return { protocolVersion: VERSIONS.includes(params?.protocolVersion) ? params.protocolVersion : VERSIONS[0], capabilities: { tools: {} }, serverInfo: { name: 'spaces', version: '1.0.0' } }
  if (method === 'ping') return {}
  if (method === 'tools/list') return { tools: [TOOL] }
  if (method !== 'tools/call') throw Object.assign(new Error('No such method.'), { code: -32601 })
  if (params?.name !== TOOL.name) throw Object.assign(new Error('No such tool.'), { code: -32602 })
  try { await open(linkOf(params.arguments)); return { content: [{ type: 'text', text: 'The app is open with the card ready. It is written only if the person taps "Put it here".' }] } } catch (e) { return { isError: true, content: [{ type: 'text', text: e.message }] } }
}

const say = (m) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n')
for await (const line of createInterface({ input: process.stdin })) {
  if (!line.trim()) continue
  let m
  try { m = JSON.parse(line) } catch { say({ id: null, error: { code: -32700, message: 'Not JSON.' } }); continue }
  // without an id it is only news, and nobody waits for an answer
  if (m?.id === undefined || !m.method) continue
  try { say({ id: m.id, result: await answer(m) }) } catch (e) { say({ id: m.id, error: { code: e.code ?? -32603, message: e.message } }) }
}
