import { Refusal } from '../refusal.ts'
import type { Check } from './storages.ts'

const API = 'https://www.googleapis.com/drive/v3'

/** The person's own short permission asks Google two things: may I change this file, and who am I. */
export const drive: Check = async ({ file, token }) => {
  if (typeof file !== 'string' || !/^[\w-]{10,100}$/.test(file) || typeof token !== 'string' || !/^[\w.~+/=-]{10,2048}$/.test(token)) throw new Refusal('bad')
  const ask = async <T>(path: string): Promise<T> => {
    let r
    try { r = await fetch(`${API}/${path}`, { headers: { Authorization: `Bearer ${token}` }, redirect: 'manual', signal: AbortSignal.timeout(10_000) }) } catch { throw new Refusal('busy') }
    if (r.ok) return r.json<T>().catch(() => { throw new Refusal('busy') })
    if (r.status === 401) throw new Refusal('ended')
    // Google says 403 also to who asks too much: then it is not a no
    const reason = r.status === 403 ? await r.json<{ error?: { errors?: { reason?: string }[] } }>().then((e) => e.error?.errors?.[0]?.reason ?? '', () => '') : ''
    throw new Refusal(r.status === 404 || (r.status === 403 && !/rateLimit/i.test(reason)) ? 'no' : 'busy')
  }
  const [f, me] = await Promise.all([
    ask<{ id?: unknown; trashed?: unknown; isAppAuthorized?: unknown; capabilities?: { canEdit?: unknown } }>(`files/${file}?fields=id,trashed,isAppAuthorized,capabilities(canEdit)`),
    ask<{ user?: { permissionId?: unknown } }>('about?fields=user(permissionId)'),
  ])
  // who can only look has no hands. A file that is not of the app is not a space
  if (f.id !== file || f.trashed !== false || f.isAppAuthorized !== true || f.capabilities?.canEdit !== true) throw new Refusal('no')
  const person = me.user?.permissionId
  if (typeof person !== 'string' || !/^[\w-]{1,64}$/.test(person)) throw new Refusal('busy')
  return { space: file, person }
}
