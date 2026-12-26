import { winPct } from "./lib/score.js";
import { seasonName, h, fixed, record, plural } from "./dom.js";
import { site, customChallenges, store } from "./site.js";
import { lastSeason } from "./challenge.js";
import { progressActions } from "./play.js";
import { badge } from "./art.js";
import { picture } from "./photos.js";
import { pair, scoreLink } from "./board.js";
import { finish, cup } from "./playoffs.js";
import { trophy } from "./scenes.js";

export const myGames = () => {
	const state = store.read();
	return [...customChallenges(), ...site.scenarios].map(c => {
		const {rows} = store.leaderboard(c,state);
		const mine = rows.find(r => r.isMe);
		const practice = state.practice[c.id]?.[0], started = state.started[c.id];
		return { c, mine, rows, started, practice, at:Math.max(mine?.at ?? 0, practice?.at ?? 0, started?.at ?? 0) };
	}).filter(g => g.at || g.c.custom || g.rows.length).sort((a,b) => b.at - a.at);
};

export const gameList = games => h("section", {class:"games"}, h("h2",null,"Your games"),
	h("ul",null,games.map(({c,mine,rows,started,practice}) => {
		const pending = !mine && rows.length > 0;
		const game = "#/challenge/" + c.id;
		return h("li",null,
			h("a",{href:game,class:"game-title"}, c.custom ? badge(c) : h("span",{class:"game-photo"},picture(c,"card",true)),
				h("span",null,c.title, h("small",null,seasonName(c.firstSeason) + " " + c.team))),
			h("div", {class:"game-state"},
				mine ? h("a",{href:"#/result/"+c.id+"/"+mine.pid},fixed(mine.total), mine.fired && " · Fired") :
				(started || pending || !practice) && h("a",{href:game}, started ? "In progress" : pending ? "Waiting for you" : "Ready to play"),
				practice && h("a",{href:"#/practice/"+c.id+"/"+practice.at},"Practice report")));
	})));

export const seasonLog = games => {
	const played = games.filter(g => g.mine?.run.seasons.length).sort((a,b) => b.mine.at - a.mine.at);
	if (!played.length) return null;
	const select = h("select", {"aria-label":"Challenge for season log", onchange:()=>show(Number(select.value))},
		played.map(({c},i)=>h("option",{value:i}, c.title)));
	const body = h("tbody");
	const show = i => body.replaceChildren(...played[i].mine.run.seasons.map(s =>
		h("tr",null,h("th",{scope:"row"},seasonName(s.season)),h("td",null,record(s)),h("td",null,finish(s)),h("td",null,s.ovrEnd == null ? "-" : Math.round(s.ovrEnd)))));
	show(0);
	return h("section",{class:"season-history"},h("h2",null,"Your seasons"),
		played.length > 1 ? select : h("a",{href:scoreLink(played[0].c,played[0].mine)},played[0].c.title),
		h("table",null,h("thead",null,h("tr",null,["Season","Record","Playoffs","Rating"].map(n=>h("th",{scope:"col"},n)))),body));
};

export const profileSummary = games => {
	const active = games.find(g => !g.mine && g.started) ?? games.find(g => !g.mine && !g.practice);
	const years = games.flatMap(g=>g.mine?.run.seasons ?? []);
	const total = key => years.reduce((sum,season)=>sum+(season[key] ?? 0),0);
	const recordRow = (label,value) => h("tr",null,h("th",{scope:"row"},label),h("td",null,value));
	const c = active?.c;
	return [
		years.length > 0 && h("section",{class:"career"},h("h2",null,"Career totals"),
			h("table",null,h("tbody",null,recordRow("Seasons", years.length),
				recordRow("Record",record({won:total("won"),lost:total("lost"),otl:total("otl"),tied:total("tied")})),
				recordRow("Playoff trips",years.filter(s=>s.playoffRoundsWon>=0).length),
				recordRow("Series won",years.reduce((sum,s)=>sum+Math.max(0,s.playoffRoundsWon),0))))),
		highlights(games),
		active && h("section",{class:"on-deck"},h("h2",null,active.started ? "In progress" : "Next up"),
			picture(c,"card"),h("a",{href:"#/challenge/"+c.id},c.title),
			h("p",null,"Use Tools > Export League after the " + lastSeason(c) + " playoffs or if fired."),
			active.started ? progressActions(c) : h("a",{href:"#/challenge/"+c.id},"View challenge"))];
};

export const highlights = games => {
	const wins = [], years = [];
	for (const {c,mine,rows} of games) {
		if (!mine) continue;
		const href = scoreLink(c,mine);
		for (const season of mine.run.seasons) years.push({c,season,href});
		for (const r of rows) {
			if (!r.isMe && mine.rank < r.rank && mine.total > r.total)
				wins.push({c,margin:mine.total-r.total, opponent:r.name, href:pair(c,mine,r)});
		}
	}
	const best = years.sort((a,b)=>winPct(b.season)-winPct(a.season))[0];
	const win = wins.sort((a,b)=>b.margin-a.margin)[0];
	const champs = years.filter(({season:s}) => s.playoffRoundsWon >= s.numPlayoffRounds);
	const link = (item,label) => h("a",{href:item.href}, label, h("small",null,item.c.title));
	return [
		champs.length > 0 && h("section",{class:"trophy-case"},h("h2",null,"Trophy case"),trophy(),
			h("ul",{class:"leaders"}, champs.map(y=>h("li",null,cup(),link(y,seasonName(y.season.season) + " " + y.c.abbrev))))),
		best && h("section",{class:"highlights"},h("h2",null,"Personal bests"),
			h("h3",null,"Best season"),link(best,seasonName(best.season.season) + " " + best.c.abbrev + " · " + record(best.season)),
			win && [h("h3",null,"Biggest win"),link(win,plural(Number(fixed(win.margin)),"point") + " over " + win.opponent)])];
};
