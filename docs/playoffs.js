import { MAX, playoffLabel, scoreRun } from "./lib/score.js";
import { h, plural, s } from "./dom.js";

export const cup = () => s("svg", { class: "cup", viewBox: "0 0 24 28", width: 18, height: 21, "aria-hidden": true },
	s("path", { d: "M6 4H1Q1 13 9 13M18 4H23Q23 13 15 13", fill: "none", stroke: "#935100", "stroke-width": 2 }),
	s("path", { d: "M5 2H19Q19 14 13 16V21L18 23V26H6V23L11 21V16Q5 14 5 2Z", fill: "#ffc644", stroke: "#734400", "stroke-width": 1.5 }),
	s("path", { d: "M8 4Q8 11 11 13", fill: "none", stroke: "white", "stroke-width": 2 }));

export const finish = (season, compact = false) => {
	const label = playoffLabel(season);
	const short = {"Missed playoffs":"Missed","Champions":"Title","Lost in Finals":"Finals","Conference finals":"Conf. finals"};
	const won = season.playoffRoundsWon;
	return h("span", { class: "finish-line" },
		h("span", { class: "rounds", "aria-hidden": true },
			Array.from({ length: season.numPlayoffRounds }, (_, i) => h("i", { class: i < won ? "won" : i === won ? "lost" : "" }))),
		h("span", {title:label}, label === "Champions" && cup(), compact ? short[label] ?? label.replace("Lost in round ","Rd. ") : label));
};

export const finishes = rows => {
	const count = rows.reduce((n,s)=>n+Math.max(0,s.playoffRoundsWon),0);
	const titles = rows.filter(s=>s.playoffRoundsWon >= s.numPlayoffRounds).length;
	if (!rows.length) return "No seasons played";
	if (!count && rows.every(s=>s.playoffRoundsWon < 0)) return "Missed playoffs";
	return plural(count,"round") + " won" + (titles ? ", " + plural(titles,"title") : "");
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
