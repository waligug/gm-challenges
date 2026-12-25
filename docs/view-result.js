import { playoffLabel } from "./lib/score.js";
import { scored } from "./store.js";
import { lineChart } from "./charts.js";
import { resultCard } from "./card.js";
import { fixed, h, money, plural, record, teamVars } from "./dom.js";
import { find, parFor, saveBlob, site, slug, startCheck, store, toast } from "./site.js";
import { message } from "./app.js";
import { boxScore, shareResult, titles } from "./board.js";
import { scene, trophy, fired } from "./scenes.js";
const profit = (r) => r.revenue - r.expense;
export const parText = (total, par) => {
	const d = Math.round((total - par) * 10) / 10;
	return d === 0 ? `Equal to the computer's average (${fixed(par)})` : `${fixed(Math.abs(d))} ${d > 0 ? "better" : "worse"} than the computer's average (${fixed(par)})`;
};
const outcome = (r) => {
	const n = titles(r), run = r.run.fired ? `Fired after ${plural(r.run.seasons.length, "season")}` : `Finished ${plural(r.run.seasons.length, "season")}`;
	return n ? `${run}, ${plural(n, "title")}` : run;
};
export const scoreBlock = (r, par) => h("div", { class: "scoreblock" },
	h("strong", { class: "bigscore" }, fixed(r.total), h("small", null, " / 100")),
	h("div", null,
		h("p", { class: "grade" }, h("span", { class: "sr" }, "Grade "), r.grade),
		par !== null && h("p", { class: r.total >= par ? "par good" : "par bad" }, parText(r.total, par))));

export const breakdown = (r, challenge) => {
	const rows = r.run.seasons;
	const bars = h("section", null, h("h2", null, "Score by category"),
		h("ul", { class: "bars" }, Object.values(r.categories).map((c) => h("li", null,
			h("span", { class: "bar-name" }, c.label),
			h("span", { class: "bar-pts" }, fixed(c.points), h("small", null, ` / ${c.max}`)),
			h("span", { class: "bar-grade" }, c.grade),
			h("span", { class: "track", "aria-hidden": "true" }, h("span", { class: "fill", vars: { w: Math.min(1, Math.max(0, c.points / c.max)) } }))))),
		r.fired && h("p", { class: "muted" }, "Getting fired scores zero for team rating, future and finances, and for every season left."));
	const table = h("section", null, h("h2", null, "Season by season"),
		h("table", { class: "seasons" },
			h("thead", null, h("tr", null, ["Season", "Record", "Playoffs", "Rating", "Profit"].map((t) => h("th", { scope: "col" }, t)))),
			h("tbody", null, rows.map((x) => {
				const label = playoffLabel(x);
				return h("tr", { class: label === "Champions" ? "champ" : null },
					h("th", { scope: "row" }, String(x.season)), h("td", null, record(x)), h("td", null, label),
					h("td", null, x.ovrEnd === undefined ? "–" : String(Math.round(x.ovrEnd))),
					h("td", { class: profit(x) < 0 ? "neg" : null }, money(profit(x))));
			}))));
	const years = rows.map((x) => String(x.season));
	const charts = h("section", { class: "charts" },
		lineChart({ title: "Team rating", labels: ["Start", ...years], format: (v) => String(Math.round(v)), series: [{ name: "Team rating", main: true, values: [challenge.startOvr ?? null, ...rows.map((x) => x.ovrEnd ?? null)] }] }),
		lineChart({ title: "Revenue", labels: years, format: (v) => `$${Math.round(v / 1000)}M`, series: [{ name: "League average", values: rows.map((x) => x.leagueAvgRevenue) }, { name: challenge.abbrev, main: true, values: rows.map((x) => x.revenue) }] }));
	const trades = r.trades.length > 0 && h("section", null, h("h2", null, "Biggest trades"),
		h("ul", { class: "trades" }, r.trades.map((t) => h("li", null,
			h("p", { class: "trade-head" }, `${t.season}, with ${t.with}`),
			h("dl", null, h("dt", null, "Got"), h("dd", null, t.got.join(", ") || "Nothing"), h("dt", null, "Gave"), h("dd", null, t.gave.join(", ") || "Nothing"))))));
	return [bars, table, charts, trades];
};

