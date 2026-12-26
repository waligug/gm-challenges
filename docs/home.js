import { search } from "./search.js";
import { seasonName, fixed, h, plural } from "./dom.js";
import { customChallenges, difficultyTag, parFor, site, store } from "./site.js";
import { play, progressActions, steps } from "./play.js";
import { feature } from "./view-challenge.js";
import { picture, byline } from "./photos.js";
import { badge } from "./art.js";


const filter = { era: "all", q: "", team: "" };
export const resetFilters = () => Object.assign(filter, { era: "all", q: "", team: "" });

const action = ({c,mine,started}) => mine
	? h("a", {class:"scorelink",href:`#/result/${c.id}/${mine.pid}`, "aria-label":c.title+" score "+fixed(mine.total)},fixed(mine.total))
	: started ? progressActions(c) : play(c,"Play","textbtn play");

const illustration = c => h("figure", {class:"story-photo"}, picture(c,"card",true), byline(c,true));

const story = (entry, photo) => {
	const {c} = entry, href = "#/challenge/"+c.id;
	return h("article",{class:"front-story"}, photo && illustration(c),
		h("h3",null,h("a",{href},c.title)),
		h("p",null,c.tagline),
		h("div",{class:"story-links"},action(entry),h("a",{href},"Details")));
};

const entryRow = (entry, opener) => {
	const {c,mine,started,friends,practice} = entry;
	const status = [friends && (mine ? plural(friends,"other GM") : "Waiting for your score"),
		!mine && started && "In progress", practice && "Recap"].filter(Boolean).join(" · ");
	return h("li",{class:opener ? "entry opener" : "entry"},
		opener && illustration(c),
		h("div",{class:"listing"},
			h("a",{class:"headline",href:"#/challenge/"+c.id},c.title),
			opener && (c.tagline || c.story) && h("p",null,c.tagline || c.story),
			h("small",null,seasonName(c.firstSeason)+" "+c.team,c.seasons!==5 && " · "+plural(c.seasons,"season")),
			status && h("small",{class:"state"},status)),
		h("div",{class:"entry-action"},difficultyTag(c),action(entry)));
};

export const shortList = entries => h("ul",{class:"short-list"},entries.map(e=>entryRow(e,true)));

const featured = ["luka-dal","giannis-mil","brown-bos","kat-nyk","mj-chi","kd-okc","wemby-sas","heatles-mia","butler-gsw","kawhi-tor","dame-mil","kd-hou"];
const day = () => Math.floor(Date.now() / 86400000);
const daily = (entries) => {
	for (let i = 0; i < featured.length; i++) {
		const game = entries.find(e => e.c.id === featured[(day()+i)%featured.length] && !e.mine);
		if (game) return game;
	}
};
const rails = () => {
	const stock = site.scenarios.map((c) => ({ c, stat: parFor(c) })).filter((e) => e.stat !== null).sort((a, b) => b.stat - a.stat);
	const slots = Math.min(5, Math.ceil(stock.length / 2));
	const list = (title, items) => items.length > 0 && h("section", null, h("h2", null, title), illustration((items.find(({c})=>c.id!=="dame-por") ?? items[0]).c),
		h("ul", { class: "leaders" }, items.slice(0, 5).map(({ c }) =>
			h("li", null, h("a", { href: "#/challenge/" + c.id }, c.title),
				h("div", null, badge(c), seasonName(c.firstSeason)+" "+c.abbrev)))));
	return stock.length > 0 && h("aside", { class:"ranks" },
		list("Easy starts", stock.slice(0, slots)), list("Hard starts", stock.slice(slots).reverse()));
};

