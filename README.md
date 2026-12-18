# LANTERNFALL — Card Duel of the Six Houses

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/sidodadi-dev/lanternfall-card-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/sidodadi-dev/lanternfall-card-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

An original browser card-duel game built for the make.fun bounty at
https://make.fun/bounty/best-card-game-20261218-0000

Every winter the six lantern houses of the Vale duel for the right to light
the Long Night. You are the seventh, unhoused duelist: pick a house, build a
deck from its 48 cards, and climb the ladder of twelve rival lantern-keepers.

## What's inside

- **288 unique cards** — six houses (Ember, Tide, Thorn, Gloom, Dawn, Rime),
  48 cards each, four rarities, and 18 working keywords: Guard, Swift, Venom,
  Aegis, Lifedrain, Fury, Veiled, Thorns, Frenzy, Echo, Bloom, Storm, Chill,
  Rally, Siphon, Ward, Banner and Rebirth.
- **Four modes** — a 12-boss Campaign ladder, Draft (pick 1 of 3, fifteen
  picks, then duel), 12 hand-built Puzzle duels you must win this turn, and
  Endless survival waves with an escalating score.
- **Deck builder and collection gallery** — filter 288 cards by house, rarity
  and cost, search by name or keyword, and save a 20-card deck.
- **24 achievements**, persistent progress in localStorage, synthesized
  WebAudio sound, keyboard and mouse play, pause and mute.
- A readable dueling table: your hand, the rival's card backs, both life
  totals, lantern-mana, hero powers, floating damage, and win/loss screens.

## Play

Serve `game/` with any static file server and open `index.html` in a desktop
browser. No network, no libraries, no build step. Deterministic screenshot
states live at `index.html?shot=duel|title|campaign|collection|win|loss`.

## Layout

- `game/index.html` — page shell
- `game/css/table.css` — the dueling table, cards and screens
- `game/src/cards.js` — houses, keywords and the 288-card catalogue
- `game/src/opponents.js` — twelve bosses, twelve puzzles, 24 achievements
- `game/src/engine.js` — duel rules, keyword effects and the rival AI
- `game/src/render.js` — DOM rendering of every screen
- `game/src/audio.js` — synthesized sound effects and ambience
- `game/src/app.js` — modes, input, deck builder, storage, screenshot states
- `main.ts` — copies `game/` and `screenshots/` to the output directory and
  writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`

## License

MIT — see `LICENSE`.
