/**
 * The only place that knows the real providers. The rest of the app talks to the ports (src/ports).
 * Adding a game, a content type, a storage or a theme = writing it and adding one line here.
 */
import { Registry } from './core/registry.ts'
import type { Content } from './ports/content.ts'
import type { Game } from './ports/game.ts'
import type { StorageProvider } from './ports/storage.ts'
import type { Theme } from './ports/theme.ts'
import { drawing, file, link, note, photo } from './content/basic.ts'

export const games = new Registry<Game>('games').add(
  { id: 'tictactoe', name: 'Tris', load: async () => (await import('./games/tictactoe.ts')).default as Game },
  { id: 'connect4', name: 'Forza 4', load: async () => (await import('./games/connect4.ts')).default as Game },
  { id: 'dots', name: 'Quadretti', load: async () => (await import('./games/dots.ts')).default as Game },
)

/** The basic ones are built in: they show on the first frame. The others load when needed. */
export const contents = new Registry<Content>('contents').add(
  ...[note, link, photo, file, drawing].map((c) => ({ id: c.type, name: c.name, load: async () => c })),
  { id: 'calendar', name: 'Calendario', load: async () => (await import('./content/calendar.ts')).default as Content },
)

export const storages = new Registry<StorageProvider>('storages').add(
  { id: 'local', name: 'Questo dispositivo', load: async () => (await import('./storage/local.ts')).local() },
  { id: 'demo', name: 'Dimostrazione', load: async () => (await import('./storage/demo.ts')).demo() },
)

// public by design: Google ties them to the address of the site. Without them the app works, only on the device
const { VITE_GOOGLE_CLIENT_ID: clientId, VITE_GOOGLE_API_KEY: apiKey, VITE_GOOGLE_APP_ID: appId } = import.meta.env
if (clientId && apiKey && appId) storages.add({ id: 'drive', name: 'Google Drive', load: async () => (await import('./storage/drive/index.ts')).drive({ clientId, apiKey, appId }) })

export const themes = new Registry<Theme>('themes').add(
  { id: 'pastel', name: 'Pastello', load: async () => (await import('./themes/pastel.ts')).default },
)

/** What is in use today; `far` is the storage to share with, when configured; `menu` lists the content types offered by the + button besides the built-in ones. */
export const using = { theme: 'pastel', near: 'local', far: 'drive', menu: ['calendar'] }
