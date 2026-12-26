// Generates one base league (OUT/base/<id>.json) and/or simulates it with the computer in charge (OUT/sims/<id>-<n>.json)
import { test } from "vitest";
// @ts-expect-error
import fs from "node:fs";
import { league } from "../worker/core/index.ts";
import realRosters from "../worker/core/realRosters/index.ts";
import { helpers } from "../worker/util/index.ts";
import { LEAGUE_DATABASE_VERSION, PHASE } from "../common/constants.ts";
import { getDefaultSettings } from "../worker/views/newLeague.ts";
import { unwrapGameAttribute } from "../common/unwrapGameAttribute.ts";
import { last } from "../common/utils.ts";
import { defaultGameAttributes, gameAttributesCache, gameAttributesKeysOtherSports } from "../common/defaultGameAttributes.ts";
import { idb } from "../worker/db/index.ts";
import { startAutoPlay } from "../worker/core/league/autoPlay.ts";
import ovr from "../worker/core/team/ovr.ts";

declare const process: any;
const { OUT, BASE, SEASON, START_PHASE, GMC_MODE, N, YEARS } = process.env; // not MODE: vitest overwrites that
if (GMC_MODE !== "base" && GMC_MODE !== "sim") throw new Error("Set GMC_MODE to base or sim");
const season = Number(SEASON), startPhase = Number(START_PHASE);

const dump = async (small = false) => {
	await idb.cache.flush();
	const db = idb.league as any;
	const out: any = { version: LEAGUE_DATABASE_VERSION };
	for (const store of Array.from(db.objectStoreNames) as string[]) {
		if (store === "teamSeasons" || store === "teamStats") continue;
		if (small && !["gameAttributes", "teams", "players", "draftPicks"].includes(store)) continue;
		const rows = await db.getAll(store);
		if (store === "gameAttributes") {
			out.gameAttributes = {};
			for (const r of rows) if (!gameAttributesCache.includes(r.key) && !gameAttributesKeysOtherSports.has(r.key)) out.gameAttributes[r.key] = r.value;
		} else if (rows.length) out[store] = rows;
	}
	const ts = await db.getAll("teamSeasons"), st = small ? [] : await db.getAll("teamStats");
	for (const t of out.teams) {
		t.seasons = ts.filter((x: any) => x.tid === t.tid);
		t.stats = st.filter((x: any) => x.tid === t.tid);
	}
	return out;
};

test("gen", async () => {
	const t0 = Date.now();
	const real = !BASE.startsWith("random");
	const opts: any = real ? { type: "real", season, phase: startPhase, randomDebuts: false, randomDebutsKeepCurrent: false, realDraftRatings: "rookie", realStats: "lastSeason", includePlayers: true } : undefined;
	const fromBase = GMC_MODE === "sim";
	const data: any = fromBase ? JSON.parse(fs.readFileSync(`${OUT}/base/${BASE}.json`, "utf8")) : real ? await realRosters.getLeague(opts) : {};
	delete data._ovr;
	if (fromBase) data.startingSeason = data.gameAttributes.startingSeason;
	const keptKeys = new Set<any>(["startingSeason", "version", "players", "teams", "gameAttributes", "draftPicks", "scheduledEvents", "headToHeads"]);
	if (real && startPhase === PHASE.REGULAR_SEASON) keptKeys.add("schedule");
	if (real && startPhase >= PHASE.PLAYOFFS) for (const k of ["awards", "draftLotteryResults", "playoffSeries"]) keptKeys.add(k);
	if (fromBase) for (const k of Object.keys(data)) keptKeys.add(k);
	const settings: any = getDefaultSettings();
	// Like the New League page: the era's own settings (cap, luxury tax, series lengths) replace the defaults
	if (data.gameAttributes) for (const k of Object.keys(settings)) {
		if (["noStartingInjuries", "randomization", "realStats", "giveMeWorstRoster", "repeatSeason"].includes(k)) continue;
		const v = unwrapGameAttribute(data.gameAttributes, k as any);
		if (v !== undefined) settings[k] = v;
	}
	await league.createStream(data, {
		confs: data.gameAttributes?.confs ?? last(defaultGameAttributes.confs).value,
		divs: data.gameAttributes?.divs ?? last(defaultGameAttributes.divs).value,
		fromFile: { gameAttributes: data.gameAttributes, hasRookieContracts: true, maxGid: undefined, startingSeason: data.startingSeason, teams: data.teams, version: LEAGUE_DATABASE_VERSION },
		getLeagueOptions: fromBase ? undefined : opts, keptKeys, lid: 0, name: "gmc", setLeagueCreationStatus: () => {}, settings, shuffleRosters: false,
		startingSeasonFromInput: String(season), teamsFromInput: helpers.addPopRank(helpers.getTeamsDefault()), tid: 0,
	} as any);
	await league.loadGameAttributes();
	const base = fromBase ? { players: [] } as any : await dump();
	if (GMC_MODE === "base") {
		if (BASE === "2014-0") {
			// Old pick trades aren't in the game's data: Brooklyn owes Boston its 2014, 2016 and 2017 firsts
			const tid = (a: string) => base.teams.find((t: any) => t.abbrev === a).tid;
			for (const dp of base.draftPicks) if (dp.originalTid === tid("BKN") && dp.round === 1 && [2014, 2016, 2017].includes(dp.season)) dp.tid = tid("BOS");
		}
		base._ovr = {};
		for (const t of base.teams) base._ovr[t.tid] = ovr(base.players.filter((p: any) => p.tid === t.tid && p.injury.gamesRemaining < 60).map((p: any) => ({ ratings: { ...last(p.ratings) as any } })) as any);
		fs.writeFileSync(`${OUT}/base/${BASE}.json`, JSON.stringify(base));
	}
	console.log(BASE, "created", Date.now() - t0, "ms", base.players.length, "players", JSON.stringify(base).length);
	if (GMC_MODE === "base") return;
	const { extractRun } = await import(/* @vite-ignore */ "./lib/league.js" as any);
	const first = startPhase >= PHASE.PLAYOFFS ? season + 1 : season;
	const runs: any = {};
	for (let n = 1; n <= Number(YEARS); n++) {
		await startAutoPlay(first + n - 1, PHASE.DRAFT_LOTTERY, {});
		const d = await dump(true);
		for (const t of d.teams) {
			const r = extractRun(d, { firstSeason: first, seasons: n, tid: t.tid });
			(runs[t.tid] ??= { seasons: [], future: [] }).seasons = r.seasons;
			runs[t.tid].future.push(r.futureRatio);
		}
		if (process.env.RATINGS && n <= 5) fs.writeFileSync(`${OUT}/ratings-${BASE}-${N}-${n}.json`, JSON.stringify(d.players.map((p: any) => ({ pid: p.pid, tid: p.tid, born: p.born.year, draft: p.draft.year, r: p.ratings.at(-1), name: p.firstName + " " + p.lastName }))));
		console.log(BASE, N, "season", n, Date.now() - t0, "ms");
	}
	fs.writeFileSync(`${OUT}/sims/${BASE}-${N}.json`, JSON.stringify({ base: BASE, first, runs }));
});
