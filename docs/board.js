import { compareResults, playoffLabel } from "./lib/score.js";
import { h, fixed, record, money } from "./dom.js";
import { boardLink, copyButton, resultLink, store } from "./site.js";
import { jersey } from "./art.js";

export const best = (winner, ...value) => h("td", { class: winner ? "best" : null },
	winner && [h("span", { "aria-hidden": "true" }, "★ "), h("span", { class: "sr" }, "Best: ")], value);
export const pair = (c, a, b) => `#/compare/${c.id}/${a.pid}/${b.pid}`;
export const scoreLink = (c, r) => `#/result/${c.id}/${r.pid}/report`;
export const signed = (value, format = fixed) => (value > 0 ? "+" : value < 0 ? "−" : "") + format(Math.abs(value));
export const titles = (r) => r.run.seasons.filter((s) => playoffLabel(s) === "Champions").length;
const sum = (rows, key) => rows.reduce((n, row) => n + (row[key] ?? 0), 0);
const summary = (r) => {
	const seasons = r.run.seasons;
	const totals = Object.fromEntries(["won", "lost", "otl", "tied"].map((k) => [k, sum(seasons, k)]));
	return { ...r, totals, titles: titles(r), rating: seasons.at(-1)?.ovrEnd,
		profit: sum(seasons, "revenue") - sum(seasons, "expense") };
};

export const shareResult = (c, rec, multi) => {
	const include = h("input", { type: "checkbox" });
	return h("div", { class: "share" },
		copyButton("Share result", () => include.checked ? boardLink(c) : resultLink(c, [rec]), "Result link copied", "btn primary"),
		multi && h("label", null, include, "Include leaderboard"));
};

const verdict = (c, [a, b], share) => {
	const order = compareResults(a, b);
	const winner = order < 0 ? a : b, loser = winner === a ? b : a;
	const margin = fixed(Math.abs(a.total - b.total));
	const headline = !order ? "Tie game" : winner.name + (winner.fired !== loser.fired
		? " wins. " + loser.name + " was fired." : " wins by " + margin);
	const gaps = Object.entries(a.categories).map(([key, cat]) => ({
		label: cat.label, gap: Math.round(Math.abs(cat.points - b.categories[key].points) * 10) / 10,
	}));
	const max = Math.max(...gaps.map((g) => g.gap));
	const line = (p) => h("a", { href: scoreLink(c, p) }, h("span", null, p.name), h("strong", null, fixed(p.total)));
	return h("div", { class: "verdict" },
		h("div", { class: "scoreboard" }, line(a), jersey(c), line(b)),
		h("div", { class: "decision" }, h("div", null, h("h3", null, headline),
		h("p", null, max ? "Biggest gap: " + gaps.filter((g) => g.gap === max).map((g) => g.label).join(" & ") + ", " + fixed(max) : "All five categories tied.")), share));
};

const integer = (v) => signed(v, String);
const winGap = (v) => integer(v) + (Math.abs(v) === 1 ? " win" : " wins");
export const boxScore = (c, rows, duel = false) => {
	const players = rows.map(summary).sort((a, b) => Number(b.isMe) - Number(a.isMe) || a.name.localeCompare(b.name));
	const me = players.find((r) => r.isMe) ?? store.mine(c.id);
	const share = shareResult(c, me, true);
	const two = players.length === 2;
	const legend = h("small", { hidden: true }, "★ Best");
	const row = (label, metric, format = String, cls = "", difference = signed, rank = (v) => v) => {
		const values = players.map(metric), valid = values.filter(Number.isFinite);
		const ranks = valid.map(rank);
		const high = Math.max(...ranks);
		const unique = ranks.length > 1 && ranks.filter((v) => v === high).length === 1;
		if (unique) legend.hidden = false;
		return h("tr", { class: cls }, h("th", { scope: "row" }, label),
			values.map((v, i) => best(unique && v != null && rank(v) === high, v == null ? "-" : format(v, players[i]))),
			two && h("td", { class: "gap" }, !difference ? "" : valid.length === 2 ? difference(values[0] - values[1]) : "-"));
	};
	const seasons = Array.from({ length: c.seasons }, (_, i) => {
		const season = (p) => p.run.seasons[i];
		return [
			row(c.firstSeason + i, (p) => season(p)?.won, (_, p) => record(season(p)), "year", winGap),
			row("Playoffs", (p) => season(p)?.playoffRoundsWon, (_, p) => playoffLabel(season(p)), "finish", null),
		];
	});
	const years = h("tbody", { class: "years" }, seasons);
	const toggle = h("button", { class: "toggle", "aria-expanded": "false", onclick: () => {
		toggle.setAttribute("aria-expanded", String(years.classList.toggle("expanded")));
	} }, "Season by season");
	return h("section", { class: "scores" },
		h("div", { class: "bar" }, h("h2", null, two ? "Head-to-head" : "Leaderboard"), legend),
		two ? verdict(c, players, share) : h("div", { class: "matchups" }, h("b", null, "Head-to-head"), players.filter((r) => !r.isMe).map((p) =>
			h("a", { href: pair(c, me, p) }, "vs " + p.name)), share),
		h("div", { class: "boxscroll", tabindex: 0, role: "region", "aria-label": "Score comparison" },
			h("table", { class: "box" + (two ? " duel" : players.length === 3 ? " trio" : ""), vars: { players: players.length }, "aria-label": c.title },
				h("thead", null, h("tr", null, h("th", { scope: "col" }, two ? "Category" : "GM"),
					players.map((p) => h("th", { scope: "col", class: p.isMe ? "me" : null },
						h("a", { href: scoreLink(c, p) }, (two ? "" : "#" + p.rank + " ") + p.name),
						p.isMe && " (you)", p.fired && h("small", null, "Fired"), p.late && h("small", null, "Late"))),
					two && h("th", { scope: "col", title: players[0].name + " minus " + players[1].name }, "Diff."))),
				h("tbody", null,
					!two && row("Score / 100", (p) => p.total, (v, p) => [fixed(v), h("small", null, p.grade)], "total"),
					Object.entries(players[0].categories).map(([k, cat]) =>
						row([cat.label, h("small", null, " / " + cat.max)], (p) => p.categories[k].points, fixed)),
					row("Titles", (p) => p.titles, String, "year", integer),
					row("Record", (p) => p.totals.won, (_, p) => record(p.totals), "", winGap),
					row("Final rating", (p) => p.rating == null ? null : Math.round(p.rating), String, "", integer),
					row("Total profit", (p) => p.profit, money, "", (v) => signed(v, money),
						(v) => Number((v / 1000).toFixed(Math.abs(v) >= 99950 ? 0 : 1)))),
				h("tbody", { class: "season-heading" }, h("tr", null, h("th", { colspan: players.length + (two ? 2 : 1) },
					h("span", null, "Season by season"), toggle))), years)),
		players.some((p) => p.fired) && h("p", null, "Fired GMs rank below all finishers."),
		duel && h("a", { class: "back", href: `#/challenge/${c.id}` }, "Full leaderboard"));
};

export const leaderboard = (c) => {
	const { unlocked, rows } = store.leaderboard(c);
	if (unlocked) return rows.length > 1 && boxScore(c, rows);
	if (!rows.length) return null;
	return h("section", null, h("h2", null, "Finished · Scores locked"),
		h("ul", { class: "names" }, rows.map((r) => h("li", null, r.name))));
};
