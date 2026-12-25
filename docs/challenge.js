// Challenge definitions: rule names, custom challenges, and the link format for them.
import { DEFAULT_RULES, RULE_KEYS } from "./lib/league.js";

export const DIFFICULTIES = [["Easy", -0.25], ["Normal", 0], ["Hard", 0.25], ["Insane", 1]];
export const CAPS = [["Soft cap", "soft"], ["Hard cap", "hard"], ["No cap", "none"]];
export const RESTRICTIONS = [
	["challengeNoDraftPicks", "No draft picks", "You aren't given any picks, but you can trade for them."],
	["challengeNoFreeAgents", "No free agents", "Minimum contracts are still allowed."],
	["challengeNoTrades", "No trades", ""],
	["challengeNoRatings", "Player ratings hidden", ""],
	["challengeLoseBestPlayer", "Lose your best player every year", "He's gone after each season's playoffs."],
	["challengeFiredLuxuryTax", "Fired if you pay the luxury tax", "Has no effect with a hard cap."],
	["challengeFiredMissPlayoffs", "Fired if you miss the playoffs", ""],
];
export const specialRules = (rules) => [
	rules.salaryCapType !== "soft" && CAPS.find(([, v]) => v === rules.salaryCapType)[0].toLowerCase(),
	rules.difficulty !== 0 && DIFFICULTIES.find(([, v]) => v === rules.difficulty)[0].toLowerCase() + " difficulty",
	...RESTRICTIONS.filter(([k]) => rules[k]).map(([, label]) => label.toLowerCase()),
].filter(Boolean);

const defaultTitle = (team, seasons, rules) => {
	let title = team + ", " + seasons + (seasons === 1 ? " season" : " seasons");
	for (const rule of specialRules(rules)) {
		if (title.length + rule.length + 2 > LIMITS.title) break;
		title += ", " + rule;
	}
	return title;
};

export const LIMITS = { title: 60, story: 600, name: 24 };

export const cleanText = (s, max, lines = false) => {
	if (typeof s !== "string") return "";
	let t = s.normalize("NFC").replace(/\r\n?/g, "\n").replace(lines ? /[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g : /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ");
	t = lines ? t.replace(/ {2,}/g, " ").replace(/\n{3,}/g, "\n\n") : t.replace(/\s+/g, " ");
	return [...t.trim()].slice(0, max).join("").trim();
};

// Not for security, only so that the same definition always gets the same id
const hash = (str) => {
	let a = 0xdeadbeef, b = 0x41c6ce57;
	for (let i = 0; i < str.length; i++) {
		const c = str.charCodeAt(i);
		a = Math.imul(a ^ c, 2654435761);
		b = Math.imul(b ^ c, 1597334677);
	}
	a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
	b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
	return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
};

const bad = (what) => {
	throw new Error(`This challenge can't be opened: ${what}.`);
};

// Takes anything, returns a clean definition or throws. def: { base, tid, seasons, rules, deadline, title, story }
export const normalizeDef = (raw, bases) => {
	if (!raw || typeof raw !== "object" || Array.isArray(raw)) bad("the link has no challenge in it");
	if (typeof raw.base !== "string" || !Object.hasOwn(bases, raw.base)) bad("its starting league isn't on this site");
	const team = bases[raw.base].teams.find((t) => t.tid === raw.tid);
	if (!team) bad("its team doesn't exist in that league");
	if (!Number.isInteger(raw.seasons) || raw.seasons < 1 || raw.seasons > 10) bad("the number of seasons must be 1 to 10");
	const rules = { ...DEFAULT_RULES }, given = raw.rules ?? {};
	if (typeof given !== "object" || Array.isArray(given)) bad("its rules are invalid");
	for (const k of Object.keys(given)) {
		if (!RULE_KEYS.includes(k)) bad("it has an unknown rule");
		const v = given[k];
		const ok = k === "difficulty" ? DIFFICULTIES.some((d) => d[1] === v) : k === "salaryCapType" ? CAPS.some((c) => c[1] === v) : typeof v === "boolean";
		if (!ok) bad("one of its rules is invalid");
		rules[k] = v;
	}
	const deadline = raw.deadline || null;
	if (deadline !== null && !(Number.isInteger(deadline) && deadline > 1.7e12 && deadline < 4.1e12)) bad("its deadline is invalid");
	const title = cleanText(raw.title, LIMITS.title) || defaultTitle(team.name, raw.seasons, rules);
	return { base: raw.base, tid: raw.tid, seasons: raw.seasons, rules, deadline, title, story: cleanText(raw.story, LIMITS.story, true) };
};
export const defId = (d) => `c-${hash(JSON.stringify([1, d.base, d.tid, d.seasons, RULE_KEYS.map((k) => d.rules[k]), d.deadline ?? 0, d.title, d.story]))}`;

export const packDef = (d) => ({
	b: d.base, t: d.tid, n: d.seasons, T: d.title,
	...(d.story && { S: d.story }),
	...(d.deadline && { d: d.deadline }),
	...(RULE_KEYS.some((k) => d.rules[k] !== DEFAULT_RULES[k]) && { r: Object.fromEntries(RULE_KEYS.filter((k) => d.rules[k] !== DEFAULT_RULES[k]).map((k) => [k, d.rules[k]])) }),
});
export const unpackDef = (p, bases) => normalizeDef(p && typeof p === "object" ? { base: p.b, tid: p.t, seasons: p.n, title: p.T, story: p.S, deadline: p.d, rules: p.r } : null, bases);

// A custom definition in the same shape as an entry in scenarios.json
export const challengeFromDef = (def, bases) => {
	const base = bases[def.base], t = base.teams.find((x) => x.tid === def.tid);
	return {
		id: defId(def), custom: true, def, title: def.title, year: base.startingSeason, era: "custom",
		team: t.name, abbrev: t.abbrev, tid: t.tid, colors: t.colors, baseId: def.base, file: base.file,
		startingSeason: base.startingSeason, firstSeason: base.firstSeason, seasons: def.seasons, startLabel: base.startLabel,
		tagline: "", story: def.story, stars: [], startOvr: t.startOvr, startRank: t.startRank, rules: def.rules, deadline: def.deadline,
	};
};
export const lastSeason = (c) => c.firstSeason + c.seasons - 1;
export const isLate = (c, result) => !!c.deadline && result.at > c.deadline;
