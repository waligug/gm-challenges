// Reading and preparing Basketball GM league files, in the browser or Node.
export const PHASE = { PRESEASON: 0, REGULAR_SEASON: 1, AFTER_TRADE_DEADLINE: 2, PLAYOFFS: 3, DRAFT_LOTTERY: 4, DRAFT: 5, AFTER_DRAFT: 6, RESIGN_PLAYERS: 7, FREE_AGENCY: 8 };

export const readLeagueFile = async (blob) => {
	const head = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
	const gz = head[0] === 0x1f && head[1] === 0x8b;
	const stream = gz ? blob.stream().pipeThrough(new DecompressionStream("gzip")) : blob.stream();
	const text = await new Response(stream).text();
	let data;
	try {
		data = JSON.parse(text.replace(/^\uFEFF/, ""));
	} catch {
		throw new Error("That isn't a Basketball GM league file. Use Tools > Export League in the game.");
	}
	if (!data || typeof data !== "object" || !data.gameAttributes) throw new Error("That file has no league settings in it. Export again with the default boxes checked.");
	return data;
};
export const gzipLeague = (data) => new Response(new Blob([JSON.stringify(data)]).stream().pipeThrough(new CompressionStream("gzip"))).blob();

// Some settings are stored as history: [{ start, value }]
export const attr = (ga, key, season = Infinity) => {
	const v = ga[key];
	if (Array.isArray(v) && v.length && v.every((x) => x && typeof x === "object" && "value" in x && "start" in x)) {
		let out = v[0].value;
		for (const x of v) if (x.start === null || x.start <= season) out = x.value;
		return out;
	}
	return v;
};
const sum = (o) => Object.values(o ?? {}).reduce((a, x) => a + (typeof x === "number" ? x : (x?.amount ?? 0)), 0);

// Young talent plus draft picks. Players count fully up to 22, fading to nothing at 29.
export const futureValues = (data, season) => {
	const out = {};
	for (const p of data.players ?? []) {
		if (!(p.tid >= 0)) continue;
		const r = p.ratings.at(-1);
		const talent = Math.max(0, Math.max(r.ovr ?? 0, r.pot ?? 0) - 45) ** 1.5;
		const w = Math.min(1, Math.max(0, (29 - (season - p.born.year)) / 7));
		out[p.tid] = (out[p.tid] ?? 0) + talent * w;
	}
	for (const dp of data.draftPicks ?? []) if (dp.tid >= 0) out[dp.tid] = (out[dp.tid] ?? 0) + (dp.round === 1 ? 25 : 3);
	return out;
};

// data: a full league export. Returns only what scoring and the results page need.
export const extractRun = (data, { firstSeason, seasons, tid = attr(data.gameAttributes, "userTid") }) => {
	const ga = data.gameAttributes;
	const lastSeason = firstSeason + seasons - 1;
	const finished = (s) => ga.season > s || (ga.season === s && ga.phase >= PHASE.DRAFT_LOTTERY);
	const team = data.teams.find((t) => t.tid === tid);
	const byKey = {};
	for (const t of data.teams) for (const s of t.seasons ?? []) (byKey[s.season] ??= []).push(s);
	const rows = [];
	for (const s of team?.seasons ?? []) {
		if (s.season < firstSeason || s.season > lastSeason || !finished(s.season)) continue;
		const all = byKey[s.season];
		rows.push({
			season: s.season, won: s.won, lost: s.lost, tied: s.tied ?? 0, otl: s.otl ?? 0,
			playoffRoundsWon: s.playoffRoundsWon,
			numPlayoffRounds: attr(ga, "numGamesPlayoffSeries", s.season)?.length ?? 4,
			revenue: Math.round(sum(s.revenues)), expense: Math.round(sum(s.expenses)),
			leagueAvgRevenue: Math.round(all.reduce((a, x) => a + sum(x.revenues), 0) / all.length),
			salaryCap: attr(ga, "salaryCap", s.season) ?? 90000,
			ovrStart: s.ovrStart, ovrEnd: s.ovrEnd,
		});
	}
	rows.sort((a, b) => a.season - b.season);
	const fv = futureValues(data, ga.season);
	const active = data.teams.filter((t) => !t.disabled);
	const avg = active.reduce((a, t) => a + (fv[t.tid] ?? 0), 0) / active.length;
	return {
		tid, abbrev: team?.abbrev, seasons: rows,
		futureRatio: avg ? Math.round(((fv[tid] ?? 0) / avg) * 100) / 100 : 1,
		// The game sets gameOver only when the owner fires you
		fired: !!ga.gameOver && rows.length <= seasons && ga.season <= lastSeason,
		complete: finished(lastSeason), season: ga.season, phase: ga.phase,
	};
};

