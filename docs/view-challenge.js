import { CAPS, DIFFICULTIES, RESTRICTIONS, lastSeason, packDef } from "./challenge.js";
import { DEFAULT_RULES } from "./lib/league.js";
import { scored } from "./store.js";
import { fixed, h, ordinal, plural } from "./dom.js";
import { ROOT, GAME, challengeHash, challengeLink, copyButton, markStarted, parFor, runJob, saveBlob, slug, started, store, teamCount } from "./site.js";
import { jersey } from "./art.js";
import { leaderboard } from "./board.js";

const date = (ms) => new Date(ms).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
const game = { target: "_blank", rel: "noopener" };

export const play = (c, label = "Play", cls = "btn primary play") => {
	if (c.custom) return h("a", { class: cls, href: `#/challenge/${c.id}` }, "Setup");
	return h("a", {
		...game, class: cls, href: `${GAME}/new_league#url=${encodeURIComponent(new URL(c.file, ROOT).href)}`,
		"aria-label": label + " " + c.title, title: "Press Create league in Basketball GM",
		onclick: () => {
			markStarted(c);
			setTimeout(() => window.dispatchEvent(new Event("progresschange")), 0);
		},
	}, label);
};

const build = (c, signal) => {
	const status = h("p", { role: "status" });
	const button = h("button", {
		class: "btn primary",
		onclick: async () => {
			button.disabled = true;
			try {
				const blob = await runJob({ job: "build", url: new URL(c.file, ROOT).href, challenge: c, def: packDef(c.def) }, (t) => status.textContent = t, signal);
				saveBlob(blob, `${slug(c.title)}.json.gz`);
				markStarted(c);
				status.textContent = "Downloaded. Open the game to load your file.";
			} catch (e) {
				if (!signal.aborted) status.textContent = e.message;
			}
			button.disabled = false;
		},
	}, "Download league file");
	return [h("div", { class: "actions" }, button, h("a", { ...game, href: GAME + "/new_league" }, "Open Basketball GM")),
		status, h("p", null, "New League > Custom > Upload league file. Select the download and press Create league.")];
};

const nextStep = (c) => {
	const n = started(c)?.played;
	return h("p", { class: "next" }, n ? `${n} of ${c.seasons} complete. ` : "",
		`After the ${lastSeason(c)} playoffs, use Tools > Export League, then Upload here.`);
};

export const feature = (c, home, signal) => {
	const done = store.unlocked(c.id), progress = started(c), active = progress && !done;
	return h("div", { class: "feature" },
		jersey(c, true),
		h("div", { class: "eyebrow" }, done ? "Final score" : active ? "In progress" : home ? "Featured challenge" : c.custom ? "Custom challenge" : "Challenge"),
		h("h1", { tabindex: -1 }, home ? h("a", { href: `#/challenge/${c.id}` }, c.title) : c.title),
		h("div", { class: "teamline" }, `${c.year} ${c.team} · ${plural(c.seasons, "season")}`),
		!active && !done && c.tagline && h("p", null, c.tagline),
		active && !c.custom && !progress.played && h("p", null, "Press ", h("b", null, "Create league"), " in Basketball GM."),
		active && nextStep(c),
		done ? h("a", { class: "btn primary", href: `#/result/${c.id}/${store.me.pid}` }, "Your result")
			: c.custom && !home ? build(c, signal)
			: h("div", { class: "actions" }, active ? (home ? h("a", { class: "btn", href: `#/challenge/${c.id}` }, "Details") : play(c, "Restart", "textbtn")) : play(c),
				!active && !c.custom && h("small", null, "In the game, press ", h("b", null, "Create league"), ".")),
		!home && h("div", { class: "actions" }, copyButton("Copy challenge link", () => challengeLink(c), "Link copied", "textbtn"),
			done && !c.custom && play(c, "Play for practice", "textbtn")));
};

const practiceList = (c) => {
	const practice = store.practice(c.id);
	return practice.length > 0 && h("section", null, h("h2", null, "Private practice runs"),
		h("ul", { class: "names" }, practice.map((p) => h("li", null, h("a", { href: `#/practice/${c.id}/${p.at}` }, date(p.at)), " ", fixed(scored(p, c).total)))));
};

export const challengeView = async (c, { signal, flash }) => {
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
				flash && h("p", { class: "notice", role: "status" }, flash),
				done && leaderboard(c),
				c.story && h("section", null, h("h2", null, "The situation"), c.story.split(/\n+/).map((t) => h("p", null, t)), c.note && h("p", { class: "notice" }, c.note)),
				(!done || c.custom) && h("section", null, h("h2", null, done ? "Practice" : "Finish your run"),
					done && build(c, signal),
					(!started(c) || done) && nextStep(c),
					h("p", null, "Keep the default export settings. If fired, export before taking another job.")),
				!done && leaderboard(c), practiceList(c)),
			h("aside", null,
				h("section", null, h("h2", null, "Team profile"),
					h("table", null, h("tbody", null,
						row("Team rating", Math.round(c.startOvr)), row("League rank", ordinal(c.startRank) + " of " + teamCount(c)),
						par !== null && row("Computer score (par)", fixed(par)))),
					c.stars.length > 0 && h("table", null, h("thead", null, h("tr", null, ["Player", "Age", "Rating"].map((t) => h("th", { scope: "col" }, t)))),
						h("tbody", null, c.stars.map((p) => h("tr", null, h("th", { scope: "row" }, p.name), h("td", null, p.age), h("td", null, p.ovr)))))),
				h("section", null, h("h2", null, "Rules"),
					h("p", null, c.startLabel),
					h("table", null, h("tbody", null,
						row("Difficulty", DIFFICULTIES.find((d) => d[1] === rules.difficulty)[0]),
						row("Salary cap", CAPS.find((x) => x[1] === rules.salaryCapType)[0]))),
					c.deadline && h("p", null, "Due ", date(c.deadline)),
					limits.length > 0 && h("ul", null, limits.map(([, label, hint]) => h("li", null, h("strong", null, label), hint && " " + hint))),
					h("p", null, "Keep the team and settings. No God Mode or forced wins.")))),
	};
};
