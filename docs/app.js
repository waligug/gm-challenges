import { LABELS, MAX } from "./lib/score.js";
import { decode } from "./codec.js";
import { LIMITS, unpackDef } from "./challenge.js";
import { h, plural } from "./dom.js";
import { backupCode, context, copyButton, find, loadData, readBackup, site, store, toast } from "./site.js";
import { challengeView } from "./view-challenge.js";
import { compareView, resultView } from "./view-result.js";
import { makeView } from "./view-make.js";
import { homeView, rail, resetFilters } from "./home.js";
import { standingsView } from "./standings.js";
import { picks } from "./picks.js";
import { enableUpload } from "./upload.js";

export const message = (title, text, action) => ({ title, body: h("div", { class: "narrow message" }, h("h1", { tabindex: "-1" }, title), h("p", { class: "lede" }, text), action, site.scenarios.length > 0 && picks()) });

// ---- links from friends
const importView = async (payload) => {
	const out = store.importBundle(await decode(payload), context());
	if (out.cids.length > 1) return { redirect: "#/standings" };
	const cid = out.cids[0], mine = store.mine(cid);
	const others = out.all.filter((r) => r.pid !== store.me.pid);
	if (mine && others.length === 1) return { redirect: `#/compare/${cid}/${mine.pid}/${others[0].pid}` };
	if (mine && !others.length) return { redirect: `#/result/${cid}/${mine.pid}` };
	if (!mine && others.length) site.flash = others.map((r) => r.name).join(", ") + " finished. Play your run to unlock the score.";
	return { redirect: `#/challenge/${cid}` };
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
		body: h("div", { class: "narrow" }, h("h1", { tabindex: "-1" }, "Your profile"),
			store.me.name && h("section", null, h("h2", null, "Name"), h("form", { class: "inline", onsubmit: (e) => {
				e.preventDefault();
				try {
					store.setName(name.value);
					header();
					toast("Name saved");
				} catch (err) {
					toast(err.message);
				}
			} }, h("label", { for: "name", class: "sr" }, "Your name"), name, h("button", { class: "btn" }, "Save"))),
			h("section", null, h("h2", null, "Backup and restore"),
				h("p", null, "Scores live in this browser. A backup includes your name, results, practice runs and custom challenges."),
				copyButton("Copy backup code", backupCode, "Backup code copied"),
				h("form", { class: "restore", onsubmit: async (e) => {
					e.preventDefault();
					error.textContent = "";
					try {
						const n = store.restore(await readBackup(code.value), context());
						code.value = "";
						await route();
						toast(`Restored ${plural(n.results, "result")} and ${plural(n.practice, "practice run")}`);
					} catch (err) {
						error.textContent = err.message;
					}
				} }, h("label", { for: "code" }, "Have a code from another device? Paste it here."), code, error, h("button", { class: "btn" }, "Restore"))), picks()),
	};
};

// ---- scoring
const scoringView = async () => {
	const cat = (k, ...body) => h("section", null, h("h2", null, LABELS[k], h("span", { class: "max" }, `${MAX[k]} points`)), body);
	const p = (...t) => h("p", null, t);
	return {
		title: "How scoring works",
		body: h("div", { class: "narrow scoring" }, h("h1", { tabindex: "-1" }, "How scoring works"),
			p("Five categories add up to 100 points. Values scale evenly between the limits below."),
			cat("record", p("Average your season scores. Each is worth zero at 20% wins or less and 30 points at 80% or more.")),
			cat("playoffs", p("Average these values across seasons. An average of 0.80 earns all 35 points."),
				h("table", null, h("tbody", null, [["Missed playoffs", "0"], ["First round", "0.10"], ["Second round", "0.25"], ["Conference finals", "0.40"], ["Finals", "0.55"], ["Champions", "1.00"]].map(([a,b]) => h("tr", null, h("th", { scope: "row" }, a), h("td", null, b)))))),
			cat("rating", p("Your final regular season rating earns up to 10 points, from 30 to 80. Improvement earns up to 5 more, from 10 below your starting rating to 30 above.")),
			cat("future", p("Young players and draft picks at export earn 5 points at league average and 10 at twice the average. Players count fully through age 22 and fade to zero at 29. First-round picks count more.")),
			cat("finances", p("Average yearly profit earns up to 5 points, from a $10M loss to an $80M profit at a $90M cap. The range scales with the cap. Final season revenue earns up to 5 more, from 75% to 145% of league average.")),
			h("section", null, h("h2", null, "Getting fired"), p("Only regular season and playoff points count. Unplayed seasons score zero. Finishers always rank higher.")),
			h("section", null, h("h2", null, "Par"), p("The computer's average score for that team and length on Normal with no extra rules. Injuries, player growth and draft lotteries vary.")),
			h("section", null, h("h2", null, "Official runs"), p("We compare starting players, team and settings, and check for God Mode and forced wins. Replays and file edits can slip through. Play on the honor system."))),
	};
};

// ---- router
export const header = () => {
	const link = document.getElementById("you-link");
	link.textContent = store.me.name || "You";
	link.title = "Profile and backup";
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
		else if (page === "result") view = await resultView(rest[0], "official", rest[1], ctx.flash, rest[2] === "report");
		else if (page === "practice") view = await resultView(rest[0], "practice", rest[1], ctx.flash);
		else if (page === "compare") view = await compareView(...rest);
		else if (page === "standings") view = standingsView();
		else if (page === "make") view = await makeView(ctx);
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
	for (const a of document.querySelectorAll("nav a")) {
		if (a.hash === "#/" + page) a.setAttribute("aria-current", "page");
		else a.removeAttribute("aria-current");
	}
	const inner = ["make", "you", "scoring"].includes(page);
	main.replaceChildren(inner ? h("div", { class: "inner" }, view.body, view.rail ?? rail(true)) : view.body);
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
	enableUpload();
	addEventListener("progresschange", () => {
		resetFilters();
		if (/^(#\/?|#\/challenge\/.*|#\/custom\/.*|#\/standings)?$/.test(location.hash)) route();
	});
	addEventListener("hashchange", route);
	route();
};
document.getElementById("skip").addEventListener("click", () => document.getElementById("main").focus());
// Prevent the browser opening dropped files.
for (const type of ["dragover", "drop"]) addEventListener(type, (e) => e.preventDefault());
start();
