import { LABELS, MAX } from "./lib/score.js";
import { fixed, h, money, plural, record } from "./dom.js";
import { averageLabel, parFor } from "./site.js";

const measures = { record: "Win percentage", playoffs: "Rounds and titles", rating: "Final rating and change", future: "Young players and picks", finances: "Profit and revenue" };
export const verdictText = (score, average) => {
	const gap = Math.round((score - average) * 10) / 10;
	if (!gap) return "Level with the computer’s average";
	return plural(Math.abs(gap), "point") + (gap > 0 ? " better" : " worse") + " than the computer";
};
const facts = ({run, fired}, short, challenge) => {
	if (!run) return measures;
	const rows = run.seasons;
	const count = (key) => rows.reduce((sum,r) => sum + (r[key] ?? 0), 0);
	const trips = rows.filter(r => r.playoffRoundsWon >= 0).length;
	const rating = rows.at(-1)?.ovrEnd;
	const profit = count("revenue") - count("expense");
	const out = fired ? "Fired" : "";
	const start = challenge?.shownOvr ?? challenge?.startOvr;
	const last = rows.at(-1);
	const games = count("won") + count("lost") + count("tied") + count("otl");
	const winRate = (count("won") + 0.5*count("tied")) / games;
	return {
		record: short && games ? (winRate*100).toFixed(1) + "% wins" : record({won:count("won"), lost:count("lost"), tied:count("tied"), otl:count("otl")}),
		playoffs: short ? trips + "/" + rows.length + " seasons" : plural(trips,"playoff trip") + " in " + plural(rows.length,"season"),
		rating: out || (rating == null ? "No final rating" : short && start != null ? Math.round(start) + " to " + Math.round(rating) : "Final rating " + Math.round(rating)),
		future: out || (Number.isFinite(run.futureRatio) ? Math.round(run.futureRatio*100) + "% of league average" : measures.future),
		finances: out || (short && last.leagueAvgRevenue ? Math.round(last.revenue/last.leagueAvgRevenue*100) + "% of avg. revenue" : money(Math.abs(profit)) + (profit < 0 ? " loss" : " profit")),
	};
};
const category = (key, reasons) => h(location.hash === "#/scoring" ? "span" : "a", location.hash === "#/scoring" ? {} : {href:"#/scoring"}, key === "playoffs" ? "Playoffs" : LABELS[key], h("small", null, reasons[key]));
const keys = Object.keys(MAX);
export const colors = { record: "#145dc1", playoffs: "#c7192a", rating: "#00755d", future: "#653a9e", finances: "#b04a00" };
export const signed = (value, format = fixed) => (value > 0 ? "+" : value < 0 ? "−" : "") + format(Math.abs(value));

export const best = (winner, ...value) => h("td", { class: winner ? "best" : null },
	winner && [h("span", { "aria-hidden": "true" }, "★ "), h("span", { class: "sr" }, "Best: ")], value);

const track = (p, key) => h("span", { class: "track", "aria-hidden": "true" },
	h("span", { class: "fill", vars: { w: p.categories[key].points / MAX[key] } }));

// The game rounds the total and the individual rows separately.
export const segments = (p) => {
	const sum = keys.reduce((total, key) => total + p.categories[key].points, 0);
	return keys.map((k) => ({ color: colors[k], points: sum ? p.categories[k].points * p.total / sum : 0 }));
};

export const stacks = (c, players, average = parFor(c), compact = false) => h("div", { class: "stacks" },
	average !== null && h("div", { class: compact ? "cap-number" : "cap-key", vars: { mark: average }, title: averageLabel(c) },
		h("span", { class: compact ? "sr" : null }, averageLabel(c), " "), h("b", null, fixed(average))),
	players.map((p) => h("div", { class: "scale" },
		players.length > 1 && h("b", null, p.name),
		h("div", { class: "stack", "aria-hidden": "true" },
			segments(p).map((vars) => h("span", { vars })),
			average !== null && h("i", { vars: { mark: average } })))));

export const pointRows = (players, legend, challenge) => {
	const two = players.length === 2;
	const solo = players.length === 1 && location.hash !== "#/scoring";
	const reasons = players.map(p => facts(p,!solo,challenge));
	const row = (key) => {
		const points = players.map((p) => key ? p.categories[key].points : p.total);
		const high = Math.max(...points);
		const unique = points.length > 1 && points.filter((n) => n === high).length === 1;
		if (unique && legend) legend.hidden = false;
		return h("tr", { class: key ? "category" : "total", vars: key ? { color: colors[key] } : {} },
			h("th", { scope: "row" }, key ? category(key, solo ? reasons[0] : measures) : "Total"),
			players.length > 1 && h("td", { class: "limit" }, key ? MAX[key] : 100),
			points.map((n, i) => best(unique && n === high, fixed(n), key && track(players[i], key), key && !solo && players.length > 1 && h("small", {class:"reason"}, reasons[i][key]))),
			players.length === 1 && h("td", { class: "limit" }, key ? MAX[key] : 100),
			two && h("td", { class: "gap" }, signed(points[0] - points[1])));
	};
	return h("tbody", { class: "points" }, keys.map(row), row(null));
};

export const scoreSheet = (c, p, title, average = parFor(c)) =>
	h("section", { class: "sheet" }, h("h2", null, title ?? "Points"),
		stacks(c, [p], average),
		h("table", { class: "ledger" },
			h("thead", null, h("tr", null, ["Category", "Earned", "Max"].map((label) => h("th", { scope: "col" }, label)))),
			pointRows([p])));
