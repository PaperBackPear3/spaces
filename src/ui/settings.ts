import { $, button, crayonButton } from './dom.ts'

export interface SettingsHost {
  profile(): { name: string; color: string }
  setProfile(p: { name?: string; color?: string }): void
  readonly crayons: readonly string[]
  readonly demo: boolean
  /** Null when no far storage is configured. */
  far(): { name: string; connected: boolean; connect(): void } | null
  exportAll(): void
  importAll(f: File): void
}

interface InstallPrompt extends Event { prompt(): Promise<void> }
let install: InstallPrompt | null = null
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); install = e as InstallPrompt })
const installed = (): boolean => matchMedia('(display-mode: standalone)').matches
const iPhone = (): boolean => /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

/** Who I am and where my things are. One page, no sub-pages: everything is one tap away. */
export function openSettings(host: SettingsHost): void {
  const page = $('settings'), name = $<HTMLInputElement>('profileName'), me = host.profile()
  name.value = me.name
  name.oninput = () => { host.setProfile({ name: name.value.trim() }); avatar(host) }
  name.onkeydown = (e) => { if (e.key === 'Enter') name.blur() }
  const colors = () => $('profileColors').replaceChildren(...host.crayons.map((c, i) => crayonButton(`Il mio colore ${i + 1}`, c, host.profile().color === c, () => { host.setProfile({ color: c }); colors(); avatar(host) })))
  colors()

  const far = host.far()
  $('dataText').textContent = host.demo ? 'Questa è una mappa di esempio: qui non si salva niente.' : far?.connected ? `Salvato su questo dispositivo e su ${far.name}.` : 'Salvato solo su questo dispositivo. Se cancelli i dati del browser si perde: ogni tanto scarica una copia.'
  const pick = document.createElement('input')
  pick.type = 'file'; pick.accept = 'application/json,.json'
  pick.onchange = () => { const f = pick.files?.[0]; if (f) host.importAll(f) }
  $('dataButtons').replaceChildren(
    ...(far && !far.connected ? [button(`Collega ${far.name}`, () => far.connect(), 'hot')] : []),
    button('Scarica una copia', () => host.exportAll()), button('Riprendi una copia', () => pick.click()),
  )

  $('appText').textContent = installed() ? '' : iPhone() ? 'Per averla come app: Condividi, poi Aggiungi alla schermata Home.' : ''
  $('appButtons').replaceChildren(...(install ? [button('Installa', () => { void install?.prompt(); install = null; openSettings(host) })] : []))
  if (host.demo) { const a = $<HTMLAnchorElement>('demoLink'); a.href = './'; a.textContent = 'Torna alla mia mappa' }
  $('version').textContent = `spaces ${__VERSION__}`
  page.hidden = false
}

export function avatar(host: SettingsHost): void {
  const b = $('me'), { name, color } = host.profile()
  b.style.background = color
  b.querySelector('span')!.textContent = [...name][0]?.toUpperCase() ?? ''
  b.querySelector('svg')!.toggleAttribute('hidden', !!name)
}
