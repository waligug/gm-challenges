// node tools/build-data.mjs <gen dir>. Turns generated leagues and simulations into docs/data and docs/leagues.
import fs from "node:fs"; import zlib from "node:zlib"; import path from "node:path";
import { SCENARIOS, RANDOM, DRAFT } from "./scenarios.mjs";
import { prepareLeague } from "../docs/lib/league.js";
import { scoreRun, SCORE_VERSION } from "../docs/lib/score.js";
const gen = process.argv[2], docs = path.join(import.meta.dirname, "../docs"), SEASONS = 5;
const cache = {};
// The generator runs in the game's test mode, which gives made-up players placeholder names. Swap in real ones, the same way every build.
const nameLists = JSON.parse(fs.readFileSync(`${gen}/../zengm/data/names.json`, "utf8")).countries;
const picker = (o) => { let total = 0; const e = Object.entries(o).map(([n, w]) => [n, (total += w)]); return (r) => e.find((x) => x[1] >= r * total)[0]; };
const pick = Object.fromEntries(["USA", "Canada", "France", "Australia", "Serbia", "Spain", "Germany", "Nigeria", "Greece", "Lithuania"].filter((c) => nameLists[c]).map((c) => [c, { first: picker(nameLists[c].first), last: picker(nameLists[c].last) }]));
const addNames = (d, b) => {
	let seed = [...b].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
	const rand = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
	const others = Object.keys(pick).filter((c) => c !== "USA"), used = new Set(), byPid = new Map(d.players.map((p) => [p.pid, p]));
	for (const p of d.players) if (p.firstName === "FirstName" || p.lastName === "LastName") {
		const c = rand() < 0.78 ? "USA" : others[Math.floor(rand() * others.length)];
		do { p.firstName = pick[c].first(rand()); p.lastName = pick[c].last(rand()); } while (used.has(`${p.firstName} ${p.lastName}`));
		used.add(`${p.firstName} ${p.lastName}`); p.born.loc = c;
	}
	for (const p of d.players) for (const r of p.relatives ?? []) { const q = byPid.get(r.pid); if (q) r.name = `${q.firstName} ${q.lastName}`; }
	return d;
};
const load = (b) => (cache[b] ??= addNames(JSON.parse(fs.readFileSync(`${gen}/base/${b}.json`, "utf8")), b));
const yr = (s) => `${s - 1}-${String(s).slice(2)}`;
const bases = {}, out = [];
const baseInfo = (id, file) => {
	if (bases[id]) return bases[id];
	const d = load(id), season = d.gameAttributes.season, late = d.gameAttributes.phase >= 3;
	const ranked = d.teams.filter((t) => !t.disabled).sort((a, b) => d._ovr[b.tid] - d._ovr[a.tid]);
	return (bases[id] = {
		label: id.startsWith("random") ? `Random players, league ${id.at(-1).toUpperCase()}` : late ? `Summer ${season} (before the draft)` : `${yr(season)} preseason`,
		startingSeason: d.gameAttributes.startingSeason, firstSeason: late ? season + 1 : season,
		startLabel: late ? `Summer ${season}, right before the draft` : `Before the ${yr(season)} season`, file,
		teams: d.teams.filter((t) => !t.disabled).map((t) => ({ tid: t.tid, abbrev: t.abbrev, name: `${t.region} ${t.name}`, colors: t.colors, startOvr: d._ovr[t.tid], startRank: ranked.indexOf(t) + 1 })).sort((a, b) => a.name.localeCompare(b.name)),
	});
};
const NOTES = {
	"luka-dal": "Anthony Davis and Kyrie Irving both have expiring contracts in the game. Re-sign them right after the draft or lose them.",
	"nets-bkn": "The game doesn't store old pick trades, so we moved Brooklyn's 2014, 2016 and 2017 first-rounders to Boston by hand. The 2017 one was really a swap.",
};
const add = (s, baseId, tid) => {
	const file = `leagues/${s.id}.json.gz`, info = baseInfo(baseId, file), d = load(baseId), t = info.teams.find((x) => x.tid === tid);
	const { _ovr, ...clean } = d;
	const gz = zlib.gzipSync(JSON.stringify(prepareLeague(clean, { id: s.id, tid })), { level: 9 });
	fs.writeFileSync(`${docs}/${file}`, gz);
	const stars = d.players.filter((p) => p.tid === tid).map((p) => ({ name: `${p.firstName} ${p.lastName}`, ovr: p.ratings.at(-1).ovr, age: d.gameAttributes.season - p.born.year })).sort((a, b) => b.ovr - a.ovr).slice(0, 5);
	out.push({ id: s.id, title: s.title, year: info.firstSeason - (info.firstSeason > info.startingSeason ? 1 : 0), era: s.era ?? "random", team: t.name, abbrev: t.abbrev, tid, colors: t.colors, baseId, file,
		startingSeason: info.startingSeason, firstSeason: info.firstSeason, seasons: SEASONS, startLabel: info.startLabel, tagline: s.tagline, story: s.story, stars, startOvr: t.startOvr, startRank: t.startRank, ...(NOTES[s.id] && { note: NOTES[s.id] }) });
	return gz.length;
};
let bytes = 0;
for (const s of SCENARIOS) { const b = `${s.season}-${s.phase}`; bytes += add(s, b, load(b).teams.find((t) => t.abbrev === s.abbrev).tid); }
for (const s of RANDOM) { const teams = baseInfo(s.base, `leagues/${s.id}.json.gz`).teams; const rank = { worst: teams.length, middle: Math.ceil(teams.length / 2), best: 1 }[s.pick]; bytes += add(s, s.base, teams.find((t) => t.startRank === rank).tid); }

