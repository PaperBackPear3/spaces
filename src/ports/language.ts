import type { Ingredients, Part } from './theme.ts'

/**
 * Everything the app says, in one language. Short: most of it sits on buttons and small cards.
 * Texts that change with a number or a name are functions, so each language can put them where its grammar wants.
 */
export interface Words {
  /* the page: index.html asks for these by name */
  readonly map: string
  readonly goToSpace: string
  readonly leave: string
  readonly spaceName: string
  readonly share: string
  readonly resumeSync: string
  readonly profile: string
  readonly pasteClipboard: string
  readonly paste: string
  readonly add: string
  readonly openDump: string
  readonly dump: string
  readonly edit: string
  readonly open: string
  readonly remove: string
  /** The pencil: what it changes, and the name of its button, which says it before it is touched. */
  readonly whatChanges: string
  readonly editChosen: string
  readonly editEverything: string
  readonly editMap: string
  editNamed(name: string): string
  readonly editCard: string
  editMany(n: number): string
  readonly copy: string
  readonly copied: string
  /** The look of what is around it, instead of one of its own. */
  readonly asAround: string
  /** Keeps a space in the row at the bottom, and takes it off from there. One word for each, everywhere. */
  readonly pin: string
  readonly unpin: string
  readonly pinnedSpaces: string
  openNamed(space: string): string
  /** Several spaces on the screen at the same time. */
  readonly together: string
  readonly togetherHow: string
  readonly alone: string
  readonly closePane: string
  readonly myMap: string
  readonly alreadyOpen: string
  readonly pinnedNow: string
  /** Only the first time: where it went and how to take it off. */
  pinnedFirst(space: string): string
  readonly unpinned: string
  readonly dropToPin: string
  readonly pinsFull: string
  readonly onlySpacesPinned: string
  readonly playGame: string
  readonly newMatch: string
  readonly today: string
  readonly pickUp: string
  /** Titles, over the reason. */
  readonly cantDoThat: string
  /** The name of something, inside a sentence. */
  quote(name: string): string
  readonly didntWork: string
  /** Why shared spaces do not go into another: `names` is one, or a few already joined. */
  sharedStays(names: string, many: boolean): string
  /** The same for one inside a shared space, which would leave it. */
  sharedStaysInside(name: string, space: string): string
  readonly cannotMove: string
  readonly intoDump: string
  readonly emptySpot: string
  readonly twice: string
  readonly longPress: string
  readonly askMe: string
  readonly closer: string
  readonly saveFile: string
  readonly straighten: string
  readonly resizeAndTurn: string
  readonly resize: string
  readonly space: string
  readonly takeOff: string
  readonly howToThrow: string
  readonly closeDump: string
  readonly writeInDump: string
  readonly dumpHint: string
  readonly photoOrFile: string
  readonly you: string
  readonly closeSettings: string
  readonly yourName: string
  readonly yourNameHint: string
  readonly language: string
  readonly yourData: string
  readonly app: string
  readonly noteText: string

  /* how fast it goes, only with `?speed` in the address */
  readonly speedHow: string
  readonly speedStills: string
  readonly speedPlain: string
  /** Frames a second the screen can show, how many in a hundred came late, the longest wait, and the milliseconds of each: ours, all of it, and all of it in the worst ones. */
  /** Something of mine has got to the others: from the first change, and how it was spent. In seconds. */
  speedSent(first: string, wait: string, ask: string, write: string): string
  speedShown(seconds: string): string
  speed(pace: number, late: number, longest: number, ours: string, whole: string, worst: string): string

  /* spaces */
  /** The name of a space nobody has named yet. */
  readonly unnamed: string
  leaveSpace(name: string): string
  readonly enter: string
  readonly newSpace: string
  readonly spaceDeleted: string
  /** A shared space goes away only from my map. */
  readonly takeOffMyMap: string
  readonly takenOffMyMap: string
  readonly undo: string
  /** `name` may be empty. */
  cannotOpen(name: string): string

