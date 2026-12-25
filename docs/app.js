import { LABELS, MAX } from "./lib/score.js";
import { decode } from "./codec.js";
import { LIMITS, unpackDef } from "./challenge.js";
import { scored } from "./store.js";
import { fixed, h, ordinal, plural, teamVars } from "./dom.js";
import { backupCode, context, copyButton, customChallenges, find, loadData, readBackup, site, store, teamCount, toast } from "./site.js";
import { challengeView } from "./view-challenge.js";
import { compareView, resultView } from "./view-result.js";
import { makeView } from "./view-make.js";

export const message = (title, text, action) => ({ title, body: h("div", { class: "narrow message" }, h("h1", { tabindex: "-1" }, title), h("p", { class: "lede" }, text), action) });

// ---- home
const filter = { era: "all", q: "" };
const ERAS = [["all", "All"], ["recent", "Recent trades"], ["classic", "Classics"], ["random", "Random players"]];
const plain = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const card = (c) => {
	const mine = store.mine(c.id), best = Math.max(...store.practice(c.id).map((r) => scored(r, c).total));
	const friends = store.leaderboard(c).rows.filter((r) => r.pid !== store.me.pid).length;
	const m = mine && scored(mine, c);
	return h("li", null, h("a", { class: "card", href: `#/challenge/${c.id}`, vars: teamVars(c.colors) },
		h("span", { class: "bug" }, c.abbrev),
		h("span", { class: "card-body" }, h("h2", null, c.title), h("span", { class: "card-team" }, `${c.team}, ${c.year}`), c.tagline && h("span", { class: "card-tag" }, c.tagline),
			h("span", { class: "card-foot" }, h("span", null, `Starts ${ordinal(c.startRank)} of ${teamCount(c)}`), friends > 0 && h("span", null, `${plural(friends, "friend")} finished`))),
		m ? h("span", { class: "card-score" }, h("strong", null, fixed(m.total)), h("small", null, m.fired ? "Fired" : m.grade))
			: best > -Infinity && h("span", { class: "card-score practice" }, h("strong", null, fixed(best)), h("small", null, "Practice"))));
};

const homeView = async () => {
	const customs = customChallenges(), all = [...customs, ...site.scenarios];
	const eras = customs.length ? [...ERAS, ["custom", "Custom"]] : ERAS;
	if (!eras.some((e) => e[0] === filter.era)) filter.era = "all";
	const list = h("ul", { class: "cards" }), count = h("p", { class: "sr", role: "status" });
	const none = h("p", { class: "muted" }, "Nothing matches that search.");
	const draw = () => {
		const words = plain(filter.q).split(/\s+/).filter(Boolean);
		const shown = all.filter((c) => (filter.era === "all" || c.era === filter.era) && words.every((w) => plain([c.title, c.team, c.abbrev, c.year, c.tagline, ...(c.stars ?? []).map((p) => p.name)].join(" ")).includes(w)));
		list.replaceChildren(...shown.map(card));
		none.hidden = shown.length > 0;
		count.textContent = plural(shown.length, "challenge");
		for (const b of buttons) b.setAttribute("aria-pressed", String(b.dataset.era === filter.era));
	};
	const buttons = eras.map(([id, label]) => h("button", { type: "button", class: "chip", "data-era": id, onclick: () => {
		filter.era = id;
		draw();
	} }, label));
	draw();
	return {
		title: "",
		body: h("div", { class: "home" }, h("header", { class: "homehead" },
			h("h1", { tabindex: "-1" }, "Pick a challenge"),
			h("p", { class: "lede" }, "Rebuild the same team as your friends in Basketball GM, then upload your league for a score out of 100."),
			h("a", { class: "btn primary", href: "#/make" }, "Make your own")),
		h("div", { class: "filters" }, h("div", { class: "chips", role: "group", "aria-label": "Filter challenges" }, buttons),
			h("input", { type: "search", "aria-label": "Search challenges", placeholder: "Team, player or year", value: filter.q, oninput: (e) => {
				filter.q = e.target.value;
				draw();
			} })), count, list, none),
	};
};

