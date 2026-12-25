import { scoreRun } from "./lib/score.js";
import { CAPS, DIFFICULTIES, LIMITS, RESTRICTIONS, lastSeason } from "./challenge.js";
import { DEFAULT_RULES } from "./lib/league.js";
import { scored } from "./store.js";
import { fixed, h, ordinal, plural, teamVars } from "./dom.js";
import { ROOT, GAME, boardLink, challengeHash, challengeLink, copyButton, parFor, runJob, saveBlob, site, slug, store, teamCount } from "./site.js";
import { header } from "./app.js";
import { breakdown, scoreBlock, slab } from "./view-result.js";

const date = (ms) => new Date(ms).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
const span = (c) => (c.seasons === 1 ? `${c.firstSeason}` : `${c.firstSeason} to ${lastSeason(c)}`);

const stat = (label, value, small) => h("div", null, h("dt", null, label), h("dd", null, value, small && h("small", null, small)));

const startStep = (c, signal) => {
	if (!c.custom) {
		const url = `${GAME}/new_league#url=${encodeURIComponent(new URL(c.file, ROOT).href)}`;
		return [h("p", null, "The game opens with this league loaded. Leave the team and settings alone and press Create league."),
			h("a", { class: "btn primary", href: url, target: "_blank", rel: "noopener" }, "Open in Basketball GM")];
	}
	const status = h("p", { class: "status", role: "status" });
	const button = h("button", {
		type: "button", class: "btn primary",
		onclick: async () => {
			button.disabled = true;
			status.className = "status busy";
			try {
				const { def, ...plain } = c;
				const blob = await runJob({ job: "prepare", url: new URL(c.file, ROOT).href, challenge: plain }, (t) => (status.textContent = t), signal);
				saveBlob(blob, `${slug(c.title)}.json.gz`);
				status.textContent = "Downloaded.";
				status.className = "status";
			} catch (e) {
				if (e.name === "AbortError") return;
				status.textContent = e.message;
				status.className = "status error";
			}
			button.disabled = false;
		},
	}, "Download league file");
	return [h("ol", { class: "sub" }, h("li", null, "Download the league file."),
		h("li", null, "In Basketball GM, go to New League > Custom and choose Upload league file."),
		h("li", null, "Pick the file, leave the team and settings alone, and press Create league.")),
	h("div", { class: "actions" }, button, h("a", { class: "btn", href: `${GAME}/new_league`, target: "_blank", rel: "noopener" }, "Open Basketball GM")), status];
};

