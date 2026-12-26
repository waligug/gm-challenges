import { compareResults, winPct } from "./lib/score.js";
import { seasonName, h, fixed, record, teamVars } from "./dom.js";
import { customChallenges, parFor, site, started, store } from "./site.js";
import { best, signed } from "./sheet.js";
import { pair, scoreLink, titles } from "./board.js";
import { invite, play, progressActions } from "./play.js";
import { badge } from "./art.js";
import { picture } from "./photos.js";
import { example } from "./picks.js";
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
			if (!gms.has(r.pid)) gms.set(r.pid, { pid: r.pid, name: r.name, played: 0, shared: 0, wins: 0, losses: 0, titles: 0, scores: [], margins: [] });
			const gm = gms.get(r.pid);
			gm.played++;
			byId.set(r.pid, r);
			if (!unlocked) continue;
			if (!gm.updated || gm.updated < r.u) {
				gm.updated = r.u;
				gm.name = r.name;
			}
			if (rows.length > 1) gm.shared++;
			gm.scores.push(r.total);
			if (par !== null) gm.margins.push(r.total - par);
			gm.titles += titles(r);
			for (const other of rows) {
				const order = compareResults(r, other);
				if (order < 0) gm.wins++;
				else if (order > 0) gm.losses++;
			}
		}
		games.push({ c, mine, byId, winner });
	}
	const managers = rankManagers(gms.values());
	return { managers, games };
};

const totals = (managers, pid) => h("table", { class: "totals" },
	h("thead", null, h("tr", null, ["#", "GM", "W-L", "Played", "Avg.", "vs computer's average", "Titles"].map((name) => h("th", { scope:"col" }, name)))),
	h("tbody", null, managers.map((gm) => h("tr", null,
		best(gm.rank === 1 && managers[1]?.rank === 2, gm.rank ?? "-"),
		h("th", { scope: "row" }, gm.name, gm.pid === pid && " (you)"),
		h("td", {class:"wl"}, gm.scores.length ? [gm.wins + "-" + gm.losses,h("small",null," in "+gm.shared+" shared")] : "-"), h("td", null, gm.played),
		h("td", null, gm.average === null ? "-" : fixed(gm.average)), h("td", null, gm.margin === null ? "-" : signed(gm.margin)),
		h("td", null, gm.scores.length ? gm.titles : "-")))));

const names = (gms) => new Intl.ListFormat("en").format(gms.map((gm) => gm.name));

const challengeRow = ({ c, mine, byId, winner }, managers) => {
	const missing = managers.filter((gm) => !byId.has(gm.pid));
	const played = managers.filter((gm) => byId.has(gm.pid)).sort((a, b) => Number(!!byId.get(b.pid).isMe) - Number(!!byId.get(a.pid).isMe));
	const href = "#/challenge/" + c.id;
	return h("li", { class: "match", vars:teamVars(c.colors) },
		h("div", { class: "match-title" }, picture(c,"result",true), badge(c),
			h("a", { href }, c.title), h("small", null, seasonName(c.firstSeason), played.length > 1 && h("span", null, played.length+" GMs"))),
		!mine ? h("div", { class: "pending" },
			h("span",null,names(played)," finished",h("small",null,"Hidden until you finish ",c.title)), started(c) ? progressActions(c) : play(c))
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

// Locked boards expose only the participants' names. Never read their scores here.
const leaders = (managers, games) => {
	const unlocked = games.filter(g=>g.mine);
	if (!unlocked.length) return null;
	const scores = unlocked.flatMap(({c,byId})=>Array.from(byId.values(), r=>({
		pid:r.pid,name:r.name,href:scoreLink(c,r),value:r.total,run:r.run
	})));
	const seasons = scores.flatMap(r=>r.run.seasons.map(s=>({...r,value:winPct(s),label:record(s)})));
	const margins = unlocked.flatMap(({c,byId})=>{
		const players = [...byId.values()];
		return players.flatMap((a,i)=>players.slice(i+1).flatMap(b=>{
			const [winner,loser] = compareResults(a,b)<0 ? [a,b] : [b,a];
			if (winner.total<=loser.total) return [];
			const first = loser.isMe ? loser : winner;
			return [{name:winner.name,href:pair(c,first,first===winner ? loser : winner),value:Math.round((winner.total-loser.total)*10)/10}];
		}));
	});
	const championships = managers.filter(g=>g.titles>0).map(g=>{
		const best = scores.filter(s=>s.pid===g.pid).sort((a,b)=>titles(b)-titles(a))[0];
		return {name:g.name,value:g.titles,label:String(g.titles),href:best.href};
	});
	const item = (label, rows) => {
		const high = Math.max(...rows.map(s=>s.value));
		const tied = rows.filter(s=>s.value===high);
		const top = tied[0];
		const names = [...new Set(tied.map(s=>s.name))];
		return h("li",null,top ? h("a",{href:top.href},label) : h("span",null,label),
			top ? h("div",null,names.join(", "),h("b",null,top.label ?? fixed(high))) : h("div",null,"None yet"));
	};
	return h("aside",{class:"leaders-rail"},h("section",null,h("h2",null,"Leaders"),
		h("ul",{class:"leaders"},item("Best score",scores),item("Most titles",championships),item("Best season",seasons),item("Biggest win",margins))));
};

export const standingsView = () => {
	const { managers, games } = collect();
	return { title:"Overall standings", body:h("div",{class:"league standings"},
		h("h1",{tabindex:-1},"Overall standings"),
		games.length ? [
			h("p",{class:"hint"},"GMs are ranked by head-to-head wins, then margin over the computer’s average, then average score."),
			totals(managers,store.me.pid),leaders(managers,games),
			h("section",{class:"match-board"},h("h2",null,"Matchups"),
				h("ul",{class:"matches"},games.map(g=>challengeRow(g,managers))))
		] : example(true)) };
};
