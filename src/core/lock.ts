/**
 * Closes what is told to the others in a shared space, so that whoever carries it cannot read it. The key is in the document of the space:
 * whoever can open that can open this, and nobody else. AES-256-GCM, the browser's own; a new random number for each message.
 */
const base64 = (b: Uint8Array): string => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '') }
const bytes = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
const START = 12

export const makeKey = (): string => base64(crypto.getRandomValues(new Uint8Array(32)))

let last: { readonly text: string; readonly key: Promise<CryptoKey> } | undefined
function keyOf(text: string): Promise<CryptoKey> {
  if (last?.text !== text) last = { text, key: crypto.subtle.importKey('raw', bytes(text), 'AES-GCM', false, ['encrypt', 'decrypt']) }
  return last.key
}
/** Which space and who says it are tied in: moved to another space, or said to be from somebody else, it does not open. */
const about = (space: string, person: string) => new TextEncoder().encode(JSON.stringify(['spaces-change-1', space, person]))

export async function close(key: string, space: string, person: string, text: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(START)), shut = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: about(space, person) }, await keyOf(key), new TextEncoder().encode(text)))
  const all = new Uint8Array(START + shut.length); all.set(iv); all.set(shut, START); return base64(all)
}
/** `null` when it is not for this space, not from that person, closed with another key, or changed on the way. */
export async function open(key: string, space: string, person: string, sealed: string): Promise<string | null> {
  try { const b = bytes(sealed); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, START), additionalData: about(space, person) }, await keyOf(key), b.subarray(START))) } catch { return null }
}
