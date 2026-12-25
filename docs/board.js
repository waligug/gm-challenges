import { compareResults, playoffLabel, playoffValue, winPct } from "./lib/score.js";
import { h, fixed, record, money } from "./dom.js";
import { boardLink, copyButton, customChallenges, site, store } from "./site.js";

const best = (winner, ...value) => h("td", { class: winner ? "best" : null },
	winner && [h("span", { "aria-hidden": "true" }, "★ "), h("span", { class: "sr" }, "Best: ")], value);
const legend = () => h("small", null, "★ Best, including ties");
const pair = (c, a, b) => `#/compare/${c.id}/${a.pid}/${b.pid}`;
const scoreLink = (c, r) => `#/result/${c.id}/${r.pid}`;
const sum = (rows, key) => rows.reduce((n, row) => n + (row[key] ?? 0), 0);
const summary = (r) => {
	const seasons = r.run.seasons;
	const totals = Object.fromEntries(["won", "lost", "otl", "tied"].map((k) => [k, sum(seasons, k)]));
	return {
		...r, totals,
		titles: seasons.filter((s) => playoffLabel(s) === "Champions").length,
		rating: seasons.at(-1)?.ovrEnd,
		profit: sum(seasons, "revenue") - sum(seasons, "expense"),
	};
};

export const boxScore = (c, rows, duel = false) => {
	const players = rows.map(summary);
	const me = players.find((r) => r.isMe);
	const others = players.filter((r) => !r.isMe);
	const row = (label, metric, format = String, cls = "") => {
		const values = players.map(metric);
		const high = Math.max(...values.filter(Number.isFinite));
		return h("tr", { class: cls }, h("th", { scope: "row" }, label),
			values.map((v, i) => best(players.length > 1 && v === high, v == null ? "-" : format(v, players[i]))));
	};
	const seasons = Array.from({ length: c.seasons }, (_, i) => {
		const season = (p) => p.run.seasons[i];
		return [
			row(c.firstSeason + i, (p) => season(p) && winPct(season(p)), (_, p) => record(season(p)), "year"),
			row("Playoffs", (p) => season(p) && playoffValue(season(p)), (_, p) => playoffLabel(season(p)), "finish"),
		];
	});
	return h("section", { class: "scores" },
		h("div", { class: "bar" }, h("h2", null, duel ? "Head-to-head" : "Leaderboard"), players.length > 1 && legend()),
		!duel && others.length > 0 && h("div", { class: "matchups" }, h("b", null, "Head-to-head"), others.map((p) =>
			h("a", { href: pair(c, me, p) }, "vs " + p.name))),
		h("div", { class: "boxscroll", tabindex: 0, role: "region", "aria-label": "Score comparison" },
			h("table", { class: players.length === 3 ? "box trio" : "box", vars: { players: players.length }, "aria-label": c.title },
				h("thead", null, h("tr", null, h("th", { scope: "col" }, "GM"),
					players.map((p) => h("th", { scope: "col", class: p.isMe ? "me" : null },
						h("a", { href: scoreLink(c, p) }, "#" + p.rank + " " + p.name),
						p.isMe && " (you)", p.fired && h("small", null, "Fired"), p.late && h("small", null, "Late"))))),
				h("tbody", null,
					row("Score / 100", (p) => p.total, (v, p) => [fixed(v), h("small", null, p.grade)], "total"),
					Object.entries(players[0].categories).map(([k, cat]) =>
						row([cat.label, h("small", null, " / " + cat.max)], (p) => p.categories[k].points, fixed)),
					row("Titles", (p) => p.titles, String, "year"),
					row("Record", (p) => winPct(p.totals), (_, p) => record(p.totals)),
					row("Final rating", (p) => p.rating == null ? null : Math.round(p.rating)),
					row("Total profit", (p) => p.profit, money), seasons))),
		players.some((p) => p.fired) && h("p", null, "Fired GMs rank below all finishers."),
		h("div", { class: "actions" }, duel ? h("a", { href: `#/challenge/${c.id}` }, "Full leaderboard") : copyButton("Share leaderboard", () => boardLink(c)),
			h("a", { href: "#/standings" }, "Compare across challenges")));
};

export const leaderboard = (c) => {
	const { unlocked, rows } = store.leaderboard(c);
	if (unlocked) return boxScore(c, rows);
	return h("section", null, h("h2", null, "Leaderboard"),
		rows.length ? [h("p", null, "Scores stay hidden until you save your official run."),
			h("ul", { class: "names" }, rows.map((r) => h("li", null, r.name))),
			copyButton("Share leaderboard", () => boardLink(c))]
			: h("p", null, "Open a friend's result link to add them here."));
};

export const standingsView = () => {
	const friends = new Map();
	const state = store.read();
	for (const c of [...site.scenarios, ...customChallenges()]) {
		const { unlocked, rows } = store.leaderboard(c, state);
		if (!unlocked) continue;
		const me = rows.find((r) => r.isMe);
		for (const r of rows.filter((p) => !p.isMe)) {
			if (!friends.has(r.pid)) friends.set(r.pid, []);
			friends.get(r.pid).push({ c, me, r, diff: compareResults(me, r) });
		}
	}
	const series = (games) => {
		const wins = games.filter((g) => g.diff < 0).length;
		const losses = games.filter((g) => g.diff > 0).length;
		const ties = games.length - wins - losses;
		const name = games.reduce((a,b) => a.r.u >= b.r.u ? a : b).r.name;
		const ahead = wins === losses ? "Tied" : wins > losses ? "You lead" : name + " leads";
		return h("section", null,
			h("h2", null, "You vs ", name),
			h("p", { class: "series" }, ahead, " ", Math.max(wins, losses), "-", Math.min(wins, losses), ties ? ` (${ties} tied)` : ""),
			h("table", { class: "standings" },
				h("thead", null, h("tr", null, ["Challenge", "You", "Friend"].map((n) => h("th", { scope: "col" }, n)))),
				h("tbody", null, games.map(({ c, me, r, diff }) => h("tr", null,
					h("th", { scope: "row" }, h("a", { href: pair(c, me, r) }, c.title)),
					best(diff <= 0, fixed(me.total), me.fired && " (fired)"),
					best(diff >= 0, fixed(r.total), r.fired && " (fired)"))))));
	};
	return { title: "Compare", body: h("div", { class: "narrow" },
		h("h1", { tabindex: -1 }, "Across challenges"),
		friends.size ? [h("p", null, "Official runs you both finished. Select a challenge for the box score."), [...friends.values()].map(series)]
			: [h("p", null, "Open a friend's result link and save your official score for the same challenge to see who's ahead."),
				h("a", { href: "#/" }, "Pick a challenge")]) };
};
