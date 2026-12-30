import type { Large, Sharing } from '../../ports/storage.ts'
import { words } from '../../core/words.ts'
import { readToken, type Browser } from './browser.ts'
import { FOLDER_TYPE, PERSONAL, type Documents } from './documents.ts'
import { DriveError, isGone, signInAgain } from './errors.ts'
import { http as plain, type DriveFile, type Http } from './http.ts'
import { SCOPE, type Session } from './session.ts'
import { viewer } from './viewer.ts'

export interface Config {
  /** OAuth client of type "Web application". */
  readonly clientId: string
  /** Only for the Picker, restricted to the site. */
  readonly apiKey: string
  /** The project number. */
  readonly appId: string
  /** Our server for staying signed in, if there is one. */
  readonly server?: string | undefined
}

export interface DriveSharing extends Sharing {
  /** `page` is Drive's own page, for a normal link when the browser blocks the new tab. */
  invite(id: string, name: string): Promise<{ link: string; page: string }>
}

/** Done, or one more tap is needed: call `sharing.accept(invite)` from it. */
export type Returned = { readonly id: string } | { readonly invite: string }

interface Pair { readonly doc: string; readonly pack: string }
const parse = (invite: string): Pair | null => {
  const m = /^drive\.([\w-]{10,})\.([\w-]{10,})$/.exec(invite)
  return m ? { doc: m[1]!, pack: m[2]! } : null
}

export function sharing(o: { browser: Browser; session: Session; http: Http; documents: Documents; large: Large; config: Config }): { sharing: DriveSharing; finishRedirect(): Promise<Returned | null> } {
  const { browser, session, http, documents, large, config } = o
  const page = redirectPicker(browser, config.clientId, session.codes)
  /** The invite whose files were just chosen in Google's page, when only the sign-in is missing. */
  let chosen = ''

  /** Both files in a folder of their own: sharing it once shares them both, and nothing else. */
  async function folderFor(id: string, name: string): Promise<{ page: string; link: string; folder: string }> {
    const g = await documents.lookup(id)
    if (!g?.doc || !g.pack) throw new DriveError(words.notOnDriveYet)
    if (!g.doc.ownedByMe || !g.pack.ownedByMe) throw new DriveError(words.onlyOwnerInvites)
    let folder = await documents.stat(g.folder)
    if (!folder) {
      folder = await http.create({ name, mimeType: FOLDER_TYPE, appProperties: { doc: id, kind: 'folder' } })
      documents.put({ doc: id, kind: 'folder' }, folder)
    }
    // from here on others may write in them, labels included
    documents.keep(id)
    for (const [f, label] of [[g.doc, `${name}.json`], [g.pack, `${words.mapPictures(name)}.pack`]] as const) {
      const told = f !== g.doc || f.appProperties?.['folder'] === folder.id, appProperties = { folder: folder.id }
      if (f.parents?.includes(folder.id)) { if (!told) await http.change(f.id, { appProperties }); continue }
      await http.change(f.id, { name: label, ...(!told && { appProperties }) }, { addParents: folder.id, ...(f.parents?.length && { removeParents: f.parents.join(',') }) })
    }
    await large.hold(id, g.all.filter((f) => f.appProperties?.['kind'] === 'big').map((f) => `drive.${f.id}`))
    if (!folder.webViewLink) throw new DriveError(words.noSharingPage)
    const here = browser.location()
    return { folder: folder.id, page: folder.webViewLink, link: `${here.origin}${here.pathname}#invite=drive.${g.doc.id}.${g.pack.id}` }
  }

  const see = async (id: string): Promise<DriveFile | null> => { try { return await http.get(id) } catch (e) { if (isGone(e)) return null; throw e } }

  /** Null when at least one of the two files is still closed to this app. */
  async function join(p: Pair): Promise<{ id: string } | null> {
    const [d, k] = await Promise.all([see(p.doc), see(p.pack)])
    if (!d || !k) return null
    const { id } = await documents.content(d)
    // a map received from somebody would mix with one's own
    if (id === PERSONAL || (await documents.readIndex(k)).doc !== id) throw new DriveError(words.badInvite)
    await documents.admit(id, d, k)
    return { id }
  }

  const anybody = viewer(plain(browser, { key: config.apiKey }))
  const missing = () => new DriveError(words.filesMissing)

  return {
    sharing: {
      invite(id, name) {
        if (id === PERSONAL) return Promise.reject(new DriveError(words.mapIsYours))
        if (!session.signedIn()) return Promise.reject(signInAgain())
        // opened inside the tap, sent to its page later: after a wait the browser would block it
        const tab = browser.openTab()
        return folderFor(id, name).then((r) => { tab.go(r.page); return r }, (e) => { tab.close(); throw e })
      },

      async open(id, name) {
        if (id === PERSONAL) throw new DriveError(words.mapIsYours)
        if (!session.signedIn()) throw signInAgain()
        const { folder, link } = await folderFor(id, name)
        if (!(await http.get(folder)).permissions?.some((p) => p.type === 'anyone')) await http.open(folder)
        return link.replace('#invite=', '#look=')
      },
      async close(id) {
        if (!session.signedIn()) throw signInAgain()
        const g = await documents.lookup(id)
        // the two files as well: somebody may have opened them one by one, in Drive's page
        for (const f of [g?.folder, g?.doc, g?.pack]) for (const p of f ? (await http.get(f.id)).permissions ?? [] : []) if (p.type === 'anyone') try { await http.unshare(f!.id, p.id) } catch (e) { if (!isGone(e)) throw e }
      },
      watch: anybody.watch, watchFile: anybody.watchFile,

      async add(id, name, email, text) {
        if (id === PERSONAL) throw new DriveError(words.mapIsYours)
        if (!session.signedIn()) throw signInAgain()
        if ((await documents.account()).email?.toLowerCase() === email.toLowerCase()) throw new DriveError(words.thatIsYou)
        const { folder, link } = await folderFor(id, name), refused = (e: unknown) => e instanceof DriveError && e.status === 400
        try { await http.share(folder, email, text(link)); return { link, mailed: true } } catch (e) { if (!refused(e)) throw e }
        // Google gives the same refusal when only the mail failed and when the address is wrong: without the mail it tells
        try { await http.share(folder, email); return { link, mailed: false } } catch (e) { throw refused(e) ? new DriveError(words.addressRefused, { status: 400, cause: e }) : e }
      },

      accept(invite) {
        const p = parse(invite)
        if (!p) return Promise.reject(new DriveError(words.badInvite))
        const inside = session.signedIn()
        if (browser.apple && !inside && chosen !== invite) return page.open(invite, p)
        return (inside ? Promise.resolve() : session.signIn()).then(async () => {
          chosen = ''
          const already = await join(p)
          if (already) return already
          if (browser.apple) return page.open(invite, p)
          if (!await browser.pick({ ids: [p.doc, p.pack], token: session.token(), apiKey: config.apiKey, appId: config.appId })) throw new DriveError(words.filesNotChosen)
          const r = await join(p)
          if (!r) throw missing()
          return r
        })
      },
    },

    async finishRedirect() {
      const back = page.answer()
      if (!back) return null
      if (back.token instanceof Error) throw back.token
      if (back.token) await session.accept(back.token)
      else if (!await session.acceptCode(back.code!)) { chosen = back.invite; return { invite: back.invite } }
      const r = await join(parse(back.invite)!)
      if (!r) throw missing()
      return r
    },
  }
}

