import { playoffLabel } from "./lib/score.js";
import { scored } from "./store.js";
import { lineChart } from "./charts.js";
import { resultCard } from "./card.js";
import { fixed, h, money, plural, record, teamVars } from "./dom.js";
import { averageLabel, find, parFor, saveBlob, slug, store, toast } from "./site.js";
import { message } from "./app.js";
import { scoreSheet, signed } from "./sheet.js";
import { boxScore, shareResult, titles } from "./board.js";
import { picture } from "./photos.js";
import { trophy, fired } from "./scenes.js";
const profit = (r) => r.revenue - r.expense;
const outcome = (r) => {
	const n = titles(r);
	if (r.fired) return "Fired after " + plural(r.run.seasons.length, "season");
	return n ? (n === 1 ? "Champions" : n + "-time champions") : "Finished " + plural(r.run.seasons.length, "season");
};
const vsAverage = (r, average, c) => {
	if (average === null) return null;
	const diff = Math.round((r.total - average) * 10) / 10;
	return h("div", { class: "average" }, h("strong", null, signed(diff)), " vs ", averageLabel(c).toLowerCase());
};
export const scoreBlock = (r, average, c) => h("div", { class: "scoreblock" },
	h("strong", { class: "bigscore" }, fixed(r.total), h("small", null, " / 100")),
	h("span", { class: "grade" }, h("span", { class: "sr" }, "Grade "), r.grade),
	vsAverage(r, average, c));

export const breakdown = (r, challenge) => {
	const rows = r.run.seasons;
	const bars = scoreSheet(challenge, r, null, parFor(challenge, r.run.complete || r.fired ? challenge.seasons : rows.length));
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

const blockedView = (c) => ({ redirect: "#/challenge/" + c.id });

const award = (r) => r && (r.fired || titles(r) > 0) && h("span", { class: "award" }, r.fired ? fired() : trophy());
const summary = (c, r) => h("div", { class: "summary" },
	h("div", { class: "band" }, picture(c, "header")),
	h("div", null, h("h1", { tabindex: -1 }, c.title), c.year, !c.title.includes(c.team) && " " + c.team),
	r && (r.fired || titles(r) > 0) && h("strong", null, award(r), r.name + " · " + outcome(r)));

const reportHeader = (c, r, average, practice, sharing, image, multi) =>
	h("header", { class: "final" },
		h("div", { class: "bar" }, h("a", { href: "#/challenge/" + c.id }, c.title), h("small", null, c.year + " " + c.abbrev)),
		h("div", { class: "final-line" },
			h("div", { class: "plate" }, picture(c, "header")),
			h("div", { class: "identity" }, h("h1", { tabindex: -1 }, practice ? "Practice run" : r.name),
				h("span", { class: "status-line" }, award(r), outcome(r), r.late && " (late)")),
			scoreBlock(r, average, c)),
		h("div", { class: "actions" }, sharing, image,
			multi && h("a", { href: "#/challenge/" + c.id }, "Leaderboard")));

export const resultView = async (cid, which, id, flash, report = false) => {
	const c = find(cid);
	const rec = which === "practice" ? store.practice(cid).find((x) => String(x.at) === id) : store.result(cid, id);
	if (!c || !rec) return message("Result not found", "Open the result link on this device.", h("a", { class: "btn", href: "#/" }, "All challenges"));
	const practice = which === "practice";
	if (!practice && !store.canView(cid, id)) return blockedView(c);
	const r = scored(rec, c), par = parFor(c), vars = teamVars(c.colors);

	const image = h("button", {
		type: "button", class: "textbtn",
		onclick: async () => {
			try {
				saveBlob(await resultCard({ challenge: c, result: r, par, vars, detail: [c.team, outcome(r), practice && "Practice"].filter(Boolean).join(" · "), averageLabel: averageLabel(c) }), `${slug(c.title)}-${slug(r.name)}.png`);
			} catch (e) {
				toast(e.message);
			}
		},
	}, "Download image");
	const rows = practice ? [] : store.leaderboard(c).rows;
	const multi = rows.length > 1;
	const sharing = !practice && shareResult(c, rec, multi && rec.pid === store.me.pid);
	const notice = flash?.map((text) => h("p", { class: "notice", role: "status" }, text));
	const title = `${r.name || "Practice"}: ${c.title}`;
	if (multi && !report) return { title, body: h("div", { class: "result" },
		summary(c, r),
		notice, boxScore(c, rows),
		h("details", { class: "details" }, h("summary", null, r.name + " · Full report"),
			scoreBlock(r, par, c), image, h("div", { class: "flow" }, breakdown(r, c)))) };
	return { title, body: h("div", { class: "result report", vars },
		reportHeader(c, r, par, practice, sharing, image, multi),
		notice, h("div", { class: "flow" }, breakdown(r, c))) };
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
			summary(c), boxScore(c, pair, true)),
	};
};
