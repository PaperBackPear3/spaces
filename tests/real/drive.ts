// The checks that a pretend Drive cannot do: whether Google really behaves as we believe. Only in `npm run dev`, never in the app.
import { Clock, newDoc, newId, write, type Doc } from '../../src/core/document.ts'
import { Store } from '../../src/core/store.ts'
import { speak } from '../../src/core/words.ts'
import it from '../../src/languages/it.ts'
import { signs } from '../../src/live/index.ts'
import type { StorageProvider } from '../../src/ports/storage.ts'
import { readToken, realBrowser, type Browser, type Token } from '../../src/storage/drive/browser.ts'
import { documents } from '../../src/storage/drive/documents.ts'
import { http } from '../../src/storage/drive/http.ts'
import { session } from '../../src/storage/drive/session.ts'
import { sharing } from '../../src/storage/drive/sharing.ts'
import { memory } from '../../src/storage/memory.ts'

speak(it)
const { VITE_GOOGLE_CLIENT_ID: clientId, VITE_GOOGLE_API_KEY: apiKey, VITE_GOOGLE_APP_ID: appId } = import.meta.env
const $ = (id: string) => document.getElementById(id)!, one = $('one') as HTMLButtonElement, two = $('two') as HTMLButtonElement, three = $('three') as HTMLButtonElement
const later = (ms: number) => new Promise((ok) => setTimeout(ok, ms))
/** The order of the keys means nothing, and Google changes it. */
const flat = (x: unknown) => JSON.stringify(x, (_k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)
const same = (a: unknown, b: unknown, what: string) => { if (flat(a) !== flat(b)) throw new Error(`${what}: ${JSON.stringify(a)?.slice(0, 120)} invece di ${JSON.stringify(b)?.slice(0, 120)}`) }
const yes = (v: unknown, what: string) => { if (!v) throw new Error(what) }

/** One person, put together as `drive()` does. Google always asks which account. */
function person() {
  const real = realBrowser()
  const browser: Browser = {
    ...real, notes: sessionStorage, apple: real.apple, openTab: () => ({ go() {}, close() {} }),
    async tokenClient(id, scope) {
      await real.tokenClient(id, scope) // loads Google's script
      return () => new Promise<Token>((ok, no) => (globalThis as any).google.accounts.oauth2.initTokenClient({
        client_id: id, scope, prompt: 'select_account', include_granted_scopes: false,
        callback: (a: object) => { const t = readToken(a, scope); if (t instanceof Error) no(t); else ok(t) }, error_callback: (e: { type?: string }) => no(new Error(`accesso: ${e.type}`)),
      }).requestAccessToken())
    },
  }
  const s = session(browser, clientId!), h = http(browser, s), d = documents(h, s), mine = new Set<string>()
  const share = sharing({ browser, session: s, http: h, documents: d, config: { clientId: clientId!, apiKey: apiKey!, appId: appId! } }).sharing
  /** Only the documents made here: a store connected to this cannot even see the others. */
  const only: StorageProvider = { ...d, id: 'drive', signIn: s.signIn, signedIn: s.signedIn, list: async () => (await d.list()).filter((e) => mine.has(e.id)) } as StorageProvider
  return { s, h, d, share, only, mine }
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
async function tidy(p: Someone) { for (const id of p.mine) { const f = (await p.d.lookup(id))?.folder; await p.d.remove(id); if (f?.ownedByMe) await p.h.change(f.id, { trashed: true }) } }

const anna = person(), bea = person()

/* ---------- one account ---------- */

async function alone(): Promise<void> {
  const { d } = anna, id = start(anna)
  await check('Account: nome ed email arrivano', async () => { const a = await d.account(); yes(a.email, 'manca l\'email'); return a.name ? 'nome ed email' : 'solo email, l\'account non ha un nome' })
  let before = 0
  await check('Elenco dei file dell\'app', async () => { before = (await d.list()).length; return `${before} documenti già presenti, non toccati` })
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
    $('now').textContent = 'Nella finestra di Google scegli tutti e due i file. Se è vuota, chiudila.'
    await check(`Il secondo account accetta l'invito, tentativo ${n}`, async () => { const at = since(); try { bea.mine.add((await bea.share.accept(invite)).id); granted = true; return at } catch (e) { throw new Error(`${(e as Error).message} (finestra aperta ${at})`) } })
    if (granted || n === 5) break
    $('now').textContent = 'Aspetta mezzo minuto, poi premi "Riapri la finestra di Google".'
    again.hidden = false; await new Promise<void>((ok) => { again.onclick = () => ok() }); again.hidden = true
  }
  if (!granted) return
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
  await check('Il secondo può aggiungere un file suo nella cartella (serve ai file grandi)', async () => {
    const f = await bea.h.create({ name: 'prova.bin', mimeType: 'application/octet-stream', parents: [folder] }, new Blob([noise(1000)]))
    try { const r = await anna.h.get(f.id).catch(() => null); return r ? 'e il primo lo vede' : 'ma il primo non lo vede da questa app' } finally { await bea.h.change(f.id, { trashed: true }) }
  })
}

/* ---------- a link that is enough by itself: nobody signs in, nobody chooses files ---------- */

async function openly(): Promise<void> {
  const id = start(anna), A = anna.d, HOST = 'https://www.googleapis.com/drive/v3/files'
  let doc = '', pack = '', folder = '', permission = '', keys = ''
  /** As a person who has only the link: no token, only the key of the site. */
  const stranger = async (path: string, query: Record<string, string>) => {
    const r = await fetch(`${HOST}${path}?${new URLSearchParams({ ...query, key: apiKey! })}`, { cache: 'no-store', credentials: 'omit', ...(keys && { headers: { 'X-Goog-Drive-Resource-Keys': keys } }) })
    if (!r.ok) { const e = ((await r.json().catch(() => ({}))) as { error?: { message?: string; errors?: { reason?: string }[] } }).error; throw new Error(`${r.status} ${e?.errors?.[0]?.reason ?? ''} ${(e?.message ?? '').replaceAll(apiKey!, '<key>').slice(0, 160)}`) }
    return r
  }
  const owner = (path: string, method: string, body?: object) => fetch(`${HOST}${path}`, { method, headers: { Authorization: `Bearer ${anna.s.token()}`, 'Content-Type': 'application/json' }, ...(body && { body: JSON.stringify(body) }) })
  const reads = async () => (await stranger(`/${doc}`, { alt: 'media' })).json()

  await check('Prepara lo spazio, un file e la cartella', async () => {
    await A.write(sample(id, 'ciao')); await A.putFile(id, 'foto', new Blob([noise(2e5)])); await anna.share.link(id, 'Prova di spaces')
    const g = (await A.lookup(id))!; doc = g.doc!.id; pack = g.pack!.id; folder = g.folder!.id
  })
  await check('Prima di aprirlo, con il solo link non si legge', async () => { const r = await reads().then(() => true, () => false); yes(!r, 'si legge già') })
  await check('Apre la cartella a chi ha il link, solo per guardare', async () => {
    const r = await owner(`/${folder}/permissions?fields=id`, 'POST', { type: 'anyone', role: 'reader', allowFileDiscovery: false }); yes(r.ok, `${r.status} ${(await r.clone().text()).slice(0, 160)}`)
    permission = ((await r.json()) as { id: string }).id
    const k = await Promise.all([doc, pack, folder].map(async (f) => [f, ((await (await owner(`/${f}?fields=resourceKey`, 'GET')).json()) as { resourceKey?: string }).resourceKey] as const))
    keys = k.filter(([, v]) => v).map(([f, v]) => `${f}/${v}`).join(); return keys ? 'serve anche una chiave per file' : 'nessuna chiave in più'
  })
  await check('Senza accesso: legge lo spazio', async () => { const t = await until('lettura', () => reads().then(() => true, (e: Error) => { if (/service|SERVICE|not been used|disabled/.test(e.message)) throw e; return false })); same(await reads(), (await A.read(id))?.doc, 'spazio'); return t })
  await check('Senza accesso: legge le foto', async () => same(await print(await (await stranger(`/${pack}`, { alt: 'media' })).blob()), await print(await anna.h.download(pack)), 'file'))
  await check('Senza accesso: sa quando cambia', async () => { const r = await (await stranger(`/${doc}`, { fields: 'id,headRevisionId,modifiedTime,size' })).json() as { headRevisionId?: string; modifiedTime?: string }; yes(r.headRevisionId || r.modifiedTime, 'non dice niente'); return r.headRevisionId ? 'versione' : 'solo la data' })
  await check('Senza accesso: elenca la cartella', async () => { const r = await (await stranger('', { q: `'${folder}' in parents and trashed=false`, fields: 'files(id)' })).json() as { files: unknown[] }; same(r.files.length, 2, 'file') })
  await check('Senza accesso: vede una modifica', async () => { await A.write(sample(id, 'cambiato')); return until('modifica', async () => JSON.stringify(await reads()).includes('cambiato')) })
  if (bea.s.signedIn()) await check('Con un secondo account collegato, senza scegliere file', async () => { const can = async (f: () => Promise<unknown>) => f().then(() => 'sì', () => 'no'); return `legge: ${await can(() => bea.h.get(doc))}` })
  await check('Chiudendo il link non si legge più', async () => { const r = await owner(`/${folder}/permissions/${permission}`, 'DELETE'); yes(r.ok, String(r.status)); return until('chiusura', () => reads().then(() => false, () => true)) })
}

const run = (b: HTMLButtonElement, who: Someone, checks: () => Promise<void>, people: Someone[]) => async () => {
  one.disabled = two.disabled = three.disabled = true
  try { await who.s.signIn() } catch (e) { $('now').textContent = clean((e as Error).message); await report(`sign-in failed: ${clean((e as Error).message)}`); b.disabled = three.disabled = false; return }
  try { await checks() } finally {
    // only what each one owns: a guest removes nothing of the other person
    await check('Pulizia: i file di prova vanno nel cestino', async () => { for (const p of people) await tidy(p); return until('elenco', async () => (await anna.only.list()).length === 0) })
    anna.mine.clear(); bea.mine.clear()
  }
  const bad = lines.filter((l) => !l.ok).length
  $('now').textContent = bad ? `Finito: ${bad} da guardare. I risultati sono già sul computer.` : 'Finito, tutto bene. I risultati sono già sul computer.'
  two.disabled = three.disabled = false; await report('done')
}
if (!clientId || !apiKey || !appId) { $('now').textContent = 'Mancano i valori di Google in .env.local.'; one.disabled = true } else {
  // the script has to be there before the tap, or the browser blocks the window
  one.disabled = true
  void Promise.all([anna.s.prepare(), bea.s.prepare()]).then(() => { one.disabled = two.disabled = three.disabled = false; void report('ready') }, (e) => { $('now').textContent = String(e); void report(`not ready: ${e}`) })
  one.onclick = run(one, anna, alone, [anna])
  three.onclick = run(three, anna, openly, [anna])
  const pair = run(two, bea, together, [anna])
  // one window for each tap: a browser blocks the second one
  two.onclick = () => anna.s.signedIn() ? void pair() : void anna.s.signIn().then(() => { two.textContent = '2. Adesso scegli il secondo account'; $('now').textContent = 'Primo account collegato. Premi ancora il pulsante 2.' }, (e) => { $('now').textContent = clean((e as Error).message) })
}
