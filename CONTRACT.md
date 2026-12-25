# GM Challenges: how the pieces fit

Static site in `docs/` (GitHub Pages, plain ES modules, no build step, no backend).
Players open a challenge, play it on play.basketball-gm.com, export the league, upload it here, get a score.

- `lib/score.js`, `lib/league.js`: scoring and league-file logic. Read them; they are the API.
- `data/scenarios.json`: array of challenges:
  `{ id, title, year, era: "classic"|"recent"|"random", team: "Dallas Mavericks", abbrev, tid, colors: [hex,hex,hex], baseId, file: "leagues/<id>.json.gz", startingSeason, firstSeason, seasons, startLabel: "After the 2025 season, before the draft", tagline, story, stars: [{name, ovr, age}], startOvr, startRank, note?, rules? }`
- `data/bases.json`: object by baseId: `{ label, startingSeason, firstSeason, startLabel, file, teams: [{ tid, abbrev, name, colors, startOvr, startRank }] }`. `file` is any scenario file from that start; the builder reuses it with prepareLeague().
- `data/par.json`: `{ scoreVersion, sims, par: { [baseId]: { [tid]: [par after 1 season, 2, ... 10] } } }`. Par = average score when the computer runs that team.
- Difficulty values are the game's: Easy -0.25, Normal 0, Hard 0.25, Insane 1. salaryCapType: soft | hard | none.
- Challenge object passed to verifyRun/extractRun: `{ id, tid, team, startingSeason, firstSeason, seasons, rules }`.

Playing a stock scenario: open `https://play.basketball-gm.com/new_league#url=<encoded absolute URL of file>`.
Custom challenges (any base, any team, 1-10 seasons, rules): the whole definition lives in the share link. The site fetches the base file, runs prepareLeague, and offers the .json.gz as a download; the player picks it under New League > Custom > Upload league file.
