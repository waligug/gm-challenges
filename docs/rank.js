const average = (values) => values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
const descending = (a, b) => a === b ? 0 : a === null ? 1 : b === null ? -1 : b - a;
const compare = (a, b) => b.wins - a.wins || descending(a.margin, b.margin) || descending(a.average, b.average);

export const rankManagers = (gms) => {
	const ranked = Array.from(gms, (gm) => ({ ...gm, margin: average(gm.margins), average: average(gm.scores) }))
		.sort((a, b) => compare(a, b) || a.name.localeCompare(b.name));
	ranked.forEach((gm, i) => {
		gm.rank = gm.average === null ? null : i && !compare(gm, ranked[i - 1]) ? ranked[i - 1].rank : i + 1;
	});
	return ranked;
};