// Every simulation must come from the saved starting file, and hand edits must have survived
for (const b in bases) {
	const made = fs.statSync(`${gen}/base/${b}.json`).mtimeMs;
	if (b.startsWith("random")) for (const f of fs.readdirSync(`${gen}/sims`)) if (f.startsWith(`${b}-`) && fs.statSync(`${gen}/sims/${f}`).mtimeMs < made) throw new Error(`${f} is older than its starting league`);
}
{ const d = load("2014-0"), t = (a) => d.teams.find((x) => x.abbrev === a).tid; if (d.draftPicks.filter((x) => x.originalTid === t("BKN") && x.round === 1 && x.tid === t("BOS")).length !== 3) throw new Error("Brooklyn's traded picks are missing"); }

const par = {}, stats = []; let sims = Infinity;
for (const b in bases) {
	const files = fs.readdirSync(`${gen}/sims`).filter((f) => f.startsWith(`${b}-`) && Number(f.slice(b.length + 1, -5)) < 90);
	sims = Math.min(sims, files.length);
	const runs = files.map((f) => JSON.parse(fs.readFileSync(`${gen}/sims/${f}`, "utf8")).runs);
	par[b] = {};
	for (const t of bases[b].teams) par[b][t.tid] = Array.from({ length: 10 }, (_, i) => {
		const scores = runs.map((r) => scoreRun({ seasons: r[t.tid].seasons.slice(0, i + 1), futureRatio: r[t.tid].future[i], fired: false }, { seasons: i + 1, startOvr: t.startOvr }));
		if (i === 4) stats.push(...scores);
		return Math.round((scores.reduce((a, x) => a + x.total, 0) / scores.length) * 10) / 10;
	});
}
const w = (f, x) => fs.writeFileSync(`${docs}/data/${f}`, JSON.stringify(x));
w("scenarios.json", out); w("bases.json", bases); w("par.json", { scoreVersion: SCORE_VERSION, sims, par });
console.log(out.length, "scenarios,", Object.keys(bases).length, "bases,", (bytes / 1e6).toFixed(1), "MB,", sims, "sims per base");
const q = (xs) => { xs.sort((a, b) => a - b); return [0, 0.1, 0.5, 0.9, 1].map((p) => xs[Math.round(p * (xs.length - 1))]).join(" / "); };
console.log("5-season AI scores (min/p10/median/p90/max):", q(stats.map((s) => s.total)));
for (const k of ["record", "playoffs", "rating", "future", "finances"]) console.log(" ", k, q(stats.map((s) => s.categories[k].points)));
for (const s of out) console.log(s.id.padEnd(14), s.team.padEnd(26), "ovr", s.startOvr, "rank", s.startRank, "par", par[s.baseId][s.tid][4]);
