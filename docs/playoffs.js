import { MAX, playoffLabel, scoreRun } from "./lib/score.js";
import { h, plural, s } from "./dom.js";

export const cup = () => s("svg", { class: "cup", viewBox: "0 0 24 28", width: 18, height: 21, "aria-hidden": true },
	s("path", { d: "M6 4H1Q1 13 9 13M18 4H23Q23 13 15 13", fill: "none", stroke: "#935100", "stroke-width": 2 }),
	s("path", { d: "M5 2H19Q19 14 13 16V21L18 23V26H6V23L11 21V16Q5 14 5 2Z", fill: "#ffc644", stroke: "#734400", "stroke-width": 1.5 }),
	s("path", { d: "M8 4Q8 11 11 13", fill: "none", stroke: "white", "stroke-width": 2 }));

export const finish = (season) => {
	const label = playoffLabel(season);
	const won = season.playoffRoundsWon;
	return h("span", { class: "finish-line" },
		h("span", { class: "rounds", "aria-hidden": true },
			Array.from({ length: season.numPlayoffRounds }, (_, i) => h("i", { class: i < won ? "won" : i === won ? "lost" : "" }))),
		h("span", null, label === "Champions" && cup(), label));
};

export const finishes = (rows) => {
	const counts = new Map();
	for (const row of [...rows].sort((a,b) => b.playoffRoundsWon - a.playoffRoundsWon)) {
		const label = playoffLabel(row);
		counts.set(label, (counts.get(label) ?? 0) + 1);
	}
	return [...counts].map(([label, n]) => {
		if (label === "Champions") return plural(n, "title");
		if (label === "Lost in Finals") return plural(n, "Finals loss", "Finals losses");
		if (label === "Conference finals") return plural(n, "conference finals loss", "conference finals losses");
		if (label === "Missed playoffs") return (counts.size > 1 ? "missed playoffs " : "Missed playoffs ") + (n === 1 ? "once" : n === 2 ? "twice" : plural(n,"time"));
		if (label === "Lost in round 1") return plural(n, "first-round exit");
		return plural(n, label === "Lost in round 2" ? "second-round exit" : label.replace("Lost in ", "") + " exit");
	}).join(", ") || "No seasons played";
};

// A single finish with the other seasons left scoreless uses the game's actual cap and rounding.
export const playoffPoints = (playoffRoundsWon, seasons) =>
	scoreRun({ fired:true, seasons:[{won:0, lost:0, playoffRoundsWon, numPlayoffRounds:4}] }, {seasons}).categories.playoffs.points;

export const playoffGuide = (initial) => {
	const table = h("tbody");
	const select = h("select", { id:"guide-seasons", onchange: () => update() },
		Array.from({ length:10 }, (_,i) => h("option", {value:i+1}, plural(i+1, "season"))));
	select.value = String(initial);
	const update = () => table.replaceChildren(...[4,3,2,1,0,-1].map(won =>
		h("tr", null, h("th", {scope:"row"}, finish({playoffRoundsWon:won, numPlayoffRounds:4})),
			h("td", null, playoffPoints(won,Number(select.value))))));
	update();
	return h("section", {class:"guide"}, h("h2", null, "Playoff points per season"),
		h("label", {for:select.id}, "Challenge", select),
		h("table", null, h("thead", null, h("tr", null, h("th", null, "Finish"), h("th", null, "Points"))), table),
		h("p", null, "Up to " + MAX.playoffs + " points across all seasons."));
};