// Trades the user made during the challenge, biggest first
// The user's biggest trades. Each asset has its rating when traded and the win shares it gave its new team up to the end of the challenge.
export const extractTrades = (data, { firstSeason, seasons, tid = attr(data.gameAttributes, "userTid") }, limit = 8) => {
	const players = data.players ?? [], last = firstSeason + seasons - 1;
	const names = new Map(players.map((p) => [p.pid, p]));
	const drafted = new Map(players.filter((p) => p.draft?.dpid !== undefined).map((p) => [p.draft.dpid, p]));
	const full = (p) => `${p.firstName} ${p.lastName}`;
	const tenth = (n) => Math.round(n * 10) / 10 || 0;
	const share = (p, from, team) => tenth((p.stats ?? []).reduce((n, s, i) => n + (i > from && s.tid === team && !s.playoffs && s.season <= last ? (s.ows ?? 0) + (s.dws ?? 0) : 0), 0));
	const read = (a, team) => {
		if (a.pid === undefined) {
			const name = `${typeof a.season === "number" ? `${a.season} ` : ""}${a.round === 1 ? "1st" : "2nd"}-round pick`;
			const p = drafted.get(a.dpid);
			return { name, pick: true, ws: p ? share(p, -1, team) : 0, ...(p && { became: full(p) }) };
		}
		const p = names.get(a.pid), name = a.name ?? (p ? full(p) : "Unknown player");
		const r = p?.ratings?.[a.ratingsIndex];
		if (!r || !p.stats) return { name };
		return { name, pos: r.pos, ovr: Math.round(Math.min(100, Math.max(0, r.ovr + (r.fuzz ?? 0)))), age: r.season - p.born.year, ws: share(p, a.statsIndex ?? -1, team) };
	};
	const weight = (a) => {
		if (a.pid === undefined) return a.round === 1 ? 25 : 3;
		const rs = names.get(a.pid)?.ratings;
		const r = rs?.[a.ratingsIndex] ?? rs?.at(-1);
		return Math.max(0, Math.max(r?.ovr ?? 40, r?.pot ?? 40) - 40) ** 1.5;
	};
	return (data.events ?? [])
		.filter((e) => e.type === "trade" && e.teams && e.tids?.includes(tid) && e.season >= firstSeason - 1 && e.season <= last)
		.map((e) => {
			// teams[i].assets are what tids[i] received
			const me = e.tids.indexOf(tid), them = e.tids[1 - me], other = data.teams.find((t) => t.tid === them);
			const got = e.teams[me].assets, gave = e.teams[1 - me].assets;
			const trade = { season: e.season, with: other?.abbrev ?? "???", got: got.map((a) => read(a, tid)), gave: gave.map((a) => read(a, them)), summer: e.phase >= 4 };
			return { ...trade, size: [...got, ...gave].reduce((n, x) => n + weight(x), 0) + 10 * Math.max(...[...trade.got, ...trade.gave].map((a) => a.ws ?? 0), 0) };
		})
		.sort((a, b) => b.size - a.size).slice(0, limit).sort((a, b) => a.season - b.season || a.summer - b.summer)
		.map(({ size, ...t }) => t);
};

export const RULE_KEYS = ["difficulty", "salaryCapType", "challengeNoDraftPicks", "challengeNoFreeAgents", "challengeNoTrades", "challengeNoRatings", "challengeLoseBestPlayer", "challengeFiredLuxuryTax", "challengeFiredMissPlayoffs"];
export const DEFAULT_RULES = { difficulty: 0, salaryCapType: "soft", challengeNoDraftPicks: false, challengeNoFreeAgents: false, challengeNoTrades: false, challengeNoRatings: false, challengeLoseBestPlayer: false, challengeFiredLuxuryTax: false, challengeFiredMissPlayoffs: false };

// Settings that would tilt a run. They're recorded when the file is made and compared at upload, except any the league itself is scheduled to change.
const FAIR_KEYS = ["aiTradesFactor", "budget", "challengeSisyphusMode", "challengeThanosMode", "draftType", "equalizeRegions", "forceHistoricalRosters", "gracePeriodEnd", "homeCourtAdvantage", "injuryRate", "luxuryPayroll", "luxuryTax", "maxContract", "maxContractLength", "maxRosterSize", "minContract", "minPayroll", "minRosterSize", "numGames", "numPlayersOnCourt", "numProgRerolls", "pace", "playerMoodTraits", "playersRefuseToNegotiate", "quarterLength", "realPlayerDeterminism", "rookiesCanRefuse", "rpdPot", "salaryCap", "softCapTradeSalaryMatch", "tradeDeadline", "tragicDeathRate"];
const words = (k) => k.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();

// Goes up when the starting leagues change in a way that makes older runs unfair to compare
export const LEAGUE_VERSION = 3;