  /* things */
  readonly howToMove: string
  movedInto(space: string): string
  readonly deleted: string
  /* several things together */
  readonly pickMore: string
  readonly chosenTogether: string
  readonly howToChoose: string
  chosen(n: number): string
  deletedMany(n: number): string
  readonly move: string
  readonly draw: string
  readonly write: string
  readonly fileTooBig: string
  /** A big file goes to the far storage: which one, how far it is, and why it cannot. */
  bigGoesTo(storage: string): string
  bigSending(name: string, part: number): string
  readonly bigStops: string
  readonly bigStays: string
  readonly bigElsewhere: string
  readonly cannotOpenFile: string
  /** A file of a kind the app reads, but damaged, or not read by this browser. */
  readonly photoComing: string
  readonly openNeedsNetwork: string
  readonly fileNotShown: string
  readonly closeFile: string
  /** The button on a sound or a video. */
  readonly play: string
  readonly pause: string
  readonly clipboardEmpty: string
  readonly clipboardRefused: string
  readonly needsNetwork: string
  /** What a screen reader calls a photo without a name, a drawing, a game not known. */
  readonly photo: string
  readonly drawing: string
  readonly game: string
  /** Drawn on a card, one line each: at most about 18 letters. */
  readonly needsNewer: readonly string[]
  readonly cannotShow: readonly string[]
  readonly unknownThing: string
  readonly brokenThing: string

  /* colours and drawing */
  color(n: number): string
  crayon(n: number): string
  sheet(n: number): string
  /* the looks of the map, chosen from the crayon */
  readonly pastel: string
  readonly cutouts: string
  readonly mosaic: string
  readonly notebook: string
  readonly looks: string
  /** The look that the person has made. */
  readonly myLook: string
  readonly anyLook: string
  readonly shape: string
  readonly layout: string
  readonly closed: string
  readonly paperAndEdge: string
  readonly colors: string
  readonly letters: string
  readonly drawYours: string
  /** While drawing one's own shape. */
  readonly drawShape: string
  readonly shapeTooSmall: string
  readonly fromPhoto: string
  /** Each different from the others, also from one group to the next: for who listens to them, they are all there is. */
  readonly ingredients: { readonly [K in Part]: Readonly<Record<Ingredients[K], string>> }
  readonly forEverybody: string
  readonly onlyForMe: string
  readonly undoStroke: string
  readonly done: string

  /* dump */
  readonly newPage: string
  seeAll(n: number): string
  /** Takes one thing out of the dump, to put it somewhere. */

  /* games: under the board there is room for about 25 letters */
  readonly tictactoe: string
  readonly connect4: string
  readonly dots: string
  readonly draws: string
  readonly wins: string
  readonly nextMark: string
  readonly yourTurn: string
  readonly othersTurn: string
  readonly waitForOther: string

  /* calendar: `month` is already written, like "January 2027" */
  readonly calendar: string
  calendarEmpty(month: string): string
  /** The days that suit the most people, at least one of both. */
  calendarBest(month: string, people: number, days: readonly number[]): string

  /* what is written on a day, and what there is to do */
  /** On a day: that I can, or that I will be there. */
  readonly imIn: string
  /** The kind of card, what a new one is called, and what a line is when it can be ticked. */
  readonly todo: string
  readonly listName: string
  /** The sheet of a line: its words, its day, its people. */
  readonly lineWords: string
  readonly dueDay: string
  readonly tomorrow: string
  readonly otherDay: string
  readonly noDay: string
  readonly monthBefore: string
  readonly nextMonth: string
  readonly whoIsOn: string
  readonly illDoIt: string
  readonly noMoreLines: string
  /** `left`: how many are not done yet; `first`: the words of a few of them. */
  todoSaid(name: string, left: number, first: string): string
  /** What to do and what is coming, from every space. */
  readonly agenda: string
  readonly closeAgenda: string
  /** `n`: late, or for today, and still to do. */
  agendaSaid(n: number): string
  readonly late: string
  readonly nextDays: string
  readonly someday: string
  /** Not only what is for me. */
  readonly everybodys: string
  readonly nothingToDo: string
  yourTurnAt(game: string): string

