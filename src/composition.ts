/**
 * The only place that knows the real providers. The rest of the app talks to the ports (src/ports).
 * Adding a game, a content type, a storage, a theme or a language = writing it and adding one line here.
 */
import { Registry } from './core/registry.ts'
import type { Content } from './ports/content.ts'
import type { Game } from './ports/game.ts'
import type { Hands } from './ports/hands.ts'
import type { Language } from './ports/language.ts'
import type { Live } from './ports/live.ts'
import type { Site } from './ports/preview.ts'
import type { StorageProvider } from './ports/storage.ts'
import type { Recipe } from './ports/theme.ts'
import type { Reader } from './ports/viewer.ts'
import { drawing, file, link, note, photo as picture } from './content/basic.ts'
import { language, words } from './core/words.ts'
import en from './languages/en.ts'
import it from './languages/it.ts'
import type { Preview } from './previews/index.ts'
import { local } from './storage/local.ts'
import { memory } from './storage/memory.ts'
import cutouts from './themes/cutouts.ts'
import mosaic from './themes/mosaic.ts'
import notebook from './themes/notebook.ts'
import pastel from './themes/pastel.ts'

export const games = new Registry<Game>('games').add(
  { id: 'tictactoe', name: () => words.tictactoe, icon: '<path d="M9.500 4v16M14.500 4v16M4 9.500h16M4 14.500h16"/>', load: async () => (await import('./games/tictactoe.ts')).default as Game },
  { id: 'connect4', name: () => words.connect4, icon: '<rect x="4" y="5" width="16" height="14" rx="3"/><circle cx="9" cy="9.500" r="1.500"/><circle cx="15" cy="9.500" r="1.500"/><circle cx="9" cy="14.500" r="1.500"/><circle cx="15" cy="14.500" r="1.500"/>', load: async () => (await import('./games/connect4.ts')).default as Game },
  { id: 'dots', name: () => words.dots, icon: '<path d="M6 6h12v12M6 6v12"/><circle cx="6" cy="6" r="1.300"/><circle cx="18" cy="6" r="1.300"/><circle cx="6" cy="18" r="1.300"/><circle cx="18" cy="18" r="1.300"/>', load: async () => (await import('./games/dots.ts')).default as Game },
)

/** The basic ones are built in: they show on the first frame. The others load when needed. */
export const contents = new Registry<Content>('contents').add(
  ...[note, link, picture, file, drawing].map((c) => ({ id: c.type, load: async () => c })),
  { id: 'calendar', name: () => words.calendar, icon: '<rect x="4.500" y="6" width="15" height="13.500" rx="2.500"/><path d="M4.500 10.500h15M8.500 3.500V7M15.500 3.500V7"/>', load: async () => (await import('./content/calendar.ts')).default as Content },
  { id: 'todo', name: () => words.todo, icon: '<circle cx="6" cy="7" r="2.500"/><path d="M12 7h8M12 17h8M3.500 17l2 2 3.500-4"/>', load: async () => (await import('./content/todo.ts')).default },
)

/** Always needed, so built in: one file less that may not arrive. */
export const storages = new Registry<StorageProvider>('storages').add(
  { id: 'local', load: async () => local() },
  { id: 'memory', load: async () => memory() },
  { id: 'pretend', name: () => words.practiceDrive, load: async () => (await import('./storage/pretend.ts')).pretend(await storages.get('demo')) },
  { id: 'demo', load: async () => (await import('./storage/demo.ts')).demo(await language.example()) },
)

/** The map to practise on, for who learns how the app works by doing it: as the steps before that one would have left it. In memory, and of nobody. */
export const practice = async (step: number): Promise<StorageProvider> => (await import('./storage/practice.ts')).practice(await language.example(), step)

// public by design: Google ties them to the address of the site. Without them the app works, only on the device
const { VITE_GOOGLE_CLIENT_ID: clientId, VITE_GOOGLE_API_KEY: apiKey, VITE_GOOGLE_APP_ID: appId, VITE_SIGN_IN_SERVER: server, VITE_HANDS_SERVER: handsServer, VITE_AGENTS_SERVER: agentsServer } = import.meta.env
if (clientId && apiKey && appId) storages.add({ id: 'drive', name: () => 'Google Drive', load: async () => (await import('./storage/drive/index.ts')).drive({ clientId, apiKey, appId, server }) })

