// The checks that a pretend Drive cannot do: whether Google really behaves as we believe. Only in `npm run dev`, never in the app.
import { Clock, newDoc, newId, write, type Doc } from '../../src/core/document.ts'
import { Store } from '../../src/core/store.ts'
import { speak } from '../../src/core/words.ts'
import it from '../../src/languages/it.ts'
import { signs } from '../../src/live/index.ts'
import type { StorageProvider } from '../../src/ports/storage.ts'
import { readToken, realBrowser, type Browser, type Token } from '../../src/storage/drive/browser.ts'
import { documents } from '../../src/storage/drive/documents.ts'
import { FOLDER_TYPE, JSON_TYPE, PACK_TYPE } from '../../src/storage/drive/documents.ts'
import { http, type DriveFile, type Http } from '../../src/storage/drive/http.ts'
import * as pack from '../../src/storage/drive/pack.ts'
import { large } from '../../src/storage/drive/large.ts'
import { session } from '../../src/storage/drive/session.ts'
import { sharing } from '../../src/storage/drive/sharing.ts'
import { memory } from '../../src/storage/memory.ts'
import { space, times } from './times.ts'

speak(it)
const { VITE_GOOGLE_CLIENT_ID: clientId, VITE_GOOGLE_API_KEY: apiKey, VITE_GOOGLE_APP_ID: appId } = import.meta.env
const $ = (id: string) => document.getElementById(id)!, one = $('one') as HTMLButtonElement, two = $('two') as HTMLButtonElement, three = $('three') as HTMLButtonElement, four = $('four') as HTMLButtonElement, five = $('five') as HTMLButtonElement, buttons = [one, two, three, four, five]
const later = (ms: number) => new Promise((ok) => setTimeout(ok, ms))
/** The order of the keys means nothing, and Google changes it. */
const flat = (x: unknown) => JSON.stringify(x, (_k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)
const same = (a: unknown, b: unknown, what: string) => { if (flat(a) !== flat(b)) throw new Error(`${what}: ${JSON.stringify(a)?.slice(0, 120)} invece di ${JSON.stringify(b)?.slice(0, 120)}`) }
const yes = (v: unknown, what: string) => { if (!v) throw new Error(what) }

/**
 * The files made here, by anybody. Of all the others nothing is known and nothing can be changed: the app moves what was loose into its folder by itself,
 * and with a real account those would be the real things of a person.
 */
const made = new Set<string>()
function walled(h: Http): Http {
  const only = (id: string): void => { if (!made.has(id)) throw new Error('questo file non è della prova') }, note = <T extends { id: string }>(f: T): T => { made.add(f.id); return f }
  return {
    ...h, list: async () => (await h.list()).filter((f) => made.has(f.id)), create: async (...a) => note(await h.create(...a)), sendInPieces: async (...a) => { const f = await h.sendInPieces(...a); return f && note(f) },
    replace: async (id, ...a) => { only(id); return h.replace(id, ...a) }, change: async (id, ...a) => { only(id); return h.change(id, ...a) },
    open: async (id) => { only(id); return h.open(id) }, share: async (id, ...a) => { only(id); return h.share(id, ...a) }, unshare: async (id, ...a) => { only(id); return h.unshare(id, ...a) },
  }
}

/** One person, put together as `drive()` does. Google always asks which account. */
function person(o: { sharedMoves?: boolean } = {}) {
  const real = realBrowser()
  const browser: Browser = {
    ...real, notes: sessionStorage, kept: null, apple: real.apple, openTab: () => ({ go() {}, close() {} }),
    async tokenClient(id, scope) {
      await real.tokenClient(id, scope, () => true) // loads Google's script
      return () => new Promise<Token>((ok, no) => (globalThis as any).google.accounts.oauth2.initTokenClient({
        client_id: id, scope, prompt: 'select_account', include_granted_scopes: false,
        callback: (a: object) => { const t = readToken(a, scope); if (t instanceof Error) no(t); else ok(t) }, error_callback: (e: { type?: string }) => no(new Error(`accesso: ${e.type}`)),
      }).requestAccessToken())
    },
  }
  const s = session(browser, clientId!), all = http(browser, s), h = walled(all), d = documents(h, o), big = large(h, d), mine = new Set<string>()
  const { sharing: share, photos } = sharing({ browser, session: s, http: h, documents: d, large: big, config: { clientId: clientId!, apiKey: apiKey!, appId: appId! } })
  /** Only the documents made here: a store connected to this cannot even see the others. */
  const only: StorageProvider = { ...d, id: 'drive', signIn: s.signIn, signedIn: s.signedIn, list: async () => (await d.list()).filter((e) => mine.has(e.id)) } as StorageProvider
  return { s, h, all, d, big, share, photos, only, mine }
}
type Someone = ReturnType<typeof person>

/* ---------- what is told, here and to the computer ---------- */

interface Line { name: string; ok: boolean; ms: number; note: string }
const lines: Line[] = []
const clean = (t: string) => t.replace(/[\w.+-]+@[\w.-]+/g, '<email>').replace(/ya29\.[\w.-]+/g, '<token>')
const report = (state: string) => fetch('/__report', { method: 'POST', body: JSON.stringify({ state, at: new Date().toISOString(), agent: navigator.userAgent, lines }) }).catch(() => {})
async function check(name: string, f: () => Promise<string | void>): Promise<void> {
  $('now').textContent = `${name}…`
  const from = performance.now(), l: Line = { name, ok: true, ms: 0, note: '' }
  try { l.note = clean(await f() ?? '') } catch (e) { const c = e instanceof Error && e.cause instanceof Error ? ` (${e.cause.message})` : ''; l.ok = false; l.note = clean((e instanceof Error ? e.message : String(e)) + c) }
  l.ms = Math.round(performance.now() - from); lines.push(l)
  const li = document.createElement('li'), b = document.createElement('b'), small = document.createElement('small')
  b.textContent = l.ok ? '✓' : '✗'; b.style.color = l.ok ? '#2f7d5b' : '#b3402a'; small.textContent = `${l.ms} ms${l.note ? ` · ${l.note}` : ''}`
  li.append(b, name, small); $('list').append(li); await report('running')
}
/** The list of Drive may be late: how much is one of the things to know. */
async function until(what: string, f: () => Promise<unknown>, most = 40_000): Promise<string> {
  const from = performance.now()
  for (;;) { if (await f()) return `dopo ${((performance.now() - from) / 1000).toFixed(1)} s`; if (performance.now() - from > most) throw new Error(`${what}: non dopo ${most / 1000} s`); await later(700) }
}
const sample = (id: string, text: string): Doc => { const d = newDoc(id); write(d, new Clock('test'), id, { type: 'space', name: 'Prova di spaces' }); write(d, new Clock('test'), 'o1', { type: 'note', text }); return d }
const noise = (n: number) => { const b = new Uint8Array(n); for (let i = 0; i < n; i += 65536) crypto.getRandomValues(b.subarray(i, Math.min(n, i + 65536))); return b }
const print = async (b: Blob | null) => b && [...new Uint8Array(await crypto.subtle.digest('SHA-256', await b.arrayBuffer()))].join()
const start = (p: Someone) => { const id = newId(); p.mine.add(id); return id }
async function store(p: Someone, author: string) { const s = new Store(memory(), new Clock(author)); s.onError = (e) => { throw e }; await s.open(); s.connect(p.only); return s }
/** Folders last: with one go the things that are inside. */
async function tidy(p: Someone) { for (const f of (await p.h.list()).filter((f) => f.ownedByMe).sort((a, b) => Number(a.mimeType === FOLDER_TYPE) - Number(b.mimeType === FOLDER_TYPE))) await p.h.change(f.id, { trashed: true }).catch((e) => { if ((e as { status?: number }).status !== 404) throw e }) }

const anna = person({ sharedMoves: true }), bea = person()

/* ---------- one account ---------- */

async function alone(): Promise<void> {
  const { d } = anna, id = start(anna)
  await check('Account: nome ed email arrivano', async () => { const a = await d.account(); yes(a.email, 'manca l\'email'); return a.name ? 'nome ed email' : 'solo email, l\'account non ha un nome' })
  let before = 0
  await check('Elenco dei file dell\'app', async () => { before = (await anna.all.list()).length; return `${before} file già presenti, non toccati` })
  let v = ''
  await check('Crea uno spazio e lo rilegge uguale', async () => { const doc = sample(id, 'uno'); v = await d.write(doc); same((await d.read(id))?.doc, doc, 'contenuto'); same((await d.read(id))?.version, v, 'versione') })
  await check('Lo spazio nuovo compare nell\'elenco', () => until('elenco', async () => (await d.list()).some((e) => e.id === id)))
  await check('Ogni modifica cambia la versione, anche nell\'elenco', async () => { const w = await d.write(sample(id, 'due')); yes(w !== v, 'la versione non cambia'); v = w; return until('elenco', async () => (await d.list()).find((e) => e.id === id)?.version === w) })
  for (const [size, name] of [[700, 'piccolo'], [3e6, 'da 3 MB'], [6e6, 'da 6 MB, a pezzi']] as const)
    await check(`File ${name}: torna identico`, async () => { const b = new Blob([noise(size)], { type: 'image/webp' }); await d.putFile(id, `f${size}`, b); const back = await d.getFile(id, `f${size}`); same(await print(back), await print(b), 'contenuto'); same(back!.type, 'image/webp', 'tipo') })
  await check('Spazio usato: conta i file', async () => { await d.list(); const n = await d.used(); yes(n > 9e6, `solo ${n} byte`); return `${(n / 1e6).toFixed(1)} MB` })
  await check('Etichette: si scrivono, si leggono e si tolgono', async () => {
    const b = d.board(id), was = await b.read(); await b.write({ h00000001: 'abc' }); same((await b.read())['h00000001'], 'abc', 'etichetta'); await b.write({ h00000001: null, h00000002: null }); same(await b.read(), was, 'dopo')
  })
  await check('Etichette: non cambiano la versione dello spazio', async () => { const b = d.board(id), was = (await d.read(id))!.version; await b.write({ h00000001: 'x' }); const now = (await d.read(id))!.version; await b.write({ h00000001: null }); same(now, was, 'versione') })
  await check('Etichette: 28 lunghe 124 byte', async () => { const b = d.board(id), keys = Array.from({ length: 28 }, (_, i) => `h${i.toString(16).padStart(8, '0')}`); await b.write(Object.fromEntries(keys.map((k) => [k, 'x'.repeat(115)]))); same(Object.keys(await b.read()).filter((k) => k.startsWith('h')).length, 28, 'etichette'); await b.write(Object.fromEntries(keys.map((k) => [k, null]))) })
  await check('Chi è presente: due dispositivi si vedono', async () => {
    const sees: string[] = [], leave = ['p1', 'p2'].map((me, i) => signs().join({ board: d.board(id), me, onPeople: (l) => { sees[i] = l.join() } }))
    try { return await until('presenza', async () => sees[0] === 'p2' && sees[1] === 'p1') } finally { leave.forEach((f) => f()); await later(2500); yes(!Object.keys(await d.board(id).read()).some((k) => k.startsWith('h')), 'un segno è rimasto') }
  })
  await check('Due dispositivi scrivono insieme: non si perde niente', async () => {
    const s = start(anna), [a, b] = [await store(anna, 'a'), await store(anna, 'b')]
    a.change(s, s, { type: 'space', name: 'Insieme' }); await a.flush(); await a.sync(); await until('secondo dispositivo', async () => { await b.sync(); return b.has(s) })
    await b.load(s); a.change(s, 'x', { type: 'note', text: 'da a' }); b.change(s, 'y', { type: 'note', text: 'da b' }); await Promise.all([a.flush(), b.flush()]); await Promise.all([a.sync(), b.sync()])
    return until('unione', async () => { await a.sync(); await b.sync(); return [a, b].every((k) => k.object(s, 'x')?.['text'] === 'da a' && k.object(s, 'y')?.['text'] === 'da b') })
  })
}

/* ---------- two accounts ---------- */

async function together(): Promise<void> {
  const id = start(anna), A = anna.d, B = bea.d, who: string[] = []
  let invite = '', folder = '', granted = false
  await check('I due account sono diversi', async () => { who.push(await A.mine(), await B.mine()); yes(who[0] !== who[1], 'è lo stesso account') })
  await check('Prepara lo spazio, un file e l\'invito', async () => { await A.write(sample(id, 'ciao')); await A.putFile(id, 'foto', new Blob([noise(2e5)], { type: 'image/webp' })); const l = await anna.share.invite(id, 'Prova di spaces'); invite = l.link.split('#invite=')[1]!; folder = (await A.lookup(id))!.folder!.id })
  await check('Condivide la cartella con il secondo account', async () => {
    const { mailed } = await anna.share.add(id, 'Prova di spaces', (await B.account()).email!, (link) => `Prova di spaces, non serve fare niente. ${link}`)
    yes(mailed, 'condivisa, ma l\'email non è partita'); return 'Google manda un\'email: guarda se arriva'
  })
  await check('Google dà il permesso anche ai due file nella cartella', () => until('permesso', async () => {
    const g = await A.lookup(id); return [g!.doc!, g!.pack!].every((f) => (f.permissions ?? []).some((p) => p.id === who[1]))
  }))
  const shared = performance.now(), again = $('again') as HTMLButtonElement, since = () => `${Math.round((performance.now() - shared) / 1000)} s dopo la condivisione`
  for (let n = 1; n <= 5 && !granted; n++) {
    $('now').textContent = 'Nella finestra di Google scegli il file. Se è vuota, chiudila.'
    await check(`Il secondo account accetta l'invito, tentativo ${n}`, async () => { const at = since(); try { bea.mine.add((await bea.share.accept(invite)).id); granted = true; return at } catch (e) { throw new Error(`${(e as Error).message} (finestra aperta ${at})`) } })
    if (granted || n === 5) break
    $('now').textContent = 'Aspetta mezzo minuto, poi premi "Riapri la finestra di Google".'
    again.hidden = false; await new Promise<void>((ok) => { again.onclick = () => ok() }); again.hidden = true
  }
  if (!granted) return
  $('now').textContent = 'Ancora una finestra: scegli il file delle foto.'
  await check('Chiede le foto, e basta sceglierle una volta', async () => { yes(bea.photos.hidden(id), 'non risultano da chiedere'); yes(await bea.photos.ask(id), 'finestra chiusa'); yes(!bea.photos.hidden(id), 'ancora da chiedere') })
  await check('Legge lo spazio e il file', async () => { same((await B.read(id))?.doc, (await A.read(id))?.doc, 'spazio'); same(await print(await B.getFile(id, 'foto')), await print(await A.getFile(id, 'foto')), 'file') })
  for (const [name, d] of [['Il primo', A], ['Il secondo', B]] as const)
    await check(`${name} vede chi c'è, con il nome`, () => until('persone', async () => { const p = (await d.list()).find((e) => e.id === id)?.people ?? []; return p.length === 2 && p.every((x) => x.name && !x.name.includes('@')) }))
  await check('Il secondo scrive, il primo legge', async () => { await B.write(sample(id, 'dal secondo')); return until('modifica', async () => JSON.stringify((await A.read(id))?.doc).includes('dal secondo')) })
  await check('Il secondo aggiunge un file, il primo lo legge', async () => { const b = new Blob([noise(3e5)]); await B.putFile(id, 'sua', b); same(await print(await A.getFile(id, 'sua')), await print(b), 'file') })
  await check('Le etichette di uno arrivano all\'altro', async () => {
    const [a, b] = [A.board(id), B.board(id)]; await a.write({ h0000000a: 'da a' }); await b.write({ h0000000b: 'da b' })
    const [ra, rb] = [await a.read(), await b.read()]; await a.write({ h0000000a: null, h0000000b: null }); await b.write({ h0000000b: null })
    same([ra['h0000000b'], rb['h0000000a']], ['da b', 'da a'], 'letto')
  })
  await check('Chi è presente: ognuno vede l\'altro', async () => {
    const sees: string[] = [], leave = [A, B].map((d, i) => signs().join({ board: d.board(id), me: who[i]!, onPeople: (l) => { sees[i] = l.join() } }))
    try { return await until('presenza', async () => sees[0] === who[1] && sees[1] === who[0]) } finally { leave.forEach((f) => f()); await later(1500) }
  })
  for (const [name, one, other] of [['Il secondo', bea, anna], ['Il primo', anna, bea]] as const) await check(`${name} manda un file grande, a pezzi`, async () => {
    const parts: number[] = [], way = (await one.big.send(id, new Blob([noise(1.8e7)]), 'prova.bin', (p) => parts.push(Math.round(p * 100))))!, f = way.split('.')[1]!
    try {
      const g = await one.h.get(f); same(g.size, '18000000', 'dimensione'); yes((g.permissions ?? []).some((p) => p.id === who[one === anna ? 1 : 0]), 'l\'altro non ha il permesso')
      return `arrivato al ${parts.join('%, ')}%; ${await other.h.get(f).then(() => 'l\'altro lo vede', () => 'l\'altro non lo vede da questa app')}. A mano: apri ${one.big.page(way)} con l'altro account`
    } finally { await later(60_000); await one.h.change(f, { trashed: true }) }
  })
}

/* ---------- a link that is enough by itself: nobody signs in, nobody chooses files ---------- */

async function openly(): Promise<void> {
  // the second person never signs in here: what they read, they read with the key of the site
  const id = start(anna), A = anna.d, other = bea.share
  let link = ''
  await check('Prepara lo spazio e un file', async () => { await A.write(sample(id, 'ciao')); await A.putFile(id, 'foto', new Blob([noise(2e5)])); link = (await anna.share.invite(id, 'Prova di spaces')).link.split('#invite=')[1]! })
  await check('Prima di aprirlo, con il solo link non si legge', async () => { yes(await other.watch(link) === null, 'si legge già') })
  await check('Apre lo spazio a chi ha il link, solo per guardare', async () => { same((await anna.share.open(id, 'Prova di spaces')).split('#look=')[1], link, 'link') })
  let version = ''
  await check('Senza accesso: legge lo spazio', async () => { const t = await until('lettura', async () => !!(await other.watch(link))); const r = (await other.watch(link))!; version = r.version; same(r.doc, (await A.read(id))?.doc, 'spazio'); return t })
  await check('Senza accesso: legge le foto', async () => same(await print(await other.watchFile(link, 'foto')), await print(await A.getFile(id, 'foto')), 'file'))
  await check('Senza accesso: se niente è cambiato non riscarica', async () => { yes(!(await other.watch(link, version))!.doc, 'ha riscaricato') })
  await check('Senza accesso: vede una modifica', async () => { await A.write(sample(id, 'cambiato')); return until('modifica', async () => JSON.stringify((await other.watch(link, version))?.doc ?? '').includes('cambiato')) })
  await check('L\'elenco dice che è aperto', () => until('elenco', async () => (await A.list()).find((e) => e.id === id)?.open === true))
  await check('Chiudendo il link non si legge più', async () => { await anna.share.close(id); return until('chiusura', async () => await other.watch(link) === null) })
}

/* ---------- one folder, and what an app of before had left loose ---------- */

/**
 * The question it is for: who could open something, still can after it has been moved? Google does not say. Three ways of having been let in: into the folder, into one
 * file of a folder, into a file that is in no folder. In the app the last two are never moved, and the first only when `SHARED_MOVES` says so: here it does.
 */
async function folder(): Promise<void> {
  const A = anna.d, B = bea.d, h = anna.h, loose = start(anna), shared = start(anna), direct = start(anna), again = $('again') as HTMLButtonElement
  const people = (f: DriveFile) => (f.permissions ?? []).filter((p) => !p.deleted).map((p) => `${p.id} ${p.role}`).sort(), button = async (label: string) => { again.textContent = label; again.hidden = false; await new Promise<void>((ok) => { again.onclick = () => ok() }); again.hidden = true; again.textContent = 'Riapri la finestra di Google' }
  /** As 0.8.0 left them. */
  const old = async (id: string, name: string, parents?: string[]) => {
    const at = parents && { parents }, p = await h.create({ name: `${name} – immagini.pack`, mimeType: PACK_TYPE, appProperties: { doc: id, kind: 'pack' }, ...at }, pack.build(id, [], []))
    return [await h.create({ name: `${name}.json`, mimeType: JSON_TYPE, appProperties: { doc: id, kind: 'doc' }, ...at }, new Blob([JSON.stringify(sample(id, name))], { type: JSON_TYPE })), p]
  }
  const verdict = (text: string, good?: boolean) => { const v = $('verdict'); v.textContent = text; v.style.color = good === undefined ? '#443f5c' : good ? '#2f7d5b' : '#b3402a' }; verdict('')
  let was: DriveFile[] = [], dir = '', dir2 = '', single: DriveFile | undefined, home: DriveFile | undefined, email = '', guest = ''
  await check('I due account sono diversi', async () => { const [a, b] = [await A.mine(), await B.mine()]; yes(a !== b, 'è lo stesso account'); guest = b; email = (await B.account()).email! })
  await check('Prepara uno spazio sciolto e uno condiviso, come li lasciava la 0.8.0', async () => {
    const f = await h.create({ name: 'Prova condivisa', mimeType: FOLDER_TYPE, appProperties: { doc: shared, kind: 'folder' } }); dir = f.id
    dir2 = (await h.create({ name: 'Prova diretta', mimeType: FOLDER_TYPE, appProperties: { doc: direct, kind: 'folder' } })).id
    was = [...await old(loose, 'Prova sciolta'), ...await old(shared, 'Prova condivisa', [dir]), ...await old(direct, 'Prova diretta', [dir2])]
    single = await h.create({ name: 'Prova da solo.txt', mimeType: 'text/plain' }, new Blob(['prova'], { type: 'text/plain' }))
    for (const id of [dir, was[4]!.id, single.id]) await h.share(id, email)
    return until('permesso', async () => (await Promise.all([dir, was[2]!.id, was[3]!.id, was[4]!.id, single!.id].map((x) => h.get(x)))).every((f) => (f.permissions ?? []).some((p) => p.id === guest)))
  })
  if (!dir || !dir2 || was.length < 6 || !single) return verdict('Non si sa: la prova non è cominciata.')
  const before = await Promise.all([...was.map((f) => f.id), dir, dir2, single.id].map((x) => h.get(x))), opened = before.slice(2)
  /** What has changed in who can open them. */
  const changes = async (): Promise<string[]> => (await Promise.all(opened.map(async (f) => { const now = people(await h.get(f.id)), old = people(f), gone = old.filter((p) => !now.includes(p)).length, more = now.filter((p) => !old.includes(p)).length; return gone || more ? [`${f.name}: ${[gone && `${gone} in meno`, more && `${more} in più`].filter(Boolean).join(', ')}`] : [] }))).flat()
  const judge = async (): Promise<string> => {
    const l = await changes(), still = (await Promise.all([dir, dir2, single!.id].map((x) => h.get(x)))).filter((f) => f.parents?.[0] !== home?.id).map((f) => f.name)
    // what has not moved proves nothing
    if (!l.length && still.length) { verdict(`Non si sa: non si è spostato tutto (${still.join(', ')}). Gli spazi già condivisi restano dove sono.`); throw new Error(`non spostati: ${still.join(', ')}`) }
    verdict(l.length ? `NO: è cambiato chi può aprire (${l.join('; ')}). Gli spazi già condivisi devono restare dove sono.` : 'SÌ: chi aveva accesso ce l\'ha ancora, e nessun altro. Gli spazi già condivisi si possono spostare.', !l.length)
    yes(!l.length, l.join('; ')); return `${opened.length} file e cartelle, gli stessi di prima`
  }
  await check('Sposta tutto nella cartella "spaces"', async () => {
    await until('elenco', async () => (await h.list()).length >= 9); await A.list(); await A.tidy(); home = (await h.list()).find((f) => f.appProperties?.['kind'] === 'spaces'); yes(home, 'la cartella non c\'è')
    const own = (await A.lookup(loose))!; for (const x of [dir, dir2]) same((await h.get(x)).parents, [home!.id], 'quella condivisa'); same((await h.get(own.folder!.id)).parents, [home!.id], 'quella nuova'); for (const f of was.slice(0, 2)) same((await h.get(f.id)).parents, [own.folder!.id], 'i file sciolti')
  })
  if (!home) return verdict('Non si sa: non si è spostato niente.')
  await check('Sposta anche un file condiviso da solo', async () => { const now = await h.change(single!.id, {}, { addParents: home!.id, removeParents: single!.parents!.join(',') }); same(now.parents, [home!.id], 'cartella') })
  await check('Sono gli stessi file, con lo stesso contenuto', async () => { for (const f of before) { const now = await h.get(f.id); yes(!now.trashed, 'nel cestino'); same(now.sha256Checksum, f.sha256Checksum, 'contenuto') } })
  await check('Chi aveva accesso ce l\'ha ancora, e nessun altro', judge)
  await check('Dopo venti secondi è ancora così', async () => { await later(20_000); return judge() })
  await check('La cartella "spaces" e lo spazio sciolto restano solo miei', async () => { for (const id of [home!.id, was[0]!.id, was[1]!.id]) same(people(await h.get(id)).length, 1, 'persone') })
  await check('Un secondo giro non sposta e non crea niente', async () => { const n = (await h.list()).length; await A.list(); await A.tidy(); same((await h.list()).length, n, 'file') })
  await A.putFile(shared, 'foto', new Blob([noise(2e5)], { type: 'image/webp' })).catch(() => {})
  let there = false
  for (let n = 1; n <= 4 && !there; n++) {
    $('now').textContent = 'Nella finestra di Google scegli il file. Se è vuota, chiudila.'
    await check(`Con l'invito di prima, il secondo account sceglie una cosa sola, tentativo ${n}`, async () => { bea.mine.add((await bea.share.accept(`drive.${was[2]!.id}.${was[3]!.id}`)).id); there = true })
    if (!there && n < 4) { $('now').textContent = 'Aspetta mezzo minuto, poi riprova.'; await button('Riapri la finestra di Google') }
  }
  if (there) {
    await check('Le foto risultano da chiedere, e scrivere non le tocca', async () => { const rev = (await h.get(was[3]!.id)).sha256Checksum; yes(bea.photos.hidden(shared), 'non risultano da chiedere'); same(await B.getFile(shared, 'foto'), null, 'foto'); await B.write(sample(shared, 'dal secondo')); same((await h.get(was[3]!.id)).sha256Checksum, rev, 'file delle foto') })
    $('now').textContent = 'Ancora una finestra: scegli il file delle foto.'
    await check('"Mostra foto": una scelta, e le foto ci sono', async () => { yes(await bea.photos.ask(shared), 'finestra chiusa'); same(await print(await B.getFile(shared, 'foto')), await print(await A.getFile(shared, 'foto')), 'foto') })
  }
  await check('Rinominata a mano, la cartella si ritrova', async () => { await h.change(home!.id, { name: 'spaces (prova)' }); await A.list(); const id = start(anna); await A.write(sample(id, 'nuovo')); same((await h.get((await A.lookup(id))!.folder!.id)).parents, [home!.id], 'cartella') })
  await check('Alla fine è ancora così', judge)
  $('now').textContent = 'Apri drive.google.com con il primo account e guarda la cartella "spaces (prova)", dal computer e dal telefono. Poi premi il pulsante: va tutto nel cestino.'
  await button('Ho guardato')
}

/* ---------- how long it takes ---------- */

async function timed(): Promise<void> {
  const id = start(anna), doc = space(id), t = times(anna.h, anna.d, doc)
  await check('Prepara uno spazio di prova', async () => { await anna.d.write(doc); yes(await anna.d.read(id), 'non si rilegge') })
  await check('Google manda l\'impronta del contenuto', t.sum)
  let all: string[] = []
  await check('Scrive e rilegge nove volte', async () => { all = await t.rounds(8, (i) => { $('now').textContent = `Misuro, giro ${i + 1} di 9…` }) })
  for (const l of all) await check(l, async () => {})
}

const run = (b: HTMLButtonElement, who: Someone, checks: () => Promise<void>, people: Someone[]) => async () => {
  for (const x of buttons) x.disabled = true
  try { await who.s.signIn() } catch (e) { $('now').textContent = clean((e as Error).message); await report(`sign-in failed: ${clean((e as Error).message)}`); for (const x of buttons) x.disabled = false; return }
  try { await checks() } finally {
    // only what each one owns: a guest removes nothing of the other person
    await check('Pulizia: i file di prova vanno nel cestino', async () => { for (const p of people) await tidy(p); return until('elenco', async () => (await anna.h.list()).length === 0) })
    anna.mine.clear(); bea.mine.clear(); made.clear()
  }
  const bad = lines.filter((l) => !l.ok).length
  $('now').textContent = bad ? `Finito: ${bad} da guardare. I risultati sono già sul computer.` : 'Finito, tutto bene. I risultati sono già sul computer.'
  for (const x of buttons) x.disabled = false
  await report('done')
}
if (!clientId || !apiKey || !appId) { $('now').textContent = 'Mancano i valori di Google in .env.local.'; one.disabled = true } else {
  // the script has to be there before the tap, or the browser blocks the window
  one.disabled = true
  void Promise.all([anna.s.prepare(), bea.s.prepare()]).then(() => { for (const x of buttons) x.disabled = false; void report('ready') }, (e) => { $('now').textContent = String(e); void report(`not ready: ${e}`) })
  one.onclick = run(one, anna, alone, [anna])
  three.onclick = run(three, anna, openly, [anna])
  four.onclick = run(four, anna, timed, [anna])
  const pair = run(two, bea, together, [anna]), single = run(five, bea, folder, [anna])
  // one window for each tap: a browser blocks the second one
  for (const [b, n, go] of [[two, 2, pair], [five, 5, single]] as const)
    b.onclick = () => anna.s.signedIn() ? void go() : void anna.s.signIn().then(() => { b.textContent = `${n}. Adesso scegli il secondo account`; $('now').textContent = `Primo account collegato. Premi ancora il pulsante ${n}.` }, (e) => { $('now').textContent = clean((e as Error).message) })
}
