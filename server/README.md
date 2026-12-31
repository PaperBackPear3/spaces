# server

One small server on Cloudflare, for the three things a page cannot do alone: staying signed in to Google Drive for more than an hour, carrying the others' hands and, closed, what they have just changed, and letting Claude or another agent into the spaces of who asks for it. The app works without it, as it did before. How to set it up is in [docs/server.md](../docs/server.md).

- `src/index.ts` who may ask, how often, and where it goes · `refusal.ts` the few words it answers when it says no · `seal.ts` closing something so that only this server opens it · `env.ts` settings
- `src/signin/` `google.ts` codes, renewals, disconnecting · `proof.ts` the signature of a device
- `src/hands/` `storages.ts` asking a storage who somebody is · `drive.ts` the only one for now · `ticket.ts` what lets one in · `table.ts` who hears what, pure · `room.ts` the room on Cloudflare
- `src/agents/` `index.ts` the addresses · `client.ts` which agent it is · `enter.ts` and `page.ts` the question to the person · `token.ts` and `carried.ts` what the agent holds · `grant.ts` when it is over, and where what it asks is done · `turn.ts` which renewal is good, pure · `mcp.ts` and `tools.ts` what it can ask · `cards.ts` what it is told of a space, and where a new card goes · `save.ts` writing without losing anything · `storages.ts`, `shelf.ts` and `drive.ts` the storage

```bash
npm --prefix server ci
npm --prefix server test    # on Cloudflare's own runtime, on this computer, with an invented Google
npm --prefix server run dev # needs .dev.vars, see .dev.vars.example
```

**What never happens.** From the app, photos and files do not pass at all. What people change passes closed, with a key that only the storage of the space has, and cannot be read here. No database, no list of people, no log. Two devices never talk to each other.

**The exception is who lets an agent in.** To answer it, the server reads and writes in that person's storage, and reads photos and files too, for as long as one answer takes. Then nothing of it is left here. Who lets no agent in is not touched by this.

## Staying signed in

Google gives a long permission only to who can keep a secret. The page sends the code from Google's window; the server adds the secret, gets the long permission, closes it in a box (AES-256-GCM) and gives the box back to the page. It keeps no copy.

**Two locks, one of ours and one of Google's.** The box opens only with the key of this server. And each request is signed with a key that was born on the device and cannot be copied out of it. The signature is the one Google itself asks for ([DPoP](https://developers.google.com/identity/protocols/oauth2/web-server)): we check it, then we hand it on, and Google checks it again. So a copy of the box is useless on another device, and even who had the key of the server would hold permissions that Google refuses without the device.

**Why no session and no cookie.** A cookie of another site is what browsers are removing, and a session would have to be kept somewhere.

**Changing the key.** There are two places, `SEAL_KEY_A` and `SEAL_KEY_B`, and `SEAL_WITH` says which one seals. The other still opens, and what it had closed is closed again with the new one at the first renewal. Nobody has to sign in again.

## The hands

The room carries the positions; one word, `news`: somebody has saved something in this space; and `change`: what somebody has just changed, closed by the app ([core/passing.ts](../src/core/passing.ts)). The room checks that it is only letters and not too long, adds who says it as their ticket says, passes it on and forgets it. It sees who, which space, when and how long it is. The ticket says that this server carries them (`news`, `changes`): a page gives nothing to a server that does not say so.

1. The app sends the short permission it already has, and the file of the space.
2. The server asks Google with it: may this person change this file, and who are they. What the app says about itself is not believed.
3. It gives a ticket, closed with its key, good for five minutes in one room and for one person. The permission stops here.
4. With the ticket one enters the room of that space (a Durable Object). Before the time is up the app shows another ticket. Without one, they are out before anybody says the next word.

A room is one file of a storage. People are the numbers the app already uses, never names or emails: the app puts the names, from the space itself.

**Why the ticket is not in the address.** Addresses end up in logs. It travels in `Sec-WebSocket-Protocol`, the only header a page can write on such a connection.

**Another storage** is a file next to `drive.ts`, a line in `storages.ts`, and `pass` in its provider in the app.

## The agents

A person gives the address `…/mcp` to Claude, ChatGPT or another agent that speaks [MCP](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization). There are two locks one after the other, both OAuth: the agent signs in here, and the person signs in to their storage from here.