const uploadStep = (c, signal) => {
	const locked = store.unlocked(c.id);
	const status = h("p", { class: "status", role: "status" });
	const out = h("div", { class: "upload-out" });
	const name = h("input", { id: "player-name", maxlength: LIMITS.name, autocomplete: "nickname" });
	const nameRow = h("div", { class: "field" }, h("label", { for: "player-name" }, "Your name on the leaderboard"), name);
	const needName = !store.me.name && !locked;
	const mode = () => (locked ? "practice" : box.querySelector("input[name=mode]:checked").value);
	const radio = (value, label, hint, checked) => h("label", { class: "choice" }, h("input", { type: "radio", name: "mode", value, checked, onchange: () => (nameRow.hidden = !needName || mode() !== "official") }), h("span", null, h("strong", null, label), hint));
	const input = h("input", { type: "file", id: "league-file", accept: ".json,.gz,application/json,application/gzip", class: "sr", onchange: () => input.files[0] && go(input.files[0]) });
	const drop = h("label", { class: "drop", for: "league-file" }, h("strong", null, "Choose the exported file"), h("span", null, "or drop it here"));
	let busy = false;

	const finish = (kind, analysed) => {
		const rec = kind === "official" ? store.saveOfficial(c, analysed) : store.savePractice(c, analysed);
		location.hash = kind === "official" ? `#/result/${c.id}/${rec.pid}` : `#/practice/${c.id}/${rec.at}`;
	};
	const list = (items, cls) => items.length > 0 && h("ul", { class: cls }, items.map((t) => h("li", null, t)));
	const fail = (text) => {
		status.textContent = text;
		status.className = "status error";
	};
	const go = async (file) => {
		if (busy) return;
		const kind = mode();
		if (kind === "official" && needName) {
			try {
				store.setName(name.value);
				header();
			} catch (e) {
				input.value = "";
				fail(e.message);
				name.focus();
				return;
			}
		}
		busy = true;
		box.setAttribute("aria-busy", "true");
		out.replaceChildren();
		status.className = "status busy";
		try {
			const { def, ...plain } = c;
			const a = await runJob({ job: "analyze", file, challenge: plain }, (t) => (status.textContent = t), signal);
			status.textContent = "";
			status.className = "status";
			show(kind, a);
		} catch (e) {
			if (e.name !== "AbortError") fail(e.message);
		} finally {
			busy = false;
			box.removeAttribute("aria-busy");
			input.value = "";
		}
	};
	const show = (kind, a) => {
		if (a.errors.length && (!a.usable || kind === "official")) {
			out.replaceChildren(h("div", { class: "notice bad", role: "alert" },
				h("h3", null, kind === "official" ? "This can't be your official run" : "This file doesn't match the challenge"), list(a.errors),
				a.usable && a.final && h("button", { type: "button", class: "btn", onclick: () => finish("practice", a) }, "Save it as practice")));
			if (!a.usable || a.final) return;
		} else if (a.final) {
			site.flash = [...a.errors, ...a.warnings].join(" ") || null;
			return finish(kind, a);
		}
		const played = a.run.seasons.length;
		if (!played) {
			out.append(h("div", { class: "notice" }, h("h3", null, "No finished season yet"), h("p", null, `Come back after the ${c.firstSeason} playoffs.`)));
			return;
		}
		const soFar = { run: a.run, trades: a.trades, ...scoreRun(a.run, { ...c, seasons: played }) };
		out.append(h("div", { class: "notice sofar" }, h("h3", null, `So far: ${played} of ${plural(c.seasons, "season")}`),
			h("p", null, "Your score if the challenge ended now. Nothing was saved, so upload again when you finish."),
			list(a.warnings), scoreBlock(soFar, parFor(c, played))), h("div", { class: "flow" }, breakdown(soFar, c)));
	};

	const box = h("div", { class: "upload" },
		locked ? h("p", null, "Your official run is in, so anything you upload now is practice.")
			: h("fieldset", { class: "choices" }, h("legend", { class: "sr" }, "Type of run"),
				radio("official", "Official run", "Goes on the leaderboard. You get one, and it can't be changed.", true),
				radio("practice", "Practice", "Only for you. Upload as many as you like.")),
		needName && nameRow, input, drop, status, out);
	drop.addEventListener("dragover", (e) => {
		e.preventDefault();
		drop.classList.add("over");
	});
	drop.addEventListener("dragleave", () => drop.classList.remove("over"));
	drop.addEventListener("drop", (e) => {
		e.preventDefault();
		drop.classList.remove("over");
		if (e.dataTransfer.files[0]) go(e.dataTransfer.files[0]);
	});
	return box;
};

const leaderboard = (c) => {
	const { unlocked, rows } = store.leaderboard(c);
	const share = rows.length > 0 && copyButton("Share leaderboard", () => boardLink(c));
	const practice = store.practice(c.id);
	return [h("section", { class: "board" }, h("h2", null, "Leaderboard"),
		!rows.length ? h("p", { class: "muted" }, "No results yet. When a friend sends you their result link, open it on this device and they'll show up here.")
			: unlocked ? h("table", { class: "ranks" }, h("thead", { class: "sr" }, h("tr", null, ["Place", "Player", "Score"].map((t) => h("th", { scope: "col" }, t)))),
				h("tbody", null, rows.map((r) => h("tr", { class: r.isMe ? "me" : null },
					h("td", { class: "place" }, String(r.rank)),
					h("td", null, h("a", { href: `#/result/${c.id}/${r.pid}` }, r.name || "No name"), r.isMe && h("span", { class: "tag" }, "You"), r.fired && h("span", { class: "tag bad" }, "Fired"), r.late && h("span", { class: "tag" }, "Late")),
					h("td", { class: "pts" }, fixed(r.total), h("small", null, r.grade))))))
				: [h("ul", { class: "names" }, rows.map((r) => h("li", null, r.name || "No name", h("span", { class: "tag" }, "Finished")))), h("p", { class: "muted" }, "Scores appear after your official run.")],
		share),
	practice.length > 0 && h("section", { class: "board" }, h("h2", null, "Your practice runs"),
		h("ul", { class: "names" }, practice.map((p) => h("li", null, h("a", { href: `#/practice/${c.id}/${p.at}` }, date(p.at)), h("span", { class: "pts" }, fixed(scored(p, c).total))))))];
};

