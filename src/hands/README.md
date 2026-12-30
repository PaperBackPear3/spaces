# hands

The others' hands while they move in the same shared space, and what they have just changed. It implements `ports/hands.ts`. The drawing is in `ui/hands.ts`.

- `index.ts` the connection to our server ([server](../../server/README.md)) · `soft.ts` from ten jumps a second to a movement, pure

**Why a server.** Straight from browser to browser each side would learn the internet address of the other. Here each device talks only to the server.

**Only when it is of use.** One connects only inside a shared space where somebody else has been, with the page in sight. While nobody else is there no position leaves. Ten a second at most, and none when the hand is still.

**What leaves this device.** To the server: the short permission of the storage and the file of the space, to come in and then every four minutes; the position while the hand moves, and the identifier (never the name) of the inner space it is in; what has just been changed, closed. Never the name. To the others: the position, what has been changed, and the number the space already knows me by.

**Also: "something has changed".** The same room carries one more word, `news`, said after a save has arrived on the storage. It does not say what: the others fetch it from there, at once instead of at their next look. Who may only look has no ticket, so cannot say it. It goes to all the devices in the room, mine too. A server that carries it says so with the ticket (`news: true`): one of before would take it for nonsense and close.

**And: what has changed, closed.** `change` carries what `core/passing.ts` gives: letters that neither this folder nor the server can read. Only where the server says `changes: true` with the ticket, only while somebody is there, at most 65,000 letters. Who it comes from is what the server says, never what the message says. It may be lost: the storage has it all.

**The position is told against the innermost space the hand is in**, where its things lie, together with the identifier of that space. With tiles each screen puts what is inside in another place: told against the shared space, a hand would point at one thing here and at another there. The receiver believes only places that are inside the shared space.

**With several panes there are none**, and one leaves the room: a pane is small, and the same space may be seen from two sides. It is the same for the names of who is here.

**When it does not work, nothing happens.** No message, no button. It tries again after two seconds, then less and less, up to five minutes. If the server says it is switched off, it does not ask again until the space is opened anew. The names of who is here do not depend on it: they are in `live`.

**Less motion.** For who asked for it in the system, a hand does not glide nor fade: it is found in another place, once a second at most.

**Who only looks through a link has no hands**, and sees none: without an account the server cannot know who they are.