1. The agent sends the person to `/agents/enter`, and says who it is with the address of a page on its own site ([Client ID Metadata Document](https://datatracker.ietf.org/doc/draft-ietf-oauth-client-id-metadata-document/)). We read that page: its name, and the only places it may go back to.
2. The person sees who asks and what it will do, and says yes, only read, or no. Then Google's window.
3. The agent gets a code that is good once, and exchanges it for a permission of an hour and for what renews it.
4. With the permission it uses six tools: `spaces`, `read`, `open`, `days`, `add`, `change`. Nothing deletes, invites, or puts in photos and files.

**Few tools, whatever there is in a space.** Everything there has a type and an id. One reads it with `read` (what there is) and `open` (what is in one thing, a file too), makes it with `add` and changes it with `change`. A new type is a new value of these, not a new tool: an agent reads all the descriptions at every question, and among many it picks the wrong one. `days` is apart because it looks in all the spaces, with one request to the storage for each.

**Where Google's permission is.** Closed in what the agent holds, with the key of this server, as for staying signed in. There is no device that signs here, so who steals it from the agent can use it until it is disconnected. That is why it changes at every renewal: when an old one comes back after more than a minute, somebody has a copy, and it ends for both.

**What is kept.** One line for each agent let in: how many times it has been renewed, and when. Its name is a random number: not who the person is, not which agent, no permission. Without it, "good once" and "disconnected" could not be true. It goes away after 90 days without use.

**Disconnecting an agent does not end Google's permission**, because Google can only end the whole app, on every device. What the agent holds opens only here, so it is worth nothing. The other way around, who takes the app away from their Google account puts the agents out too.

**No registration.** An agent that can only present itself in the old way (Dynamic Client Registration) does not come in. The rules of July 2026 call that way outdated, and Claude and ChatGPT do not need it.

**Writing.** A device keeps its own copy and puts back what it does not find. Here there is no copy: so after writing it is read again, at once and after some seconds, and written again if somebody has written over it. The things one agent asks for at the same moment are done one after the other: each agent has a Durable Object of its own (`grant.ts`), and that is where the work is done. It goes by there and is not kept. There is time there too: on the free plan Cloudflare promises 10 ms of work to a request, and 30 seconds to an object. Tried on 31 December 2026: a request was cut off at about 2 seconds, an object did 8 without a word. Then the room of the space is told `news`, and who is in there sees it.

**What the agent is told of a space** is a list of what may go out (`cards.ts`), not everything except something: a new field stays in until somebody adds it there. The key of the space, who the people are and which file is which never go out.

**Why no library.** The ones that exist bring a store for permissions and people, and this is the part one has to be able to read whole. The rules are in the tests, one by one.

**What others can put in a shared space.** Whoever is in it can write in its file by hand. So what is too big is not opened, a thing with a name that the app never makes is not told, and the answer has a limit however many spaces are inside.

**Another storage** is a file next to `drive.ts` and a line in `storages.ts`.

## Limits

| What | How much |
| --- | --- |
| Requests from one address | 60 a minute, counted by Cloudflare place by place, not exactly |
| Renewals of one device | 10 a minute |
| What one agent of one person asks | 60 a minute |
| What an agent gets of a file | 4 MB, or 60,000 letters of text. Of those over 10 MB, only the address for the person |
| The biggest space an agent opens | 2 MB, some thousands of cards |
| What an agent reads in one go | about 60,000 letters: past that, one space inside at a time |
| People in a room | 20, at most 4 connections each |
| Positions | 12 a second, then they are dropped; 200 dropped in a row and one is out |
| Changes | 10 a second and 64 KB a second for each connection, 64 KB each at most; more are dropped, and arrive through the storage |

**The free plan** gives 100,000 requests a day, and twenty messages count as one ([prices](https://developers.cloudflare.com/durable-objects/platform/pricing/), read on 2026-12-29). At ten positions a second that is about 55 hours of moving hands a day, all people together. A change is a message too, seven a second at most while one writes: two people who write and move their hands for a whole hour without ever stopping are at most 6,000 requests, 6% of a day, and the changes alone 2,400. A room in use also counts as time: about 28 hours a day, all rooms together. After that Cloudflare says no until midnight UTC, the app goes on without hands, and nobody pays anything. Sign-in is counted elsewhere, on the 100,000 requests a day of [Workers](https://developers.cloudflare.com/workers/platform/limits/), which also count who comes in and asks for a ticket. Refused requests count too.

**No dependency at runtime.** `wrangler`, the types and TypeScript are tools. The tests also use `miniflare` and `esbuild`, which come with `wrangler`.

**Not proven yet.** Claude Code has come in with a real Google account (31 December 2026). The pages with which Claude and ChatGPT present themselves are accepted, but nobody has come in with them yet.
