import { h, fixed, teamVars } from "./dom.js";
import { customChallenges, parFor, site, started, store } from "./site.js";
import { play, progressActions } from "./play.js";
import { badge } from "./art.js";
import { picture } from "./photos.js";

// Give first-time visitors a choice of teams before they have any results.
export const picks = () => {
	const games = [...customChallenges(), ...site.scenarios].filter(c => !store.unlocked(c.id));
	if (!games.length) return null;
	return h("section", { class: "picks" },
		h("h2", null, "Pick a challenge"),
		games.slice(0, 6).map(c => h("div", null,
			h("a", { href: "#/challenge/" + c.id }, picture(c, "card", true), c.title),
			h("small",null,c.year + " " + c.team),
			parFor(c) !== null && h("small",null, "Computer’s average " + fixed(parFor(c))))));
};


export const example = standings => {
	const c = site.scenarios[0];
	if (!c) return null;
	const headers = standings ? ["GM","W-L","Played","Avg.","Titles"] : ["Year","Record","Playoffs","Rating"];
	const rows = standings ? [["Alex","2-1","3","73.8","2"],["Sam","1-2","3","62.1","1"]] :
		[[c.firstSeason,"42-40","First round",60],[c.firstSeason+1,"49-33","Second round",67],[c.firstSeason+2,"57-25","Finals",72]];
	return h("section",{class:"example",vars:teamVars(c.colors)},
		h("div",{class:"sample"},
			h("h2",null,standings?"Example standings":"Example season log"),
			h("table",null,h("thead",null,h("tr",null,headers.map(s=>h("th",{scope:"col"},s)))),
				h("tbody",null,rows.map(([first,...rest])=>h("tr",null,h("th",{scope:"row"},first),rest.map(value=>h("td",null,value)))))),
			h("p",null,standings?"Open a friend’s result link to compare scores after you both finish.":"Your challenges and results will appear here.")),
		h("div",{class:"example-play"},picture(c,"card"),h("div",null,badge(c),h("a",{href:"#/challenge/"+c.id},c.title),started(c) ? progressActions(c) : play(c))));
};
