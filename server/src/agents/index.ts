import type { Env } from '../env.ts'
import { Refusal } from '../refusal.ts'
import { READ, WRITE, answered, ask, back, form } from './enter.ts'
import { mcp } from './mcp.ts'
import { sorry } from './page.ts'
import { FIRST, places } from './storages.ts'
import { end, no, token } from './token.ts'

const RESOURCE = '/.well-known/oauth-protected-resource', SERVER = '/.well-known/oauth-authorization-server'
const PATHS = new Set([RESOURCE, `${RESOURCE}/mcp`, SERVER, '/agents/enter', '/agents/back', '/agents/token', '/agents/end', '/mcp'])

export const agentsReady = (env: Env): boolean => env.AGENTS === 'on' && places[FIRST]!.ready(env)

export interface Around { readonly on: boolean; readonly pages: readonly string[]; /** Counts how often. It throws when it is too much. */ address(): Promise<void>; agent(grant: string): Promise<void> }

/**
 * Claude, or another agent, in the spaces of the person who lets it in. It comes in as MCP says (OAuth 2.1): the agent presents itself with a page of its own, the person
 * sees who it is and says yes, here and then in the window of the storage. `null`: it is not something of this part.
 */
export async function agents(q: Request, env: Env, { on, pages, address, agent }: Around): Promise<Response | null> {
  const { pathname, origin: own } = new URL(q.url), get = q.method === 'GET', post = q.method === 'POST'
  if (!PATHS.has(pathname)) return null
  if (!on) throw new Refusal('off')
  switch (pathname) {
    case RESOURCE: case `${RESOURCE}/mcp`: if (get) return Response.json({ resource: `${own}/mcp`, authorization_servers: [own], scopes_supported: [READ, WRITE], bearer_methods_supported: ['header'], resource_name: 'spaces' }); break
    case SERVER: if (get) return Response.json({
      issuer: own, authorization_endpoint: `${own}/agents/enter`, token_endpoint: `${own}/agents/token`, revocation_endpoint: `${own}/agents/end`,
      scopes_supported: [READ, WRITE], response_types_supported: ['code'], response_modes_supported: ['query'], grant_types_supported: ['authorization_code', 'refresh_token'],
      token_endpoint_auth_methods_supported: ['none'], revocation_endpoint_auth_methods_supported: ['none'], code_challenge_methods_supported: ['S256'],
      client_id_metadata_document_supported: true, authorization_response_iss_parameter_supported: true,
    }); break
    case '/agents/enter': case '/agents/back': {
      if (!get && !(post && pathname === '/agents/enter')) break
      try { await address(); return await (post ? answered(q, env, own, await form(q)) : pathname === '/agents/back' ? back(q, env, own) : ask(q, env, own)) } catch { return sorry(q, 'agentFailed') }
    }
    case '/agents/token': case '/agents/end': {
      if (!post) break
      try { const f = await form(q); return await (pathname === '/agents/end' ? end(env, own, f) : token(env, own, f, agent)) } catch (e) {
        const why = e instanceof Refusal ? e.why : 'busy'
        return why === 'bad' ? no('invalid_request') : why === 'ended' || why === 'scope' ? no('invalid_grant') : why === 'slow' ? no('slow_down', 429) : no('temporarily_unavailable', 503)
      }
    }
    case '/mcp': return mcp(q, env, own, pages, agent)
  }
  return new Response(null, { status: 405 })
}
