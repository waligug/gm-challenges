import { creditsView } from "./photos.js";
import { playoffGuide } from "./playoffs.js";
import { scoringView } from "./scoring.js";
import { decode } from "./codec.js";
import { LIMITS, unpackDef } from "./challenge.js";
import { h, plural } from "./dom.js";
import { backupCode, context, copyButton, find, loadData, readBackup, site, store, toast } from "./site.js";
import { challengeView } from "./view-challenge.js";
import { compareView, resultView } from "./view-result.js";
import { makeView } from "./view-make.js";
import { homeView, resetFilters } from "./home.js";
import { standingsView } from "./standings.js";
import { myGames, gameList, profileSummary, seasonLog } from "./history.js";
import { picks, example } from "./picks.js";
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

	return { redirect: `#/challenge/${cid}` };
};
const customView = async (payload, ctx) => {
	const def = unpackDef(await decode(payload), site.bases);
	return challengeView(find(store.saveCustom(def)), ctx);
};

// ---- you
const youView = async () => {
	const games = myGames(), log = seasonLog(games);
	const name = h("input", { id: "name", maxlength: LIMITS.name, value: store.me.name, autocomplete: "nickname", required: true });
	const code = h("textarea", { id: "code", rows: 3, spellcheck: "false", autocomplete: "off" });
	const error = h("p", { class: "status error", role: "alert" });
	return {
		title: "You",
		rail:games.length > 0 && h("aside",null,profileSummary(games)),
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
			h("details", {class:"details backup"}, h("summary", null, "Backup and restore"),
				h("p", null, "Back up your name, scores and custom challenges from this browser."),
				copyButton("Copy backup code", backupCode, "Backup code copied"),
				h("form", { class: "restore", onsubmit: async (e) => {
					e.preventDefault();
					error.textContent = "";
					try {
						const n = store.restore(await readBackup(code.value), context());
						code.value = "";
						await route();
						toast(`Restored ${plural(n.results, "result")} and ${plural(n.practice, "recap")}`);
					} catch (err) {
						error.textContent = err.message;
					}
				} }, h("label", { for: "code" }, "Backup code"), code, error, h("button", { class: "btn" }, "Restore"))), games.length ? gameList(games) : example(false), log),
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
	let view, focus;
	try {
		if (page === "") view = await homeView(ctx);
		else if (page === "challenge") {
			const c = find(rest[0]);
			view = c ? await challengeView(c, ctx) : message("Challenge not found", "Open the full invite link.", h("a", { class: "btn", href: "#/" }, "All challenges"));
		} else if (page === "custom") view = await customView(rest[0], ctx);
		else if (page === "r") view = await importView(rest[0]);
		else if (page === "result") view = await resultView(rest[0], "official", rest[1], ctx.flash, rest[2] === "report");
		else if (page === "practice") view = await resultView(rest[0], "practice", rest[1], ctx.flash);
		else if (page === "compare") view = await compareView(...rest);
		else if (page === "credits") view = creditsView(rest[0]);
		else if (page === "standings") view = standingsView();
		else if (page === "make") view = await makeView({...ctx, teamCode:rest[0]});
		else if (page === "scoring") {
			view = scoringView();
			const state = store.read();
			const latest = Object.values(state.results).map(rows => rows[state.me.pid]).filter(Boolean).sort((a,b) => b.at - a.at)[0];
			const [ranges, rules] = view.body.querySelectorAll("details");
			ranges.open = rules.open = true;
			view.body.querySelector(".sheet").replaceWith(rules);
			const seasons = rest[0] === "playoffs" && /^([1-9]|10)$/.test(rest[1]) ? Number(rest[1]) : find(latest?.cid)?.seasons;
			const guide = playoffGuide(seasons ?? 5);
			view.rail.replaceChildren(guide);
			// The per-finish guide replaces the average playoff value row.
			const rows = [...ranges.querySelectorAll("tbody tr")];
			rows[1].remove();
			const targets = new Map([
				["record",[rows[0]]], ["playoffs",[guide]], ["rating",rows.slice(2,4)],
				["future",[rows[4]]], ["finances",rows.slice(5)]
			]);
			const selected = targets.get(rest[0]);
			if (selected) {
				for (const el of selected) el.classList.add("selected-range");
				focus = selected[0];
				focus.tabIndex = -1;
			}
		}
		else if (page === "you") view = await youView();
		else view = message("Page not found", "Check the link.", h("a", { class: "btn", href: "#/" }, "All challenges"));
	} catch (e) {
		view = message("Invalid link", e.message, h("a", { class: "btn", href: "#/" }, "All challenges"));
	}
	if (signal.aborted) return;
	if (view.redirect) {
		history.replaceState(null, "", view.redirect);
		return route();
	}
	header();
	for (const a of document.querySelectorAll("nav a")) {
		if (a.hash === "#/" + (["challenge","practice","result","compare","custom"].includes(page) ? "" : page)) a.setAttribute("aria-current", "page");
		else a.removeAttribute("aria-current");
	}
	const side = view.rail;
	main.replaceChildren(side ? h("div", { class: "inner" }, view.body, side) : view.body);
	document.title = view.title ? `${view.title} | GM Challenges` : "GM Challenges";
	if (focus) {
		focus.focus({preventScroll:true});
		focus.scrollIntoView({block:"center"});
	} else if (!first) {
		scrollTo(0, 0);
		main.querySelector("h1")?.focus({ preventScroll: true });
	}
	first = false;
};

const start = async () => {
	try {
		await loadData();
	} catch {
		document.getElementById("main").replaceChildren(message("Challenges unavailable", "Check your connection.", h("button", { type: "button", class: "btn primary", onclick: () => location.reload() }, "Try again")).body);
		return;
	}
	enableUpload();
	addEventListener("progresschange", () => {
		resetFilters();
		if (/^(#\/?|#\/challenge\/.*|#\/custom\/.*|#\/standings|#\/you)?$/.test(location.hash)) route();
	});
	addEventListener("hashchange", route);
	route();
};
document.getElementById("skip").addEventListener("click", () => document.getElementById("main").focus());
// Prevent the browser opening dropped files.
for (const type of ["dragover", "drop"]) addEventListener(type, (e) => e.preventDefault());
start();
