# floodlight-fc

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Byannn-ops/floodlight-fc/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Byannn-ops/floodlight-fc/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Floodlight FC: The Night Cup** is a 7-a-side soccer game under stadium lights that runs in a desktop browser from its own files, with no network requests. You pick from six invented clubs, a difficulty and a match length, then play two halves. The match ends on a full-time report with scorers, possession, shots, shots on target and passes.

- **Play:** ground passes that lead the runner, lofted through balls, and shots you hold to charge. Shots rise and curl, and they can hit the post, the crossbar or the net.
- **Defending:** standing tackles, sliding tackles, switching player, and three team tactics (Deep Block, Balanced, High Press) on E.
- **Stamina:** sprinting drains it. A tired player is slower and easier to dispossess.
- **AI:** team shape, pressing and marking, a carrier who chooses whether to dribble, pass, play it long or shoot, and keepers who narrow the angle, come for loose balls, catch or parry, and distribute.
- **Ground:** throw-ins, corners, goal kicks, kick-offs and half time with the teams changing ends. A crowd reacts to near misses and jumps when a goal goes in, and all sounds are synthesised with Web Audio.
- **Controls:** WASD or arrows to move, Shift to sprint, J or Space to pass, L to lob, hold K to shoot. In defence, K tackles, L slides and Q switches player. With the mouse, left-click a team-mate to pass to him, or hold the right button to power a shot at the pointer.

`game/src/` is split by job: `match.js` (the rules), `ai.js`, `controls.js`, `ball.js`, `player.js`, `camera.js`, `stadium.js`, `render.js`, `hud.js`, `menu.js`, `audio.js`, `fx.js` and `shots.js` (the screenshot scenes).

## Run it

```sh
node serve.ts            # then open http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # the hand-in
node shoot.ts            # retake screenshots/ (needs serve.ts on --port 8123 and Chrome)
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