// ---- links from friends
const importView = async (payload) => {
	const out = store.importBundle(await decode(payload), context());
	const cid = out.cids[0], c = find(cid), one = out.all.length === 1 ? out.all[0] : null;
	if (one && store.canView(cid, one.pid) && store.result(cid, one.pid)) return { redirect: `#/result/${cid}/${one.pid}` };
	const names = out.added.map((r) => r.name);
	const who = names.length === 1 ? `${names[0]} has` : names.length ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)} have` : null;
	site.flash = who ? `${who} finished this challenge.${store.unlocked(cid) ? "" : " Play it yourself to see the score."}` : "You already had everything in that link.";
	return { redirect: `#/challenge/${c.id}` };
};
const customView = async (payload, ctx) => {
	const def = unpackDef(await decode(payload), site.bases);
	return challengeView(find(store.saveCustom(def)), ctx);
};

// ---- you
const youView = async () => {
	const name = h("input", { id: "name", maxlength: LIMITS.name, value: store.me.name, autocomplete: "nickname", required: true });
	const code = h("textarea", { id: "code", rows: 3, spellcheck: "false", autocomplete: "off" });
	const error = h("p", { class: "status error", role: "alert" });
	return {
		title: "You",
		body: h("div", { class: "narrow" }, h("h1", { tabindex: "-1" }, "You"),
			h("section", null, h("h2", null, "Name"), h("form", { class: "inline", onsubmit: (e) => {
				e.preventDefault();
				try {
					store.setName(name.value);
					header();
					toast("Name saved");
				} catch (err) {
					toast(err.message);
				}
			} }, h("label", { for: "name", class: "sr" }, "Your name"), name, h("button", { class: "btn" }, "Save"))),
			h("section", null, h("h2", null, "Move to another device"),
				h("p", null, "Your results are saved only in this browser. A backup code carries your name, results, practice runs and custom challenges."),
				copyButton("Copy backup code", backupCode, "Backup code copied"),
				h("form", { class: "restore", onsubmit: async (e) => {
					e.preventDefault();
					error.textContent = "";
					try {
						const n = store.restore(await readBackup(code.value), context());
						code.value = "";
						name.value = store.me.name;
						header();
						toast(`Restored ${plural(n.results, "result")} and ${plural(n.practice, "practice run")}`);
					} catch (err) {
						error.textContent = err.message;
					}
				} }, h("label", { for: "code" }, "Have a code from another device? Paste it here."), code, error, h("button", { class: "btn" }, "Restore")))),
	};
};

