# ports

The interfaces between the app and its replaceable parts: `storage`, `game`, `content`, `theme`, `language`, `preview`, `live`, `viewer`, `hands`. Only types, no code.

**Why this way.** An interface is worth its cost only where a second version is really expected, so there are nine and not forty. They ask for the minimum: a storage reads and writes whole documents and does not know about merging; a game is a function of its moves and does not know about the network. The less a port asks, the easier the next provider.

**The chat, one day**, is a `Content` whose messages are fields that are only ever added. It needs no new port.

Changing a port means changing every provider: prefer an optional method.
