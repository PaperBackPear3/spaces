import type { Doc } from '../core/document.ts'
import type { Pass } from './hands.ts'
import type { Board } from './live.ts'

/** Changes every time the document changes. The app only compares it, never reads meaning into it. */
export type Version = string
export interface Person { readonly id: string; readonly name: string; readonly me?: boolean }
export interface Entry { readonly id: string; readonly version: Version; readonly people?: readonly Person[]; /** Whoever has the link can look at it. */ readonly open?: boolean; /** Which of its files it is has not been written down yet (`Ties`): my map has to be read before it. */ readonly unsure?: boolean }

/** This file is this document. `by` is who owns the file. */
export interface Tie { readonly doc: string; readonly kind: string; readonly by: string }
/**
 * What this person has made, or accepted from others, file by file. For storages where a document is found by what is written on a file:
 * there, whoever may write in one can make it pass for another. This is kept on the person's own map, the only document nobody else can write.
 */
export interface Ties {
  /** Grows when they change. */
  rev(): number
  get(file: string): Tie | undefined
  of(doc: string): readonly Tie[]
  /** The first one stays: what a file is never changes. */
  set(file: string, tie: Tie): void
  /** The document one of my big files is with. */
  big(way: string): string | undefined
  /** The link through which a document is only looked at. */
  link(doc: string): string | undefined
  /** How it is called, if it is known here: for storages where a person sees their own files. */
  name?(doc: string): string | undefined
}

/**
 * How often a storage likes to be bothered, in milliseconds. Each one knows its own limits: nobody else has to.
 * Saving on the device never waits for this.
 */
export interface Pace {
  /** What has changed leaves after this long without other changes… */
  readonly rest: number
  /** …and anyway after this long, for whoever never stops writing. */
  readonly longest: number
  /** The same two, for the document where somebody else is now and hears of it at once. Without them nothing changes. A storage that is asking to slow down takes them away for a while. */
  readonly together?: { readonly rest: number; readonly longest: number; /** For how long, once it has said that nobody else has written, it is believed without asking again. No longer than an answer takes to come and go. */ readonly fresh?: number }
  /** How often to look for news in the document one is in. */
  readonly look: number
  /** How often to look at all of them. Also the longest wait when it keeps refusing. */
  readonly all: number
}

/**
 * Where data lives. The app never knows which one it is talking to: what is special about a storage is said here, or stays inside it.
 * A provider only reads and writes whole documents and files:
 * merging, working offline and trying again belong to its caller (core/store.ts).
 * To add one: implement this interface, pass `tests/unit/storage-contract.ts`,
 * add one line in `composition.ts`.
 */
export interface StorageProvider {
  readonly id: string
  /** Called from a tap: it may open the sign-in. Does nothing when already signed in. */
  signIn(): Promise<void>
  /** True when reading and writing work right now, without asking anybody anything. */
  signedIn(): boolean
  /** Back in by itself, with no window: for storages that can stay signed in. False when it cannot now, and one may ask again; it throws when only the person can, and says why. */
  resume?(): Promise<boolean>
  /** Forgets the account on this device, and only on this one: the person's other devices stay in. The next `signIn` asks which account. Without it the app just stops using this storage. */
  signOut?(): Promise<void>
  list(): Promise<Entry[]>
  /** Without it, a calm one is used (core/store.ts). */
  readonly pace?: Pace
  /** The version of one document, the same `list` would tell; `null` when it is not there. Only when it costs less than a list or a read: without it those are used. */
  version?(id: string): Promise<Version | null>
  /** Only which documents there are: for storages where knowing the versions means reading everything. */
  ids?(): Promise<string[]>
  /** `null` when the document does not exist. */
  /** `theirs`: it is of somebody else, who has let me in. `own`: and I have another, of my own, that says it is the same one and is no longer used: here is what is in it. */
  read(id: string): Promise<{ doc: Doc; version: Version; theirs?: boolean; own?: () => Promise<Doc> } | null>
  /** Replaces the whole document. The caller has already merged the last version read. */
  write(doc: Doc): Promise<Version>
  /** Removing something that is not there is not an error. */
  remove(id: string): Promise<void>
  /** Everything goes, all at once or not at all, and `label` takes the place of the one there was. Only for storages on the device: a far one does not have it, so nothing can ever empty it. */
  empty?(label?: string): Promise<void>
  /** Whose the things on this device are, in the app's own words. Only for storages on the device, which keep it together with the documents: it cannot stay without them, nor go without them. */
  readonly label?: Label
  /** For storages with accounts, which must have it. Without it there is only one account, always the same. */
  readonly door?: Door
  /**
   * Files of a document. The reference is chosen by the caller and is the same in every storage;
   * the content behind a reference never changes, so sending it again is harmless.
   */
  putFile(doc: string, ref: string, file: Blob): Promise<void>
  getFile(doc: string, ref: string): Promise<Blob | null>
  /** References already there: the caller sends again the missing ones. */
  listFiles(doc: string): Promise<string[]>
  /** Gets ready to sign in, for example by loading a script: a sign-in window opens only straight from a tap. Called when the button appears. */
  prepare?(): Promise<void>
  /** For storages that send people to another page and back: called once on load. `invite` means one more tap is needed. */
  finishRedirect?(): Promise<{ readonly id: string } | { readonly invite: string } | null>
  /** Which account is connected. The address is shown only to its owner; there is no name when all there is is an address. */
  account?(): Promise<{ readonly name?: string; readonly email?: string }>
  /** How many bytes my documents and files take over there. */
  used?(): Promise<number>
  /** The same, document by document with its files. One that takes no room of mine is not there. */
  sizes?(): Promise<ReadonlyMap<string, number>>
  /** For files too big for a device. Without it they are refused. */
  readonly large?: Large
  /**
   * For storages where the pictures and files of a document are opened to a person apart from it. `hidden`: there may be some, and this person has not asked for them yet; it asks nothing to anybody.
   * `ask`: called from a tap, it asks for all those of that document, once for ever. False when the person changed their mind. Until then what they add stays on their device. Without it they are simply there.
   */
  readonly photos?: { hidden(doc: string): boolean; ask(doc: string): Promise<boolean> }
  /** Short labels next to a document, for whoever is in it now (ports/live.ts). Only for storages that can share. */
  board?(id: string): Board
  /** What our server needs to ask this storage whether I may be in a document (ports/hands.ts). Only for storages that can share, and that the server knows. */
  pass?(id: string): Promise<Pass>
  /** Present only when the storage can share. */
  readonly sharing?: Sharing
  /** `use` is called before anything is asked, `keep` when my map and this storage say the same: what is still to be written down is. */
  readonly ties?: { use(ties: Ties): void; keep(): void }
}

