# server

One small server on Cloudflare, for the two things a page cannot do alone: staying signed in to Google Drive for more than an hour, and carrying the others' hands and, closed, what they have just changed. The app works without it, as it did before. How to set it up is in [docs/server.md](../docs/server.md).

- `src/index.ts` who may ask, how often, and where it goes · `refusal.ts` the few words it answers when it says no · `seal.ts` closing something so that only this server opens it · `env.ts` settings
- `src/signin/` `google.ts` codes, renewals, disconnecting · `proof.ts` the signature of a device
- `src/hands/` `storages.ts` asking a storage who somebody is · `drive.ts` the only one for now · `ticket.ts` what lets one in · `table.ts` who hears what, pure · `room.ts` the room on Cloudflare

```bash
npm --prefix server ci
npm --prefix server test    # on Cloudflare's own runtime, on this computer, with an invented Google
npm --prefix server run dev # needs .dev.vars, see .dev.vars.example
```

**What never happens.** Nothing that is written in a space can be read here: what people change passes closed, with a key that only the storage of the space has, and photos and files do not pass at all. Nothing is kept: no database, no list of people, no log. Two devices never talk to each other.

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

## Limits

| What | How much |
| --- | --- |
| Requests from one address | 60 a minute, counted by Cloudflare place by place, not exactly |
| Renewals of one device | 10 a minute |
| People in a room | 20, at most 4 connections each |
| Positions | 12 a second, then they are dropped; 200 dropped in a row and one is out |
| Changes | 10 a second and 64 KB a second for each connection, 64 KB each at most; more are dropped, and arrive through the storage |

**The free plan** gives 100,000 requests a day, and twenty messages count as one ([prices](https://developers.cloudflare.com/durable-objects/platform/pricing/), read on 2026-12-29). At ten positions a second that is about 55 hours of moving hands a day, all people together. A change is a message too, seven a second at most while one writes: two people who write and move their hands for a whole hour without ever stopping are at most 6,000 requests, 6% of a day, and the changes alone 2,400. A room in use also counts as time: about 28 hours a day, all rooms together. After that Cloudflare says no until midnight UTC, the app goes on without hands, and nobody pays anything. Sign-in is counted elsewhere, on the 100,000 requests a day of [Workers](https://developers.cloudflare.com/workers/platform/limits/), which also count who comes in and asks for a ticket. Refused requests count too.

**No dependency at runtime.** `wrangler`, the types and TypeScript are tools. The tests also use `miniflare` and `esbuild`, which come with `wrangler`.

**Not proven yet.** Everything here has met only an invented Google, written from its documentation. That the real one accepts the signature together with a code from its window is the first thing to try.
