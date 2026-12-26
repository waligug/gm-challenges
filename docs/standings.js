import { compareResults } from "./lib/score.js";
import { h, fixed } from "./dom.js";
import { customChallenges, parFor, site, started, store } from "./site.js";
import { best, signed } from "./sheet.js";
import { pair, scoreLink, titles } from "./board.js";
import { invite, play, progressActions } from "./play.js";
import { badge } from "./art.js";
import { picture } from "./photos.js";
import { stories } from "./home.js";
import { picks } from "./picks.js";
import { highlights, seasonLog } from "./history.js";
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
			if (!gms.has(r.pid)) gms.set(r.pid, { pid: r.pid, name: r.name, played: 0, wins: 0, losses: 0, titles: 0, scores: [], margins: [], series: [] });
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
			for (const other of rows) {
				const order = compareResults(r, other);
				if (order < 0) gm.wins++;
				else if (order > 0) gm.losses++;
			}
			if (!r.isMe) {
				gm.series.push(compareResults(mine, r));
				const at = Math.max(r.at, mine.at);
				if (!gm.last || gm.last.at < at) gm.last = { at, href: pair(c, mine, r), title: c.title };
			}
		}
		games.push({ c, mine, rows, byId, winner });
	}
	const managers = rankManagers(gms.values());
	return { managers, games };
};

const totals = (managers, pid) => h("table", { class: "totals" },
	h("thead", null, h("tr", null, ["#", "GM", "W-L", "Played", "Avg.", "vs computer", "Titles"].map((name) => h("th", { scope: "col" }, name)))),
	h("tbody", null, managers.map((gm) => h("tr", null,
		best(gm.rank === 1 && managers[1]?.rank === 2, gm.rank ?? "-"),
		h("th", { scope: "row" }, gm.name, gm.pid === pid && " (you)"),
		h("td", {class:"wl"}, gm.scores.length ? gm.wins + "-" + gm.losses : "-"), h("td", null, gm.played),
		h("td", null, gm.average === null ? "-" : fixed(gm.average)), h("td", null, gm.margin === null ? "-" : signed(gm.margin)),
		h("td", null, gm.scores.length ? gm.titles : "-")))));

const names = (gms) => new Intl.ListFormat("en").format(gms.map((gm) => gm.name));

const challengeRow = ({ c, mine, byId, winner }, managers) => {
	const missing = managers.filter((gm) => !byId.has(gm.pid));
	const played = managers.filter((gm) => byId.has(gm.pid)).sort((a, b) => Number(!!byId.get(b.pid).isMe) - Number(!!byId.get(a.pid).isMe));
	const href = "#/challenge/" + c.id;
	return h("li", { class: "match" },
		h("div", { class: "match-title" }, picture(c,"card",true), badge(c),
			h("a", { href }, c.title), h("small", null, c.year, played.length > 1 && h("span", null, played.length+" GMs"))),
		!mine ? h("div", { class: "pending" },
			names(played), " finished", started(c) ? progressActions(c) : play(c))
			: h("table", { "aria-label": c.title }, h("tbody", null, played.map(({ pid }) => {
				const r = byId.get(pid);
				return h("tr", null, h("th", { scope: "row" }, r.name, r.isMe && " (you)"),
					best(r === winner, fixed(r.total), r.fired && " (fired)"),
					h("td", null, h("a", { href: r.isMe ? scoreLink(c, r) : pair(c, mine, r) }, r.isMe ? "Report" : "Compare")));
			}))),
		mine && (missing.length > 0 || byId.size === 1) && h("div", { class: "pending" },
			missing.length ? "No result from " + names(missing) + " yet" : "Only your score is in",
			invite(c)));
};

const series = ({ name, last, series: results }) => {
	const wins = results.filter((r) => r < 0).length, losses = results.filter((r) => r > 0).length;
	const ties = results.length - wins - losses;
	return h("li", null, h("a", { href: last.href, title: last.title }, h("span", null, name), h("span", { class: "series" },
		wins === losses ? "Tied" : wins > losses ? "You lead" : "You trail",
		" ", wins, "-", losses, ties ? " (" + ties + " tied)" : "")));
};

export const standingsView = () => {
	const { managers, games } = collect();
	const log = seasonLog(games);
	const rivals = managers.filter((gm) => gm.series.length);
	const unplayed = site.scenarios.filter(c=>!games.some(g=>g.c.id === c.id));
	return { title: "Standings", body: h("div", { class: "columns league" },
		h("div", { class: "standings" }, h("h1", { tabindex: -1 }, "Standings"),
			h("p",null,"Open a friend’s result link to add them here."),
			games.length > 0 && h("p",{class:"head-note"},"Each challenge you both finish counts as one head-to-head matchup."),
			games.length ? [
				h("section", null, h("h2", null, "Ranked by head-to-head record"), totals(managers, store.me.pid),
					h("p", { class: "hint" }, "Ties in wins go to the higher margin over the computer’s average, then the higher average score."),
					games.some((g) => !g.mine) && h("p", { class: "hint" }, "Hidden scores count toward Played only.")),
				h("section", null, h("h2", null, "By challenge"), h("ul", { class: "matches" }, games.map((g) => challengeRow(g, managers)))), log ]
				: [picks(true), h("a", { href: "#/", class: "back" }, "All challenges")]),
		h("aside", {class:"side-b"},
			highlights(games),
			rivals.length > 1 && h("section", null, h("h2", null, "Your matchups"), h("ul", { class: "leaders" }, rivals.map(series))),
			unplayed.length > 0 && stories("Next up", games.length ? unplayed.slice(0,3) : unplayed.slice(6,10)))) };
};
