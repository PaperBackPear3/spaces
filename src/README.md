# src

`app.ts` is the glue: it opens the store, connects gestures to actions and decides when to redraw. `composition.ts` is the list of what is plugged in.

```
app.ts ── composition.ts ── storage/  games/  content/  themes/  languages/   (the providers)
   │                            └────────┴───────┴─────────┴───────┘
   ├── map/   ├── ui/   ├── core/            all speak through ports/
```

**Why this way.** The project will change, so what is likely to change must be cheap to replace. Everything that can have more than one version sits behind an interface in `ports/`, is loaded on demand and is named only in `composition.ts`. The rest is kept plain: no framework, no dependency injection, no event bus. A function call is easier to follow.

**Rules.** Providers never import each other, nor the app. Nobody imports a provider except `composition.ts` (and tests). Text for people is never written here: it is in `languages/`, in every language. Everything else is English.
