// node tools/build-data.mjs <gen dir> [other gen dir for sims]. Turns generated leagues and simulations into docs/data and docs/leagues.
import fs from "node:fs"; import zlib from "node:zlib"; import path from "node:path";
import { SCENARIOS } from "./scenarios.mjs";
import { useRealTeams } from "./nba.mjs";
import { prepareLeague } from "../docs/lib/league.js";
import { scoreRun, SCORE_VERSION } from "../docs/lib/score.js";
const gen = process.argv[2], simDir = `${process.argv[3] ?? gen}/sims`, docs = path.join(import.meta.dirname, "../docs"), SEASONS = 5;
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
const load = (b) => (cache[b] ??= useRealTeams(addNames(JSON.parse(fs.readFileSync(`${gen}/base/${b}.json`, "utf8")), b)));
const yr = (s) => `${s - 1}-${String(s).slice(2)}`;
const bases = {}, out = [];
// The game adds scouting error to the ratings it shows and leaves injured players out of the current team rating. Pages show those numbers; scoring keeps the true ones.
const shown = (p) => { const r = p.ratings.at(-1); return Math.round(Math.min(100, Math.max(0, r.ovr + (r.fuzz ?? 0)))); };
const teamOvr = (list) => Math.round(((list.sort((a, b) => b - a).slice(0, 10).reduce((sum, o, i) => sum + 0.3334 * Math.exp(-0.1609 * i) * o, 0) - 102.98) * 50) / 15 + 50);
const shownTeam = (d, tid) => teamOvr(d.players.filter((p) => p.tid === tid && !(p.injury?.gamesRemaining > 0)).map(shown));
const baseInfo = (id, file) => {
	if (bases[id]) return bases[id];
	const d = load(id), season = d.gameAttributes.season, late = d.gameAttributes.phase >= 3;
	const seen = new Map(d.teams.map((t) => [t.tid, shownTeam(d, t.tid)]));
	const ranked = d.teams.filter((t) => !t.disabled).sort((a, b) => seen.get(b.tid) - seen.get(a.tid) || d._ovr[b.tid] - d._ovr[a.tid]);
	return (bases[id] = {
		label: late ? `Summer ${season} (before the draft)` : `${yr(season)} preseason`,
		startingSeason: d.gameAttributes.startingSeason, firstSeason: late ? season + 1 : season,
		startLabel: late ? `Summer ${season}, right before the draft` : `Before the ${yr(season)} season`, file,
		teams: d.teams.filter((t) => !t.disabled).map((t) => ({ tid: t.tid, abbrev: t.abbrev, name: `${t.region} ${t.name}`, colors: t.colors, ...(t.imgURL && { logo: t.imgURL }), startOvr: d._ovr[t.tid], shownOvr: seen.get(t.tid), startRank: ranked.indexOf(t) + 1 })).sort((a, b) => a.name.localeCompare(b.name)),
	});
};
const SRID = { GS: "GSW", NYC: "NYK", SA: "SAS", BKN: "BRK", NOL: "NOP" };
const NOTES = {
	"luka-dal": "Anthony Davis and Kyrie Irving have expiring contracts, so re-sign them right after the draft.",
	"nets-bkn": "The 2014, 2016 and 2017 first-round picks were moved to Boston by hand because the game does not store old pick trades.",
};
const add = (s, baseId, tid) => {
	const file = `leagues/${s.id}.json.gz`, info = baseInfo(baseId, file), d = load(baseId), t = info.teams.find((x) => x.tid === tid);
	const { _ovr, ...clean } = d;
	const gz = zlib.gzipSync(JSON.stringify(prepareLeague(clean, { id: s.id, tid })), { level: 9 });
	fs.writeFileSync(`${docs}/${file}`, gz);
	const stars = d.players.filter((p) => p.tid === tid).map((p) => ({ name: `${p.firstName} ${p.lastName}`, ovr: shown(p), age: d.gameAttributes.season - p.born.year })).sort((a, b) => b.ovr - a.ovr).slice(0, 5);
	out.push({ id: s.id, title: s.title, year: info.firstSeason - (info.firstSeason > info.startingSeason ? 1 : 0), era: s.era, team: t.name, abbrev: t.abbrev, tid, colors: t.colors, ...(t.logo && { logo: t.logo }), baseId, file,
		startingSeason: info.startingSeason, firstSeason: info.firstSeason, seasons: SEASONS, startLabel: info.startLabel, tagline: s.tagline, stars, startOvr: t.startOvr, shownOvr: t.shownOvr, startRank: t.startRank, ...(NOTES[s.id] && { note: NOTES[s.id] }) });
	return gz.length;
};
let bytes = 0;
for (const s of SCENARIOS) { const b = `${s.season}-${s.phase}`; bytes += add(s, b, load(b).teams.find((t) => t.srID === SRID[s.abbrev] || t.srID === s.abbrev || (s.abbrev === "CHA" && /^CH[AHO]$/.test(t.srID ?? ""))).tid); }

// Hand edits must have survived
{ const d = load("2014-0"), t = (a) => d.teams.find((x) => x.abbrev === a).tid; if (d.draftPicks.filter((x) => x.originalTid === t("BKN") && x.round === 1 && x.tid === t("BOS")).length !== 3) throw new Error("Brooklyn's traded picks are missing"); }

{ const c = out.find((s) => s.id === "bobcats-cha"); if (c.team !== "Charlotte Bobcats") throw new Error(`bobcats-cha is ${c.team}`); }
const par = {}, stats = []; let sims = Infinity;
for (const b in bases) {
	const files = fs.readdirSync(simDir).filter((f) => f.startsWith(`${b}-`) && Number(f.slice(b.length + 1, -5)) < 90);
	sims = Math.min(sims, files.length);
	const runs = files.map((f) => JSON.parse(fs.readFileSync(`${simDir}/${f}`, "utf8")).runs);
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
