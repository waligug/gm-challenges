import { LABELS, MAX } from "./lib/score.js";
import { seasonName, fixed, h, money, plural, record } from "./dom.js";
import { averageHelp, averageLabel, parFor } from "./site.js";
import { finishes } from "./playoffs.js";

const measures = { record: "Win percentage", playoffs: "Rounds won and titles", rating: "Final rating and change", future: "Young players and picks", finances: "Profit vs cap and revenue vs league" };
export const verdictText = (score, average) => {
	const gap = Math.round((score - average) * 10) / 10;
	if (!gap) return "Level with the computer’s average";
	return plural(Math.abs(gap), "point") + (gap > 0 ? " better" : " worse") + " than the computer’s average";
};
export const facts = ({run, fired}, challenge) => {
	if (!run) return measures;
	const rows = run.seasons;
	const count = (key) => rows.reduce((sum,r) => sum + (r[key] ?? 0), 0);
	const last = rows.at(-1);
	const start = challenge?.shownOvr ?? challenge?.startOvr;
	const profit = rows.reduce((v,r) => v + (r.revenue - r.expense) / r.salaryCap, 0) / rows.length;
	const percent = (ratio) => Math.round(ratio*100) + "%";
	const out = fired ? "Fired" : "";
	return {
		record: record({won:count("won"), lost:count("lost"), tied:count("tied"), otl:count("otl")}),
		playoffs: finishes(rows),
		rating: out || (last?.ovrEnd == null ? "No final rating" : (start == null ? "Final rating " : Math.round(start) + " to ") + Math.round(last.ovrEnd)),
		future: out || percent(run.futureRatio) + " of league average",
		finances: out || "Profit " + percent(profit) + " of cap, revenue " + percent(last.revenue/last.leagueAvgRevenue) + " of league average",
	};
};
export const scoringLink = () => h("a", {class:"guide-link", href:"#/scoring"}, "Scoring");
const category = (key, seasons) => h("a", {href:"#/scoring/"+key+(key==="playoffs" ? "/"+seasons : "")}, h("span",{class:"category-label"},key === "playoffs" ? "Playoffs" : LABELS[key]), h("small", null, measures[key]));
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
		h("span", { class: compact ? "sr" : null }, averageLabel(c), " "), h("b", null, fixed(average)), !compact && location.hash === "#/scoring" && h("small",null,averageHelp)),
	players.map((p) => h("div", { class: "scale" },
		players.length > 1 && h("b", null, p.name),
		h("div", { class: "stack", "aria-hidden": "true" },
			segments(p).map((vars) => h("span", { vars })),
			average !== null && h("i", { vars: { mark: average } })))));

export const pointRows = (players, legend, challenge) => {
	const two = players.length === 2;
	const reasons = players.map(p => ({...facts(p,challenge), ...(players.length>1 && {finances:"Profit "+money(p.profit)})}));
	const row = (key) => {
		const points = players.map((p) => key ? p.categories[key].points : p.total);
		const high = Math.max(...points);
		const unique = points.length > 1 && points.filter((n) => n === high).length === 1;
		if (unique && legend) legend.hidden = false;
		return h("tr", { class: key ? "category" : "total", vars: key ? { color: colors[key] } : {} },
			h("th", { scope: "row" }, key ? category(key, challenge.seasons) : "Total"),
			players.length > 1 && h("td", { class: "limit" }, key ? MAX[key] : 100),
			points.map((n, i) => best(unique && n === high, fixed(n), key && track(players[i], key), key && location.hash !== "#/scoring" && h("small", {class:"reason"}, reasons[i][key]))),
			players.length === 1 && h("td", { class: "limit" }, key ? MAX[key] : 100),
			two && h("td", { class: "gap" }, signed(points[0] - points[1])));
	};
	return h("tbody", { class: "points" }, keys.map(row), row(null));
};

export const scoreSheet = (c, p, title, average = parFor(c)) =>
	h("section", { class: "sheet" }, h("h2", null, title && !p.run ? "Example · " + seasonName(c.firstSeason) + " " + c.team : title ?? "Points", !title && scoringLink()),
		stacks(c, [p], average),
		h("table", { class: "ledger" },
			h("thead", null, h("tr", null, ["Category", "Earned", "Out of"].map((label) => h("th", { scope: "col" }, label)))),
			pointRows([p], null, c)));
