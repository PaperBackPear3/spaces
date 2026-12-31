import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { convertV4MiniflareOptions, Miniflare, type MiniflareOptions, type V4MiniflareOptions } from 'miniflare'
import { unstable_getMiniflareWorkerOptions as options } from 'wrangler'
import type { FakeGoogle } from './google.ts'

const here = (f: string): string => fileURLToPath(new URL(`../${f}`, import.meta.url))
export const KEY_A = Buffer.alloc(32, 1).toString('base64'), KEY_B = Buffer.alloc(32, 2).toString('base64')

export interface Place {
  readonly google: FakeGoogle
  /** Whatever is asked to the storage. */
  readonly drive?: (q: Request) => Promise<Response>
  /** The page with which an agent presents itself. `null`: there is no such site. */
  readonly site?: (q: Request) => Response | null
  readonly port?: number
  readonly vars?: Readonly<Record<string, string>>
  /** Code to put before the server's own: to see that what it writes would be heard. */
  readonly before?: string
}

/**
 * The server on this computer: Cloudflare's own runtime and the settings of `wrangler.jsonc`, with a Google that is not there.
 * Whatever the server asks to somebody else than Google makes the test fail.
 */
export async function local({ google, drive, site, port = 0, vars = {}, before = '' }: Place): Promise<{ url: string; asked: string[]; out(): string; change(vars: Readonly<Record<string, string>>): Promise<void>; stop(): Promise<void> }> {
  const { outputFiles } = await build({ entryPoints: [here('src/index.ts')], bundle: true, write: false, format: 'esm', target: 'es2024', external: ['cloudflare:workers'] })
  const { workerOptions } = options(here('wrangler.jsonc'), 'test')
  const asked: string[] = []
  let written = ''
  const make = (more: Readonly<Record<string, string>>): MiniflareOptions => ({ ...convertV4MiniflareOptions({
    ...(workerOptions as object), name: 'spaces', stripCfConnectingIp: false, port, host: '127.0.0.1', modules: [{ type: 'ESModule', path: 'index.js', contents: before + outputFiles[0]!.text }],
    bindings: { ...(workerOptions as unknown as { bindings?: Record<string, string> }).bindings, GOOGLE_CLIENT_ID: google.client.id, GOOGLE_CLIENT_SECRET: google.client.secret, SEAL_KEY_A: KEY_A, ...vars, ...more },
    handleStructuredLogs(l: unknown) { written += JSON.stringify(l) },
    outboundService: async (q: Request) => {
      const u = new URL(q.url); asked.push(`${q.method} ${u.href}`)
      if (u.origin === 'https://oauth2.googleapis.com') return google.fetch(q)
      if (u.origin === 'https://www.googleapis.com' && drive) return drive(q)
      return site?.(q) ?? new Response('nobody', { status: 599 })
    },
  } as unknown as V4MiniflareOptions), telemetry: { enabled: false } })
  const m = new Miniflare(make({}))
  const url = (await m.ready).origin
  return { url, asked, out: () => written, change: (v) => m.setOptions(make(v)), stop: () => m.dispose() }
}
