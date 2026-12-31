/** What asking Drive needs of where it runs: a page has it, and our server too (`server/src/agents/drive.ts`). */
export interface Net {
  fetch(url: string, init: RequestInit): Promise<Response>
  now(): number
  wait(ms: number): Promise<void>
  random(): number
}
/** A short permission of one person, and what to do when Google says it is over. */
export interface Permit { token(): string; expire(token: string): void }
