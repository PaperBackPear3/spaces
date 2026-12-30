export type Bytes = Uint8Array<ArrayBuffer>

export const utf8 = (s: string): Bytes => new TextEncoder().encode(s)
export const text = (b: BufferSource): string => new TextDecoder('utf-8', { fatal: true }).decode(b)
/** The alphabet that needs no escaping in an address or in a header. */
export const toBase64 = (b: Uint8Array): string => btoa(String.fromCharCode(...b)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
/** Throws when it is not base64. */
export const fromBase64 = (s: string): Bytes => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
export const sha256 = async (s: string): Promise<string> => toBase64(new Uint8Array(await crypto.subtle.digest('SHA-256', utf8(s))))
