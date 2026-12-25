// Scoring. Pure functions, shared by the website and the par simulator.
export const SCORE_VERSION = 1;
export const MAX = { record: 30, playoffs: 35, rating: 15, future: 10, finances: 10 };
export const LABELS = { record: "Regular season", playoffs: "Playoffs & titles", rating: "Team rating", future: "Future", finances: "Finances" };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const round1 = (x) => Math.round(x * 10) / 10;

export const winPct = (s) => {
	const gp = s.won + s.lost + (s.tied ?? 0) + (s.otl ?? 0);
	return gp ? (s.won + 0.5 * (s.tied ?? 0)) / gp : 0;
};
// 0 = missed playoffs, 1 = title. Deep runs count, but a title is worth nearly double a Finals loss.
export const playoffValue = (s) => {
	const r = s.playoffRoundsWon, R = s.numPlayoffRounds;
	if (r < 0) return 0;
	if (r >= R) return 1;
	return 0.1 + (R > 1 ? 0.45 * (r / (R - 1)) : 0);
};
export const playoffLabel = (s) => {
	const r = s.playoffRoundsWon, left = s.numPlayoffRounds - r;
	if (r < 0) return "Missed playoffs";
	if (left <= 0) return "Champions";
	if (left === 1) return "Lost in Finals";
	if (left === 2) return "Conference finals";
	return r === 0 ? "Lost in round 1" : `Lost in round ${r + 1}`;
};
export const gradeFor = (fraction) => {
	for (const [min, g] of [[0.9, "A+"], [0.8, "A"], [0.7, "A-"], [0.6, "B+"], [0.5, "B"], [0.4, "C+"], [0.3, "C"], [0.18, "D"]]) if (fraction >= min) return g;
	return "F";
};

// run: see extractRun() in league.js. opts: { seasons, startOvr }
export const scoreRun = (run, { seasons, startOvr }) => {
	const rows = run.seasons.slice(0, seasons);
	const per = (f) => rows.reduce((a, s) => a + f(s), 0) / seasons; // unplayed seasons count as zero
	const last = rows.at(-1);
	const done = !run.fired && !!last;
	const record = 30 * per((s) => clamp((winPct(s) - 0.2) / 0.6));
	const playoffs = 35 * clamp(per(playoffValue) / 0.8);
	let rating = 0, future = 0, finances = 0;
	if (done) {
		const ovr = last.ovrEnd ?? 0;
		rating = 10 * clamp((ovr - 30) / 50) + 5 * clamp((ovr - (startOvr ?? 50) + 10) / 40);
		future = 10 * clamp(0.5 * run.futureRatio);
		const profit = mean(rows.map((s) => (s.revenue - s.expense) * (90000 / s.salaryCap) / 1000)); // $M at a $90M cap
		finances = 5 * clamp((profit + 10) / 90) + 5 * clamp((last.revenue / last.leagueAvgRevenue - 0.75) / 0.7);
	}
	const raw = { record, playoffs, rating, future, finances };
	const categories = {};
	for (const k in raw) categories[k] = { points: round1(raw[k]), max: MAX[k], label: LABELS[k], grade: gradeFor(raw[k] / MAX[k]) };
	const total = round1(Object.values(raw).reduce((a, b) => a + b, 0));
	return { total, grade: gradeFor(total / 100), categories, fired: !!run.fired };
};

// Best first. Anyone fired ranks below everyone who finished.
export const compareResults = (a, b) => Number(a.fired) - Number(b.fired) || b.total - a.total;
