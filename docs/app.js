import { creditsView } from "./photos.js";
import { scoringView } from "./scoring.js";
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

	return { redirect: `#/challenge/${cid}` };
};
const customView = async (payload, ctx) => {
	const def = unpackDef(await decode(payload), site.bases);
	return challengeView(find(store.saveCustom(def)), ctx);
};

// ---- you
const profileRail = () => {
	const state = store.read();
	const counts = [
		["Official scores", Object.values(state.results).filter((runs) => runs[state.me.pid]).length],
		["Practice runs", Object.values(state.practice).flat().length],
		["Custom challenges", Object.keys(state.customs).length],
	];
	return h("aside", null, h("section", null, h("h2", null, "In this browser"),
		h("table", null, h("tbody", null, counts.map(([label, n]) => h("tr", null, h("th", { scope: "row" }, label), h("td", null, n)))))), rail());
};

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
				h("p", null, "Back up your name, scores and custom challenges from this browser."),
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
				} }, h("label", { for: "code" }, "Backup code"), code, error, h("button", { class: "btn" }, "Restore"))), picks()),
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
		if (page === "") view = await homeView(ctx);
		else if (page === "challenge") {
			const c = find(rest[0]);
			view = c ? await challengeView(c, ctx) : message("Challenge not found", "Open the full invite link.", h("a", { class: "btn", href: "#/" }, "All challenges"));
		} else if (page === "custom") view = await customView(rest[0], ctx);
		else if (page === "r") view = await importView(rest[0]);
		else if (page === "result") view = await resultView(rest[0], "official", rest[1], ctx.flash, rest[2] === "report");
		else if (page === "practice") view = await resultView(rest[0], "practice", rest[1], ctx.flash);
		else if (page === "compare") view = await compareView(...rest);
		else if (page === "credits") view = creditsView();
		else if (page === "standings") view = standingsView();
		else if (page === "make") view = await makeView(ctx);
		else if (page === "scoring") view = await scoringView();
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
		if (a.hash === "#/" + page) a.setAttribute("aria-current", "page");
		else a.removeAttribute("aria-current");
	}
	const side = view.rail ?? (page === "you" && profileRail());
	main.replaceChildren(side ? h("div", { class: "inner" }, view.body, side) : view.body);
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
		document.getElementById("main").replaceChildren(message("Challenges unavailable", "Check your connection.", h("button", { type: "button", class: "btn primary", onclick: () => location.reload() }, "Try again")).body);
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
