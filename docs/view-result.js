import { runFacts, runStory, who } from "./run-story.js";
import { lineScore } from "./linescore.js";
import { badge } from "./art.js";
import { scored } from "./store.js";
import { lineChart } from "./charts.js";
import { recapBox } from "./recap.js";
import { seasonName, fixed, h, teamVars } from "./dom.js";
import { find, parFor, store } from "./site.js";
import { message } from "./app.js";
import { scoreSheet, verdictText } from "./sheet.js";
import { boxScore, shareResult, titles } from "./board.js";
import { banner, newsFrame } from "./photos.js";
import { trophy, fired } from "./scenes.js";

export const scoreBlock = (r, average, c) => h("div", { class: "scoreblock" },
	h("strong", { class: "bigscore" }, fixed(r.total), h("small", null, " / 100")),
	average !== null && h("div", { class: "average" }, verdictText(r.total, average)));

export const breakdown = (r, challenge) => {
	const rows = r.run.seasons;
	const bars = scoreSheet(challenge, r, null, parFor(challenge, r.run.complete || r.fired ? challenge.seasons : rows.length));
	const table = lineScore(challenge,[r]);
	const years = rows.map((x) => seasonName(x.season));
	const revenue = rows.length>1 && r.trades.length>=2 && r.trades.length<=4 && h("section", { class: "charts" },
		lineChart({ title: "Revenue", labels: years, format: (v) => `$${Math.round(v / 1000)}M`, series: [{ name: "League average", values: rows.map((x) => x.leagueAvgRevenue) }, { name: challenge.abbrev, main: true, values: rows.map((x) => x.revenue) }] }));
	const trades = r.trades.length > 0 && h("section", {class:"trade-log"}, h("h2", null, "Biggest trades"),
		h("ul", { class: "trades" }, r.trades.map((t) => h("li", null,
			h("p", { class: "trade-head" }, `${seasonName(t.season)}, with ${t.with}`),
			h("dl", null, h("dt", null, "Got"), h("dd", null, t.got.join(", ") || "Nothing"), h("dt", null, "Gave"), h("dd", null, t.gave.join(", ") || "Nothing"))))));
	return [bars, table, trades, revenue];
};

const blockedView = (c) => ({ redirect: "#/challenge/" + c.id });

const award = (r) => r && (r.fired || titles(r) > 0) && h("span", { class: "award" }, r.fired ? fired() : trophy());
const summary = (c, r) => h("div", {class:"summary"},
	banner(c), r && (r.fired || titles(r) > 0) && h("strong", null, award(r), r.name + " · " + (r.fired ? "Fired" : runFacts(r).finish)));

const reportHeader = (c, r, average, practice, sharing, multi, recap) => {
	const {headline,summary} = runStory(c,r,average);
	const get = h("a",{href:"#recap",onclick:e=>{
		e.preventDefault();
		recap.focus({preventScroll:true});
		recap.scrollIntoView({block:"center"});
	}},"Get recap");
	return h("header",{class:"dispatch"},
		h("div",{class:"dateline"},badge(c),h("div",null,h("a",{href:"#/challenge/"+c.id},c.title),h("small",null,seasonName(c.firstSeason)+" "+c.team))),
		newsFrame(c),
		h("div",{class:"writeup"},h("h1",{tabindex:-1},headline),h("p",null,summary)),
		h("div",{class:"dispatch-bottom"},
			h("div",{class:"scoreboard"},h("div",null,practice ? h("h2",null,"Your run") : who(r),r.late && " (late)",
				practice && h("small",null,"Not on the leaderboard")),h("strong",{class:"bigscore"},fixed(r.total))),
			award(r),!practice && h("div",{class:"actions"},sharing,get,multi && h("a",{href:"#/challenge/"+c.id},"Leaderboard"))));
};

export const resultView = async (cid, which, id, flash, report = false) => {
	const c = find(cid);
	const rec = which === "practice" ? store.practice(cid).find((x) => String(x.at) === id) : store.result(cid, id);
	if (!c || !rec) return message("Result not found", "Open the result link on this device.", h("a", { class: "btn", href: "#/" }, "All challenges"));
	const practice = which === "practice";
	if (!practice && !store.canView(cid, id)) return blockedView(c);
	const r = scored(rec, c), par = parFor(c), vars = teamVars(c.colors);

	const recap = recapBox(c, r, par, practice);
	const rows = practice ? [] : store.leaderboard(c).rows;
	const multi = rows.length > 1;
	const sharing = !practice && shareResult(c, rec, multi && rec.pid === store.me.pid);
	const notice = flash?.map((text) => h("p", { class: "notice", role: "status" }, text));
	const title = `${practice ? "Your run" : r.name}: ${c.title}`;
	if (multi && !report) return { title, body: h("div", { class: "result" },
		rows.length > 2 && summary(c, r),
		notice, boxScore(c, rows),
		h("details", { class: "details" }, h("summary", null, r.name + " · Full report"),
			scoreBlock(r, par, c), h("div", { class: "flow" }, breakdown(r, c))), recap) };
	return { title, body: h("div", { class: "result report", vars },
		reportHeader(c, r, par, practice, sharing, multi, recap),
		practice && recap, notice, h("div", { class: "flow" }, breakdown(r, c)), !practice && recap) };
};

export const compareView = async (cid, a, b) => {
	const c = find(cid);
	const { unlocked, rows } = c ? store.leaderboard(c) : {};
	const pair = [a, b].map((id) => rows?.find((p) => p.pid === id));
	if (!pair.every(Boolean)) return message("Result not found", "Open both result links on this device.", h("a", { href: "#/" }, "All challenges"));
	if (!unlocked) return blockedView(c);
	if (a === b) return { redirect: `#/result/${cid}/${a}/report` };
	return {
		title: c.title,
		body: h("div", { class: "comparison" },
			boxScore(c, pair)),
	};
};
