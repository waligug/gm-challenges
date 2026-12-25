import { playoffLabel } from "./lib/score.js";
import { scored } from "./store.js";
import { lineChart } from "./charts.js";
import { resultCard } from "./card.js";
import { fixed, h, money, plural, record, reducedMotion, teamVars } from "./dom.js";
import { copyButton, find, parFor, resultLink, saveBlob, slug, store, toast } from "./site.js";
import { message } from "./app.js";

export const slab = (c) => h("span", { class: "slab", "aria-hidden": "true" }, c.abbrev);
const profit = (r) => r.revenue - r.expense;
const titles = (r) => r.run.seasons.filter((x) => playoffLabel(x) === "Champions").length;
export const parText = (total, par) => {
	const d = Math.round((total - par) * 10) / 10;
	return d === 0 ? `Level with par (${fixed(par)})` : `${fixed(Math.abs(d))} ${d > 0 ? "above" : "below"} par (${fixed(par)})`;
};
const outcome = (r) => {
	const n = titles(r), run = r.run.fired ? `Fired after ${plural(r.run.seasons.length, "season")}` : `Finished ${plural(r.run.seasons.length, "season")}`;
	return n ? `${run}, ${plural(n, "title")}` : run;
};
const countUp = (total) => {
	const shown = h("span", { "aria-hidden": "true" }, fixed(total));
	if (!reducedMotion()) {
		const t0 = performance.now();
		const step = (t) => {
			const p = Math.min(1, Math.max(0, (t - t0) / 1100));
			shown.textContent = fixed(total * (1 - (1 - p) ** 3));
			if (p < 1) requestAnimationFrame(step);
		};
		step(t0);
	}
	return h("p", { class: "bigscore" }, shown, h("span", { class: "sr" }, `${fixed(total)} out of 100`));
};

export const scoreBlock = (r, par) => h("div", { class: "scoreblock" },
	countUp(r.total),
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

const blockedView = (c, r) => message(`${r.name} finished this challenge`, "Scores stay hidden until your own official run is in.", h("a", { class: "btn primary", href: `#/challenge/${c.id}` }, "Go to the challenge"));

export const resultView = async (cid, which, id, flash) => {
	const c = find(cid);
	const rec = which === "practice" ? store.practice(cid).find((x) => String(x.at) === id) : store.result(cid, id);
	if (!c || !rec) return message("Result not found", "It isn't saved on this device. Ask for the share link and open it here.", h("a", { class: "btn", href: "#/" }, "All challenges"));
	const practice = which === "practice";
	if (!practice && !store.canView(cid, id)) return blockedView(c, rec);
	const r = scored(rec, c), par = parFor(c), vars = teamVars(c.colors);
	const others = practice ? [] : store.leaderboard(c).rows.filter((x) => x.pid !== id);
	const image = h("button", {
		type: "button", class: "btn",
		onclick: async () => {
			try {
				saveBlob(await resultCard({ challenge: c, result: r, par, vars, detail: [c.team, outcome(r), practice && "Practice"].filter(Boolean).join(". ") }), `${slug(c.title)}-${slug(r.name)}.png`);
			} catch (e) {
				toast(e.message);
			}
		},
	}, "Download image");
	return {
		title: `${r.name || "Practice"}: ${c.title}`,
		body: h("div", { class: "team result", vars },
			h("header", { class: "hero" },
				slab(c), h("a", { class: "back", href: `#/challenge/${cid}` }, c.title),
				h("h1", { tabindex: "-1" }, practice ? "Practice run" : r.name || "No name"),
				h("p", { class: "lede" }, outcome(r), r.late && h("span", { class: "tag" }, "Late")),
				scoreBlock(r, par),
				h("div", { class: "actions" }, !practice && copyButton("Share result", () => resultLink(c, [rec]), "Link copied", "btn primary"), image),
				others.length > 0 && h("form", { class: "comparepick", onsubmit: (e) => {
					e.preventDefault();
					location.hash = `#/compare/${cid}/${id}/${e.target.elements.other.value}`;
				} }, h("label", { for: "other" }, "Compare with"), h("select", { id: "other", name: "other" }, others.map((o) => h("option", { value: o.pid }, o.name || "No name"))), h("button", { class: "btn" }, "Compare"))),
			flash && h("p", { class: "notice", role: "status" }, flash),
			h("div", { class: "flow" }, breakdown(r, c))),
	};
};

export const compareView = async (cid, a, b) => {
	const c = find(cid), recs = [a, b].map((p) => store.result(cid, p));
	if (!c || recs.some((r) => !r)) return message("Result not found", "One of these results isn't saved on this device.", h("a", { class: "btn", href: "#/" }, "All challenges"));
	if (!store.unlocked(cid)) return blockedView(c, recs.find((r) => r.pid !== store.me.pid));
	const [p, q] = recs.map((r) => scored(r, c));
	const win = (x, y) => (x > y ? "win" : null);
	const row = (label, x, y, show, better = true) => h("tr", null, h("td", { class: better ? win(x, y) : null }, show(x)), h("th", { scope: "row" }, label), h("td", { class: better ? win(y, x) : null }, show(y)));
	const count = Math.max(p.run.seasons.length, q.run.seasons.length);
	const cell = (x) => (x ? [h("strong", null, record(x)), h("span", null, playoffLabel(x))] : "Fired");
	const wins = (r) => r.run.seasons.reduce((n, x) => n + x.won, 0);
	const total = (r) => r.run.seasons.reduce((n, x) => n + profit(x), 0);
	const heads = () => h("thead", null, h("tr", null, h("th", { scope: "col" }, p.name || "No name"), h("td", null), h("th", { scope: "col" }, q.name || "No name")));
	return {
		title: `${p.name} and ${q.name}: ${c.title}`,
		body: h("div", { class: "team compare", vars: teamVars(c.colors) },
			h("header", { class: "hero" }, h("a", { class: "back", href: `#/challenge/${cid}` }, c.title), h("h1", { tabindex: "-1" }, "Side by side"),
				h("div", { class: "versus" }, [p, q].map((r) => h("a", { href: `#/result/${cid}/${r.pid}` },
					h("span", { class: "vs-name" }, r.name || "No name"), h("span", { class: "vs-score" }, fixed(r.total)), h("span", { class: "vs-note" }, `Grade ${r.grade}. ${outcome(r)}`))))),
			h("div", { class: "flow" },
				h("section", null, h("h2", null, "Score by category"), h("table", { class: "duel" }, heads(), h("tbody", null,
					Object.keys(p.categories).map((k) => row(`${p.categories[k].label} (${p.categories[k].max})`, p.categories[k].points, q.categories[k].points, fixed)),
					row("Wins", wins(p), wins(q), String), row("Titles", titles(p), titles(q), String), row("Total profit", total(p), total(q), money)))),
				h("section", null, h("h2", null, "Season by season"), h("table", { class: "duel years" }, heads(), h("tbody", null,
					Array.from({ length: count }, (_, i) => row(String(c.firstSeason + i), p.run.seasons[i], q.run.seasons[i], cell, false))))))),
	};
};