// ---- scoring
const scoringView = async () => {
	const cat = (k, ...body) => h("section", null, h("h2", null, LABELS[k], h("span", { class: "max" }, `${MAX[k]} points`)), body);
	const p = (...t) => h("p", null, t);
	return {
		title: "How scoring works",
		body: h("div", { class: "narrow scoring" }, h("h1", { tabindex: "-1" }, "How scoring works"),
			p("Every run gets a score from 0 to 100, added up from five parts. Winning is worth the most."),
			cat("record", p("Each season is scored on win percentage. Winning 20% of your games or fewer earns nothing, 80% or more earns full marks, and it's a straight line in between. That's about 16 and 66 wins in an 82-game season. Your seasons are averaged.")),
			cat("playoffs", p("Each season's playoff run has a value, and the values are averaged. With four rounds:"),
				h("table", { class: "values" }, h("tbody", null, [["Missed the playoffs", "0"], ["Lost in round 1", "0.10"], ["Lost in round 2", "0.25"], ["Lost in the conference finals", "0.40"], ["Lost in the Finals", "0.55"], ["Won the title", "1.00"]].map(([a, b]) => h("tr", null, h("th", { scope: "row" }, a), h("td", null, b))))),
				p("An average of 0.80 or better gets all 35 points, so you don't need a title every year.")),
			cat("rating", p("Uses the game's team rating at the end of your last regular season. Up to 10 points for how good the team is: nothing at a rating of 30 or below, full marks at 80. Up to 5 more for improvement: nothing if you're 10 or more below where you started, full marks at 30 above.")),
			cat("future", p("Compares your young players and draft picks with the rest of the league when you export. League average is 5 points and twice the average is 10. Players count fully up to age 22 and fade to nothing at 29. A first-round pick counts far more than a second.")),
			cat("finances", p("Up to 5 points for average yearly profit: nothing if you lose $10M a year, full marks for making $80M. Those amounts are for a $90M salary cap and scale with the cap in your league. Up to 5 more for revenue in your last season: nothing at 75% of the league average, full marks at 145%.")),
			h("section", null, h("h2", null, "Getting fired"), p("You keep what you earned for the regular season and playoffs, but every season you didn't play counts as zero. Team rating, future and finances all score zero. On the leaderboard, anyone fired ranks below everyone who finished.")),
			h("section", null, h("h2", null, "Par"), p("Par is the average score when the computer runs that team for the same number of seasons, with normal difficulty and no extra rules. Beat it and you did better than the game's own GM. Some teams don't have a par yet.")),
			h("section", null, h("h2", null, "Luck"), p("Everyone starts from the same league, but injuries, player growth and the draft lottery play out differently each time. Two people making the same moves won't get the same score.")),
			h("section", null, h("h2", null, "Checks"), p("When you upload, the site checks that the league came from this challenge, that you ran the right team, that the rules and difficulty weren't loosened, and that God Mode and forced wins weren't used."),
				p("It can't tell if someone replayed a season from a backup or edited a file or link. Friends' results live in each person's browser, and official runs are on the honor system."))),
	};
};

// ---- router
export const header = () => {
	document.getElementById("you-link").textContent = store.me.name || "You";
};
let current = null, first = true;
const route = async () => {
	current?.abort();
	const { signal } = (current = new AbortController());
	const [, page = "", ...rest] = location.hash.split("/"), main = document.getElementById("main");
	const ctx = { signal, flash: null };
	if (["challenge", "result", "practice"].includes(page)) [ctx.flash, site.flash] = [site.flash, null];
	let view;
	try {
		if (page === "") view = await homeView();
		else if (page === "challenge") {
			const c = find(rest[0]);
			view = c ? await challengeView(c, ctx) : message("Challenge not found", "If a friend made it, ask them for the full link.", h("a", { class: "btn", href: "#/" }, "All challenges"));
		} else if (page === "custom") view = await customView(rest[0], ctx);
		else if (page === "r") view = await importView(rest[0]);
		else if (page === "result") view = await resultView(rest[0], "official", rest[1], ctx.flash);
		else if (page === "practice") view = await resultView(rest[0], "practice", rest[1], ctx.flash);
		else if (page === "compare") view = await compareView(...rest);
		else if (page === "make") view = await makeView();
		else if (page === "scoring") view = await scoringView();
		else if (page === "you") view = await youView();
		else view = message("Page not found", "That address doesn't go anywhere.", h("a", { class: "btn", href: "#/" }, "All challenges"));
	} catch (e) {
		view = message("That didn't open", e.message, h("a", { class: "btn", href: "#/" }, "All challenges"));
	}
	if (signal.aborted) return;
	if (view.redirect) {
		history.replaceState(null, "", view.redirect);
		return route();
	}
	header();
	main.replaceChildren(view.body);
	document.title = view.title ? `${view.title} | GM Challenges` : "GM Challenges";
	if (!first) {
		scrollTo(0, 0);
		main.querySelector("h1")?.focus({ preventScroll: true });
	}
	first = false;
};

const start = async () => {
	try {
		await loadData();
	} catch {
		document.getElementById("main").replaceChildren(message("The challenges didn't load", "Check your connection and try again.", h("button", { type: "button", class: "btn primary", onclick: () => location.reload() }, "Try again")).body);
		return;
	}
	addEventListener("hashchange", route);
	route();
};
document.getElementById("skip").addEventListener("click", () => document.getElementById("main").focus());
// A file dropped just outside the box shouldn't navigate away from the page
for (const type of ["dragover", "drop"]) addEventListener(type, (e) => e.preventDefault());
start();
