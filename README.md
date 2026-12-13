# hollow-vale-tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/kimak010204/hollow-vale-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/kimak010204/hollow-vale-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Hollow Vale Tactics is a complete turn-based fantasy tactics game in the browser: six heroes (knight, spearman, archer, mage, cleric, rogue) fight through three campaign maps — the broken ford, the ruined court and the hollow vale — against raiders with real AI that focuses wounded heroes, hunts your support units, heals its own and holds cover. Positioning decides battles: forest and ruins grant cover, mountains extend an archer's range, rivers can only be crossed at bridges, rogues deal backstab damage from behind, and every shot previews hit chance, damage, crit and the counterattack before you commit. Abilities (Shield Wall, Brace, Piercing Shot, Fireball, Mend, Venom Edge) run on MP and cooldowns; poison, burn, stun and shield status effects tick each round; misses explain themselves ("Missed — forest cover!"). Click a hero, blue tiles move, the red zone is weapon reach, hover an enemy for the damage preview; Tab cycles heroes, A uses the ability, Z undoes a move, Space ends the turn, M mutes. Source is split by job under game/src/ (maps, units, board, combat, ai, state, render, input, ui, audio, main).

## Run it

```sh
python3 -m http.server --directory game 8080
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=t87hzjc5&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
