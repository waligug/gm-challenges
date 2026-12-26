import { CAPS, DIFFICULTIES, RESTRICTIONS, lastSeason, packDef, specialRules } from "./challenge.js";
import { DEFAULT_RULES } from "./lib/league.js";
import { scored } from "./store.js";
import { seasonName, fixed, h, plural, teamVars } from "./dom.js";
import { difficultyTag, challengeHash, parFor, site, started, store } from "./site.js";
import { steps, invite, play, progressActions } from "./play.js";
import { byline, newsFrame, picture } from "./photos.js";
import { roster } from "./roster.js";
import { badge } from "./art.js";
import { leaderboard } from "./board.js";

const date = (ms) => new Date(ms).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
const nextStep = (c) => {
	const n = started(c)?.played;
	return h("p", { class: "next" }, n ? `${n} of ${c.seasons} complete · ` : "",
		`Use Tools > Export League after the ${lastSeason(c)} playoffs or if fired.`);
};

export const feature = (c, home) => {
	const done = store.unlocked(c.id), active = started(c) && !done;
	const others = !done && store.leaderboard(c).rows;
	const names = others && new Intl.ListFormat("en").format(others.map(p => p.name));
	const extras = c.custom ? specialRules(c.rules).filter(label=>!c.title.toLowerCase().includes(label)) : [];
	const team = seasonName(c.firstSeason) + " " + c.team;
	const actions = h("div", {class:"actions"},
		done && h("a",{class:"btn primary",href:"#/result/"+c.id+"/"+store.me.pid+"/report"},"Your result"),
		done ? play(c,"Play again","textbtn") : active ? progressActions(c) : play(c),
		!home && (c.custom && !done && !active ? invite(c,"btn primary","Copy invite link") : invite(c)),
		home && h("a",{href:"#/challenge/"+c.id},"Details"));
	const copy = h("div",{class:"copy"},
		home && (active || names) && h("div",{class:"eyebrow"},active ? "In progress" : names ? "Waiting for your score" : ""),
		h("h1",{tabindex:-1},home ? h("a",{href:"#/challenge/"+c.id},c.title) : c.title),
		h("div",{class:"teamline"},h("span",null,team),h("span",{class:"length"},plural(c.seasons,"season")),home && difficultyTag(c)),
		extras.length > 0 && h("div",{class:"extra-rules"},extras.join(" · ")),
		names && h("p",{class:"notice",role:"status"},names," finished · Scores are hidden until you finish"),
		(c.story || ((!active || names) && !done && c.tagline)) && h("p",{class:"story-text"},c.story || c.tagline),
		active && nextStep(c),actions);
	return h("div",{class:"feature",vars:teamVars(c.colors)},
		home ? [h("div",{class:"hero"},picture(c,"hero"),byline(c,true)),copy] :
			h("div",{class:"cover"},h("div",{class:"crest"},badge(c)),copy,newsFrame(c)),
		!home && !done && steps(c,false));
};

const practiceList = (c) => {
	const practice = store.practice(c.id);
	return practice.length > 0 && h("section", {class:"private-runs"}, h("h2", null, "Recaps"),
		h("ul", { class: "names" }, practice.map((p) => h("li", null, h("a", { href: `#/practice/${c.id}/${p.at}` }, date(p.at)), " ", fixed(scored(p, c).total)))));
};

const related = (c) => {
	const others = site.scenarios.filter((x) => x.id !== c.id).sort((a, b) =>
		Number(b.abbrev === c.abbrev) - Number(a.abbrev === c.abbrev) || Math.abs(a.firstSeason - c.firstSeason) - Math.abs(b.firstSeason - c.firstSeason));
	return h("section", { class: "related" }, h("h2", null, "More challenges"),
		others.slice(0, 3).map((x) => h("a", { href: "#/challenge/" + x.id }, badge(x), h("span", null, x.title, h("small", null, seasonName(x.firstSeason) + " " + x.team)))));
};

export const challengeView = async (c, { signal }) => {
	if (c.custom) {
		const hash = await challengeHash(c);
		if (!signal.aborted) history.replaceState(null, "", hash);
	}
	const rules = { ...DEFAULT_RULES, ...c.rules }, par = parFor(c);
	const limits = RESTRICTIONS.filter(([k]) => rules[k]);
	const row = (name, value) => h("tr", null, h("th", { scope: "row" }, name), h("td", null, value));
	const done = store.unlocked(c.id);
	return {
		title: c.title,
		body: h("div", { class: "challenge", vars:teamVars(c.colors) },
			h("div", { class: "story" },
				feature(c, false),
				!done && c.note && h("p", { class: "notice" }, c.note),
				done && leaderboard(c),
				practiceList(c),
				!done && h("section", { class: "lineup" }, h("h2", null, "Starting roster", !rules.challengeNoRatings && h("span",null,"Rating")), roster(c, signal, true))),
			h("aside", null,
				h("section", { class: "profile" }, h("h2", null, "Team profile"),
					h("table", null, h("tbody", null,
						row("Team rating", Math.round(c.shownOvr ?? c.startOvr)),
						par !== null && row(["Difficulty",h("small",null,"Set by how the computer does with this team")],difficultyTag(c)),
						par !== null && h("tr",null,h("td",{class:"benchmark",colspan:2},"Computer's average score: ",h("b",null,fixed(par)+" out of 100"),
							c.custom && packDef(c.def).r && h("small",null,rules.salaryCapType==="hard" ? "Based on a soft cap" : "Based on standard rules"))))),
					done && roster(c, signal)),
				h("section", null, h("h2", null, "Rules"),
					h("p", null, c.startLabel),
					h("table", null, h("tbody", null,
						c.custom && row("Game difficulty", DIFFICULTIES.find((d) => d[1] === rules.difficulty)[0]),
						row("Salary cap", CAPS.find((x) => x[1] === rules.salaryCapType)[0]))),
					c.deadline && h("p", null, "Due ", date(c.deadline)),
					limits.length > 0 && h("ul", null, limits.map(([, label, hint]) => h("li", null, h("strong", null, label), hint && " " + hint))),
					h("table", {class:"rules-list"},h("tbody",null,
						row("Identical", "Roster, draft class and player growth"),
						row("Random", "Games and injuries"),
						row("Not allowed", "God Mode, forced wins and team setting changes"))))),
			related(c)),
	};
};