const NOTE = 'spaces.drive.invite'

/**
 * Google's full-page Picker, for iPhone and iPad where the one inside the page needs Google's cookies.
 * Google documents it together with a server, which turns the code into a permission; without one it asks for the permission itself.
 * Neither has been tried on real devices.
 */
function redirectPicker(browser: Browser, clientId: string, codes: () => boolean) {
  return {
    open(invite: string, p: Pair): Promise<never> {
      const state = crypto.randomUUID(), here = browser.location()
      browser.notes.setItem(NOTE, JSON.stringify({ state, invite }))
      browser.leave(`https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
        client_id: clientId, redirect_uri: here.origin + here.pathname, response_type: codes() ? 'code' : 'token', scope: SCOPE, state,
        prompt: 'consent', trigger_onepick: 'true', allow_multiple: 'true', file_ids: `${p.doc},${p.pack}`,
      })}`)
      return new Promise((_, no) => browser.onBack(() => no(new DriveError(words.filesNotChosen))))
    },

    /** Everything before the first wait: the token must not stay in the address bar. `token` is missing when Google sent only a code. */
    answer(): { invite: string; token?: ReturnType<typeof readToken>; code?: string } | null {
      const url = browser.location()
      const a = new URLSearchParams([...url.searchParams, ...new URLSearchParams(url.hash.slice(1))])
      if (!a.has('state') || !(a.has('access_token') || a.has('code') || a.has('error'))) return null
      browser.cleanUrl(url.origin + url.pathname)
      const note = browser.notes.getItem(NOTE)
      browser.notes.removeItem(NOTE)
      const n = note ? JSON.parse(note) as { state: string; invite: string } : null
      // an answer nobody asked for could put this person inside somebody else's account
      if (!n || n.state !== a.get('state')) return null
      if (a.has('error') || a.has('access_token')) return { invite: n.invite, token: readToken(Object.fromEntries(a), SCOPE) }
      return { invite: n.invite, code: a.get('code')! }
    },
  }
}
