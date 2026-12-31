import { choose } from '../../../src/core/words.ts'
import en from '../../../src/languages/en.ts'
import it from '../../../src/languages/it.ts'
import type { Words } from '../../../src/ports/language.ts'
import { toBase64 } from '../bytes.ts'
import type { Client } from './client.ts'

const ALL = [en, it]
/** The person's language, as their browser says it. */
const spoken = (q: Request): { id: string; words: Words } => {
  const id = choose((q.headers.get('Accept-Language') ?? '').split(',').map((l) => l.split(';')[0]!.trim()), ALL.map((l) => l.id), 'en')
  return ALL.find((l) => l.id === id)!
}
const safe = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** As in the app: paper, one ink, light only. */
const STYLE = `:root{color-scheme:light}*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:20px;background:#f7f1e8;color:#4a4038;font:16px/1.45 ui-rounded,system-ui,sans-serif}
main{width:100%;max-width:400px;background:#fffdf9;border-radius:28px;padding:28px 24px;box-shadow:0 10px 30px #4a40381f}h1{font-size:22px;line-height:1.25;margin:0 0 4px;overflow-wrap:anywhere}.site{color:#7a6d60;margin:0 0 18px;overflow-wrap:anywhere}
ul{margin:0 0 18px;padding:0;list-style:none}li{padding:10px 14px;border-radius:16px;background:#f3ebdf;margin-top:8px}p{margin:0 0 6px;color:#6b5f53;font-size:14px;overflow-wrap:anywhere}form{display:grid;gap:10px;margin-top:20px}
button{font:inherit;font-weight:600;min-height:48px;border:0;border-radius:24px;background:#f3ebdf;color:#4a4038;cursor:pointer}button.yes{background:#4a4038;color:#fffdf9}button:focus-visible{outline:3px solid #d99a6c;outline-offset:2px}`

/** `to`: where the form, and what follows it, may go. Nothing else is loaded, run, or put inside another page. */
async function page(q: Request, inside: (w: Words) => string, status = 200, to = "'none'"): Promise<Response> {
  const { id, words } = spoken(q), hash = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(STYLE)))))
  return new Response(`<!doctype html><html lang="${id}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>spaces</title><style>${STYLE}</style></head><body><main>${inside(words)}</main></body></html>`, {
    status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': `default-src 'none'; style-src 'sha256-${hash}'; form-action ${to}; frame-ancestors 'none'; base-uri 'none'` },
  })
}

export const sorry = (q: Request, why: 'agentLate' | 'agentUnknown' | 'agentFailed'): Promise<Response> => page(q, (w) => `<h1>${safe(w[why])}</h1>`, 400)

export interface Question { readonly client: Client; readonly write: boolean; /** Where one goes afterwards. */ readonly back: string; /** It is a program on this computer: any of them could say this name. */ readonly here: boolean; readonly origins: readonly string[]; readonly closed: string }
/** Who asks, what it will be able to do, where one goes afterwards. Everything about the agent was written by the agent. */
export const question = (q: Request, { client: { name, site }, write, back, here, origins, closed }: Question): Promise<Response> => page(q, (w) => `<h1>${safe(w.agentAsks(name))}</h1><p class="site">${safe(site)}</p>
<ul><li>${safe(w.agentReads)}</li>${write ? `<li>${safe(w.agentWrites)}</li>` : ''}</ul><p>${safe(w.agentSees(name))}</p><p>${safe(here ? w.agentGoesHere(back) : w.agentGoes(back))}</p>
<form method="post" action="/agents/enter"><input type="hidden" name="ask" value="${safe(closed)}"><button class="yes" name="say" value="${write ? 'write' : 'read'}">${safe(w.agentYes)}</button>${write ? `<button name="say" value="read">${safe(w.agentOnlyRead)}</button>` : ''}<button name="say" value="no">${safe(w.agentNo)}</button></form>`, 200, ["'self'", ...origins].join(' '))

/** A number nobody can guess. */
export const drawn = (): string => toBase64(crypto.getRandomValues(new Uint8Array(24)))
