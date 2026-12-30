import type { Large, Sharing } from '../../ports/storage.ts'
import { words } from '../../core/words.ts'
import { readToken, type Browser, type Picked } from './browser.ts'
import { FOLDER_TYPE, JSON_TYPE, PACK_TYPE, PERSONAL, type Documents } from './documents.ts'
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
  const page = redirectPicker(browser, config.clientId, session)
  /** The invite whose files were just chosen in Google's page, when only the sign-in is missing. With `files` it is not known yet which space they are of. */
  let chosen = '', files: readonly Picked[] | undefined

  let coming: Parameters<NonNullable<Sharing['coming']>>[0] | undefined

  /** Both files in a folder of their own: sharing it once shares them both, and nothing else. */
  async function folderFor(id: string, name: string): Promise<{ page: string; link: string; folder: string }> {
    const g = await documents.lookup(id)
    if (!g?.doc || !g.pack) throw new DriveError(words.notOnDriveYet)
    if (!g.doc.ownedByMe || !g.pack.ownedByMe) throw new DriveError(words.onlyOwnerInvites)
    const here = browser.location(), link = `${here.origin}${here.pathname}#invite=drive.${g.doc.id}.${g.pack.id}`, description = words.folderAbout(name, link)
    let folder = await documents.stat(g.folder)
    if (!folder) {
      folder = await http.create({ name, description, mimeType: FOLDER_TYPE, appProperties: { doc: id, kind: 'folder' } })
      documents.put({ doc: id, kind: 'folder' }, folder)
    // what a person has written there is theirs
    } else if (!folder.description) await http.change(folder.id, { description })
    // from here on others may write in them, labels included
    documents.keep(id)
    for (const [f, label] of [[g.doc, `${name}.json`], [g.pack, `${words.mapPictures(name)}.pack`]] as const) {
      const appProperties = documents.hints(f, { ...g, folder })
      if (f.parents?.includes(folder.id)) { if (appProperties) await http.change(f.id, { appProperties }); continue }
      await http.change(f.id, { name: label, ...(appProperties && { appProperties }) }, { addParents: folder.id, ...(f.parents?.length && { removeParents: f.parents.join(',') }) })
    }
    await large.hold(id, g.all.filter((f) => f.appProperties?.['kind'] === 'big').map((f) => `drive.${f.id}`))
    if (!folder.webViewLink) throw new DriveError(words.noSharingPage)
    return { folder: folder.id, page: folder.webViewLink, link }
  }

  const see = async (id: string): Promise<DriveFile | null> => { try { return await http.get(id) } catch (e) { if (isGone(e)) return null; throw e } }

  /** Whose permission it is has been looked at before the window opens: what it lists is of that person. */
  const pick = async (o: { ids: readonly string[] } | { types: readonly string[]; folder?: string | undefined }) => browser.pick({ ...('ids' in o ? { ids: o.ids } : { types: o.types, ...(o.folder && { folder: o.folder }) }), token: (await http.enter()).token, apiKey: config.apiKey, appId: config.appId })
  const closed = async (p: Pair): Promise<string[]> => { const l = [p.doc, p.pack], f = await Promise.all(l.map(see)); return l.filter((_, i) => !f[i]) }

  /** From what was chosen to the invite it is of; or what is still to be chosen, when a file does not say which one is its other half: it was shared before they did. */
  async function whole(picked: readonly Picked[]): Promise<{ invite: string } | { type: string; folder: string | undefined }> {
    const of: Partial<Record<'doc' | 'pack', DriveFile & { in?: string | undefined }>> = {}
    for (const x of picked) { const f = await see(x.id), kind = f && (await documents.what(f))?.kind; if (f && (kind === 'doc' || kind === 'pack')) of[kind] ??= { ...f, in: x.folder } }
    const { doc, pack } = of, one = doc ?? pack
    if (!one) throw new DriveError(words.notOfASpace)
    // what is written is only where to look: whether they go together, and whose they are, is seen when coming in
    const mate = one.appProperties?.['mate'], other = mate ?? (doc && pack)?.id, invite = other && (doc ? `drive.${doc.id}.${other}` : `drive.${other}.${one.id}`)
    return invite && parse(invite) ? { invite } : { type: doc ? PACK_TYPE : JSON_TYPE, folder: one.appProperties?.['folder'] ?? one.in }
  }
  async function complete(picked: readonly Picked[]): Promise<string> {
    const first = await whole(picked)
    if ('invite' in first) return first.invite
    const more = browser.apple ? null : await pick({ types: [first.type], folder: first.folder }), both = more && await whole([...picked, ...more])
    if (!both || !('invite' in both)) throw missing()
    return both.invite
  }

  /** Null when at least one of the two files is still closed to this app. */
  async function join(p: Pair): Promise<{ id: string } | null> {
    const [d, k] = await Promise.all([see(p.doc), see(p.pack)])
    if (!d || !k) return null
    const there = await documents.content(d), { id } = there
    // a map received from somebody would mix with one's own
    if (id === PERSONAL || (await documents.readIndex(k)).doc !== id) throw new DriveError(words.badInvite)
    await documents.admit(id, d, k, coming && ((mine) => coming!(id, there, mine)))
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
      coming(f) { coming = f },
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
        const found = invite === chosen ? files : undefined, known = parse(invite), inside = session.signedIn()
        if (!known && !found) return Promise.reject(new DriveError(words.badInvite))
        if (browser.apple && !inside && chosen !== invite) return page.open(invite, [known!.doc, known!.pack])
        return (inside ? Promise.resolve() : session.signIn()).then(async () => {
          chosen = ''; files = undefined
          const p = known ?? parse(await complete(found!))!
          // those already chosen are not asked for again: one goes on from there
          for (let left = await closed(p); left.length;) {
            if (browser.apple) return page.open(`drive.${p.doc}.${p.pack}`, left)
            if (!await pick({ ids: left })) throw left.length > 1 ? new DriveError(words.filesNotChosen) : missing()
            const now = await closed(p)
            if (now.length === left.length) throw missing()
            left = now
          }
          const r = await join(p)
          if (!r) throw missing()
          return r
        })
      },

      find() {
        // its page asks who one is as well
        if (browser.apple) return page.open('', null)
        return (session.signedIn() ? Promise.resolve() : session.signIn()).then(async () => { const l = await pick({ types: [JSON_TYPE, PACK_TYPE] }); return l?.length ? complete(l) : null })
      },
    },

    async finishRedirect() {
      const back = page.answer()
      if (!back) return null
      if (back.token instanceof Error) throw back.token
      if (back.token) await session.accept(back.token)
      else if (!await session.acceptCode(back.code!)) { files = back.invite ? undefined : back.picked; chosen = back.invite || `found.${crypto.randomUUID()}`; return { invite: chosen } }
      if (!back.invite && !back.picked.length) throw new DriveError(words.filesNotChosen)
      const invite = back.invite || await complete(back.picked), p = parse(invite)!, left = await closed(p)
      if (left.length > 1) throw missing()
      // one of the two is there: the next tap asks only for the other
      return left.length ? { invite } : await join(p) ?? { invite }
    },
  }
}

