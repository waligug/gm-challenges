import { h, fixed } from "./dom.js";
import { customChallenges, parFor, site, store } from "./site.js";
import { invite } from "./play.js";
import { picture } from "./photos.js";

// Give first-time visitors a choice of teams before they have any results.
export const picks = (inviting = false) => {
	const games = [...customChallenges(), ...site.scenarios].filter(c => !store.unlocked(c.id));
	if (!games.length) return null;
	return h("section", { class: "picks" },
		h("h2", null, inviting ? "Invite a GM" : "Pick a challenge"),
		games.slice(0, 6).map(c => h("div", null,
			h("a", { href: "#/challenge/" + c.id }, picture(c, "card", true), c.title),
			h("small",null,c.year + " " + c.team),
			inviting ? invite(c) : parFor(c) !== null && h("small",null, "Computer’s average " + fixed(parFor(c))))));
};
