# mcp

A small program for whoever works with Claude, or with another assistant that speaks MCP: it lets it propose a note or a list of things to do for one's spaces. It runs on that person's computer, by itself: the app does not need it and does not know it.

It has one tool, `add`. It writes a link with the thing in it and opens it in the browser; the app shows it, and one tap puts it in the space where one is.

**Why a link, and not an access.** With an access of its own it would need a Google token, kept somewhere, that opens all the files of the app; and it would work only with Drive. OpenID Connect would not help: it says who somebody is, it does not let anybody write in their Drive. With a link the app writes, with the sign-in the person already has, whatever their storage is. There is nothing to sign in to, nothing kept, and it can read nothing.

**Why the tap stays.** Any site can have a link opened. Without the tap, any site could write in the spaces of who opens it.

**Why no library.** It answers four kinds of message, one JSON for each line. The official library would bring dozens of packages for that.

## To use it

It takes Node 22 or newer. For Claude Code, from the folder of this repository:

```bash
claude mcp add spaces --scope user -- node "$PWD/mcp/index.mjs"
```

`SPACES_URL` is another address of the app, for trials: `http://localhost:5173/`.

The format of the link is in `src/content/arriving.ts`: `#add=` with the title, and a `line=` for each thing to do. Anything can write one.
