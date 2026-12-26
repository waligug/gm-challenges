import { seasonName, h, fixed, teamVars } from "./dom.js";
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
			h("small",null,seasonName(c.firstSeason) + " " + c.team),
			parFor(c) !== null && h("small",null, "Computer’s average " + fixed(parFor(c))))));
};


export const example = standings => {
	const c = site.scenarios[0];
	if (!c) return null;
	return h("section",{class:"example",vars:teamVars(c.colors)},
		h("p",null,standings?"Open a friend’s result link to compare scores after you both finish.":"Your challenges and results will appear here."),
		h("div",{class:"example-play"},h("div",null,badge(c),h("a",{href:"#/challenge/"+c.id},c.title),started(c) ? progressActions(c) : play(c))));
};
