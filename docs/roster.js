import { h } from "./dom.js";
import { ROOT, runJob } from "./site.js";

const leaders = players => {
	const ranked = [...players].sort((a,b)=>b.ovr-a.ovr);
	return h("div",{class:"roster lineup-cards"},
		h("ol",null,ranked.slice(0,3).map((p,i)=>h("li",null,
			h("span",{class:"player-no"},"#" + (i+1)),h("strong",null,p.name),h("small",null,"Age " + p.age),
			h("b",null,p.ovr,h("small",null,"Rating"))))),
		h("ul",null,ranked.slice(3).map((p,i)=>h("li",null,h("span",null,"#" + (i+4)),h("strong",null,p.name),h("small",null,"Age "+p.age),h("b",null,p.ovr)))));
};

export const roster = (c, signal, cards=false) => {
	if (c.rules?.challengeNoRatings) return h("p", null, "Player ratings hidden");
	const table = (stars) => cards ? leaders(stars) : h("table", { class: "roster" },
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
