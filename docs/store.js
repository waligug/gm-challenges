// Everything kept on this device: the player, their results, friends' results, custom challenges.
// Pure apart from the storage object passed in, so it runs in Node tests too.
import { compareResults, scoreRun } from "./lib/score.js";
import { cleanText, defId, isLate, LIMITS, normalizeDef, packDef, unpackDef } from "./challenge.js";

const KEY = "gm-challenges";
const PRACTICE_KEPT = 10;
const DAY = 864e5;
const PID = /^p[0-9a-z]{12,24}$/;
const newPid = () => `p${[...crypto.getRandomValues(new Uint8Array(16))].map((b) => (b % 36).toString(36)).join("")}`;
const invalid = () => {
	throw new Error("A result has invalid scores.");
};
const num = (x, min, max, int = true) => (typeof x === "number" && x >= min && x <= max && (!int || Number.isInteger(x)) ? x : invalid());
const ROW = ["won", "lost", "tied", "otl", "playoffRoundsWon", "numPlayoffRounds", "revenue", "expense", "leagueAvgRevenue", "salaryCap", "ovrStart", "ovrEnd"];

// Traded players travel as [name, rating, age, win shares x10, position], picks as [name, 0, 0, win shares x10, who it became].
const packAsset = (a) => typeof a === "string" ? a : a.ws === undefined ? a.name : [a.name, a.ovr ?? 0, a.age ?? 0, Math.round(a.ws * 10), (a.pick ? a.became : a.pos) ?? ""];
// A result is { cid, pid, name, at, u, run, trades }. at = when it was uploaded, u = when anything in it last changed.
export const packResult = (r) => [
	r.cid, r.pid, r.name, r.at, r.u, r.run.fired ? 1 : 0, r.run.futureRatio,
	r.run.seasons.map((s) => ROW.map((k) => s[k] ?? null)),
	r.trades.map((t) => [t.season, t.with, t.got.map(packAsset), t.gave.map(packAsset), t.summer ? 1 : 0]),
	...(r.start ? [[r.start.checked, r.start.matched]] : []),
];
// Checks every value. Totals are never in the link; they are worked out from the seasons.
export const unpackResult = (p, challenge, now = Date.now()) => {
	if (!Array.isArray(p) || !challenge || p[0] !== challenge.id || typeof p[1] !== "string" || !PID.test(p[1])) invalid();
	const [cid, pid, name, at, u, fired, futureRatio, rows, trades] = p;
	if (!Array.isArray(rows) || (!rows.length && !fired) || rows.length > challenge.seasons || (fired !== 0 && fired !== 1) || (!fired && rows.length !== challenge.seasons)) invalid();
	const seasons = rows.map((r, i) => {
		if (!Array.isArray(r) || r.length !== ROW.length) invalid();
		const s = { season: challenge.firstSeason + i };
		ROW.forEach((k, j) => {
			if (k.startsWith("ovr")) s[k] = r[j] === null ? undefined : num(r[j], -200, 300, false);
			else if (k === "playoffRoundsWon") s[k] = num(r[j], -1, 12);
			else if (k === "numPlayoffRounds") s[k] = num(r[j], 0, 12);
			else if (k === "leagueAvgRevenue" || k === "salaryCap") s[k] = num(r[j], 1, 1e10, false);
			else if (k === "revenue" || k === "expense") s[k] = num(r[j], -1e10, 1e10, false);
			else s[k] = num(r[j], 0, 1000);
		});
		return s;
	});
	const text = (x) => cleanText(x, 60) || "Unknown";
	const piece = (x) => {
		if (!Array.isArray(x)) return { name: text(x) };
		const [name, ovr, age, ws, more] = x, pick = !num(ovr, 0, 100), extra = cleanText(more ?? "", 60);
		return { name: text(name), ...(pick ? { pick } : { ovr, age: num(age, 0, 100) }), ws: num(ws, -1000, 5000) / 10, ...(extra && { [pick ? "became" : "pos"]: extra }) };
	};
	const list = (x) => (Array.isArray(x) ? x.slice(0, 20).map(piece) : invalid());
	if (!Array.isArray(trades)) invalid();
	let start;
	if (p[9] !== undefined) {
		if (!Array.isArray(p[9])) invalid();
		const checked = num(p[9][0], 1, 100000), matched = num(p[9][1], 0, checked);
		start = { checked, matched, ok: matched / checked >= 0.98 };
	}
	const time = (x) => Math.min(num(x, 1.6e12, 1e14), now + DAY);
	return {
		...(start && { start }), cid, pid, name: cleanText(name, LIMITS.name) || "No name", at: time(at), u: time(u),
		run: { seasons, futureRatio: num(futureRatio, 0, 100, false), fired: !!fired },
		trades: trades.slice(0, 8).map((t) => (Array.isArray(t) ? { season: num(t[0], 1900, 5000), with: text(t[1]), got: list(t[2]), gave: list(t[3]), summer: !!t[4] } : invalid())),
	};
};

