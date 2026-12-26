// node --test tests/unit.test.mjs
import { runStory } from "../docs/run-story.js";
import { search } from "../docs/search.js";
import { rankManagers } from "../docs/rank.js";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decode, encode } from "../docs/codec.js";
import { analyze } from "../docs/analyze.js";
import { challengeFromDef, defId, isLate, normalizeDef, packDef, unpackDef } from "../docs/challenge.js";
import { contrast, teamVars } from "../docs/dom.js";
import { packResult, scored, Store, unpackResult } from "../docs/store.js";

const load = (p) => JSON.parse(readFileSync(new URL(`fixtures/${p}`, import.meta.url)));
const scenarios = load("data/scenarios.json"), bases = load("data/bases.json"), luka = scenarios[0];
const fromDef = (d) => challengeFromDef(d, bases);
const ctx = { bases, fromDef, find: (id) => scenarios.find((c) => c.id === id) };
const good = analyze(load("exports/good.json"), luka), bad = analyze(load("exports/bad.json"), luka), fired = analyze(load("exports/fired.json"), luka);
const mem = () => {
	const m = new Map();
	return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
};
const player = (name) => {
	const s = new Store(mem());
	s.setName(name);
	return s;
};
const over = async (x) => decode(await encode(x)); // through a real link
const def = (o = {}) => normalizeDef({ base: "fix-2025", tid: 13, seasons: 3, rules: { difficulty: 0.25, challengeNoTrades: true }, title: "Lakers <b>now</b>", story: "One\n\nTwo", ...o }, bases);

