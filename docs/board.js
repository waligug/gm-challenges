import { compareResults, playoffLabel } from "./lib/score.js";
import { seasonName, h, fixed, record, money, plural, teamVars } from "./dom.js";
import { boardLink, copyButton, resultLink, store } from "./site.js";
import { lineScore } from "./linescore.js";
import { newsFrame } from "./photos.js";
import { cup } from "./playoffs.js";

import { best, facts, scoringLink, pointRows, signed, stacks } from "./sheet.js";

export const pair = (c, a, b) => `#/compare/${c.id}/${a.pid}/${b.pid}`;
export const scoreLink = (c, r) => `#/result/${c.id}/${r.pid}/report`;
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
		copyButton("Share result", async () => rec.name + " finished " + c.title + ". Play it and compare: " + await (include.checked ? boardLink(c) : resultLink(c, [rec])), "Result link copied", "btn primary"),
		multi && store.leaderboard(c).rows.length >= 3 && h("label", null, include, "Include everyone's scores"));
};

const verdict = (c, [a, b], share) => {
	const order = compareResults(a, b);
	const winner = order < 0 ? a : b, loser = winner === a ? b : a;
	const margin = fixed(Math.abs(a.total - b.total));
	const headline = !order ? "Tie" : winner.name + (winner.fired !== loser.fired
		? " wins after " + loser.name + " was fired" : " wins by " + margin);
	const gaps = Object.entries(a.categories).map(([key, cat]) => ({
		key, label: cat.label, gap: Math.round(Math.abs(cat.points - b.categories[key].points) * 10) / 10,
	}));
	const max = Math.max(...gaps.map((g) => g.gap));
	const biggest = gaps.find(g => g.gap === max);
	const leader = a.categories[biggest.key].points > b.categories[biggest.key].points ? a : b;
	const other = leader === a ? b : a;
	const reason = () => {
		const key = biggest.key;
		if (key === "playoffs") {
			const rounds = p => p.run.seasons.reduce((n,s) => n + Math.max(0,s.playoffRoundsWon),0);
			if (rounds(leader) > rounds(other)) return leader.name + " won " + plural(rounds(leader),"playoff round") + " to " + other.name + "’s " + rounds(other);
			return leader.name + " had " + facts(leader,c).playoffs;
		}
		return leader.name + " · " + facts(leader,c)[key] + " vs " + other.name + " · " + facts(other,c)[key];
	};
	const line = (p) => h("a", { class: order && p === winner ? "winner" : null, href: scoreLink(c, p) }, h("span", null, p.name), h("strong", {class:fixed(p.total).length>4 ? "wide" : null}, fixed(p.total)));
	return h("div", { class: "verdict" },
		h("div",{class:"match-banner"},newsFrame(c), h("div",null, h("h1",{tabindex:-1},h("a",{href:"#/challenge/"+c.id}, c.title)), h("small",null,seasonName(c.firstSeason)+" "+c.team))),
		h("div", { class: "scoreboard" }, line(a), line(b)),
		h("div", { class: "decision" }, h("div", null, h("h3", null, headline),
		h("p", null, max ? "Biggest gap: " + gaps.filter((g) => g.gap === max).map((g) => g.label).join(" & ") + ", " + fixed(max) : "All categories tied", max > 0 && h("span", {class:"gap-reason"}, reason()))), share));
};

const integer = (v) => signed(v, String);
const winGap = (v) => integer(v) + (Math.abs(v) === 1 ? " win" : " wins");
export const boxScore = (c, rows) => {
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
		return h("tr", { class: cls }, h("th", { scope: "row", colspan: 2 }, label),
			values.map((v, i) => best(unique && v != null && rank(v) === high, v == null ? "-" : format(v, players[i]))),
			two && h("td", { class: "gap" }, !difference ? "" : valid.length === 2 ? difference(values[0] - values[1]) : "-"));
	};
	const duelSheet = h("div", {class:"score-sheet"},
		h("div", { class: "bar" }, h("h2", null, two ? "Head-to-head" : "Points"), legend, scoringLink()),
		stacks(c, players),
		h("div", { class: "boxscroll", tabindex: 0, role: "region", "aria-label": "Score comparison" },
			h("table", { class: "box ledger" + (two ? " duel" : players.length === 3 ? " trio" : ""), vars: { players: players.length }, "aria-label": c.title },
				h("thead", null, h("tr", null, h("th", { scope: "col" }, "Category"),
					h("th", { class: "limit", scope: "col" }, "Max"),
					players.map(p => h("th", {scope:"col",class:p.isMe ? "me":null},
						h("a",{href:scoreLink(c,p)},p.name),p.isMe && " (you)",p.fired && h("small",null,"Fired"),p.late && h("small",null,"Late"))),
					two && h("th", { scope:"col", title:players[0].name + " minus " + players[1].name }, "Diff."))),
				pointRows(players, legend, c),
				h("tbody", { class: "records" },
					row("Record", (p) => p.totals.won, (_, p) => record(p.totals), "", winGap),
					players.some(p=>p.titles) && row("Titles", (p) => p.titles, n => n ? [cup(),n] : "0", "", integer),
					row("Final rating", (p) => p.rating == null ? null : Math.round(p.rating), String, "", integer),
					row("Total profit", (p) => p.profit, money, "", (v) => signed(v, money),
						(v) => Number((v / 1000).toFixed(Math.abs(v) >= 99950 ? 0 : 1)))))));
	return h("section",{class:"scores" + (two ? " broadcast" : ""),vars:teamVars(c.colors)},
		two ? verdict(c,players,share) : ranked(c,rows,share),duelSheet,lineScore(c,players),
		two && store.leaderboard(c).rows.length >= 3 && h("a",{class:"back",href:"#/challenge/"+c.id},"Full leaderboard"));
};

export const ranked = (c,rows,share,challenge=false) => {
	const mine = rows.find(r=>r.isMe);
	return h("section",{class:"ranked"},
		h("div",{class:"bar"},h("h2",null,"Leaderboard"),share),
		h("ol",null,rows.map(r=>h("li",{class:r.isMe?"me":null},
			h("span",null,"#" + r.rank),h("a",{href:scoreLink(c,r)},r.name,r.isMe && " (you)",r.fired && " · Fired",r.late && " · Late"),
			h("b",null,fixed(r.total)),!r.isMe && h("a",{href:pair(c,mine,r)},"Compare")))),
		rows.length>=3 && challenge && h("a",{class:"all-stats",href:"#/result/"+c.id+"/"+mine.pid},"All stats"));
};
export const leaderboard = c => {
	const {unlocked,rows} = store.leaderboard(c);
	const mine = rows.find(r=>r.isMe);
	return unlocked && ranked(c,rows,shareResult(c,mine,true),true);
};
