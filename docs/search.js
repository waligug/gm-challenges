import { seasonName } from "./dom.js";
const aliases = {
	DAL: "mavs", PHI: "sixers 76ers", CLE: "cavs", MIN: "wolves twolves",
	GSW: "dubs", POR: "blazers", SEA: "sonics", NYK: "ny", OKC: "oklahoma city",
};
const root = (term) => term.replace(/^trade[sd]$/, "trade");
const words = (text) => text.normalize("NFD").toLowerCase().replace(/[\p{M}.'’]/gu, "")
	.split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(root);

export const search = (entries, query) => {
	const terms = [...new Set(words(query))];
	if (!terms.length) return entries;
	const results = [];
	for (const entry of entries) {
		const { c } = entry;
		const title = words(c.title);
		const stars = words(c.stars.map((p) => p.name).join(" "));
		const details = words([c.tagline, c.story].join(" "));
		// The Lakers and Dallas saves cover opposite sides of the same trade.
		if (c.id === "luka-lal") details.push("trade");
		const team = words([c.team, c.abbrev, c.year, c.firstSeason, seasonName(c.firstSeason), aliases[c.abbrev]].join(" "));
		if ([...title, ...stars, ...details].includes("giannis")) details.push("greek", "freak");
		const surnames = c.stars.map(p => words(p.name).at(-1));
		const fields = [title, surnames, team, details, stars];
		let score = 0;
		for (const term of terms) {
			const exact = fields.findIndex((field) => field.includes(term));
			const partial = exact < 0 ? fields.findIndex((field) => field.some((word) => word.startsWith(term))) : -1;
			if (exact < 0 && partial < 0) { score = 0; break; };
			score += exact >= 0 ? [18,16,14,12,4][exact] : [11,10,9,7,2][partial];
		}
		if (score) results.push({ entry, score });
	}
	return results.sort((a, b) => b.score - a.score).map((item) => item.entry);
};
