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
		const team = words([c.team, c.abbrev, c.year, aliases[c.abbrev]].join(" "));
		if ([...title, ...stars, ...details].includes("giannis")) stars.push("greek", "freak");
		const fields = [team, title, stars, details];
		let count = 0, score = 0;
		for (const term of terms) {
			const exact = fields.findIndex((field) => field.includes(term));
			const partial = exact < 0 ? fields.findIndex((field) => field.some((word) => word.startsWith(term))) : -1;
			if (exact < 0 && partial < 0) continue;
			count++;
			score += exact >= 0 ? 10 - exact : 5 - partial;
		}
		if (count) results.push({ entry, count, score });
	}
	return results.sort((a, b) => b.count - a.count || b.score - a.score).map((item) => item.entry);
};