const NOTE = 'spaces.drive.invite'

/**
 * Google's full-page Picker, for iPhone and iPad where the one inside the page needs Google's cookies.
 * Google documents it together with a server, which turns the code into a permission; without one it asks for the permission itself.
 * Neither has been tried on real devices.
 */
function redirectPicker(browser: Browser, clientId: string, { codes, choosing }: Pick<Session, 'codes' | 'choosing'>) {
  return {
    /** `ids`: only these files. Without, all those of our types: this page cannot show only what others have shared. */
    open(invite: string, ids: readonly string[] | null): Promise<never> {
      const state = crypto.randomUUID(), here = browser.location()
      browser.notes.setItem(NOTE, JSON.stringify({ state, invite }))
      browser.leave(`https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
        client_id: clientId, redirect_uri: here.origin + here.pathname, response_type: codes() ? 'code' : 'token', scope: SCOPE, state,
        prompt: choosing() ? 'select_account consent' : 'consent', trigger_onepick: 'true', allow_multiple: 'true', ...(ids ? { file_ids: ids.join(',') } : { mimetypes: `${JSON_TYPE},${PACK_TYPE}` }),
      })}`)
      return new Promise((_, no) => browser.onBack(() => no(new DriveError(words.filesNotChosen))))
    },

    /** Everything before the first wait: the token must not stay in the address bar. `token` is missing when Google sent only a code. */
    answer(): { invite: string; picked: readonly Picked[]; token?: ReturnType<typeof readToken>; code?: string } | null {
      const url = browser.location()
      const a = new URLSearchParams([...url.searchParams, ...new URLSearchParams(url.hash.slice(1))])
      if (!a.has('state') || !(a.has('access_token') || a.has('code') || a.has('error'))) return null
      browser.cleanUrl(url.origin + url.pathname)
      const note = browser.notes.getItem(NOTE)
      browser.notes.removeItem(NOTE)
      const n = note ? JSON.parse(note) as { state: string; invite: string } : null
      // an answer nobody asked for could put this person inside somebody else's account
      if (!n || n.state !== a.get('state')) return null
      const picked = (a.get('picked_file_ids') ?? '').split(',').filter((id) => /^[\w-]{10,}$/.test(id)).map((id) => ({ id }))
      if (a.has('error') || a.has('access_token')) return { invite: n.invite, picked, token: readToken(Object.fromEntries(a), SCOPE) }
      return { invite: n.invite, picked, code: a.get('code')! }
    },
  }
}
