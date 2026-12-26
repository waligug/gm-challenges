import { h, record, money } from "./dom.js";
import { finish } from "./playoffs.js";
import { playoffLabel } from "./lib/score.js";

// A wide season log is split at five on phones and at ten on desktop.
export const lineScore = (c, players) => {
	const solo = players.length === 1;
	const count = solo ? players[0].run.seasons.length : c.seasons;
	if (!count) return null;
	const table = (from, length) => {
		const years = Array.from({length},(_,i)=>from+i);
		const cells = (label, render, cls) => h("tr",{class:cls},h("th",{scope:"row"},label),years.map(i=>render(i)));
		const stat = (label,key,format=String) => cells(label,i=>{
			const value = key(players[0].run.seasons[i]);
			return h("td",null,value == null ? "-" : format(value));
		},"season-stat");
		const row = p => cells(solo ? "Record" : p.name,i=>{
			const year = p.run.seasons[i];
			if (!year) return h("td",null,"-");
			const top = key => {
				const wins = players.map(r=>r.run.seasons[i]?.[key]).filter(Number.isFinite);
				return wins.length>1 && year[key]===Math.max(...wins) && wins.filter(w=>w===year[key]).length===1;
			};
			const star = key => top(key) && h("span",{class:"star", title:"Best"},"★");
			return h("td", {class:playoffLabel(year)==="Champions" ? "champ" : null},
				h("strong",null,star("won"),record(year)),h("div",null,star("playoffRoundsWon"),finish(year,true)));
		},"year");
		return h("table",{class:"seasons", "aria-label":"Season by season"},
			h("thead",null,h("tr",null,h("th",{scope:"col"},solo?"Season":"GM"), years.map(i=>h("th",{scope:"col"},c.firstSeason+i)))),
			h("tbody",{class:"years expanded"},players.map(row),solo && [
				stat("Rating",s=>s.ovrEnd,Math.round),stat("Profit",s=>s.revenue-s.expense,money)]));
	};
	const chunks = [];
	for (let i=0;i<count;i+=5) chunks.push(table(i,Math.min(5,count-i)));
	const wrap = h("section",{class:"line-score"},h("h2",null,"Season by season"),
		h("div",{class:"year-groups"},chunks));
	if (solo) return wrap;
	return h("details",{class:"paired-log",open:!matchMedia("(max-width:740px)").matches},
		h("summary",null,"Season by season"),wrap);
};
