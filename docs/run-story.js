import { fixed, plural, record, seasonName } from "./dom.js";
import { playoffValue, winPct } from "./lib/score.js";
import { finishLabel } from "./playoffs.js";

export const who = r => r.name && r.name !== "No name" ? r.name : "";
export const isTitle = s => s.playoffRoundsWon >= s.numPlayoffRounds;
const best = (rows, value) => rows.reduce((a,b)=>!a || value(b)>value(a) ? b : a, null);
const count = ["zero","one","two","three","four","five","six","seven","eight","nine","ten"];

export const runFacts = r => {
	const rows = r.run.seasons;
	const sum = k => rows.reduce((n,s)=>n+(s[k] ?? 0),0);
	const titles = rows.filter(isTitle);
	const peak = best(rows,playoffValue);
	return {
		record:record({won:sum("won"),lost:sum("lost"),otl:sum("otl"),tied:sum("tied")}),
		titles,peak,finish:titles.length ? plural(titles.length,"title") : peak ? finishLabel(peak) : "No completed seasons"
	};
};

export const runStory = (c,r,avg) => {
	const rows = r.run.seasons, n = rows.length, name = who(r);
	const {titles,peak,record:total} = runFacts(r);
	const club = c.team.endsWith("Trail Blazers") ? "Trail Blazers" : c.team.split(" ").at(-1);
	const subject = name ? name+"'s "+club : "The "+club;
	const duration = count[n]+(n===1 ? " season" : " seasons");
	const years = rows.filter(s=>playoffValue(s)===playoffValue(peak)).map(s=>String(s.season));
	const when = years.length <= 3 ? new Intl.ListFormat("en").format(years) : "";
	let headline;
	if (!titles.length && r.fired) headline = club+" fire "+(name || "their GM")+(n ? " after "+duration : " before the end of the season");
	else if (titles.length>1) headline = club+" win "+count[titles.length]+" titles";
	else if (titles.length) headline = club+" win the "+titles[0].season+" title";
	else if (peak.playoffRoundsWon<0) headline = club+" miss the playoffs"+(n===2 ? " in both seasons" : n>1 ? " in all "+duration : "");
	else if (peak.playoffRoundsWon===peak.numPlayoffRounds-1) headline = club+(when ? " lose the "+when+" Finals" : " lose "+count[years.length]+" Finals");
	else {
		const round = peak.playoffRoundsWon===peak.numPlayoffRounds-2 ? "the conference finals" : "round "+(peak.playoffRoundsWon+1);
		headline = club+" lose in "+round+(when ? " in "+when : " "+count[years.length]+" times");
	}
	const summary = n ? subject+" went "+total+(r.fired ? "" : n>1 ? " over "+duration : " in "+seasonName(rows[0].season))+
		(avg===null ? "" : " and finished "+margin(r.total,avg))+"." : "The team did not complete a season.";
	let detail = "";
	if (titles.length && r.fired) detail = "The team fired "+(name || "its GM")+" after "+duration+".";
	else if (titles.length>1) detail = "They won in "+new Intl.ListFormat("en").format(titles.map(s=>String(s.season)))+".";
	else if (n>1) {
		const top = best(rows,winPct);
		detail = "Their best record was "+record(top)+" in "+seasonName(top.season)+".";
	} else if (n && rows[0].ovrEnd!=null) detail = "The team finished with a rating of "+Math.round(rows[0].ovrEnd)+".";
	return {headline, summary:[summary,detail].filter(Boolean).join(" ")};
};

const margin = (score,avg) => {
	const gap = Math.round((score-avg)*10)/10;
	if (!gap) return "level with the computer’s average";
	return fixed(Math.abs(gap))+(Math.abs(gap)===1 ? " point" : " points")+(gap>0 ? " above" : " below")+" the computer’s average";
};
