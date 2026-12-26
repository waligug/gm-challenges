// The trade viewer: what each side got, and the win shares it gave its new team until the challenge ended.
import { badge } from "./art.js";
import { fixed, h, seasonName } from "./dom.js";
import { site } from "./site.js";

const MANY = ["Trail Blazers"];
const nickname = (name) => MANY.find((n) => name.endsWith(n)) ?? name.split(" ").at(-1);
const asset = (a) => typeof a === "string" ? { name: a } : a;
const sum = (list) => Math.round(list.reduce((n, a) => n + (asset(a).ws ?? 0), 0) * 10) / 10;
const known = (t) => [...t.got, ...t.gave].some((a) => asset(a).ws !== undefined);
const net = (t) => Math.round((sum(t.got) - sum(t.gave)) * 10) / 10;
const signed = (n) => (n > 0 ? "+" : n < 0 ? "−" : "") + fixed(Math.abs(n));
const shown = (n) => (n < 0 ? "−" : "") + fixed(Math.abs(n));
const when = (c, t) => t.summer || t.season < c.firstSeason ? "Summer " + t.season : seasonName(t.season) + " season";
const club = (c, abbrev) => abbrev === c.abbrev ? c : site.bases[c.baseId]?.teams.find((t) => t.abbrev === abbrev) ?? { name: abbrev, abbrev, colors: ["#003285", "#ffffff", "#bc111a"] };
const clubName = (team) => nickname(team.team ?? team.name);

export const tradeTotals = (r) => {
	const rated = r.trades.filter(known);
	if (!rated.length) return null;
	const order = [...rated].sort((a, b) => net(b) - net(a));
	return { net: Math.round(rated.reduce((n, t) => n + net(t), 0) * 10) / 10, best: net(order[0]) >= 1 ? order[0] : null, worst: net(order.at(-1)) <= -1 ? order.at(-1) : null };
};
const verdict = (c, t) => {
	const n = net(t), them = clubName(club(c, t.with));
	if (!known(t)) return null;
	if (Math.abs(n) < 1) return h("strong", { class: "trade-verdict even" }, "Even trade");
	return h("strong", { class: "trade-verdict " + (n > 0 ? "won" : "lost") }, `${n > 0 ? clubName(c) : them} won by ${fixed(Math.abs(n))}`);
};

const tier = (ovr) => ovr >= 65 ? "star" : ovr >= 55 ? "starter" : ovr >= 45 ? "bench" : "deep";
const piece = (a, most) => {
	const { name, pos, ovr, age, ws, became, pick } = asset(a);
	const note = pick ? became ? "Became " + became : "Not drafted yet" : [pos, age && "age " + age].filter(Boolean).join(", ");
	return h("li", { class: "piece" },
		h("span", { class: "tile " + (ovr ? tier(ovr) : "pick"), title: ovr ? "Rating when traded" : null }, ovr ? [h("span", { class: "sr" }, "Rating "), ovr] : "Pick"),
		h("span", { class: "piece-name" }, h("strong", null, name), note && h("small", null, note)),
		ws !== undefined && (!pick || became) && h("span", { class: "piece-ws" }, h("b", null, shown(ws)), h("span", { class: "sr" }, " win shares"),
			h("i", { "aria-hidden": "true" }, h("i", { vars: { w: most > 0 ? Math.max(0, ws) / most : 0 } }))));
};
const side = (team, assets, rated, most, winner) => h("div", { class: "trade-side" + (winner ? " winner" : "") },
	h("h4", null, badge(team), h("span", null, clubName(team) + " got"), rated && h("b", null, shown(sum(assets)))),
	assets.length ? h("ul", null, [...assets].sort((a, b) => (asset(b).ws ?? -9) - (asset(a).ws ?? -9) || (asset(b).ovr ?? 0) - (asset(a).ovr ?? 0)).map((a) => piece(a, most))) : h("p", null, "Nothing"));

const card = (c, t, label) => {
	const rated = known(t), n = net(t);
	const most = Math.max(...[...t.got, ...t.gave].map((a) => asset(a).ws ?? 0));
	return h("li", { class: "deal" + (label ? " tagged" : "") },
		h("h3", null, label && h("em", null, label), h("span", null, when(c, t)), verdict(c, t)),
		h("div", { class: "trade-sides" }, side(c, t.got, rated, most, rated && n >= 1), side(club(c, t.with), t.gave, rated, most, rated && n <= -1)));
};

const explain = "Win shares for the new team, regular season, through the end of the challenge. The square is the player's rating when traded.";
export const tradeViewer = (c, r) => {
	if (!r.trades.length) return null;
	const totals = tradeTotals(r);
	const { best, worst } = totals ?? {};
	const rest = r.trades.filter((t) => t !== best);
	return h("section", { class: "trade-room" },
		h("h2", null, h("span", null, "Trades"), totals && h("span", { class: "trade-net" }, "Net win shares ", h("b", null, signed(totals.net)))),
		totals && h("p", { class: "trade-key" }, explain),
		best && h("ul", { class: "deals lead" }, card(c, best, "Best trade")),
		rest.length > 0 && h("ul", { class: "deals" }, rest.map((t) => card(c, t, t === worst && "Worst trade"))));
};

// Two GMs on the same challenge: whose deals worked out better
export const tradeDuel = (c, players) => {
	const rows = players.map((r) => ({ r, totals: tradeTotals(r) }));
	if (!rows.some((x) => x.totals)) return null;
	const top = Math.max(...rows.map((x) => x.totals?.net ?? -Infinity));
	const single = rows.filter((x) => x.totals?.net === top).length === 1;
	return h("section", { class: "trade-room duel" },
		h("h2", null, h("span", null, "Best trades")),
		h("p", { class: "trade-key" }, explain),
		h("div", { class: "duel-sides" }, rows.map(({ r, totals }) => h("div", null,
			h("h3", { class: "duel-gm" + (single && totals?.net === top ? " winner" : "") }, h("span", null, r.name),
				totals && h("span", null, "Net ", h("b", null, signed(totals.net)))),
			totals?.best ? h("ul", { class: "deals" }, card(c, totals.best)) : h("p", null, r.trades.length ? "No winning trades" : "No trades")))));
};

export const bestTradeLine = (c, r) => {
	const best = tradeTotals(r)?.best;
	if (!best) return "";
	const star = [...best.got].map(asset).sort((a, b) => (b.ws ?? 0) - (a.ws ?? 0))[0];
	return `Best trade: ${star.became ?? star.name} from the ${clubName(club(c, best.with))} (${signed(net(best))} win shares)`;
};
