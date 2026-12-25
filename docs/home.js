import { LABELS, MAX } from "./lib/score.js";
import { fixed, h, ordinal, plural } from "./dom.js";
import { customChallenges, site, store } from "./site.js";
import { feature, play } from "./view-challenge.js";
import { jersey } from "./art.js";

const filter = { era: "all", q: "" };
export const resetFilters = () => Object.assign(filter, { era: "all", q: "" });
const plain = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const card = ({ c, mine, friends, started, practice }) => {
	const href = `#/challenge/${c.id}`;
	return h("li", { class: "card" },
		h("a", { class: "headline", href }, jersey(c),
			h("span", null, h("strong", null, c.title),
				h("small", null, c.year, " ", c.team, c.seasons !== 5 && " · " + plural(c.seasons, "season"),
					!mine && started && " · In progress", friends && " · " + plural(friends, "friend"), practice && " · Practice"))),
		h("span", { class: "rank" }, ordinal(c.startRank)),
		mine ? h("a", { class: "scorelink", "aria-label": c.title + " score " + fixed(mine.total), href: `#/result/${c.id}/${mine.pid}` }, fixed(mine.total))
			: started ? h("a", { class: "btn", href }, "Next") : play(c));
};

const leaders = (entries) => {
	const stock = entries.filter(({ c }) => !c.custom);
	const list = (title, items) => h("section", null, h("h2", null, title), h("ul", { class: "leaders" },
		items.slice(0, 6).map(({ c, name, stat }) => h("li", null,
			h("a", { href: `#/challenge/${c.id}` }, name),
			h("div", null, `${c.abbrev} · ${c.year}`, h("b", null, stat))))));
	const players = stock.flatMap(({ c }) => c.stars.map((p) => ({ c, name: p.name, stat: p.ovr }))).sort((a,b) => b.stat - a.stat);
	const teams = stock.map(({ c }) => ({ c, name: c.team, stat: Math.round(c.startOvr) })).sort((a,b) => b.stat - a.stat);
	const scores = entries.filter((e) => e.mine).map(({ c, mine }) => ({ c, name: c.title, stat: fixed(mine.total) })).sort((a,b) => b.stat - a.stat);
	return h("aside", { class: "left" }, scores.length > 0 && list("Your top scores", scores),
		list("Player ratings", players.filter((p, i) => players.findIndex((x) => x.name === p.name) === i)),
		list("Team ratings", teams));
};

const guide = () => h("aside", { class: "right" },
	h("section", null, h("h2", null, "How to play"),
		h("ol", null,
			h("li", null, h("b", null, "Pick a team"), "Keep the starting roster and settings."),
			h("li", null, h("b", null, "Play your seasons"), "Stop after the final playoffs or if fired."),
			h("li", null, h("b", null, "Export your league"), "Tools > Export League. Keep the defaults."),
			h("li", null, h("b", null, "Upload here"), "Save one official score or practice privately."))),
	h("section", null, h("h2", null, "Scoring"),
		h("table", null, h("tbody", null, Object.entries(MAX).map(([k, n]) => h("tr", null, h("th", { scope: "row" }, LABELS[k]), h("td", null, n))))),
		h("a", { href: "#/scoring" }, "Scoring rules")),
	h("section", null, h("h2", null, "Play with friends"), h("p", null, "Send a challenge link. Open each friend's result link to add their score."), h("a", { href: "#/make" }, "Make your own")));

export const homeView = () => {
	const customs = customChallenges();
	const state = store.read();
	const entries = [...customs, ...site.scenarios].map((c) => {
		const { unlocked, rows } = store.leaderboard(c, state);
		const mine = rows.find((r) => r.isMe);
		return { c, mine, friends: rows.length - Number(unlocked) || false,
			started: state.started[c.id], practice: !!state.practice[c.id]?.length };
	});
	const active = entries.filter((e) => e.started && !e.mine).sort((a, b) => b.started.at - a.started.at);
	const lead = active[0] ?? entries.find((e) => !e.mine && !e.c.custom) ?? entries[0];
	const eras = [["all","All"], ["recent","Recent"], ["classic","Classics"]];
	if (customs.length) eras.push(["custom","Custom"]);
	if (entries.some((e) => e.mine || e.started || e.practice || e.friends)) eras.push(["my","My games"]);
	if (!eras.some(([id]) => id === filter.era)) filter.era = "all";
	const list = h("ul", { class: "cards" });
	const count = h("span", { role: "status" });
	const hero = feature(lead.c, true);
	const tip = h("p", { class: "hint" }, "Press Play, then Create league in Basketball GM.");
	const labels = h("div", { class: "labels" }, h("span", null, "Team & season"), h("span", { class: "rank" }, "Start rank"), h("span", null, "Game"));
	const draw = () => {
		const words = plain(filter.q).split(/\s+/).filter(Boolean);
		const shown = entries.filter(({ c, mine, started, practice, friends }) =>
			(filter.era === "all" || c.era === filter.era || (filter.era === "my" && (mine || started || practice || friends))) &&
			words.every((w) => plain([c.title, c.team, c.abbrev, c.year, c.tagline, ...c.stars.map((p) => p.name)].join(" ")).includes(w)));
		hero.hidden = !!words.length || filter.era !== "all";
		tip.hidden = !hero.hidden || !shown.some((e) => !e.mine && !e.c.custom && !e.started);
		const rest = shown.filter((e) => hero.hidden || e !== lead);
		list.replaceChildren(...rest.map(card));
		if (!rest.length) list.append(h("li", { class: "empty" }, "No matching challenges."));
		labels.hidden = !rest.length;
		count.textContent = shown.length;
		for (const b of buttons) b.setAttribute("aria-pressed", String(b.dataset.era === filter.era));
	};
	const buttons = eras.map(([id, label]) => h("button", { type: "button", "data-era": id, onclick: () => {
		filter.era = id;
		draw();
	} }, label));
	draw();
	return { title: "", body: h("div", { class: "home" },
		h("div", { class: "center" },
			h("p", { class: "intro" }, "Rebuild the same team as your friends in ", h("b", null, "Basketball GM"), ". Upload your league to compare scores out of 100."),
			hero,
			h("section", { class: "index" },
				h("h2", null, "Challenges ", count),
				h("div", { class: "filters" },
					h("div", { class: "tabs", role: "group", "aria-label": "Filter challenges" }, buttons),
					h("input", { type: "search", "aria-label": "Search challenges", placeholder: "Team, player or year", value: filter.q, oninput: (e) => {
						filter.q = e.target.value;
						draw();
					} })),
				tip, labels, list)),
		leaders(entries), guide()) };
};
