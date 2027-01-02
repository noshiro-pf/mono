# poll-discord-app

A Discord bot that runs polls: it posts a message with a reaction per option,
tallies the reactions, and keeps a summary message and the poll's title up to
date as people answer. State lives in Firestore.

Restored from `experimental/` — this is the first of the packages the monorepo
consolidation parked there. See
[docs/monorepo-consolidation.md](../../docs/monorepo-consolidation.md).

## usage

In the development environment every command takes a `-dev` suffix: `/rp-dev`,
`/rp30-dev`, `/rp60-dev`, `/rp30d-dev`, `/rp60d-dev`, `/gp-dev` and
`/rand-dev`.

### Rich Poll

```txt
/rp "title"
"21:00-21:30"
"21:30-22:00"
"22:00-22:30"
"22:30-23:00"
```

#### Shorthand

```txt
/rp30 "title" 21 23
```

or

```txt
/rp60 "title" 21 23
```

`/rp30` splits the hours from the first number to the second into 30-minute
options and `/rp60` into 1-hour options: `21 23` covers 21:00–23:00.

`/rp30d` and `/rp60d` do the same without a title argument, and title the poll
with today's date (`11/2（月）`):

```txt
/rp30d 21 23
```

#### Limits

The summary of a poll is one message of up to ten embeds of 25 options each, so
a poll has at most 250 options, a title of at most 232 characters and options of
at most 252. Discord also allows a message 6000 characters of text in all, and
the bot checks the summary against that with each option's counts alone (its
label and about 60 characters): a few dozen short options fit, and
`/rp30 "x" 0 30`, 60 options, does. A command past a limit is answered with the
reason, and nothing else is posted. When the voters' names do not fit in the
summary, it shows each option's counts instead.

### Grouping

```txt
/gp 2
"Alice"
"Bob"
"Carol"
"Dave"
"Ellen"
"Frank"
```

result

```txt
1. "Alice" "Dave" "Frank"
2. "Bob" "Carol" "Ellen"
```

### Rand

```txt
/rand 3
```

result

```txt
2
```

## What changed on the way back

- `@noshiro/io-ts` → `ts-fortress`, `@noshiro/ts-utils` and
  `@noshiro/ts-utils-additional` → `ts-data-forge`.
- **The implicit globals are gone.** The app used to auto-import `Result`,
  `IMap`, `pipe` and the rest through `@noshiro/global-ts-utils` and an esbuild
  plugin; every one of them is now an ordinary import.
- What `ts-data-forge` has no successor for is in [`src/utils`](./src/utils):
  `match`, `mapOptional`, `noop`, the five `DateUtils` functions this app calls,
  and the days-of-week and alphabet constants. Each says where it came from.

## Running it

`DISCORD_TOKEN` comes from `.env`, or `.env.dev` / `.env.prd` when `NODE_ENV`
names one. `dotenv-example` lists what is expected.

```sh
pnpm run build   # transpile src/ to build/ with esbuild; no type check
pnpm run start   # node ./build/cmd/start.mjs
```

`build` does not type-check; `pnpm run check:types` does.

The Firebase config in `src/firebase/config.mts` is a web app config: public by
design, and unchanged from before the consolidation.

## Links

- <https://discord.com/developers/docs/topics/permissions#permissions-bitwise-permission-flags>
