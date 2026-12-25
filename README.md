# GM Challenges

Rebuild the same team as your friends in [Basketball GM](https://play.basketball-gm.com), then upload your league for a score out of 100.

**Play: https://waligug.github.io/gm-challenges/**

1. Pick a challenge and open it in the game. Everyone starts from the identical league file.
2. Play the set number of seasons and stop after the last playoffs, before the draft.
3. Export the league (Tools > Export League) and upload it on the challenge page.
4. Send your friends the result link. Opening it adds you to their leaderboard.

There is no server. Leagues are read in your browser and never uploaded anywhere; results live in your browser and in the links you share.

## Files

- `docs/`: the website, plain HTML, CSS and JavaScript. `docs/lib/score.js` is the scoring.
- `tests/`: `npm test`, plus browser checks (`node tests/flow.mjs`).
- `tools/scenarios.mjs`: the challenge list.
- `tools/one.gen.ts`, `run-gmc.mjs`, `vitest.gmc.config.ts`: make starting leagues and simulate them for par. They run inside a private local checkout of the [game's source](https://github.com/zengm-games/zengm), which isn't included here.
- `tools/build-data.mjs`: turns that output into `docs/data` and `docs/leagues`.

Unofficial fan project, not affiliated with ZenGM or the NBA.
