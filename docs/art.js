import { h, s, teamVars } from "./dom.js";

// A two-digit season on a stitched, team-coloured uniform.
export const jersey = (c, large = false) => {
	const path = (d, attrs) => s("path", { d, ...attrs });
	const seams = "M20 6 Q26 46 4 53 M92 6 Q86 46 108 53 M37 1 Q56 39 75 1";
	const shirt = "M37 2 Q56 32 75 2 L94 8 Q89 43 107 52 L105 132 Q56 139 7 132 L5 52 Q23 43 18 8Z";
	return h("span", { class: large ? "poster" : "uniform", vars: teamVars(c.colors), "aria-hidden": "true" },
		s("svg", { viewBox: "0 -2 112 142" },
			path(shirt, { fill: "var(--team)", stroke: large ? "#fff" : "#24334b", "stroke-width": 4 }),
			path("M6 54L15 49L17 133L7 132ZM106 54L97 49L95 133L105 132Z", { fill: "var(--team2)" }),
			path(seams, { fill: "none", stroke: "var(--team2)", "stroke-width": 7 }),
			path(seams, { fill: "none", stroke: "var(--on-team)", "stroke-width": 2 }),
			large && path("M15 125Q55 131 97 125 M18 52L20 132 M94 52L92 132", { fill: "none", stroke: "var(--on-team)", "stroke-dasharray": "2 1", opacity: .65 }),
			large && path("M8 107L41 75L23 108L74 85L36 122ZM104 82L77 111L94 72Z", { fill: "#000", opacity: .12 }),
			s("text", { x: 56, y: large ? 54 : 91, "text-anchor": "middle", fill: "var(--on-team)", "font-size": large ? 23 : 34, textLength: large ? 62 : 73, lengthAdjust: "spacingAndGlyphs" }, c.abbrev),
			large && s("text", { x: 56, y: 109, "text-anchor": "middle", fill: "var(--on-team)", "font-size": 63, textLength: 66, lengthAdjust: "spacingAndGlyphs" }, String(c.year).slice(-2))));
};


export const logoURL = (team) => {
	if (typeof team.logo !== "string" || !/^https:\/\/a\.espncdn\.com\/i\/teamlogos\/nba\/500\/[a-z0-9_-]+\.png$/i.test(team.logo)) return null;
	return "https://a.espncdn.com/combiner/i?img=" + new URL(team.logo).pathname + "&w=120&h=120";
};

export const badge = (team) => {
	const url = logoURL(team);
	if (!url) return jersey(team);
	const img = h("img", { width:120, height:120, alt:"", referrerpolicy:"no-referrer",
		onerror: () => img.parentNode?.replaceWith(jersey(team)) });
	img.src = url;
	return h("span", { class:"uniform logo", "aria-hidden":"true" }, img);
};


export const emblem = team => h("span", { class:"club-emblem", vars:teamVars(team.colors) }, badge(team));
