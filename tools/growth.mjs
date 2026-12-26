// Makes player growth identical in every copy of a league. With realPlayerDeterminism at 1 the game copies a player's ratings from the
// real career behind his srID, looked up by age, instead of rolling dice. Players whose real career doesn't cover the
// challenge (future seasons, made-up players) follow the career of the past player who was most like them at the same age.
import fs from "node:fs";
const KEYS = ["hgt", "stre", "spd", "jmp", "endu", "ins", "dnk", "ft", "fg", "tp", "diq", "oiq", "drb", "pss", "reb"];
const W = { hgt: [0.159, 47.5], stre: [0.0777, 50.2], spd: [0.123, 50.8], jmp: [0.051, 48.7], endu: [0.0632, 39.9], ins: [0.0126, 42.4], dnk: [0.0286, 49.5], ft: [0.0202, 47], tp: [0.0726, 47.1], oiq: [0.133, 46.8], diq: [0.159, 46.7], drb: [0.059, 54.8], pss: [0.062, 51.3], fg: [0.01, 47], reb: [0.01, 51.4] };
export const ovrOf = (r) => { let x = 48.5; for (const k of KEYS) x += W[k][0] * (r[k] - W[k][1]); return x + (x >= 68 ? 8 : x >= 50 ? 4 + ((x - 50) * 4) / 18 : x >= 42 ? -5 + ((x - 42) * 9) / 8 : x >= 31 ? -5 - ((42 - x) * 5) / 11 : -10); };
export const MIN_YEARS = 5, MAX_YEARS = 10;

export const loadCareers = (dir) => {
	const careers = new Map(), bios = {}, files = ["past", "current"].map((x) => JSON.parse(fs.readFileSync(`${dir}/real-player-data-${x}.basketball.json`, "utf8")));
	for (const f of files) for (const [id, b] of Object.entries(f.bios)) bios[id] = { ...bios[id], ...b };
	for (const f of files) for (const r of f.ratings) {
		const b = bios[r.slug]; if (!b) continue;
		if (!careers.has(r.slug)) careers.set(r.slug, { id: r.slug, from: Infinity, ages: {} });
		const c = careers.get(r.slug); c.ages[r.season - b.bornYear] = { v: KEYS.map((k) => r[k]), o: ovrOf(r) }; c.from = Math.min(c.from, r.season);
	}
	return careers;
};
const dist = (a, b) => { let s = 4 * (a.v[0] - b.v[0]) ** 2; for (let i = 0; i < a.v.length; i++) s += (a.v[i] - b.v[i]) ** 2; return s / a.v.length + 4 * (a.o - b.o) ** 2; };

// The seasons a player will grow in: from the season after the file's (or after his draft) to the end of the longest challenge
export const growthYears = (p, season, years) => { const first = Math.max(season, p.tid === -2 ? p.draft.year : season) + 1, out = []; for (let y = first; y <= season + years; y++) out.push(y); return out; };
export const covers = (careers, id, born, ys) => { const c = careers.get(id); return !!c && ys.every((y) => c.ages[y - born]); };

export const lockGrowth = (d, careers) => {
	const season = d.gameAttributes.season, pool = [...careers.values()].filter((c) => c.from >= 1980), log = [], used = new Map();
	for (const p of [...d.players].sort((a, b) => b.ratings.at(-1).ovr - a.ratings.at(-1).ovr)) { // stars choose first
		if (p.tid < -2) continue;
		const born = p.born.year, ys = growthYears(p, season, MAX_YEARS), must = growthYears(p, season, MIN_YEARS);
		if (!ys.length || (p.srID && covers(careers, p.srID, born, must))) continue;
		const r = p.ratings.at(-1), start = { v: KEYS.map((k) => r[k]), o: ovrOf(r) }, own = careers.get(p.srID), age0 = ys[0] - 1 - born;
		const known = ys.filter((y) => own?.ages[y - born]).map((y) => [y - born, own.ages[y - born]]);
		let best;
		for (let n = ys.length; n >= 1 && !best; n--) for (const c of pool) {
			const need = ys.slice(0, n); if (!need.every((y) => c.ages[y - born])) continue;
			const at = c.ages[age0] ?? c.ages[age0 + 1], gap = Math.abs(at.o - start.o);
			if (gap > (n > must.length ? 3 : 5)) continue;
			let cost = 2 * dist(at, start), k = 2; for (const [a, row] of known) if (c.ages[a]) { cost += dist(c.ages[a], row); k++; }
			cost = cost / k + 50 * (used.get(c.id) ?? 0); if (n > must.length && cost > 60) continue;
			if (!best || cost < best.cost) best = { id: c.id, cost, gap, n };
		}
		if (!best) { log.push({ p, born, start, best: null }); continue; }
		log.push({ p, born, start, best, was: p.srID, path: ys.slice(0, MIN_YEARS).map((y) => Math.round(careers.get(best.id).ages[y - born]?.o ?? NaN)) });
		used.set(best.id, (used.get(best.id) ?? 0) + 1); p.srID = best.id;
	}
	d.gameAttributes.realPlayerDeterminism = 1;
	return log;
};