  /* profile and settings */
  myColor(n: number): string
  readonly exampleOnly: string
  savedAlsoOn(storage: string): string
  readonly savedHere: string
  connectedAs(email: string): string
  /** Who else is in the shared space now. `names` is already joined. */
  areHere(names: string, many: boolean): string
  usedHere(size: string): string
  usedAlsoOn(size: string, storage: string): string
  /* inviting */
  readonly inviteEmail: string
  readonly inviteSend: string
  readonly inviteSending: string
  /** Before writing: what will happen. */
  inviteWhat(space: string): string
  /** To see who is in, or to take somebody out. */
  readonly inviteOnDrive: string
  readonly addressWrong: string
  readonly addressRefused: string
  readonly thatIsYou: string
  invitedByMail(email: string): string
  readonly invitedNoMail: string
  readonly linkCopiedFor: string
  readonly closeLink: string
  readonly linkClosedNow: string
  /** To who opens a link that shows nothing any more. */
  readonly linkClosed: string
  readonly nowLooking: string
  readonly alreadyYours: string
  /** I had a space of my own that says it is the same as the one I have just come into. */
  readonly keptMine: string
  myCopy(name: string): string
  /** Why nothing happens in a space one can only look at. */
  readonly onlyLook: string
  /* in the list of spaces */
  readonly lookedAt: string
  readonly lookedClosed: string
  readonly openToAll: string
  readonly linkReady: string
  /** Inside the mail Google sends. Plain text. */
  inviteMail(space: string, link: string): string
  readonly practiceOnly: string
  readonly yourSpaces: string
  /** On the line that opens the ones that are folded: all of them, not only those. */
  showAll(n: number): string
  readonly showFewer: string
  /** Among the folded ones. */
  someWaiting(n: number): string
  someClosed(n: number): string
  /** The personal map, with what is in the dump. */
  readonly yourMap: string
  readonly onlyYours: string
  /** `names` is already joined. */
  sharedWith(names: string): string
  /** One of somebody else: it takes their room. */
  readonly takesNoRoom: string
  readonly spaceSynced: string
  readonly spaceWaiting: string
  readonly spaceOnlyHere: string
  /** A pretend storage, to see how it works in the example map. */
  readonly practiceDrive: string
  /** An invitation, not a warning: shown until the storage is connected. */
  connectHint(storage: string): string
  readonly syncing: string
  /** `when` is already in words: "now", "2 minutes ago". */
  synced(when: string): string
  readonly syncOffline: string
  syncFailed(why: string): string
  syncStopped(storage: string): string
  connectTo(storage: string): string
  /* leaving a storage, and a shared computer */
  readonly signOut: string
  /** On the same button, once it has said what would be lost. */
  readonly signOutAnyway: string
  /** Then one line for each thing follows. */
  readonly lostIfOut: string
  /** Somebody else has tried to come in. It does not say whose they are. */
  readonly notTheirs: string
  readonly notKnownWhose: string
  readonly goBackIn: string
  readonly dropThem: string
  /** On the same button after the first tap: the second one does it. */
  readonly dropThemAgain: string
  takingAway(storage: string): string
  cannotCheck(storage: string): string
  /** One line for each thing that is only here. `why` is a sentence, or empty. */
  onlyHereYet(name: string, storage: string, why: string): string
  lastCopy(name: string): string
  stillLeaving(file: string): string
  readonly otherTabBusy: string
  andOthers(n: number): string
  readonly downloadCopy: string
  readonly restoreCopy: string
  readonly copyRestored: string
  /** Something brought by a link: what it is, for who cannot see it, and the two things one can do. */
  readonly fromLink: string
  readonly putHere: string
  readonly leaveIt: string
  readonly notACopy: string
  readonly installOnPhone: string
  readonly install: string
  readonly exampleMap: string
  readonly backToMyMap: string
  /* how it works, by doing: one thing to do at a time on a map to practise on. Each is one line of a few words, right with a finger and with a mouse */
  readonly howItWorks: string
  readonly closeGuide: string
  readonly learnNew: string
  readonly learnName: string
  readonly learnOut: string
  readonly learnNote: string
  readonly learnMove: string
  readonly learnThrow: string
  readonly learnColor: string
  /** Shown and not done, only where a storage can be connected: `storage` is its name. It may take two lines. */
  learnKeep(storage: string): string
  /** The way on and back, and where one is: "step 2 of 7". */
  readonly learnNext: string
  readonly learnBack: string
  learnStep(n: number, of: number): string
  readonly newIn: (version: string) => string
  readonly sourceCode: string
  readonly otherLicences: string
  readonly privacy: string
  readonly terms: string

