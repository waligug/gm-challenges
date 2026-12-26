import { site, store, customChallenges } from "./site.js";
import { scoreSheet } from "./sheet.js";
import { h } from "./dom.js";
import { trophy } from "./scenes.js";

const table = (head, rows, cls) => h("table", { class: cls },
	h("thead", null, h("tr", null, head.map((label) => h("th", { scope: "col" }, label)))),
	h("tbody", null, rows.map(([name, ...cells]) => h("tr", null, h("th", { scope: "row" }, name), cells.map((cell) => h("td", null, cell))))));

const example = () => {
	const state = store.read();
	const saved = [...site.scenarios, ...customChallenges()].flatMap((c) => {
		const mine = store.leaderboard(c, state).rows.find((r) => r.isMe);
		return mine ? [{ c, mine }] : [];
	}).sort((a,b) => b.mine.at - a.mine.at)[0];
	if (saved) return scoreSheet(saved.c, saved.mine, "Your score · " + saved.c.title);
	const c = site.scenarios[0];
	const categories = { record: 20, playoffs: 17.5, rating: 10, future: 5, finances: 6 };
	const sample = { total: Object.values(categories).reduce((a,b) => a+b,0),
		categories: Object.fromEntries(Object.entries(categories).map(([k, points]) => [k, { points }])) };
	return scoreSheet(c, sample, "Example · " + c.year + " " + c.team);
};

export const scoringView = () => ({
	title: "Scoring",
	body: h("div", { class: "scoring" },
		h("h1", { tabindex: -1 }, "Scoring"),
		example(),
		h("details", {class:"details"}, h("summary", null, "Point ranges"),
			table(["Measure", "Zero", "Full credit", "Points"], [
				["Win percentage", "20%", "80%", 30],
				["Average playoff value", "0", "0.70", 35],
				["Final team rating", "30", "80", 10],
				["Rating change", "−10", "+30", 5],
				["Future value vs league average", "0%", "200%", 10],
				["Profit as % of cap", "−11.1%", "88.9%", 5],
				["Final revenue vs league average", "75%", "145%", 5],
			], "ranges"),
			h("p", { class: "hint" }, "Points scale evenly between the limits.")),
		h("details", { class: "details" }, h("summary", null, "Scoring rules"),
			h("ul", null, [
				"The regular season score averages each season’s points.",
				"First-round picks count more, and player value declines from age 23 to zero at 29.",
				"Fired GMs rank below finishers and earn only regular season and playoff points.",
				"Official scores require the original team, starting players and settings without God Mode or forced wins.",
				"The computer's average uses the same team and number of seasons on Normal with standard rules.",
			].map((line) => h("li", null, line))))),
	rail: h("aside", null,
		h("section", null, h("h2", null, "Playoff values"), trophy(),
			table(["Finish", "Value"], [["Missed playoffs","0"],["First round","0.05"],["Second round","0.17"],["Conference finals","0.28"],["Finals","0.40"],["Champions","1.00"]])),
		h("section", null, h("h2", null, "Grades"),
			table(["Grade", "Minimum"], [["A+",90],["A",80],["A-",70],["B+",60],["B",50],["C+",40],["C",30],["D",18],["F",0]]))),
});
