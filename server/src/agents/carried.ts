import { open, seal, type Keys } from '../seal.ts'

/** What it takes to close them. */
type Holder = Keys & { readonly GOOGLE_CLIENT_ID?: string }

/** What the person's browser carries from our page to the storage and back: what the agent has asked, as it was asked. */
export interface Asked { readonly client: string; readonly to: string; readonly state: string | null; readonly challenge: string; readonly write: boolean; readonly until: number }
interface Common { readonly grant: string; readonly client: string; readonly place: string; readonly write: boolean }
/** Good once and for a minute. In it is the code of the storage, that is good once too: nothing that lasts has been given yet. */
export interface Code extends Common { readonly to: string; readonly challenge: string; readonly code: string; readonly until: number }
/** The short permission of the storage, and until when. */
export interface Access extends Common { readonly token: string; readonly until: number }
/** The long permission of the storage, and how many times it has been renewed. */
export interface Refresh extends Common { readonly long: string; readonly turn: number }

interface Carried { readonly 'agent-ask': Asked; readonly 'agent-code': Code; readonly 'agent-access': Access; readonly 'agent-refresh': Refresh }

/**
 * Everything an agent holds is a box that only this server opens. Each kind opens only as what it is, on the server where it was closed, and `bound` can tie it to something more.
 * It keeps nothing of what is in them.
 */
const tied = (env: Holder, own: string, bound: string): string => `${own}|${env.GOOGLE_CLIENT_ID ?? ''}|${bound}`
export const close = <K extends keyof Carried>(env: Holder, own: string, kind: K, what: Carried[K], bound = ''): Promise<string> => seal(env, kind, JSON.stringify(what), tied(env, own, bound))
export async function reopen<K extends keyof Carried>(env: Holder, own: string, kind: K, box: unknown, bound = ''): Promise<Carried[K] | null> {
  const s = typeof box === 'string' ? await open(env, kind, box, tied(env, own, bound)) : null
  return s === null ? null : JSON.parse(s) as Carried[K]
}
export const seconds = (): number => Math.floor(Date.now() / 1000)