/** The looks one can choose, built in: they are a few words each. The one who draws them all is `looks`. */
export const themes = new Registry<Recipe>('themes').add(
  { id: 'pastel', name: () => words.pastel, load: async () => pastel },
  { id: 'mosaic', name: () => words.mosaic, load: async () => mosaic },
  { id: 'cutouts', name: () => words.cutouts, load: async () => cutouts },
  { id: 'notebook', name: () => words.notebook, load: async () => notebook },
)
export { looks } from './themes/engine.ts'

/** Sites that tell title and picture of their own pages. The id is the domain of the links; no other site is ever asked. */
export const sites = new Registry<Site>('sites').add(
  { id: 'youtube.com', load: async () => (await import('./previews/youtube.ts')).default },
  { id: 'youtu.be', load: async () => (await import('./previews/youtube.ts')).default },
  { id: 'spotify.com', load: async () => (await import('./previews/spotify.ts')).default },
  { id: 'wikipedia.org', load: async () => (await import('./previews/wikipedia.ts')).default },
  { id: 'github.com', load: async () => (await import('./previews/github.ts')).default },
  { id: 'vimeo.com', load: async () => (await import('./previews/vimeo.ts')).default },
  { id: 'soundcloud.com', load: async () => (await import('./previews/soundcloud.ts')).default },
)
/** Once, by whoever pastes. It never fails: `null` when there is nothing to show. */
export const preview = async (url: string): Promise<Preview | null> => { try { return await (await import('./previews/index.ts')).preview(url, sites) } catch { return null } }

/** Who shows each kind of file (`src/core/kinds.ts` says which one a file is). */
export const readers = new Registry<Reader>('readers').add(
  { id: 'audio', load: async () => (await import('./readers/media.ts')).audio },
  { id: 'video', load: async () => (await import('./readers/media.ts')).video },
  { id: 'drawing', load: async () => (await import('./readers/drawing.ts')).default },
  { id: 'text', load: async () => (await import('./readers/text.ts')).default },
  { id: 'pdf', load: async () => (await import('./readers/pdf.ts')).default },
  { id: 'photo', load: async () => (await import('./readers/photo.ts')).default },
  { id: 'document', load: async () => (await import('./readers/document.ts')).default },
  { id: 'sheet', load: async () => (await import('./readers/sheet.ts')).default },
  { id: 'markdown', load: async () => (await import('./readers/markdown.ts')).default },
  { id: 'archive', load: async () => (await import('./readers/archive.ts')).default },
)
/** The picture of a file, for its card. It never fails: `null` when there is nothing to draw. */
export const cover = async (file: Blob, name: string): Promise<Blob | null> => { try { return await (await import('./readers/index.ts')).cover(file, name, readers) } catch { return null } }
/** A photo of a kind this browser does not know, as one it does. */
export const photo = async (file: Blob, name: string): Promise<Blob> => (await import('./readers/index.ts')).photo(file, name, readers, 1600)
export const show = async (into: HTMLElement, file: Blob, name: string, onEscape: () => void): Promise<void> => (await import('./readers/index.ts')).show(into, file, name, readers, onEscape)

/** Who else is in the space. In the example map, `guest` is somebody who only pretends to be there. */
export const live = async (guest?: string): Promise<Live> => (guest ? (await import('./live/demo.ts')).pretend(guest) : (await import('./live/index.ts')).signs())

/** What a person gives to Claude, or to another agent, to let it in their spaces: they sign in there, and nothing of it passes here. Only with a storage that our server can reach. */
export const agentAddress = agentsServer ? `${agentsServer.replace(/\/+$/, '')}/mcp` : null
/** The others' hands, through our server: without one there are none. */
export const hands = handsServer ? async (): Promise<Hands> => (await import('./hands/index.ts')).throughServer(handsServer) : null

/** Built in: changing language must not need the network. */
export const languages = new Registry<Language>('languages').add(...[it, en].map((l) => ({ id: l.id, name: () => l.name, load: async () => l })))

/** What is in use today; `language` is for browsers that speak none of ours; `far` is the storage to share with, when configured; `menu` lists the content types offered by the + button besides the built-in ones. */
export const using = { theme: 'pastel', near: 'local', far: 'drive', menu: ['calendar', 'todo'], language: 'en' }