export interface Label {
  read(): Promise<string | null>
  /** Only if it is still `was`: two tabs may try at the same time. Tells what is written now. */
  write(label: string, was: string | null): Promise<string | null>
}

/**
 * Where it is seen who comes in. Nothing is asked for an account, nor sent, before `check` has said yes for it: not even the list of what there is.
 * It holds whatever the way in: a tap, an invite, a permission renewed by itself or taken from another tab. Every new one stops here again, because it may be somebody else's.
 */
export interface Door {
  /** `account` is always the same for the same account, on every device, and says nothing else: never an address or a name. When `check` fails, what was asked fails with that same error. */
  guard(check: (account: string) => Promise<void>): void
  /** Asks now, instead of at the first thing that is needed. It fails also when nobody can tell who it is. */
  open(): Promise<void>
}

/**
 * Files that stay over there, each on its own: never on the device, never sent again, opened in the storage's own page.
 * `way` is what the app writes in the document: only the storage that made it knows how to read it, and it may come from somebody else.
 */
export interface Large {
  /** Sends one, where whoever is in the document can open it. If it fails, or `stop` says so between two pieces, nothing is left behind. `null` when it was stopped. */
  send(doc: string, file: Blob, name: string, progress?: (part: number) => void, stop?: () => boolean): Promise<string | null>
  /** The page where it is seen. `null` when it is not one of its own. Asks nothing to anybody. */
  page(way: string): string | null
  /** It belongs to who is signed in: only then can it be taken to another document. */
  mine(way: string): Promise<boolean>
  /**
   * These are with the document now: those that came from another, or were thrown away with it, are put next to it.
   * Only for what this person has put there: a way read in a document may come from anybody. Whatever is not a big file of theirs is left alone.
   */
  hold(doc: string, ways: readonly string[]): Promise<void>
}

export interface Sharing {
  /** Shows or prepares the sharing and returns the link to send. Called from a tap. */
  invite(id: string, name: string): Promise<{ link: string }>
  /** Lets whoever has the link look, without signing in and without changing anything. Returns that link. */
  open(id: string, name: string): Promise<string>
  /** From now on that link shows nothing. */
  close(id: string): Promise<void>
  /** What is behind such a link, for anybody. Without `doc` nothing has changed since then; `null` when the link is closed. */
  watch(link: string, since?: Version): Promise<{ version: Version; doc?: Doc } | null>
  watchFile(link: string, ref: string): Promise<Blob | null>
  /**
   * Lets one person in, by address, and has the storage write to them. `text` gets the link and gives the words of that message.
   * `mailed` is false when they are in but the message did not leave: somebody has to send the link.
   */
  add(id: string, name: string, email: string, text: (link: string) => string): Promise<{ link: string; mailed: boolean }>
  /**
   * For who has no link at hand: the person chooses among what others have shared with them, in a window or a page of the storage. Called from a tap, and it may open the sign-in.
   * Gives the invite for `accept`, or `null` when nothing was chosen. Only where the app cannot see by itself what others share: without it there is no button.
   */
  find?(): Promise<string | null>
  /**
   * `f` is waited for before an invite makes a document of somebody else mine to open, unless I am already in that one. `there` is theirs as it is now.
   * `mine`: over there I have another of my own that says it is the same one, and from then on theirs is used. When `f` fails, one does not come in.
   */
  coming?(f: (id: string, there: Doc, mine: boolean) => Promise<void>): void
  /** Called from a tap. Whoever received a link comes in: afterwards `read(id)` works. */
  /** An error with `final` means that trying again changes nothing: the invite is not offered again. */
  accept(invite: string): Promise<{ id: string }>
}
