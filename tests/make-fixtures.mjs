// Writes tests/fixtures: small made-up data files, starting leagues and exported leagues.
import { mkdirSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { futureValues, prepareLeague, PHASE } from "../docs/lib/league.js";

const DIR = new URL("fixtures/", import.meta.url);
for (const d of ["data", "leagues", "exports"]) mkdirSync(new URL(d, DIR), { recursive: true });
const rng = (seed) => () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
const TEAMS = [["ATL","Atlanta Hawks","#e03a3e","#c1d32f"],["BOS","Boston Celtics","#008348","#bb9753"],["BKN","Brooklyn Nets","#000000","#ffffff"],["CHA","Charlotte Hornets","#1d1160","#00788c"],["CHI","Chicago Bulls","#ce1141","#000000"],["CLE","Cleveland Cavaliers","#6f263d","#ffb81c"],["DAL","Dallas Mavericks","#00285e","#bbc4ca"],["DEN","Denver Nuggets","#0e2240","#fec524"],["DET","Detroit Pistons","#c8102e","#1d42ba"],["GS","Golden State Warriors","#1d428a","#ffc72c"],["HOU","Houston Rockets","#ce1141","#c4ced4"],["IND","Indiana Pacers","#002d62","#fdbb30"],["LAC","Los Angeles Clippers","#c8102e","#1d428a"],["LAL","Los Angeles Lakers","#552583","#fdb927"],["MEM","Memphis Grizzlies","#5d76a9","#12173f"],["MIA","Miami Heat","#98002e","#f9a01b"],["MIL","Milwaukee Bucks","#00471b","#eee1c6"],["MIN","Minnesota Timberwolves","#0c2340","#78be20"],["NOL","New Orleans Pelicans","#0c2340","#c8102e"],["NYC","New York Knicks","#006bb6","#f58426"],["OKC","Oklahoma City Thunder","#007ac1","#ef3b24"],["ORL","Orlando Magic","#0077c0","#c4ced4"],["PHI","Philadelphia 76ers","#006bb6","#ed174c"],["PHO","Phoenix Suns","#1d1160","#e56020"],["POR","Portland Trail Blazers","#e03a3e","#000000"],["SAC","Sacramento Kings","#5a2d81","#63727a"],["SA","San Antonio Spurs","#000000","#c4ced4"],["TOR","Toronto Raptors","#ce1141","#000000"],["UTA","Utah Jazz","#002b5c","#f9a01b"],["WAS","Washington Wizards","#002b5c","#e31837"]];

const makeBase = (seed, startingSeason, phase) => {
	const r = rng(seed), players = [], names = ["Lee", "Cole", "Banks", "Ortiz", "Novak", "Hayes", "Diallo", "Reed", "Okafor", "Marsh"];
	let pid = 0;
	for (let tid = 0; tid < 30; tid++) for (let i = 0; i < 13; i++) {
		const age = 19 + Math.floor(r() * 16), ovr = Math.round(74 - i * 2.4 + r() * 6 - (tid % 7));
		players.push({ pid: pid++, tid, firstName: ["Sam", "Marcus", "Theo", "Andre", "Luis"][Math.floor(r() * 5)], lastName: names[Math.floor(r() * 10)], born: { year: startingSeason - age }, ratings: [{ season: startingSeason, ovr, pot: Math.max(ovr, ovr + 26 - age) }] });
	}
	return {
		version: 68, startingSeason,
		gameAttributes: { season: startingSeason, startingSeason, phase, difficulty: 0, realPlayerDeterminism: 1, salaryCap: 154647, salaryCapType: "soft", numGamesPlayoffSeries: [{ start: null, value: [7, 7, 7, 7] }], userTid: 0, godMode: false },
		teams: TEAMS.map(([abbrev, name, a, b], tid) => ({ tid, abbrev, region: name.split(" ").slice(0, -1).join(" "), name: name.split(" ").at(-1), colors: [a, b, "#ffffff"], seasons: [], disabled: false })),
		players, draftPicks: TEAMS.flatMap((_, tid) => [1, 2, 3].flatMap((y) => [1, 2].map((round) => ({ tid, originalTid: tid, round, season: startingSeason + y })))), events: [],
	};
};
const baseInfo = (data, label, startLabel, firstSeason, file) => {
	const fv = futureValues(data, data.startingSeason), order = TEAMS.map((_, t) => t).sort((a, b) => fv[b] - fv[a]);
	return { label, startingSeason: data.startingSeason, firstSeason, startLabel, file, teams: TEAMS.map(([abbrev, name, a, b], tid) => ({ tid, abbrev, name, colors: [a, b, "#ffffff"], startOvr: Math.round(72 - order.indexOf(tid) * 1.5), startRank: order.indexOf(tid) + 1 })) };
};
const A = makeBase(11, 2025, PHASE.DRAFT), B = makeBase(77, 2011, PHASE.PRESEASON);
const bases = {
	"fix-2025": baseInfo(A, "2025, before the draft", "After the 2025 season, before the draft", 2026, "leagues/fix-luka.json.gz"),
	"fix-2011": baseInfo(B, "2011, preseason", "Before the 2011 season", 2011, "leagues/fix-decision.json.gz"),
};
const scenario = (id, title, baseId, abbrev, era, seasons, tagline, note) => {
	const data = baseId === "fix-2025" ? A : B, base = bases[baseId], t = base.teams.find((x) => x.abbrev === abbrev);
	const stars = data.players.filter((p) => p.tid === t.tid).sort((a, b) => b.ratings[0].ovr - a.ratings[0].ovr).slice(0, 4).map((p) => ({ name: `${p.firstName} ${p.lastName}`, ovr: p.ratings[0].ovr, age: base.startingSeason - p.born.year }));
	return { id, title, year: base.startingSeason, era, team: t.name, abbrev, tid: t.tid, colors: t.colors, baseId, file: `leagues/${id}.json.gz`, startingSeason: base.startingSeason, firstSeason: base.firstSeason, seasons, startLabel: base.startLabel, tagline, stars, startOvr: t.startOvr, startRank: t.startRank, ...(note && { note }) };
};
export const scenarios = [
	scenario("fix-luka", "Life after Luka", "fix-2025", "DAL", "recent", 5, "Dallas traded Luka Dončić to the Lakers and holds the first pick in the draft."),
	scenario("fix-fox", "Sacramento without Fox", "fix-2025", "SAC", "recent", 3, "Sacramento traded De’Aaron Fox to San Antonio."),
	scenario("fix-brooklyn", "Brooklyn's Big 3 breaks up", "fix-2025", "BKN", "recent", 5, "Brooklyn traded Harden, Irving and Durant for players and draft picks."),
	scenario("fix-decision", "The Decision", "fix-2011", "CLE", "classic", 5, "Cleveland lost LeBron James after a 61-win season.", "The roster is close to the real one, but not exact."),
	scenario("fix-heat", "The Heatles", "fix-2011", "MIA", "classic", 10, "Miami signed LeBron James and Chris Bosh to play with Dwyane Wade."),
	scenario("fix-random", "Rock bottom", "fix-2011", "MIN", "random", 5, "Minnesota has the lowest team rating."),
];
const put = (name, value) => writeFileSync(new URL(name, DIR), value);
put("data/scenarios.json", JSON.stringify(scenarios, null, 1));
put("data/bases.json", JSON.stringify(bases));
// Brooklyn has no par on purpose
put("data/par.json", JSON.stringify({ scoreVersion: 2, sims: 4, par: Object.fromEntries(Object.entries(bases).map(([id, b]) => [id, Object.fromEntries(b.teams.filter((t) => t.abbrev !== "BKN").map((t) => [t.tid, Array.from({ length: 10 }, (_, i) => Math.round((62 - t.startRank + i * 0.3) * 10) / 10)]))])) }));
const start = (c) => prepareLeague(c.baseId === "fix-2025" ? A : B, { id: c.id, tid: c.tid, rules: {} });
for (const c of scenarios) put(c.file, gzipSync(JSON.stringify(start(c))));

// seasons: [[won, playoffRoundsWon, ovrEnd, revenue $M, expense $M]]
const play = (c, seasons, ga = {}) => {
	const data = structuredClone(start(c)), r = rng(5), last = c.firstSeason + seasons.length - 1;
	for (const t of data.teams) seasons.forEach(([won, rounds, ovr, rev, exp], i) => {
		const me = t.tid === c.tid, w = me ? won : 20 + Math.floor(r() * 42);
		t.seasons.push({ tid: t.tid, season: c.firstSeason + i, won: w, lost: 82 - w, tied: 0, otl: 0, playoffRoundsWon: me ? rounds : -1, ovrStart: ovr - 3, ovrEnd: me ? ovr : 50, revenues: { gate: { amount: (me ? rev : 260 + i * 8) * 1000 } }, expenses: { salary: { amount: (me ? exp : 230) * 1000 } } });
	});
	const mine = data.players.filter((p) => p.tid === c.tid), other = data.players.filter((p) => p.tid === 13);
	// Win shares per season before (row 0) and after the trade, for whichever team the player went to
	const asset = (p, to, ws) => {
		p.stats = [{ season: c.firstSeason, tid: p.tid, ows: 9, dws: 9 }, ...seasons.map((_, i) => ({ season: c.firstSeason + i, tid: to, ows: ws, dws: 0.5 })), { season: c.firstSeason, tid: to, playoffs: true, ows: 50, dws: 50 }];
		return { pid: p.pid, name: `${p.firstName} ${p.lastName}`, ratingsIndex: 0, statsIndex: 0 };
	};
	if (seasons.length > 2) data.players.push({ pid: 9001, tid: -1, firstName: "Remy", lastName: "Stone", born: { year: c.firstSeason - 17 }, draft: { dpid: 501, year: c.firstSeason + 2 }, ratings: [{ season: last, ovr: 60, pot: 70 }], stats: [{ season: last, tid: c.tid, ows: 3, dws: 1.5 }] });
	(data.events ??= []).push(
		{ eid: 1, type: "trade", season: c.firstSeason, tids: [c.tid, 13], teams: [{ assets: [asset(other[0], c.tid, 3), { dpid: 501, round: 1, season: c.firstSeason + 2 }] }, { assets: [asset(mine[1], 13, 1), asset(mine[2], 13, 0.4), asset(mine[5], 13, 0)] }] },
		{ eid: 2, type: "trade", season: last, phase: 8, tids: [21, c.tid], teams: [{ assets: [asset(mine[7], 21, 0.2)] }, { assets: [{ round: 2, season: last }] }] });
	Object.assign(data.gameAttributes, { season: last, phase: PHASE.DRAFT_LOTTERY, ...ga });
	return data;
};
const luka = scenarios[0];
const good = [[38, -1, 52, 262, 240], [49, 0, 60, 281, 238], [57, 2, 68, 305, 251], [63, 4, 76, 341, 262], [60, 3, 74, 352, 270]];
const bad = [[24, -1, 40, 240, 262], [19, -1, 36, 228, 255], [27, -1, 41, 226, 249], [31, -1, 44, 230, 240], [33, -1, 45, 236, 238]];
const exports_ = {
	good: play(luka, good), bad: play(luka, bad),
	fired: play(luka, bad.slice(0, 3), { gameOver: true }),
	progress: play(luka, good.slice(0, 2)),
	god: play(luka, good, { godMode: true, godModeInPast: true }),
	wrongteam: play(luka, good, { userTid: 3 }),
};
for (const [k, v] of Object.entries(exports_)) put(`exports/${k}.json`, JSON.stringify(v));
put("exports/good.json.gz", gzipSync(JSON.stringify(exports_.good)));
put("exports/notleague.json", "hello");
