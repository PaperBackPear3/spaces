import type { Large, Sharing, StorageProvider } from '../../ports/storage.ts'
import { words } from '../../core/words.ts'
import { readToken, type Browser, type Picked } from './browser.ts'
import { JSON_TYPE, PACK_TYPE, PERSONAL, type Documents } from './documents.ts'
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

/** The second is where its pictures are. It is not needed to come in, but an app of before wants both, and so does whoever only looks. */
interface Pair { readonly doc: string; readonly pack?: string | undefined }
const parse = (invite: string): Pair | null => {
  const m = /^drive\.([\w-]{10,})(?:\.([\w-]{10,}))?$/.exec(invite)
  return m ? { doc: m[1]!, pack: m[2] } : null
}

export function sharing(o: { browser: Browser; session: Session; http: Http; documents: Documents; large: Large; config: Config }): { sharing: DriveSharing; photos: NonNullable<StorageProvider['photos']>; finishRedirect(): Promise<Returned | null> } {
  const { browser, session, http, documents, large, config } = o
  const page = redirectPicker(browser, config.clientId, session)
  /** The invite whose files were just chosen in Google's page, when only the sign-in is missing. With `files` it is not known yet which space they are of. */
  let chosen = '', files: readonly Picked[] | undefined

  let coming: Parameters<NonNullable<Sharing['coming']>>[0] | undefined

  /** Its files in a folder of their own: sharing it once shares them all, and nothing else. */
  const folderFor = (id: string, name: string) => documents.turn(id, () => readyFor(id, name))
  async function readyFor(id: string, name: string): Promise<{ page: string; link: string; folder: string }> {
    const g = await documents.lookup(id)
    if (!g?.doc) throw new DriveError(words.notOnDriveYet)
    if (!g.doc.ownedByMe) throw new DriveError(words.onlyOwnerInvites)
    // from now on the others may want to add a picture, and they could not make its file
    const pictures = await documents.ensurePack(id, g, name), called = documents.names(id, name)
    const here = browser.location(), link = `${here.origin}${here.pathname}#invite=drive.${g.doc.id}.${pictures.id}`, description = words.folderAbout(name, link)
    let folder = await documents.stat(g.folder)
    if (!folder) { if (g.folder) documents.drop(id, g.folder.id); folder = await documents.folder(id, name) }
    // what a person has written there is theirs
    const renamed = documents.rename(folder, id, name)
    if (!folder.description || renamed) documents.put({ doc: id, kind: 'folder' }, await http.change(folder.id, { ...(!folder.description && { description }), ...renamed }))
    // from here on others may write in them, labels included
    documents.keep(id)
    for (const [f, kind] of [[g.doc, 'doc'], [pictures, 'pack']] as const) {
      const appProperties = documents.hints(f, { ...g, pack: pictures, folder }), there = f.parents?.includes(folder.id)
      // the names of before were not for people: whoever is let in looks for that of the space
      if (there && !appProperties && !renamed && !/\.(json|pack)$/.test(f.name ?? '')) continue
      if (there) { await http.change(f.id, { name: called[kind], ...(appProperties && { appProperties }) }); continue }
      await http.change(f.id, { name: called[kind], ...(appProperties && { appProperties }) }, { addParents: folder.id, ...(f.parents?.length && { removeParents: f.parents.join(',') }) })
    }
    await large.hold(id, g.all.filter((f) => f.appProperties?.['kind'] === 'big').map((f) => `drive.${f.id}`))
    if (!folder.webViewLink) throw new DriveError(words.noSharingPage)
    return { folder: folder.id, page: folder.webViewLink, link }
  }

  const see = async (id: string): Promise<DriveFile | null> => { try { return await http.get(id) } catch (e) { if (isGone(e)) return null; throw e } }

  /** Whose permission it is has been looked at before the window opens: what it lists is of that person. */
  const pick = async (o: { ids: readonly string[] } | { types: readonly string[]; folder?: string | undefined }, title = words.chooseSpace) => browser.pick({ title, ...('ids' in o ? { ids: o.ids } : { types: o.types, ...(o.folder && { folder: o.folder }) }), token: (await http.enter()).token, apiKey: config.apiKey, appId: config.appId })
  /** Still to be chosen: only the document, the pictures are asked for when there are some to see. */
  const closed = async (p: Pair): Promise<string[]> => (await see(p.doc) ? [] : [p.doc])

  /** From what was chosen to the invite it is of. The pictures alone say which document they are of: what is written there is only where to look, `join` and `admit` decide. */
  async function complete(picked: readonly Picked[]): Promise<string> {
    let other = ''
    for (const x of picked) {
      const f = await see(x.id), kind = f && (await documents.what(f))?.kind, mate = f?.appProperties?.['mate'], found = kind === 'doc' ? `drive.${x.id}${mate ? `.${mate}` : ''}` : kind === 'pack' && mate ? `drive.${mate}.${x.id}` : ''
      if (kind === 'doc') return parse(found) ? found : `drive.${x.id}`
      if (parse(found)) other = found
    }
    if (!other) throw new DriveError(words.notOfASpace)
    return other
  }

  /** Null when its file is still closed to this app. */
  async function join(p: Pair): Promise<{ id: string } | null> {
    const [d, k] = await Promise.all([see(p.doc), p.pack ? see(p.pack) : null])
    if (!d) return null
    const there = await documents.content(d), { id } = there
    // a map received from somebody would mix with one's own
    if (id === PERSONAL || (k && (await documents.readIndex(k)).doc !== id)) throw new DriveError(words.badInvite)
    await documents.admit(id, d, k ?? undefined, coming && ((mine) => coming!(id, there, mine)))
    return { id }
  }

  const anybody = viewer(plain(browser, { key: config.apiKey }))
  const missing = () => new DriveError(words.filesMissing)

  /** What this space says of its pictures, for whoever has not chosen them. */
  const wrong = new Set<string>()
  const photos: NonNullable<StorageProvider['photos']> = {
    hidden: documents.hidden,
    async ask(id) {
      if (!session.signedIn()) await session.signIn()
      const d = documents.seen(id)?.doc, mate = d?.appProperties?.['mate'], one = mate && /^[\w-]{10,}$/.test(mate) && !wrong.has(mate) ? mate : undefined
      if (!d || !documents.hidden(id)) return true
      if (browser.apple) return page.open(one ? `drive.${d.id}.${one}` : `drive.${d.id}`, one ? [one] : null, PACK_TYPE)
      const l = await pick(one ? { ids: [one] } : { types: [PACK_TYPE], folder: d.appProperties?.['folder'] }, words.choosePhotos)
      if (!l?.length) return false
      // the pictures of this space, and of who made it: whoever can write in it could name others
      for (const { id: file } of l) { const f = await see(file); if (f && await documents.pictures(id, f)) return true; wrong.add(file) }
      throw new DriveError(words.notThesePhotos)
    },
  }

  return {
    photos,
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
        if (browser.apple && !inside && chosen !== invite) return page.open(invite, [known!.doc])
        return (inside ? Promise.resolve() : session.signIn()).then(async () => {
          chosen = ''; files = undefined
          const p = known ?? parse(await complete(found!))!
          // those already chosen are not asked for again: one goes on from there
          for (let left = await closed(p); left.length;) {
            if (browser.apple) return page.open(p.pack ? `drive.${p.doc}.${p.pack}` : `drive.${p.doc}`, left)
            if (!await pick({ ids: left })) throw new DriveError(words.filesNotChosen)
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
        return (session.signedIn() ? Promise.resolve() : session.signIn()).then(async () => { const l = await pick({ types: [JSON_TYPE] }); return l?.length ? complete(l) : null })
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
      // only the pictures, from a page opened by an app of before: the next tap asks for the space
      if (left.length) { if (back.picked.length) return { invite }; throw missing() }
      return await join(p) ?? { invite }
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
    /** `ids`: only these files. Without, all those of this type: this page cannot show only what others have shared. */
    open(invite: string, ids: readonly string[] | null, type = JSON_TYPE): Promise<never> {
      const state = crypto.randomUUID(), here = browser.location()
      browser.notes.setItem(NOTE, JSON.stringify({ state, invite }))
      browser.leave(`https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
        client_id: clientId, redirect_uri: here.origin + here.pathname, response_type: codes() ? 'code' : 'token', scope: SCOPE, state,
        prompt: choosing() ? 'select_account consent' : 'consent', trigger_onepick: 'true', allow_multiple: 'true', ...(ids ? { file_ids: ids.join(',') } : { mimetypes: type }),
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
