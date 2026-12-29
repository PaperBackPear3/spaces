# live

The others' hands, moving while they are in the same space. It implements `ports/live.ts`.

- `index.ts` entry · `room.ts` who is here, and a connection with each · `link.ts` one connection between two browsers · `card.ts` what a browser says to be reached, in few characters · `notices.ts` signs and letters on the board · `hands.ts` from positions to a smooth movement, pure · `demo.ts` a pretend friend for the example map, who sends nothing to anybody.

**Why this way.** There is no server of ours, and Drive is too slow for a movement. So positions go straight from browser to browser (WebRTC), and Drive is only where two people find each other.

- **On the labels of the file, not in the document.** Everybody in the space can already read and write that file. Labels (`appProperties`) change one by one, so nobody overwrites anybody, and they can be taken away. In the document each letter would mean sending the whole space again, everybody downloading it, and a field left there for ever.
- **Nothing when alone.** A sign on the board says who is here. Only when there is somebody else does the browser ask for its own address and leave it there, and it is wiped as soon as they are connected. My other devices do not count as somebody else.
- **The one who came later calls.** Both sides know who that is without agreeing on it. The first call goes through the board; the others through whoever is already connected, which is quicker and leaves the board free.
- **Written again, not forwarded.** A description that comes from somebody else is taken apart, checked and rebuilt (`card.ts`), so their text never reaches the browser as it is. Our own is never altered: browsers are starting to refuse that.
- **No library.** The ready-made ones find people through public networks run by strangers, and nothing may be sent to other sites.

**What leaves this device.** To the others: the position, only while it moves and only inside the space, and the person's id. On the board: the id, the time, and for a few seconds the network addresses. To Google's address server (STUN): an empty question. Names and colours are already in the document.

**Limits.** Some networks do not allow direct connections, and passing through a server would need one: after four attempts it gives up, in silence. Up to nine people see each other. Who can only read the file cannot leave a sign, so has no hand. Whoever is connected knows the others' internet address. An id is what that person's browser says it is: as with the document, people in a space trust each other.

**Not proven yet.** It works between real Chromium browsers on one computer, with a fake Drive. Real networks, Safari, Firefox and phones still have to be tried, and so does the thing everything rests on: that Google shows the labels written by one person to the others.
