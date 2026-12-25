import { h } from "./dom.js";
import { ROOT, runJob } from "./site.js";

export const roster = (c, signal) => {
	if (c.rules?.challengeNoRatings) return h("p", null, "Player ratings hidden");
	const table = (stars) => h("table", { class: "roster" },
		h("thead", null, h("tr", null, ["Player", "Age", "Rating"].map((t) => h("th", { scope: "col" }, t)))),
		h("tbody", null, stars.map((p) => h("tr", null, h("th", { scope: "row" }, p.name), h("td", null, p.age), h("td", null, p.ovr)))));
	if (c.stars?.length) return table(c.stars);
	if (!c.file) return null;
	const box = h("div", null, h("p", null, "Loading players…"));
	runJob({ job: "roster", challenge: { tid: c.tid }, url: new URL(c.file, ROOT).href }, () => {}, signal)
		.then((players) => box.replaceChildren(table(players)))
		.catch(() => { if (!signal.aborted) box.textContent = "Roster unavailable."; });
	return box;
};