const blockedView = (c, r) => {
	site.flash = r.name + " finished. Play your run to unlock the score.";
	return { redirect: "#/challenge/" + c.id };
};

const band = (c) => h("div", { class: "band" }, scene(c, { size: "header" }));
const celebration = (r, named = false) => {
	const n = titles(r);
	if (!n && !r.fired) return null;
	const label = r.fired ? "Fired after " + plural(r.run.seasons.length, "season") : n === 1 ? "Champions" : n + "-time champions";
	return h("div", { class: r.fired ? "banner fired" : "banner" }, r.fired ? fired() : trophy(),
		h("strong", null, named && r.name + " · ", label));
};
const summary = (c, result) => h("div", { class: "summary" }, band(c),
	h("div", null, h("h1", { tabindex: -1 }, c.title), c.year, !c.title.includes(c.team) && " " + c.team),
	result && celebration(result, true));

export const resultView = async (cid, which, id, flash, report = false) => {
	const c = find(cid);
	const rec = which === "practice" ? store.practice(cid).find((x) => String(x.at) === id) : store.result(cid, id);
	if (!c || !rec) return message("Result not found", "It isn't saved on this device. Open the result link here.", h("a", { class: "btn", href: "#/" }, "All challenges"));
	const practice = which === "practice";
	if (!practice && !store.canView(cid, id)) return blockedView(c, rec);
	const r = scored(rec, c), par = parFor(c), vars = teamVars(c.colors);

	const image = h("button", {
		type: "button", class: "textbtn",
		onclick: async () => {
			try {
				saveBlob(await resultCard({ challenge: c, result: r, par, vars, detail: [c.team, outcome(r), practice && "Practice"].filter(Boolean).join(". ") }), `${slug(c.title)}-${slug(r.name)}.png`);
			} catch (e) {
				toast(e.message);
			}
		},
	}, "Download image");
	const rows = practice ? [] : store.leaderboard(c).rows;
	const multi = rows.length > 1;
	const sharing = !practice && shareResult(c, rec, multi && rec.pid === store.me.pid);
	const notice = flash && h("p", { class: "notice", role: "status" }, flash);
	const title = `${r.name || "Practice"}: ${c.title}`;
	if (multi && !report) return { title, body: h("div", { class: "result" },
		summary(c, r),
		notice, boxScore(c, rows), startCheck(r.start),
		h("details", { class: "details" }, h("summary", null, r.name + " · Full report"),
			scoreBlock(r, par), image, h("div", { class: "flow" }, breakdown(r, c)))) };
	return { title, body: h("div", { class: "result report", vars },
		h("header", { class: "summary" }, band(c),
			h("div", null, h("div", { class: "identity" },
				h("div", null, h("a", { href: `#/challenge/${cid}` }, c.title),
					h("h1", { tabindex: -1 }, practice ? "Practice run" : r.name), r.late && " (late)"),
				celebration(r) ?? outcome(r)), scoreBlock(r, par)),
			h("div", { class: "actions" }, sharing, image,
				multi && h("a", { href: "#/challenge/" + cid }, "Leaderboard"))),
		startCheck(r.start), notice, h("div", { class: "flow" }, breakdown(r, c))) };
};

export const compareView = async (cid, a, b) => {
	const c = find(cid);
	const { unlocked, rows } = c ? store.leaderboard(c) : {};
	const pair = [a, b].map((id) => rows?.find((p) => p.pid === id));
	if (!pair.every(Boolean)) return message("Result not found", "Open both result links on this device.", h("a", { href: "#/" }, "All challenges"));
	if (!unlocked) return blockedView(c, pair[0]);
	if (a === b) return { redirect: `#/result/${cid}/${a}/report` };
	return {
		title: c.title,
		body: h("div", { class: "comparison" },
			summary(c), boxScore(c, pair, true)),
	};
};