test("link text round trip, and broken links fail cleanly", async () => {
	const v = { a: ["Dončić", 1, null], e: "日本" };
	const t = await encode(v);
	assert.match(t, /^[\w-]+$/);
	assert.deepEqual(await decode(t), v);
	for (const x of ["", undefined, "%%%", t.slice(0, -6), "AAAA"]) await assert.rejects(decode(x), /invalid or incomplete/);
	await assert.rejects(decode(await encode("a".repeat(5e6))), /invalid/, "refuses to unpack something huge");
});
test("results survive a link with the same score, and links stay short", async () => {
	const a = player("Ann"), rec = a.saveOfficial(luka, good);
	const text = await encode(a.bundle(luka, [rec])), b = player("Bob");
	assert.ok(text.length < 1500, `${text.length}`);
	const out = b.importBundle(await decode(text), ctx);
	assert.equal(out.added[0].name, "Ann");
	b.saveOfficial(luka, bad);
	const got = b.leaderboard(luka).rows;
	assert.deepEqual(got.map((r) => r.name), ["Ann", "Bob"]);
	assert.equal(got[0].total, scored(rec, luka).total);
	assert.deepEqual(got[0].trades, rec.trades);
});
test("trades carry win shares for the new team, and who a pick became", () => {
	const [big, small] = good.trades;
	const n = good.run.seasons.length;
	assert.equal(big.got[0].ws, n * 3.5);
	assert.deepEqual(big.gave.map((a) => a.ws), [n * 1.5, Math.round(n * 9) / 10, n * 0.5]);
	assert.deepEqual([big.got[1].became, big.got[1].ws, big.summer], ["Remy Stone", 4.5, false]);
	assert.equal(small.summer, true);
	assert.equal(small.got[0].became, undefined);
});
test("bad numbers and unknown challenges in links are refused", () => {
	const a = player("Ann"), rec = a.saveOfficial(luka, good), b = player("Bob");
	const tweak = (fn) => {
		const p = structuredClone(packResult(rec));
		fn(p);
		return { k: "r", x: [p] };
	};
	for (const fn of [(p) => (p[7][0][0] = 5000), (p) => (p[7][0][8] = 0), (p) => p[7].pop(), (p) => (p[7][1][6] = "9"), (p) => (p[1] = "__proto__"), (p) => (p[0] = "constructor"), (p) => (p[7][0] = null), (p) => (p[8] = 1), (p) => (p[3] = NaN)])
		assert.throws(() => b.importBundle(tweak(fn), ctx));
	for (const x of [null, {}, { k: "r", x: [] }, { k: "r", x: [null] }]) assert.throws(() => b.importBundle(x, ctx));
	assert.equal(b.leaderboard(luka).rows.length, 0);
	const future = unpackResult(tweak((p) => (p[4] = 9e13)).x[0], luka);
	assert.ok(future.u <= Date.now() + 864e5, "a far future time can't block later updates");
});
test("one row per player, newest wins, order doesn't matter, own result is safe", async () => {
	const a = player("Ann"), rec = a.saveOfficial(luka, good, 1.75e12), old = a.bundleAll(luka);
	a.setName("Annie", 1.76e12);
	const newer = a.bundleAll(luka);
	for (const order of [[old, newer], [newer, old], [newer, old, newer]]) {
		const b = player("Bob");
		b.saveOfficial(luka, bad);
		for (const x of order) b.importBundle(await over(x), ctx);
		assert.deepEqual(b.leaderboard(luka).rows.map((r) => r.name), ["Annie", "Bob"]);
	}
	const forged = structuredClone(newer);
	forged.x[0][7] = packResult(player("x").saveOfficial(luka, bad))[7];
	forged.x[0][4] = 1.77e12;
	const out = a.importBundle(forged, ctx);
	assert.equal(out.mine, 1);
	assert.equal(scored(a.mine(luka.id), luka).total, scored(rec, luka).total);
});
test("friends' scores are hidden until my official result, not after practice", () => {
	const a = player("Ann");
	a.saveOfficial(luka, good);
	const b = player("Bob");
	b.importBundle(a.bundleAll(luka), ctx);
	const pid = a.me.pid;
	const hidden = () => {
		assert.deepEqual(b.leaderboard(luka), { unlocked: false, rows: [{ pid, name: "Ann" }] });
		assert.equal(b.canView(luka.id, pid), false);
	};
	hidden();
	b.savePractice(luka, good);
	hidden();
	b.saveOfficial(luka, fired);
	assert.equal(b.canView(luka.id, pid), true);
	assert.deepEqual(b.leaderboard(luka).rows.map((r) => [r.name, r.fired, r.rank]), [["Ann", false, 1], ["Bob", true, 2]]);
	assert.equal(b.unlocked("fix-fox"), false, "only unlocks this challenge");
});
test("official result is locked; practice isn't", () => {
	const a = player("Ann"), rec = a.saveOfficial(luka, fired);
	assert.throws(() => a.saveOfficial(luka, good), /can't be replaced/);
	assert.deepEqual(a.mine(luka.id), JSON.parse(JSON.stringify(rec)));
	for (let i = 0; i < 12; i++) a.savePractice(luka, good, 1.75e12 + i);
	assert.equal(a.practice(luka.id).length, 10);
	assert.throws(() => a.saveOfficial(scenarios[1], { ...good, run: { ...good.run, fired: false, seasons: good.run.seasons.slice(0, 1) } }), "unfinished runs can't be saved");
	assert.throws(() => new Store(mem()).saveOfficial(luka, good), /name/);
});
test("custom challenges: same definition, same id; every change matters; links are validated", async () => {
	const d = def(), id = defId(d);
	assert.match(id, /^c-[0-9a-z]+$/);
	assert.deepEqual(unpackDef(await over(packDef(d)), bases), d);
	assert.equal(defId(unpackDef(await over(packDef(d)), bases)), id);
	const variants = [{ base: "fix-2011" }, { tid: 2 }, { seasons: 4 }, { rules: {} }, { title: "x" }, { story: "y" }, { deadline: 1.8e12 }].map((o) => defId(def(o)));
	assert.equal(new Set([id, ...variants]).size, 8);
	for (const o of [{ base: "constructor" }, { base: "nope" }, { tid: 99 }, { tid: "13" }, { seasons: 0 }, { seasons: 11 }, { seasons: 2.5 }, { rules: { difficulty: -9 } }, { rules: { godMode: true } }, { rules: { challengeNoTrades: 1 } }, { rules: { salaryCapType: "x" } }, { deadline: 5 }, { deadline: "soon" }]) assert.throws(() => def(o), JSON.stringify(o));
	for (const x of [null, 3, [], "a", {}]) assert.throws(() => unpackDef(x, bases));
	assert.equal([...def({ title: "z".repeat(999) }).title].length, 60);
});
test("a custom result brings its challenge along, and late results are marked", async () => {
	const c = fromDef(def({ base: "fix-2025", tid: 6, seasons: 5, rules: {}, deadline: 1.75e12 }));
	const a = player("Ann"), rec = a.saveOfficial(c, good, 1.75e12 + 1), b = player("Bob");
	b.importBundle(await over(a.bundle(c, [rec])), ctx);
	assert.equal(defId(b.customs(bases)[0]), c.id);
	assert.equal(isLate(c, rec), true);
	assert.equal(isLate(c, { at: 1.75e12 }), false);
});
test("backup moves everything and keeps the lock", async () => {
	const a = player("Ann"), f = player("Fay");
	a.saveCustom(def());
	a.update((s) => { s.started["fix-fox"] = { played: 2, at: 1.76e12 }; });
	a.saveOfficial(luka, good, 1.75e12);
	a.savePractice(luka, bad, 1.75e12);
	f.saveOfficial(luka, bad);
	a.importBundle(f.bundleAll(luka), ctx);
	const b = new Store(mem());
	b.restore(await over(a.backup()), ctx);
	assert.deepEqual(b.me, a.me);
	assert.deepEqual(b.read().started, a.read().started);
	assert.deepEqual(b.leaderboard(luka), a.leaderboard(luka));
	assert.equal(b.practice(luka.id).length, 1);
	assert.equal(b.customs(bases).length, 1);
	assert.throws(() => b.saveOfficial(luka, good));
	const c = player("Other"); // already played here: the earlier upload counts and there's still one of me
	c.saveOfficial(luka, bad, 1.76e12);
	c.restore(a.backup(), ctx);
	assert.equal(c.leaderboard(luka).rows.length, 2);
	assert.equal(c.mine(luka.id).at, 1.75e12);
	for (const x of [null, {}, { k: "b" }, a.bundleAll(luka)]) assert.throws(() => b.restore(x, ctx), /backup code/);
});
test("exports are read correctly", () => {
	assert.deepEqual([good.final, good.errors, good.run.fired], [true, [], false]);
	assert.deepEqual([fired.final, fired.run.fired, fired.run.seasons.length], [true, true, 3]);
	const p = analyze(load("exports/progress.json"), luka);
	assert.deepEqual([p.final, p.run.seasons.length], [false, 2]);
	const g = analyze(load("exports/god.json"), luka);
	assert.deepEqual([g.usable, g.errors.length], [true, 1]);
	assert.equal(analyze(load("exports/wrongteam.json"), luka).usable, false);
});
test("team colours stay readable", () => {
	const real = JSON.parse(readFileSync(new URL("../docs/data/bases.json", import.meta.url)));
	for (const t of Object.values({...bases,...real}).flatMap(b=>b.teams)) {
		const v = teamVars(t.colors);
		assert.ok(contrast(v.accent, "#1d242f") >= 4.5, `${t.abbrev} accent`);
		assert.ok(contrast(v["on-team"], v.team) >= 4.5, `${t.abbrev} label`);
	}
	assert.equal(teamVars(["red;}", null]).team, "#39465a");
});
test("changed league settings are caught, scheduled ones are not", async () => {
	const { prepareLeague, verifyRun } = await import("../docs/lib/league.js");
	const base = { gameAttributes: { startingSeason: 2025, season: 2025, phase: 0, difficulty: 0, salaryCapType: "soft", injuryRate: 0.01, salaryCap: 1 }, scheduledEvents: [{ type: "gameAttributes", info: { salaryCap: 2 } }], teams: [{ tid: 3, seasons: [{}] }], events: [{}] };
	const c = { id: "a", tid: 3, team: "X", startingSeason: 2025, firstSeason: 2025, seasons: 5 }, d = prepareLeague(base, { id: "a", tid: 3 });
	assert.equal(d.events, undefined);
	d.gameAttributes.salaryCap = 2;
	assert.deepEqual(verifyRun(d, c).errors, []);
	d.gameAttributes.injuryRate = 0;
	assert.match(verifyRun(d, c).errors[0], /injury rate/);
});


test("start check survives backups and links and rejects invalid counts", () => {
	const a = player("Ann"), b = player("Bob");
	const start = {checked:527, matched:526, ok:true};
	const rec = a.saveOfficial(luka,{...good,start});
	assert.deepEqual(rec.start,start);
	b.restore(a.backup(),ctx);
	assert.deepEqual(b.mine(luka.id).start,start);
	const p = packResult(rec);
	p[9] = [20,21];
	assert.throws(()=>unpackResult(p,luka));
});


test("standings use wins, average vs par, then score, with shared ranks", () => {
	const gm = (name, wins, margins, scores) => ({ name, wins, margins, scores });
	const ranked = rankManagers([
		gm("Ann", 0, [54], [95]), gm("Bob", 1, [5,9], [52,60]), gm("Sam", 1, [7], [60]),
		gm("Zoe", 1, [8], [49]), gm("Kim", 1, [7], [60]), gm("Lee", 0, [], []),
	]);
	assert.deepEqual(ranked.map((x) => [x.name,x.rank]), [["Zoe",1],["Kim",2],["Sam",2],["Bob",4],["Ann",5],["Lee",null]]);
});

test("search ranks matches across the team, stars and story, ignoring punctuation and accents", () => {
	const catalog = JSON.parse(readFileSync(new URL("../docs/data/scenarios.json", import.meta.url))).map(c => ({ c }));
	for (const [query, team] of Object.entries({mavs:"DAL",sixers:"PHI",cavs:"CLE",wolves:"MIN",dubs:"GSW",blazers:"POR",sonics:"SEA","luka trade":"DAL","PJ Washington":"DAL"})) {
		assert.equal(search(catalog,query)[0]?.c.abbrev, team, query);
	}
	assert.equal(search(catalog,"doncic")[0].c.abbrev, "LAL");
	assert.ok(search(catalog,"Greek Freak").some(({c})=>c.abbrev==="MIL"));
	assert.deepEqual(search(catalog,"nonexistent Dončić!"), []);
	assert.deepEqual(search(catalog,"luka trade").map(({c})=>c.id), ["luka-dal","luka-lal"]);
	assert.equal(search(catalog,"jordan")[0].c.id,"mj-chi");
});


test("result headlines use actual seasons, championships and dismissal", () => {
	const story = (rounds,fired=false) => runStory(luka,{
		name:"Pat",total:60,fired,run:{seasons:rounds.map((n,i)=>({
			season:2026+i,won:48,lost:34,playoffRoundsWon:n,numPlayoffRounds:4,ovrEnd:60
		}))}
	},50);
	assert.equal(story([4]).headline,"Mavericks win the 2026 title");
	assert.match(story([0]).summary,/48-34 in 2025-26/);
	assert.equal(story([4,1,4]).headline,"Mavericks win two titles");
	assert.match(story([4,1,4]).summary,/2026 and 2028/);
	assert.equal(story([-1,-1]).headline,"Mavericks miss the playoffs in both seasons");
	assert.match(story([0,3]).headline,/2027 Finals/);
	assert.equal(story([1,0,3,3]).headline,"Mavericks lose the 2028 and 2029 Finals");
	assert.equal(story([4,3,4,4]).headline,"Mavericks win three titles");
	assert.match(story([0],true).headline,/fire Pat after one season/);
	assert.doesNotThrow(()=>story([],true));
});
