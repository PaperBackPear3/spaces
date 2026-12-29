export interface Detail { readonly status?: number; readonly reason?: string; readonly cause?: unknown }

/** `message` is for people; `status` and `reason` are for this folder; `cause` is the original, cleaned. */
export class DriveError extends Error {
  readonly status: number
  readonly reason: string
  constructor(message: string, d: Detail = {}) {
    super(message, d.cause === undefined ? undefined : { cause: clean(d.cause) })
    this.name = 'DriveError'
    this.status = d.status ?? 0
    this.reason = d.reason ?? ''
  }
}

/** Google puts addresses, links and sometimes credentials in its messages, and errors end up in screenshots and logs. */
function clean(e: unknown): Error {
  const from = e instanceof Error ? e : new Error(String(e))
  const text = from.message
    .replace(/https?:\/\/\S+/g, '[link]')
    .replace(/[^\s@"'<>(]+@[^\s@"'<>)]+/g, '[email]')
    .replace(/\bya29\.[\w.-]+/g, '[token]')
    .replace(/\bAIza[\w-]+/g, '[key]')
    .replace(/\b[\w-]+\.apps\.googleusercontent\.com/g, '[client]')
    .replace(/\b(Bearer|access_token|key|code)([\s=:"]+)[\w.~+/-]{8,}/gi, '$1$2[hidden]')
  const out = new Error(text)
  out.name = from.name
  return out
}

export const signInAgain = (cause?: unknown): DriveError =>
  new DriveError('L’accesso a Google Drive è scaduto: tocca per entrare di nuovo', { status: 401, cause })

export const offline = (cause: unknown): DriveError =>
  new DriveError('Non riesco a raggiungere Google Drive: controlla la connessione', { reason: 'offline', cause })

const RATE = new Set(['rateLimitExceeded', 'userRateLimitExceeded', 'sharingRateLimitExceeded'])

export const isBusy = (e: DriveError): boolean => e.status === 429 || e.status >= 500 || RATE.has(e.reason)
/** Not there, or not visible to this person: Drive answers the same way on purpose. */
export const isGone = (e: unknown): boolean => e instanceof DriveError && (e.status === 404 || e.reason === 'appNotAuthorizedToFile')

/** Turns a refused answer into something a person can understand. */
export async function fromResponse(r: Response): Promise<DriveError> {
  const text = await r.text().catch(() => '')
  let reason = '', message = ''
  try {
    const e = (JSON.parse(text) as { error?: { message?: string; errors?: { reason?: string }[] } }).error
    reason = e?.errors?.[0]?.reason ?? ''
    message = e?.message ?? ''
  } catch { /* not every refusal is JSON: the status is enough */ }
  const d: Detail = { status: r.status, reason, cause: new Error(`${r.status} ${reason} ${message}`.trim()) }
  if (r.status === 401) return signInAgain(d.cause)
  if (reason === 'storageQuotaExceeded') return new DriveError('Lo spazio su Google Drive è finito: libera un po’ di posto e riprova', d)
  if (reason === 'domainPolicy') return new DriveError('Chi gestisce questo account Google non permette di usare Drive con questa app', d)
  const e = new DriveError('Google Drive non ha accettato la richiesta: riprova', d)
  if (isBusy(e) || reason === 'dailyLimitExceeded') return new DriveError('Google Drive è molto occupato: riprova tra qualche minuto', d)
  if (isGone(e)) return new DriveError('Questo spazio non c’è più su Google Drive, oppure non hai il permesso di aprirlo', d)
  if (r.status === 403) return new DriveError('Non hai il permesso di fare questa modifica su Google Drive', d)
  return e
}
