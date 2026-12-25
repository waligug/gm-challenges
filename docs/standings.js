import { compareResults } from "./lib/score.js";
import { h, fixed } from "./dom.js";
import { customChallenges, parFor, site, started, store } from "./site.js";
import { best, pair, scoreLink, signed, titles } from "./board.js";
import { invite, play, progressActions } from "./play.js";
import { jersey } from "./art.js";
import { picks } from "./picks.js";
import { rankManagers } from "./rank.js";

const collect = () => {
	const gms = new Map(), games = [], state = store.read();
	for (const c of [...site.scenarios, ...customChallenges()]) {
		const { unlocked, rows } = store.leaderboard(c, state);
		if (!rows.length) continue;
		const mine = rows.find((p) => p.isMe);
		const winner = unlocked && rows.length > 1 && rows[1].rank !== 1 ? rows[0] : null;
		const par = parFor(c);
		const byId = new Map();
		for (const r of rows) {
			if (!gms.has(r.pid)) gms.set(r.pid, { pid: r.pid, name: r.name, played: 0, wins: 0, titles: 0, scores: [], margins: [], series: [] });
			const gm = gms.get(r.pid);
			gm.played++;
			byId.set(r.pid, r);
			if (!unlocked) continue;
			if (!gm.updated || gm.updated < r.u) {
				gm.updated = r.u;
				gm.name = r.name;
			}
			gm.scores.push(r.total);
			if (par !== null) gm.margins.push(r.total - par);
			gm.titles += titles(r);
			if (winner === r) gm.wins++;
			if (!r.isMe) gm.series.push(compareResults(mine, r));
		}
		games.push({ c, mine, byId, winner });
	}
	const managers = rankManagers(gms.values());
	return { managers, games };
};

const totals = (managers, pid) => h("table", { class: "totals" },
	h("thead", null, h("tr", null, ["#", "GM", "Played", "Wins", "Avg.", "Avg. vs par", "Titles"].map((name) => h("th", { scope: "col" }, name)))),
	h("tbody", null, managers.map((gm) => h("tr", null,
		best(gm.rank === 1 && managers[1]?.rank === 2, gm.rank ?? "-"),
		h("th", { scope: "row" }, gm.name, gm.pid === pid && " (you)"),
		h("td", null, gm.played), h("td", null, gm.scores.length ? gm.wins : "-"),
		h("td", null, gm.average === null ? "-" : fixed(gm.average)), h("td", null, gm.margin === null ? "-" : signed(gm.margin)),
		h("td", null, gm.scores.length ? gm.titles : "-")))));

const names = (gms) => new Intl.ListFormat("en").format(gms.map((gm) => gm.name));

const challengeRow = ({ c, mine, byId, winner }, managers) => {
	const missing = managers.filter((gm) => !byId.has(gm.pid));
	const played = managers.filter((gm) => byId.has(gm.pid)).sort((a, b) => Number(!!byId.get(b.pid).isMe) - Number(!!byId.get(a.pid).isMe));
	const href = "#/challenge/" + c.id;
	return h("li", { class: "match" },
		h("div", { class: "match-title" }, jersey(c),
			h("a", { href }, c.title), h("small", null, c.year)),
		!mine ? h("div", { class: "pending" },
			names(played), " finished. Save your score to unlock.", started(c) ? progressActions(c) : play(c))
			: h("table", { "aria-label": c.title }, h("tbody", null, played.map(({ pid }) => {
				const r = byId.get(pid);
				return h("tr", null, h("th", { scope: "row" }, r.name, r.isMe && " (you)"),
					best(r === winner, fixed(r.total), r.fired && " (fired)"),
					h("td", null, h("a", { href: r.isMe ? scoreLink(c, r) : pair(c, mine, r) }, r.isMe ? "Report" : "Compare")));
			}))),
		mine && (missing.length > 0 || byId.size === 1) && h("div", { class: "pending" },
			missing.length ? names(missing) + (missing.length === 1 ? " hasn't played." : " haven't played.") : "Only your score is in.",
			invite(c)));
};

const series = ({ name, series: results }) => {
	const wins = results.filter((r) => r < 0).length, losses = results.filter((r) => r > 0).length;
	const ties = results.length - wins - losses;
	return h("li", null, h("b", null, name), h("div", { class: "series" },
		wins === losses ? "Tied" : wins > losses ? "You lead" : "You trail",
		" ", wins, "-", losses, ties ? " (" + ties + " tied)" : ""));
};

export const standingsView = () => {
	const { managers, games } = collect();
	const rivals = managers.filter((gm) => gm.series.length);
	return { title: "Standings", body: h("div", { class: "inner" },
		h("div", { class: "standings" }, h("h1", { tabindex: -1 }, "Standings"),
			games.length ? [
				h("section", null, h("h2", null, "Official results"), totals(managers, store.me.pid),
					h("p", { class: "hint" }, "Par is the computer’s average score. Ties in wins go to average vs par, then average score."),
					games.some((g) => !g.mine) && h("p", { class: "hint" }, "Locked runs count toward Played only. Save your official score to reveal them.")),
				h("section", null, h("h2", null, "By challenge"), h("ul", { class: "matches" }, games.map((g) => challengeRow(g, managers)))) ]
				: [h("p", null, "Save an official score or open a result link to start the standings."), picks(true), h("a", { href: "#/", class: "back" }, "All challenges")]),
		h("aside", null,
			rivals.length > 0 && h("section", null, h("h2", null, "Your matchups"), h("ul", { class: "leaders" }, rivals.map(series))),
			h("section", null, h("h2", null, "Score guide"),
				h("p", null, h("b", null, "Win"), " · A sole first place against at least one other GM. Finishers rank above fired GMs."),
				h("a", { href: "#/scoring" }, "Scoring rules")))) };
};