export const scored = (result, challenge) => ({ ...result, ...scoreRun(result.run, challenge), late: isLate(challenge, result) });

export class Store {
	constructor(storage) {
		this.storage = storage;
		if (!this.read().me.pid) this.update(() => {});
	}
	read() {
		let s;
		try {
			s = JSON.parse(this.storage.getItem(KEY));
		} catch {}
		if (!s || typeof s !== "object") s = {};
		return { me: { pid: "", name: "", nameAt: 0, ...s.me }, results: s.results ?? {}, practice: s.practice ?? {}, customs: s.customs ?? {}, started: s.started ?? {} };
	}
	// Always re-reads first, so a second tab can't undo what the first one saved
	update(fn) {
		const s = this.read();
		s.me.pid ||= newPid();
		const out = fn(s);
		try {
			this.storage.setItem(KEY, JSON.stringify(s));
		} catch {
			throw new Error("This browser could not save your changes.");
		}
		return out;
	}
	get me() {
		return this.read().me;
	}
	setName(name, now = Date.now()) {
		const clean = cleanText(name, LIMITS.name);
		if (!clean) throw new Error("Enter a name.");
		this.update((s) => {
			if (s.me.name === clean) return;
			Object.assign(s.me, { name: clean, nameAt: now });
			for (const c of Object.values(s.results)) if (c[s.me.pid]) Object.assign(c[s.me.pid], { name: clean, u: now });
		});
	}
	saveCustom(def) {
		const id = defId(def);
		this.update((s) => {
			s.customs[id] = def;
		});
		return id;
	}
	// ---- my results
	result(cid, pid) {
		return PID.test(pid) ? this.read().results[cid]?.[pid] ?? null : null;
	}
	mine(cid) {
		return this.result(cid, this.me.pid);
	}
	practice(cid) {
		return this.read().practice[cid] ?? [];
	}
	#build(challenge, { run, trades, start }, now) {
		const { pid, name } = this.me;
		const rec = { cid: challenge.id, pid, name, at: now, u: now, run, trades, start };
		return unpackResult(packResult(rec), challenge, now); // same checks a friend's browser will make
	}
	saveOfficial(challenge, analysed, now = Date.now()) {
		if (!this.me.name) throw new Error("Enter your name first.");
		const rec = this.#build(challenge, analysed, now);
		this.update((s) => {
			const c = (s.results[challenge.id] ??= {});
			if (c[rec.pid]) throw new Error("Your official result can't be replaced.");
			delete s.started[challenge.id];
			c[rec.pid] = rec;
		});
		return rec;
	}
	// A run whose score has already been shown can't become the official one.
	seen(challenge, analysed) {
		const key = (r) => JSON.stringify(r.run.seasons.map((s) => [s.season, s.won, s.lost, s.playoffRoundsWon, s.revenue, s.expense]));
		return this.practice(challenge.id).some((r) => key(r) === key(analysed));
	}
	savePractice(challenge, analysed, now = Date.now(), name = this.me.name) {
		const rec = this.#build(challenge, analysed, now);
		rec.name = cleanText(name, LIMITS.name) || "No name";
		this.update((s) => {
			delete s.started[challenge.id];
			s.practice[challenge.id] = [rec, ...(s.practice[challenge.id] ?? [])].slice(0, PRACTICE_KEPT);
		});
		return rec;
	}
	// ---- leaderboard. Until my official result is in, friends' scores never leave this file.
	unlocked(cid) {
		return !!this.mine(cid);
	}
	canView(cid, pid) {
		return pid === this.me.pid || this.unlocked(cid);
	}
	leaderboard(challenge, state = this.read()) {
		const results = state.results[challenge.id] ?? {}, me = state.me.pid;
		const all = Object.values(results);
		if (!results[me]) return { unlocked: false, rows: all.map((r) => ({ pid: r.pid, name: r.name })).sort((a, b) => a.name.localeCompare(b.name)) };
		const rows = all.map((r) => ({ ...scored(r, challenge), isMe: r.pid === me })).sort((a, b) => compareResults(a, b) || a.at - b.at);
		rows.forEach((r, i) => {
			r.rank = i && compareResults(rows[i - 1], r) === 0 ? rows[i - 1].rank : i + 1;
		});
		return { unlocked: true, rows };
	}
	// ---- links
	bundle(challenge, results) {
		return { k: "r", x: results.map(packResult), ...(challenge.custom && { d: [packDef(challenge.def)] }) };
	}
	bundleAll(challenge) {
		return this.bundle(challenge, Object.values(this.read().results[challenge.id] ?? {}));
	}
	// Newest version of each player's result wins. My own result only ever changes on this device.
	#merge(s, recs) {
		const out = { added: [], known: 0, mine: 0 };
		for (const r of recs) {
			if (r.pid === s.me.pid) {
				out.mine++;
				continue;
			}
			const c = (s.results[r.cid] ??= {}), old = c[r.pid];
			if (old && old.u >= r.u) {
				out.known++;
				continue;
			}
			if (old) out.known++;
			else out.added.push(r);
			c[r.pid] = r;
		}
		return out;
	}
	// find(cid) returns a stock challenge; fromDef(def) builds a custom one
	importBundle(b, { bases, find, fromDef }, now = Date.now()) {
		if (b?.k !== "r" || !Array.isArray(b.x) || !b.x.length || b.x.length > 500) throw new Error("There are no results in this link.");
		const defs = new Map((Array.isArray(b.d) ? b.d.slice(0, 50) : []).map((d) => unpackDef(d, bases)).map((d) => [defId(d), d]));
		const recs = b.x.map((p) => {
			const cid = Array.isArray(p) ? p[0] : null;
			const c = defs.has(cid) ? fromDef(defs.get(cid)) : find(cid);
			if (!c) throw new Error("This result is for a challenge that isn't on this site.");
			return unpackResult(p, c, now);
		});
		return this.update((s) => {
			for (const r of recs) if (defs.has(r.cid)) s.customs[r.cid] = defs.get(r.cid);
			return { ...this.#merge(s, recs), cids: [...new Set(recs.map((r) => r.cid))], all: recs };
		});
	}
	// ---- moving to another device
	backup() {
		const s = this.read();
		return {
			k: "b", started: s.started, me: [s.me.pid, s.me.name, s.me.nameAt], d: Object.values(s.customs).map(packDef),
			x: Object.values(s.results).flatMap((c) => Object.values(c).map(packResult)),
			p: Object.values(s.practice).flatMap((list) => list.map(packResult)),
		};
	}
	restore(b, { bases, find, fromDef }, now = Date.now()) {
		if (b?.k !== "b" || !Array.isArray(b.me) || typeof b.me[0] !== "string" || !PID.test(b.me[0]) || ![b.d, b.x, b.p].every(Array.isArray)) throw new Error("That isn't a backup code from this site.");
		const defs = new Map(), read = (list) => {
			const out = [];
			for (const p of list) {
				const cid = Array.isArray(p) ? p[0] : null, c = defs.has(cid) ? fromDef(defs.get(cid)) : find(cid);
				if (c) out.push(unpackResult(p, c, now)); // challenges since removed from the site are skipped
			}
			return out;
		};
		for (const d of b.d) {
			let def;
			try {
				def = unpackDef(d, bases);
			} catch {
				continue;
			}
			defs.set(defId(def), def);
		}
		const results = read(b.x), practice = read(b.p);
		const starts = Object.entries(b.started ?? {}).flatMap(([id, progress]) => {
			const c = defs.has(id) ? fromDef(defs.get(id)) : find(id);
			if (!c) return [];
			return [[c.id, { played: num(progress?.played, 0, c.seasons), at: num(progress?.at, 1.6e12, now + DAY) }]];
		});
		return this.update((s) => {
			const oldPid = s.me.pid, pid = b.me[0];
			// This device takes on the backup's identity. If both have an official result, the earlier upload counts.
			s.me = { pid, name: cleanText(b.me[1], LIMITS.name) || s.me.name, nameAt: Number(b.me[2]) || 0 };
			for (const c of Object.values(s.results)) {
				const r = c[oldPid];
				if (!r || oldPid === pid) continue;
				delete c[oldPid];
				if (!c[pid] || r.at < c[pid].at) c[pid] = { ...r, pid };
			}
			for (const r of results.filter((x) => x.pid === pid)) {
				const c = (s.results[r.cid] ??= {});
				if (!c[pid] || r.at < c[pid].at) c[pid] = r;
			}
			for (const c of Object.values(s.results)) if (c[pid]) c[pid].name = s.me.name || c[pid].name;
			this.#merge(s, results);
			for (const r of practice) {
				const list = (s.practice[r.cid] ??= []);
				if (!list.some((x) => x.at === r.at)) list.push({ ...r, pid });
				s.practice[r.cid] = list.sort((x, y) => y.at - x.at).slice(0, PRACTICE_KEPT);
			}
			for (const [id, d] of defs) s.customs[id] = d;
			for (const [id, progress] of starts) {
				if (!s.results[id]?.[pid] && progress.at > (s.started[id]?.at ?? 0)) s.started[id] = progress;
			}
			return { results: results.length, practice: practice.length };
		});
	}
	customs(bases) {
		return Object.values(this.read().customs).flatMap((d) => {
			try {
				return [normalizeDef(d, bases)];
			} catch {
				return [];
			}
		});
	}
}
