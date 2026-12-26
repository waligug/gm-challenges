import { CAPS, DIFFICULTIES, RESTRICTIONS, lastSeason, specialRules } from "./challenge.js";
import { DEFAULT_RULES } from "./lib/league.js";
import { scored } from "./store.js";
import { fixed, h, ordinal, plural } from "./dom.js";
import { averageLabel, challengeHash, parFor, site, started, store, teamCount } from "./site.js";
import { fallback, handoff, invite, play, progressActions } from "./play.js";
import { credit, photo, picture } from "./photos.js";
import { roster } from "./roster.js";
import { jersey } from "./art.js";
import { leaderboard } from "./board.js";

const date = (ms) => new Date(ms).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
const nextStep = (c) => {
	const n = started(c)?.played;
	return h("p", { class: "next" }, n ? `${n} of ${c.seasons} complete · ` : "",
		`Export after the ${lastSeason(c)} playoffs or if fired.`);
};

const steps = () => h("ol", { class: "steps" },
	["Play the seasons", "Tools > Export League", "Upload"].map((label) => h("li", null, label)));

export const feature = (c, home, signal) => {
	const done = store.unlocked(c.id), progress = started(c), active = progress && !done;
	const waiting = !done && store.leaderboard(c).rows;
	const names = waiting && new Intl.ListFormat("en").format(waiting.map((p) => p.name));
	const length = plural(c.seasons, "season");
	const extras = c.custom ? specialRules(c.rules).filter((label) => !c.title.toLowerCase().includes(label)) : [];
	const team = c.custom && c.title.includes(c.team) ? String(c.year) : c.year + " " + c.team;
	return h("div", { class: "feature" },
		h("div", { class: home ? "hero" : photo(c) ? "news-lead" : "band" }, picture(c, home ? "hero" : "header"), !home && credit(c)),
		h("div", { class: "copy" },
			(active || home) && h("div", { class: "eyebrow" }, active ? "In progress" : names ? "Waiting for your score" : "Featured challenge"),
			h("h1", { tabindex: -1 }, home ? h("a", { href: `#/challenge/${c.id}` }, c.title) : c.title),
			h("div", { class: "teamline" }, h("span", { class: "team-name" }, team), h("span", { class: "season-meta" }, !c.title.includes(length) && length + " · ", "Starts ", ordinal(c.startRank)), extras.length > 0 && h("span", { class: "extra-rules" }, extras.join(" · "))),
			names ? h("p", { class: "notice", role: "status" }, names, " finished", home ? "" : " · Scores are hidden until you finish")
				: !active && !done && c.tagline && h("p", null, c.tagline)),
		active && nextStep(c),
		h("div", { class: "actions" },
			done && h("a", { class: "btn primary", href: `#/result/${c.id}/${store.me.pid}` }, "Your result"),
			done ? play(c, "Play for practice", "textbtn") : active ? progressActions(c) : play(c),
			!home && (c.custom && !done && !active ? invite(c, "btn primary", "Copy invite link") : invite(c)),
			home && !active && h("a", { href: `#/challenge/${c.id}` }, "Details")),
		!done && !active && h("small", { class: "handoff" }, handoff()),
		!home && steps(),
		!home && c.custom && fallback(c, signal));
};

const practiceList = (c) => {
	const practice = store.practice(c.id);
	return practice.length > 0 && h("section", null, h("h2", null, "Private practice runs"),
		h("ul", { class: "names" }, practice.map((p) => h("li", null, h("a", { href: `#/practice/${c.id}/${p.at}` }, date(p.at)), " ", fixed(scored(p, c).total)))));
};

const related = (c) => {
	const others = site.scenarios.filter((x) => x.id !== c.id).sort((a, b) =>
		Number(b.abbrev === c.abbrev) - Number(a.abbrev === c.abbrev) || Math.abs(a.year - c.year) - Math.abs(b.year - c.year));
	return h("section", { class: "related" }, h("h2", null, "More challenges"),
		others.slice(0, 3).map((x) => h("a", { href: "#/challenge/" + x.id }, jersey(x), h("span", null, x.title, h("small", null, x.year + " " + x.team)))));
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
		body: h("div", { class: "challenge" },
			h("div", { class: "story" },
				feature(c, false, signal),
				c.note && h("p", { class: "notice" }, c.note),
				done && leaderboard(c),
				c.story && h("section", null, h("h2", null, "Story"), c.story.split(/\n+/).map((t) => h("p", null, t))),
				practiceList(c),
				!done && h("section", { class: "lineup" }, h("h2", null, "Starting roster"), roster(c, signal))),
			h("aside", null,
				h("section", { class: "profile" }, h("h2", null, "Team profile"),
					h("div", { class: "club" }, jersey(c), h("strong", null, c.year + " " + c.team)),
					h("table", null, h("tbody", null,
						row("Team rating", Math.round(c.shownOvr ?? c.startOvr)), row("League rank", ordinal(c.startRank) + " of " + teamCount(c)),
						par !== null && row(averageLabel(c), fixed(par)))),
					done && roster(c, signal)),
				h("section", null, h("h2", null, "Rules"),
					h("p", null, c.startLabel),
					h("table", null, h("tbody", null,
						row("Difficulty", DIFFICULTIES.find((d) => d[1] === rules.difficulty)[0]),
						row("Salary cap", CAPS.find((x) => x[1] === rules.salaryCapType)[0]))),
					c.deadline && h("p", null, "Due ", date(c.deadline)),
					limits.length > 0 && h("ul", null, limits.map(([, label, hint]) => h("li", null, h("strong", null, label), hint && " " + hint))),
					h("p", null, "No God Mode, forced wins or changes to the team settings."))),
			!done && related(c)),
	};
};
