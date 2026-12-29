import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Registry } from '../../src/core/registry.ts'
import type { Site } from '../../src/ports/preview.ts'
import { copied } from '../../src/previews/clipboard.ts'
import { preview } from '../../src/previews/index.ts'
import { decode, tidy } from '../../src/previews/words.ts'

let loaded: string[] = []
const site = (id: string, file: string) => ({ id, load: async () => { loaded.push(id); return (await import(`../../src/previews/${file}.ts`)).default as Site } })
const sites = () => { loaded = []; return new Registry<Site>('sites').add(site('youtube.com', 'youtube'), site('youtu.be', 'youtube'), site('spotify.com', 'spotify'), site('wikipedia.org', 'wikipedia'), site('github.com', 'github'), site('vimeo.com', 'vimeo'), site('soundcloud.com', 'soundcloud')) }

/** What the real sites answered on 29 December 2026, shortened. */
const ANSWERS = {
  youtube: { title: 'Rick Astley - Never Gonna Give You Up (Official Video) (4K Remaster)', author_name: 'Rick Astley', type: 'video', thumbnail_width: 480, thumbnail_url: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg', html: '<iframe></iframe>' },
  spotify: { type: 'rich', title: 'Never Gonna Give You Up', thumbnail_url: 'https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e02baf89eb11ec7c657805d2da0' },
  vimeo: { type: 'video', title: 'The New Vimeo Player (You Know, For Videos)', thumbnail_url: 'https://i.vimeocdn.com/video/452001751-8216e0571c25-d_640?region=us', thumbnail_width: 640 },
  soundcloud: { version: 1, title: 'Flickermood by Forss', thumbnail_url: 'https://i1.sndcdn.com/artworks-000067273316-smsiqx-t500x500.jpg' },
  wikipedia: { batchcomplete: true, query: { redirects: [{ from: 'USA', to: 'United States' }], pages: [{ pageid: 3434750, ns: 0, title: 'United States', thumbnail: { source: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/96/Flag.svg/960px-Flag.svg.png?utm_source=en.wikipedia.org', width: 640, height: 337 } }] } },
}
const OEMBED = {
  youtube: 'https://www.youtube.com/oembed?format=json&url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3DdQw4w9WgXcQ',
  spotify: 'https://open.spotify.com/oembed?url=https%3A%2F%2Fopen.spotify.com%2Ftrack%2F4cOdK2wGLETKBW3PvgPWqT',
  vimeo: 'https://vimeo.com/api/oembed.json?width=640&url=https%3A%2F%2Fvimeo.com%2F76979871',
  soundcloud: 'https://soundcloud.com/oembed?format=json&url=https%3A%2F%2Fsoundcloud.com%2Fforss%2Fflickermood',
  wikipedia: 'https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&redirects=1&prop=pageimages&piprop=thumbnail&pithumbsize=640&titles=USA&origin=*',
}
const json = (x: unknown) => new Response(JSON.stringify(x), { headers: { 'Content-Type': 'application/json; charset=utf-8' } })
const image = (type = 'image/jpeg', body: BodyInit = 'picture', headers = {}) => new Response(body, { headers: { 'Content-Type': type, ...headers } })

/** A network with only these addresses. It writes down what is asked, and how. */
function network(there: Record<string, () => Response | Promise<Response>> = {}) {
  const asked: string[] = [], how: RequestInit[] = []
  return { asked, how, get: async (a: string, i: RequestInit) => { asked.push(a); how.push(i); return there[a]?.() ?? new Response('Not Found', { status: 404 }) } }
}
const YT = 'https://youtu.be/dQw4w9WgXcQ', SMALL = ANSWERS.youtube.thumbnail_url, WIDE = SMALL.replace('hqdefault', 'hq720')
/** YouTube with something different in its answer. */
const youtube = (change: object, more: Record<string, () => Response> = {}) => network({ [OEMBED.youtube]: () => json({ ...ANSWERS.youtube, ...change }), ...more })

/* ---------- each site ---------- */

test('each site gives title and picture, asking only for the id of the page', async () => {
  const cases: [string, string[], string][] = [
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=RDsecret&si=whosent&t=42s#x', [OEMBED.youtube, WIDE], ANSWERS.youtube.title],
    ['https://open.spotify.com/intl-it/track/4cOdK2wGLETKBW3PvgPWqT?si=whosent', [OEMBED.spotify, ANSWERS.spotify.thumbnail_url], ANSWERS.spotify.title],
    ['https://vimeo.com/76979871?share=copy&fl=whosent', [OEMBED.vimeo, ANSWERS.vimeo.thumbnail_url], ANSWERS.vimeo.title],
    ['https://m.soundcloud.com/forss/flickermood?si=whosent&utm_source=clipboard', [OEMBED.soundcloud, ANSWERS.soundcloud.thumbnail_url], ANSWERS.soundcloud.title],
    ['https://en.m.wikipedia.org/wiki/USA?wprov=whosent#History', [OEMBED.wikipedia, ANSWERS.wikipedia.query.pages[0]!.thumbnail.source], 'United States'],
    ['https://github.com/vitejs/vite?tab=whosent#readme', ['https://opengraph.githubassets.com/1/vitejs/vite'], 'vitejs/vite'],
  ]
  for (const [url, expected, title] of cases) {
    const n = network({ ...Object.fromEntries(Object.entries(OEMBED).map(([k, a]) => [a, () => json(ANSWERS[k as keyof typeof OEMBED])])), [expected.at(-1)!]: () => image() })
    const p = await preview(url, sites(), n.get)
    assert.deepEqual(n.asked, expected, url)
    assert.equal(p?.title, title)
    assert.equal(p?.picture?.type, 'image/jpeg'); assert.equal(await p?.picture?.text(), 'picture')
    for (const h of n.how) assert.deepEqual([h.credentials, h.referrerPolicy, h.redirect, h.method, h.headers], ['omit', 'no-referrer', 'error', undefined, undefined])
    assert.doesNotMatch(n.asked.join(), /whosent|secret/)
    assert.equal(loaded.length, 1, 'only the code of that site')
  }
})

test('the other ways to write the same page', async () => {
  const same: [string, string[]][] = [
    [OEMBED.youtube, [YT, `${YT}?si=x`, 'http://youtube.com/watch?v=dQw4w9WgXcQ', 'https://m.youtube.com/watch?app=desktop&v=dQw4w9WgXcQ', 'https://music.youtube.com/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com/shorts/dQw4w9WgXcQ?feature=share', 'https://www.youtube.com/live/dQw4w9WgXcQ', 'https://www.youtube.com/embed/dQw4w9WgXcQ']],
    ['https://www.youtube.com/oembed?format=json&url=https%3A%2F%2Fwww.youtube.com%2Fplaylist%3Flist%3DPLrAXtmErZgOeiKm4sgNOknGvNjby9efdf', ['https://www.youtube.com/playlist?list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf&si=x']],
    [OEMBED.vimeo, ['https://www.vimeo.com/76979871/', 'https://player.vimeo.com/video/76979871', 'https://vimeo.com/channels/staffpicks/76979871']],
    ['https://soundcloud.com/oembed?format=json&url=https%3A%2F%2Fsoundcloud.com%2Fforss%2Fsets%2Fsoulhack', ['https://soundcloud.com/forss/sets/soulhack']],
    ['https://opengraph.githubassets.com/1/vitejs/vite/issues/1', ['https://github.com/vitejs/vite/issues/1#issuecomment-2']],
    ['https://opengraph.githubassets.com/1/vitejs/vite', ['https://github.com/vitejs/vite.git', 'https://www.github.com/vitejs/vite/']],
  ]
  for (const [asked, urls] of same) for (const u of urls) { const n = network(); await preview(u, sites(), n.get); assert.equal(n.asked[0], asked, u) }
  const n = network(); await preview('https://it.wikipedia.org/wiki/Citt%C3%A0_del_Vaticano', sites(), n.get)
  assert.equal(new URL(n.asked[0]!).searchParams.get('titles'), 'Città_del_Vaticano')
  assert.equal((await preview('https://github.com/vitejs/vite/pull/12', sites(), n.get))?.title, 'vitejs/vite #12')
})

test('nobody is asked about anything else', async () => {
  const n = network()
  for (const u of [
    'https://example.com/', 'https://youtube.com.example.com/watch?v=dQw4w9WgXcQ', 'https://notyoutube.com/watch?v=dQw4w9WgXcQ', 'https://com/', 'not an address', '', 'javascript:alert(1)', 'ftp://youtube.com/watch?v=dQw4w9WgXcQ',
    'https://www.youtube.com/', 'https://www.youtube.com/watch?v=short', 'https://www.youtube.com/watch', 'https://www.youtube.com/playlist?list=WL', 'https://www.youtube.com/@RickAstleyYT', 'https://studio.youtube.com/video/dQw4w9WgXcQ', 'https://www.youtube.com/results?search_query=mine',
    'https://open.spotify.com/', 'https://open.spotify.com/search/mine', 'https://open.spotify.com/track/short', 'https://accounts.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT',
    'https://it.wikipedia.org/', 'https://www.wikipedia.org/wiki/Roma', 'https://it.wikipedia.org/w/index.php?search=mine', 'https://it.wikipedia.org/wiki/A%7CB', 'https://it.wikipedia.org/wiki/%E0%A4%A',
    'https://github.com/', 'https://github.com/vitejs', 'https://github.com/settings/profile', 'https://github.com/vitejs/vite/blob/main/README.md', 'https://gist.github.com/someone/abc',
    // private ones: the code in the address is the key
    'https://vimeo.com/76979871/abcdef1234', 'https://player.vimeo.com/video/76979871?h=abcdef1234', 'https://vimeo.com/settings', 'https://soundcloud.com/forss/flickermood/s-AbCdE', 'https://soundcloud.com/forss/sets/soulhack/s-AbCdE',
    'https://on.soundcloud.com/AbCdE', 'https://soundcloud.com/', 'https://soundcloud.com/you/likes', 'https://soundcloud.com/forss/sets',
  ]) assert.equal(await preview(u, sites(), n.get), null, u)
  assert.deepEqual(n.asked, [])
  await preview('https://example.com/', sites(), n.get)
  assert.deepEqual(loaded, [], 'nor is any code loaded')
})

/* ---------- answers that are not what they should be ---------- */

test('without a usable answer there is nothing, and never an error', async () => {
  const answers: (() => Response | Promise<Response>)[] = [
    () => new Response('Not Found', { status: 404 }), () => new Response('', { status: 401 }), () => new Response(null, { status: 204 }), () => new Response('<!DOCTYPE html>'), () => new Response(''),
    () => json(null), () => json([]), () => json('text'), () => json({}), () => json({ title: 5 }), () => json({ title: ' \n ' }), () => json({ title: null, thumbnail_url: SMALL }), () => Promise.reject(new TypeError('Failed to fetch')),
  ]
  for (const a of answers) { const n = network({ [OEMBED.youtube]: a }); assert.equal(await preview(YT, sites(), n.get), null); assert.equal(n.asked.length, 1, 'no picture without a title') }
  for (const a of [{}, { query: {} }, { query: { pages: [] } }, { query: { pages: [{ title: 'Nothing', missing: true }] } }, { query: { pages: [{ title: 'Speciale:Ricerca', special: true }] } }]) assert.equal(await preview('https://en.wikipedia.org/wiki/USA', sites(), network({ [OEMBED.wikipedia]: () => json(a) }).get), null)
})

test('a page without a picture still has its title', async () => {
  const n = network({ [OEMBED.wikipedia]: () => json({ query: { pages: [{ title: 'Uguaglianza (matematica)' }] } }) })
  assert.deepEqual(await preview('https://en.wikipedia.org/wiki/USA', sites(), n.get), { title: 'Uguaglianza (matematica)' })
  assert.equal(n.asked.length, 1)
  assert.deepEqual(await preview('https://github.com/vitejs/vite', sites(), async () => { throw new TypeError('offline') }), { title: 'vitejs/vite' })
})

test('an old video has no wide picture: the one it names is taken', async () => {
  const n = youtube({}, { [SMALL]: () => image() })
  assert.ok((await preview(YT, sites(), n.get))?.picture)
  assert.deepEqual(n.asked, [OEMBED.youtube, WIDE, SMALL])
})

test('an answer cannot send us anywhere else', async () => {
  for (const u of ['https://example.com/a.jpg', 'http://i.ytimg.com/a.jpg', 'https://i.ytimg.com.example.com/a.jpg', 'https://example.com/i.ytimg.com', 'https://i.ytimg.com:8443/a.jpg', 'https://me:pass@i.ytimg.com/a.jpg', 'https://127.0.0.1/a.jpg', 'http://localhost/a.jpg', '//i.ytimg.com/a.jpg', 'data:image/png;base64,AAAA', 'file:///etc/hosts', 'https://www.youtube.com/a.jpg']) {
    const n = youtube({ thumbnail_url: u }, { [u]: () => image() })
    assert.deepEqual(await preview(YT, sites(), n.get), { title: ANSWERS.youtube.title }, u)
    assert.deepEqual(n.asked, [OEMBED.youtube], u)
  }
  // a dot in front means under that domain, not ending with those letters
  const n = network({ [OEMBED.spotify]: () => json({ ...ANSWERS.spotify, thumbnail_url: 'https://evilspotifycdn.com/a' }) })
  await preview('https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT', sites(), n.get)
  assert.equal(n.asked.length, 1)
})

test('a site cannot make us ask outside its own hosts, whatever its code does', async () => {
  const n = network(), bad: Site = { answers: ['.example.com'], pictures: [], preview: async (_u, ask) => { await ask('https://www.youtube.com/oembed'); return { title: 'x' } } }
  assert.equal(await preview('https://example.com', new Registry<Site>('sites').add({ id: 'example.com', load: async () => bad }), n.get), null)
  assert.deepEqual(n.asked, [])
})

test('code that does not arrive is like a site that does not answer', async () => {
  assert.equal(await preview(YT, new Registry<Site>('sites').add({ id: 'youtu.be', load: () => Promise.reject(new Error('offline')) }), network().get), null)
})

test('only pictures, and not too big', async () => {
  const big = 'x'.repeat(2 * 1024 * 1024 + 1)
  for (const [why, r] of Object.entries<() => Response>({
    svg: () => image('image/svg+xml'), page: () => image('text/html'), none: () => image(''), empty: () => image('image/jpeg', ''),
    big: () => image('image/jpeg', big), declared: () => image('image/jpeg', 'x', { 'Content-Length': '9999999' }), false: () => image('image/jpeg', big, { 'Content-Length': '10' }), refused: () => new Response('picture', { status: 404, headers: { 'Content-Type': 'image/jpeg' } }),
  })) assert.deepEqual(await preview(YT, sites(), youtube({}, { [WIDE]: r, [SMALL]: r }).get), { title: ANSWERS.youtube.title }, why)
  for (const t of ['image/png', 'image/webp', 'IMAGE/JPEG; charset=binary']) assert.ok((await preview(YT, sites(), youtube({}, { [WIDE]: () => image(t) }).get))?.picture, t)
})

test('an endless answer is left as soon as it is too long', async () => {
  let given = 0, stopped = false
  const endless = () => new Response(new ReadableStream({ pull(c) { given += 16384; c.enqueue(new Uint8Array(16384)) }, cancel() { stopped = true } }), { headers: { 'Content-Type': 'application/json' } })
  assert.equal(await preview(YT, sites(), network({ [OEMBED.youtube]: endless }).get), null)
  assert.ok(stopped); assert.ok(given <= 64 * 1024 + 3 * 16384, `${given}`)
})

test('who does not answer in time is left alone, before and during the answer', async () => {
  // the timer of a signal does not keep node awake
  const awake = setInterval(() => {}, 1000)
  try {
    const silent = (_a: string, i: RequestInit) => new Promise<Response>((_ok, no) => i.signal!.addEventListener('abort', () => no(i.signal!.reason)))
    assert.equal(await preview(YT, sites(), silent, 20), null)
    const slow = async (_a: string, i: RequestInit) => new Response(new ReadableStream({ start(c) { c.enqueue(new Uint8Array(1)); i.signal!.addEventListener('abort', () => c.error(i.signal!.reason)) } }))
    assert.equal(await preview(YT, sites(), slow, 20), null)
  } finally { clearInterval(awake) }
})

/* ---------- titles ---------- */

test('a title is one line of text, not too long', async () => {
  const title = async (t: string) => (await preview(YT, sites(), youtube({ title: t, thumbnail_url: '' }).get))?.title
  assert.equal(await title('Tom &amp; Jerry &#8220;live&#x201D; &lt;b&gt;'), 'Tom & Jerry “live” <b>')
  assert.equal(await title('  two\n\tlines\u0000 '), 'two lines')
  assert.equal(await title('\u202egpj.exe\u2066'), 'gpj.exe')
  const long = await title('parola '.repeat(2000))
  assert.ok([...long!].length <= 120); assert.match(long!, /…$/)
  assert.equal([...(await title('🎈'.repeat(500)))!].length, 120, 'a character is never cut in two')
})
test('what is not an entity stays as it is, and it is read once', () => {
  assert.equal(decode('&amp;lt; &nope; &#0; &#xD800; &#x110000; AT&T &'), '&lt; &nope; &#0; &#xD800; &#x110000; AT&T &')
  assert.equal(tidy('👩‍👧 a'), '👩‍👧 a')
})

/* ---------- the clipboard ---------- */

const A = 'https://example.com/article'
test('an address alone, with the title when the browser writes it too', () => {
  assert.deepEqual(copied(` ${A}\n`), { url: A })
  assert.deepEqual(copied(A, `<A HREF="${A}">Title of the article</A>`), { url: A, title: 'Title of the article' })
  assert.deepEqual(copied(A, `<meta charset='utf-8'><html><head><title>no</title></head><body><!--StartFragment--><a href="${A}?a=1&amp;b=2">x</a><!--EndFragment--></body></html>`), { url: A }, 'another address')
  assert.deepEqual(copied(`${A}?a=1&b=2`, `<a href="${A}?a=1&amp;b=2">Tom &amp; Jerry</a>`), { url: `${A}?a=1&b=2`, title: 'Tom & Jerry' })
  assert.deepEqual(copied(A, `<a href="${A}">${A}</a>`), { url: A }, 'the address is not a title')
  assert.deepEqual(copied(A, `<a href="${A}">example.com/article</a>`), { url: A })
  assert.deepEqual(copied(A, '<a href="https://example.org/">A bank</a>'), { url: A }, 'the words of another link')
  assert.deepEqual(copied(A, '<p>something else</p>'), { url: A })
})
test('a piece of page that is all one link', () => {
  // as Chromium writes it
  assert.deepEqual(copied('cover\nTitle of the article', `<a href="${A}" style="font-family: &quot;Fig tree&quot;, sans-serif;"><img src="https://i.ytimg.com/vi/x/hqdefault.jpg" alt="cover" width="100"><h3>Title of the article</h3></a>`), { url: A, title: 'Title of the article' })
  assert.deepEqual(copied('x', `<div><a href="${A}"><img alt="cover"></a>\n<h2><a href="${A}">Ti<b>tle</b></a></h2></div>`), { url: A, title: 'Title' }, 'picture and title each with their link')
  assert.deepEqual(copied('x', `<a href="${A}"><h3>Title</h3><p>And what it says</p></a>`), { url: A, title: 'Title' })
  assert.deepEqual(copied('x', `<a href="${A}"><span>One</span><div>two</div></a>`), { url: A, title: 'One two' })
  assert.deepEqual(copied('', `<a href='${A}'><img alt='A cat'></a>`), { url: A, title: 'A cat' })
  assert.deepEqual(copied('x', `<style>p{}</style><a data-x=" href='https://evil.example/' " href="${A}">Title</a>`), { url: A, title: 'Title' })
})
test('words with a link among them stay words', () => {
  for (const [plain, html] of [
    ['ciao', ''], ['', ''], [`look: ${A}`, ''], [`Title\n${A}`, ''], [`${A} ${A}`, ''], ['https://', ''], ['javascript:alert(1)', ''],
    ['look here', `look <a href="${A}">here</a>`], ['here, look', `<a href="${A}">here</a>, look`], ['a b', `<a href="${A}">a</a> <a href="https://example.org/">b</a>`],
    ['Title text', `<h3><a href="${A}">Title</a></h3><p>text</p>`], ['a', '<a href="javascript:alert(1)">a</a>'], ['a', '<a href="mailto:a@example.com">a</a>'], ['a', '<a>a</a>'], ['a', '<a href="/page">a</a>'],
    ['x', `<a href="${A}">${'words '.repeat(80)}</a>`], ['x', `<a href="${A}"></a>`], ['a', `<a href="${A}">a</a`], ['a', `<!-- <a href="${A}">a</a>`], ['a', `<style><a href="${A}">a</a>`], ['bold', '<b>bold</b>'],
  ] as const) assert.equal(copied(plain, html), null, `${plain} | ${html.slice(0, 60)}`)
})
test('HTML made to waste time does not', () => {
  const t = performance.now()
  for (const x of ['<a '.repeat(60_000), '<' + 'a'.repeat(190_000), '<a "'.repeat(45_000), '<!--'.repeat(45_000), '<style></style>'.repeat(13_000), `<a href="${A}">` + '&'.repeat(190_000), '<b x=\''.repeat(30_000), '<p>'.repeat(60_000), '<a ' + 'x '.repeat(90_000) + '>', '<a>'.repeat(300_000)]) copied('x', x)
  assert.ok(performance.now() - t < 1000, `${performance.now() - t} ms`)
})