// Turn a base league into the exact starting file for a challenge
export const prepareLeague = (data, { id, tid, rules = {}, def }) => {
	const ga = { ...data.gameAttributes, userTid: tid, userTids: [tid], gmcId: id, gmcVersion: LEAGUE_VERSION, realPlayerDeterminism: 1 }; // growth follows fixed careers, see tools/growth.mjs
	if (def) ga.gmcDef = def; // lets an upload find its own custom challenge
	else delete ga.gmcDef;
	for (const k of RULE_KEYS) if (rules[k] !== undefined) ga[k] = rules[k];
	ga.lowestDifficulty = ga.difficulty;
	delete ga.gameOver;
	const scheduled = new Set((data.scheduledEvents ?? []).filter((e) => e.type === "gameAttributes").flatMap((e) => Object.keys(e.info)));
	ga.gmcSettings = Object.fromEntries(FAIR_KEYS.filter((k) => ga[k] !== undefined && !scheduled.has(k)).map((k) => [k, attr(ga, k)]));
	// These belong to whoever ran the league before
	const { trade, events, negotiations, messages, savedTrades, savedTradingBlock, ...rest } = data;
	return { ...rest, gameAttributes: ga };
};

// Which challenge an export belongs to: { id, def } (def only for custom ones)
export const stampOf = (data) => ({ id: data.gameAttributes.gmcId, def: data.gameAttributes.gmcDef });

// Did this run really begin from the shared starting file? Compares every player who was in the league on day one:
// same birth year and the same 15 ratings that season. start: the challenge's (or base's) starting league.
const RATINGS = ["hgt", "stre", "spd", "jmp", "endu", "ins", "dnk", "ft", "fg", "tp", "diq", "oiq", "drb", "pss", "reb"];
export const verifyStart = (data, start) => {
	const now = new Map((data.players ?? []).map((p) => [p.pid, p])), season = start.gameAttributes.season;
	let checked = 0, matched = 0;
	for (const p of start.players) {
		const r = p.ratings.at(-1);
		if (p.tid < 0 || r.season !== season) continue;
		checked++;
		const q = now.get(p.pid), t = q?.ratings.find((x) => x.season === season);
		if (t && q.born.year === p.born.year && RATINGS.every((k) => t[k] === r[k])) matched++;
	}
	return { checked, matched, ok: checked > 0 && matched / checked >= 0.98 };
};

// Returns { errors, warnings }. Any error means the run can't be submitted as official.
export const verifyRun = (data, challenge) => {
	const ga = data.gameAttributes, errors = [], warnings = [];
	const rules = { ...DEFAULT_RULES, ...challenge.rules };
	if (ga.gmcId !== undefined && ga.gmcId !== challenge.id) errors.push("This league was started from a different challenge.");
	if (ga.gmcId === undefined) warnings.push("This file has no challenge stamp, so we can't be sure it began from the shared league.");
	if (ga.startingSeason !== challenge.startingSeason) errors.push(`This league started in ${ga.startingSeason}, but the challenge starts in ${challenge.startingSeason}.`);
	if (attr(ga, "userTid") !== challenge.tid) errors.push(`You need to be running ${challenge.team}.`);
	if (ga.gmcId !== undefined && ga.gmcVersion !== LEAGUE_VERSION) errors.push("This league was made before the challenge was updated. Press Play again for an official run.");
	if (ga.godMode || ga.godModeInPast) errors.push("God Mode was used in this league.");
	const min = ga.lowestDifficulty ?? ga.difficulty;
	if (min < rules.difficulty) errors.push("The difficulty was set lower than the challenge allows.");
	for (const k of RULE_KEYS) if (k !== "difficulty" && (attr(ga, k) ?? DEFAULT_RULES[k]) !== rules[k]) errors.push(`A challenge rule was changed: ${words(k.replace(/^challenge/, ""))}.`);
	if (ga.gmcSettings && typeof ga.gmcSettings === "object")
		for (const [k, v] of Object.entries(ga.gmcSettings)) if (JSON.stringify(attr(ga, k)) !== JSON.stringify(v)) errors.push(`A league setting was changed: ${words(k)}.`);
	if ((data.games ?? []).some((g) => g.forceWin !== undefined)) errors.push("Force Win was used on at least one game.");
	if (!data.teams?.some((t) => t.seasons?.length)) errors.push("The export is missing team history. Export again with the default boxes checked.");
	const lastSeason = challenge.firstSeason + challenge.seasons - 1;
	if (ga.season > lastSeason || (ga.season === lastSeason && ga.phase > PHASE.DRAFT_LOTTERY)) warnings.push("You played past the finish line, so the Future score uses your roster as it is now.");
	return { errors, warnings };
};
