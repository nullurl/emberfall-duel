# emberfall-duel

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/nullurl/emberfall-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/nullurl/emberfall-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Emberfall Duel — The Ashen Court.** A complete original card battler in the
browser: four elements (Ember ▲, Tide ●, Thorn ✦, Void ◆), 18 cards with
Guard, Rush, Ward, Venom, Drain, Grow, Blast and Echo, a readable AI opponent
(the Ashen Warden) that trades, guards and hunts lethal, synthesized sound,
ember particles, and full keyboard + mouse play. Bring the Warden from 22♥
to 0 before fatigue and his court finish you.

- `game/` — the playable game, plain static files, no network requests
- `game/src/cards.js` — the card pool and both decks
- `game/src/state.js` — pure rules (turns, combat, keywords)
- `game/src/ai.js` — the Warden's planner
- `game/src/render.js` / `fx.js` / `sound.js` — table, particles, synth audio
- `screenshots/` — title, mid-duel table, victory and defeat screens

## Run it

```sh
node serve.ts
# then open http://localhost:8080/
```

Or hand the entry in exactly as the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=9xrvxpg6&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