export const challengeView = async (c, { signal, flash }) => {
	if (c.custom) {
		const hash = await challengeHash(c);
		if (!signal.aborted) history.replaceState(null, "", hash); // so the address bar can be shared too
	}
	const rules = { ...DEFAULT_RULES, ...c.rules }, par = parFor(c);
	const limits = RESTRICTIONS.filter(([k]) => rules[k]);
	const changed = Object.keys(DEFAULT_RULES).some((k) => rules[k] !== DEFAULT_RULES[k]);
	const step = (title, ...body) => h("li", null, h("h3", null, title), body);
	return {
		title: c.title,
		body: h("div", { class: "team challenge", vars: teamVars(c.colors) },
			h("header", { class: "hero" }, slab(c), h("a", { class: "back", href: "#/" }, "All challenges"),
				h("h1", { tabindex: "-1" }, c.title), h("p", { class: "lede" }, `${c.team}, ${c.year}`),
				h("dl", { class: "stats" }, stat("Team rating", String(Math.round(c.startOvr))), stat("Starting rank", ordinal(c.startRank), ` of ${teamCount(c)}`), stat("Seasons", String(c.seasons)), par !== null && stat("Par", fixed(par))),
				h("div", { class: "actions" }, copyButton("Copy challenge link", () => challengeLink(c)))),
			flash && h("p", { class: "notice", role: "status" }, flash),
			h("div", { class: "columns" },
				h("div", { class: "side" },
					(c.tagline || c.story) && h("section", null, h("h2", null, "The situation"), c.tagline && h("p", { class: "tagline" }, c.tagline), c.story && c.story.split(/\n+/).map((t) => h("p", null, t)), c.note && h("p", { class: "muted" }, c.note)),
					c.stars?.length > 0 && h("section", null, h("h2", null, "Best players"), h("table", { class: "stars" }, h("thead", null, h("tr", null, ["Player", "Age", "Rating"].map((t) => h("th", { scope: "col" }, t)))), h("tbody", null, c.stars.map((p) => h("tr", null, h("th", { scope: "row" }, p.name), h("td", null, String(p.age)), h("td", null, String(p.ovr))))))),
					h("section", null, h("h2", null, "Rules"), h("dl", { class: "rules" },
						c.startLabel && [h("dt", null, "Starts"), h("dd", null, c.startLabel)],
						h("dt", null, "Seasons"), h("dd", null, span(c)),
						h("dt", null, "Difficulty"), h("dd", null, DIFFICULTIES.find((d) => d[1] === rules.difficulty)?.[0] ?? "Custom"),
						h("dt", null, "Salary cap"), h("dd", null, CAPS.find((x) => x[1] === rules.salaryCapType)?.[0] ?? rules.salaryCapType),
						c.deadline && [h("dt", null, "Deadline"), h("dd", null, date(c.deadline))]),
					limits.length > 0 && h("ul", { class: "limits" }, limits.map(([, label, hint]) => h("li", null, h("strong", null, label), hint && ` ${hint}`))),
					h("p", { class: "muted" }, "No God Mode, no forced wins, and no lowering the difficulty."),
					par !== null && h("p", { class: "muted" }, "Par is the average score when the computer runs this team", changed ? " on Normal with no extra rules. " : ". ", h("a", { href: "#/scoring" }, "How scoring works"))),
				),
				h("div", { class: "main" },
					h("section", null, h("h2", null, "How to play"), h("ol", { class: "steps" },
						step("Start the league", startStep(c, signal)),
						step(`Play ${plural(c.seasons, "season")}`, h("p", null, `Stop when the ${lastSeason(c)} playoffs end, before the draft. If you're fired, the run is over: export right then, before you take another job.`)),
						step("Export your league", h("p", null, "In the game, go to Tools > Export League. Keep the default boxes and export.")),
						step("Upload it here", uploadStep(c, signal)))),
					leaderboard(c)))),
	};
};
