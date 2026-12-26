import { h } from "./dom.js";
import { customChallenges, site, store } from "./site.js";
import { invite } from "./play.js";
import { picture } from "./photos.js";

// Keep active games and private runs reachable from the profile.
export const picks = (inviting = false, recentOnly = false) => {
	const state = store.read();
	const recent = [...customChallenges(), ...site.scenarios].map((c) => {
		const practice = state.practice[c.id]?.[0];
		const at = state.started[c.id]?.at ?? practice?.at;
		return { c, at, practice };
	}).filter((x) => x.at || x.c.custom).sort((a,b) => (b.at ?? 0) - (a.at ?? 0));
	if (recentOnly && !recent.length) return null;
	const games = (recent.length ? recent : site.scenarios.map((c) => ({ c }))).filter(({ c }) => !store.unlocked(c.id));
	if (!games.length) return null;
	return h("section", { class: "picks", vars: { count: Math.min(3, games.length) } },
		h("h2", null, inviting ? "Invite a GM" : recent.length ? "Your games" : "Pick a challenge"),
		games.slice(0, 3).map(({ c, practice }) => h("div", null,
			h("a", { href: "#/challenge/" + c.id }, picture(c, games.length === 1 ? "header" : "card", true), c.title),
			inviting ? invite(c) : state.started[c.id] ? "In progress" : practice
				? h("a", { href: "#/practice/" + c.id + "/" + practice.at }, "Practice report") : c.year + " " + c.team)));
};