export const homeView = ({signal}) => {
	const customs = customChallenges();
	const state = store.read();
	const entries = [...customs, ...site.scenarios].map((c) => {
		const { unlocked, rows } = store.leaderboard(c, state);
		const mine = rows.find((r) => r.isMe);
		return { c, mine, friends: rows.length - Number(unlocked) || false,
			started: state.started[c.id], practice: !!state.practice[c.id]?.length };
	});
	const active = entries.filter((e) => e.started && !e.mine).sort((a, b) => b.started.at - a.started.at);
	const waiting = entries.filter((e) => e.friends && !e.mine);
	const lead = active[0] ?? waiting[0] ?? daily(entries) ?? entries.find((e) => !e.mine && !e.c.custom) ?? entries[0];
	const eras = [["all","All"], ["recent","Recent"], ["classic","Classics"]];
	if (customs.length) eras.push(["custom","Custom"]);
	if (entries.some((e) => e.mine || e.started || e.practice || e.friends)) eras.push(["my","My games"]);
	if (!eras.some(([id]) => id === filter.era)) filter.era = "all";
	const list = h("div", { class: "catalog" });
	const latest = Object.values(site.bases).sort((a,b)=>b.startingSeason-a.startingSeason)[0];
	const clubs = new Map((latest?.teams ?? []).map(t => [t.name, {...t, team:t.name}]));
	for (const { c } of entries) clubs.set(c.team,c);
	const teams = [...clubs.values()].sort((a,b)=>a.team.localeCompare(b.team));
	const choose = (team) => {
		resetFilters();
		filter.team = team;
		input.value = "";
		draw();
	};
	const menu = h("select", { class:"team-menu", "aria-label":"Pick a team", onchange:()=>choose(menu.value) },
		h("option", {value:""}, "All teams"), teams.map(c=>h("option", {value:c.team}, c.team)));
	const strip = h("div", {class:"teams",role:"group","aria-label":"Filter by team"}, teams.map(c=>
		h("button", { type:"button",title:c.team,"aria-label":c.team, onclick:()=>choose(filter.team === c.team ? "" : c.team)}, badge(c))));
	const scroll = h("button", {type:"button",class:"scroll-teams","aria-label":"Scroll teams right", onclick:()=>{
		const end = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 2;
		strip.scrollLeft = end ? 0 : strip.scrollLeft + Math.max(144, strip.clientWidth - 45);
	}}, "›");
	const setScroll = () => {
		const end = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 2;
		scroll.hidden = strip.scrollWidth <= strip.clientWidth;
		scroll.textContent = end ? "‹" : "›";
		scroll.setAttribute("aria-label", end ? "Back to first team" : "Scroll teams right");
	};
	strip.addEventListener("scroll", setScroll);
	const resize = new ResizeObserver(setScroll);
	resize.observe(strip);
	signal.addEventListener("abort",()=>resize.disconnect(),{once:true});
	const input = h("input", { type:"search","aria-label":"Search challenges",placeholder:"Team, player or year", value:filter.q,oninput:()=>{
		filter.team = "";
		filter.q = input.value;
		draw();
	}});
	const count = h("span", { role: "status" });
	const pool = entries.filter(e=>e!==lead && !e.c.custom && !e.mine && !e.started && !e.friends && e.c.tagline);
	const stories = Array.from({length:Math.min(3,pool.length)},(_,i)=>pool[(day()*3+i)%pool.length]);
	const edition = h("div",{class:"edition"},feature(lead.c,true),
		stories.map((e,i)=>story(e,i===1)), !lead.mine && steps(lead.c,true));
	let expanded = false;
	const more = h("button", {class:"btn more",onclick:()=>{
		const shown = new Set([...list.querySelectorAll(".headline")].map(a=>a.href));
		expanded = true;
		draw();
		[...list.querySelectorAll(".headline")].find(a=>!shown.has(a.href))?.focus();
	}});
	const group = (heading,items,limit) => {
		if (!items.length) return null;
		return h("section",{class:"catalog-group"},h("h3",null,heading),
			items.length<=3 && edition.hidden ? shortList(items) : h("ul",null,items.slice(0,limit).map((entry,i)=>entryRow(entry,i===0))));
	};
	const draw = () => {
		const shown = search(entries.filter(({ c, mine, started, practice, friends }) =>
			filter.team ? c.team === filter.team : filter.era === "all" || c.era === filter.era || (filter.era === "my" && (mine || started || practice || friends))), filter.q);
		menu.value = filter.team;
		for (const button of strip.children) button.setAttribute("aria-pressed", String(filter.team === button.title));
		const flat = !!filter.team || !!filter.q.trim() || filter.era==="my";
		edition.hidden = flat || filter.era!=="all";
		const rest = edition.hidden ? shown : shown.filter(e=>e!==lead && !stories.includes(e));
		if (!edition.hidden) rest.sort((a,b)=>Number(waiting.includes(b))-Number(waiting.includes(a)));
		const groups = [
			["Recent",rest.filter(e=>!e.c.custom && e.c.era!=="classic")],
			["Classics",rest.filter(e=>!e.c.custom && e.c.era==="classic")],
			["Custom",rest.filter(e=>e.c.custom)]
		].filter(([,items])=>items.length);
		// Divide the first twelve slots among the available groups.
		const limits = groups.map(()=>0);
		if (!flat) for (let n=0; n<Math.min(12,rest.length);) {
			for (const [i,[,items]] of groups.entries()) if (limits[i]<items.length && n<12) {
				limits[i]++;
				n++;
			}
		}
		more.hidden = edition.hidden || expanded || rest.length<=12;
		more.textContent = "Show all " + shown.length;
		list.classList.toggle("flat",flat);
		list.classList.toggle("expanded", !flat && (expanded || edition.hidden || groups.length !== 2));
		list.replaceChildren(...(flat ? [rest.length<=3 ? shortList(rest) : h("ul",null,rest.map(e=>entryRow(e,false)))] :
			groups.map(([heading,items],i)=>group(heading,items,more.hidden ? items.length : limits[i]))));
		if (!rest.length) list.append(h("div", { class: "empty" },
			filter.team ? ["No challenge yet for the " + filter.team + ". ", h("a",{href:"#/make/"+encodeURIComponent(clubs.get(filter.team).abbrev)}, "Create one")] : "No matching challenges", h("button", { class: "textbtn", onclick: () => { resetFilters(); input.value = ""; draw(); } }, "Show all challenges")),
			h("h3",null,"Other challenges"),shortList([lead,...stories].slice(0,3)));
		count.textContent = filter.team || shown.length;
		for (const b of buttons) b.setAttribute("aria-pressed", String(!filter.team && b.dataset.era === filter.era));
	};
	const buttons = eras.map(([id, label]) => h("button", { type: "button", "data-era": id, onclick: () => {
		filter.era = id; filter.team = "";
		draw();
	} }, label));
	draw();
	return { title: "", body: h("div", null, h("div", {class:"team-picker"}, h("b",null, "Pick a team"), strip, scroll, menu), h("div", { class: "home" },
		h("div", { class: "center" },
			h("div",{class:"front-intro"},h("p",{class:"intro"},"Rebuild a real NBA team in ",h("b",null,"Basketball GM")," and compare scores with friends."),
				input),
			edition),
		rails(),
		h("section", { class: "index" },
				h("h2", null, "Challenges ", count),
				h("div", { class: "filters" },
					h("div", { class: "tabs", role: "group", "aria-label": "Filter challenges" }, buttons)),
				list, more))) };
};