  /* saving and documents */
  readonly cannotSave: string
  readonly deviceUnreadable: string
  readonly unreadable: string
  readonly fromNewerVersion: string
  readonly damaged: string

  /* sharing */
  readonly connected: string
  readonly connectedTapAgain: string
  readonly shareFolder: string
  readonly copyLink: string
  readonly linkCopied: string
  readonly cannotOpenInvite: string
  readonly invited: string
  /** A button, for who was invited and has no link. */
  readonly findShared: string

  /* Google Drive */
  readonly windowBlocked: string
  readonly signInCancelled: string
  readonly signInUnfinished: string
  readonly accessEnded: string
  readonly needsPermission: string
  /** Titles of the storage's window: which space to come into, and where its photos are. */
  readonly chooseSpace: string
  readonly choosePhotos: string
  readonly notThesePhotos: string
  readonly notOfASpace: string
  /** Written on the folder of a shared space, for who opens it there. */
  folderAbout(space: string, link: string): string
  readonly pickerFailed: string
  readonly signInAgain: string
  readonly offline: string
  readonly driveFull: string
  readonly driveNotAllowed: string
  readonly driveRefused: string
  readonly driveBusy: string
  readonly spaceGone: string
  readonly noPermission: string
  readonly bigRefused: string
  readonly spaceFileDamaged: string
  readonly picturesDamaged: string
  readonly picturesMissing: string
  /** On the place of a photo that has to be asked for. As short as it can be: it is a button. */
  readonly showPhotos: string
  readonly wrongSpace: string
  readonly notOnDriveYet: string
  readonly onlyOwnerInvites: string
  readonly noSharingPage: string
  readonly badInvite: string
  readonly otherCopy: string
  readonly twoCopies: string
  readonly filesMissing: string
  readonly mapIsYours: string
  readonly filesNotChosen: string
  /** Somebody whose name Google does not tell. */
  readonly nameless: string
  /* names of the files people see in their Drive */
  readonly mapFile: string
  spaceFile(space: string): string
  mapPictures(name: string): string
  /** The page of our server where an agent (Claude, or another) asks to come in, and the button that copies its address. */
  agentAsks(name: string): string; readonly agentReads: string; readonly agentWrites: string; agentSees(name: string): string; agentGoes(site: string): string; agentGoesHere(site: string): string
  readonly agentYes: string; readonly agentOnlyRead: string; readonly agentNo: string
  readonly agentLate: string; readonly agentUnknown: string; readonly agentFailed: string; readonly agentAddress: string
}

/** What is written in the example map. */
export interface Example {
  readonly you: string
  readonly withMarco: { readonly name: string; readonly joke: string; readonly music: string; readonly records: string; readonly playlist: string; readonly films: string; readonly rule: string }
  readonly christmas: { readonly name: string; readonly handmade: string; readonly paper: string }
  readonly holiday: { readonly deposit: string; readonly ferry: string; readonly dinner: string; readonly name: string; readonly beach: string; readonly cream: string; readonly sleep: string; readonly house: string; readonly vote: string; readonly route: string; readonly day1: string; readonly day2: string }
  readonly recipes: { readonly shopping: string; readonly flour: string; readonly cheese: string; readonly name: string; readonly pasta: string; readonly bread: string; readonly sweets: string; readonly tiramisu: string }
  readonly city: { readonly book: string; readonly reread: string; readonly title: string; readonly reader: string; readonly name: string; readonly lamp: string }
  readonly mess: { readonly name: string; readonly lol: string; readonly bulbs: string }
  readonly dump: { readonly rain: string; readonly dentist: string }
}

export interface Language {
  /** As in BCP 47, `it`: chosen by the browser's preferences, and used for dates. */
  readonly id: string
  /** In the language itself: who looks for it may not read the others. */
  readonly name: string
  readonly words: Words
  /** Loaded only by who opens the example map. */
  example(): Promise<Example>
}
