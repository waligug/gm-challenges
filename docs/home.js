import { search } from "./search.js";
import { fixed, h, ordinal, plural } from "./dom.js";
import { customChallenges, parFor, site, store } from "./site.js";
import { handoffHint, play, progressActions } from "./play.js";
import { feature } from "./view-challenge.js";
import { picture } from "./photos.js";
import { badge } from "./art.js";


const filter = { era: "all", q: "", team: "" };
export const resetFilters = () => Object.assign(filter, { era: "all", q: "", team: "" });

const card = ({ c, mine, friends, started, practice }) => {
	const href = `#/challenge/${c.id}`;
	return h("li", { class: "card" + (started && !mine ? " ongoing" : "") },
		h("a", { class: "headline", href }, h("span", { class: "thumbnail" }, picture(c, "card", true)), badge(c),
			h("span", null, h("strong", null, c.title),
				h("small", null, [
					c.custom && c.title.includes(c.team) ? c.year : c.year + " " + c.team,
					c.seasons !== 5 && !c.title.includes(plural(c.seasons, "season")) && plural(c.seasons, "season"),
				].filter(Boolean).join(" · "), h("span", { class: "phone-rank" }, "Starts ", ordinal(c.startRank))),
				(friends || (!mine && started) || practice) && h("small", { class: "state" }, [
					!mine && started && "In progress", friends && (mine ? plural(friends, "other GM") : "Waiting for your score"), practice && "Practice",
				].filter(Boolean).join(" · ")))),
		h("span", { class: "rank" }, ordinal(c.startRank)),
		mine ? h("a", { class: "scorelink", "aria-label": c.title + " score " + fixed(mine.total), href: `#/result/${c.id}/${mine.pid}` }, fixed(mine.total))
			: started ? progressActions(c) : play(c));
};

const featured = ["luka-dal","giannis-mil","brown-bos","kat-nyk","mj-chi","kd-okc","wemby-sas","heatles-mia","butler-gsw","kawhi-tor","dame-mil","kd-hou"];
const day = () => Math.floor(Date.now() / 86400000);
const daily = (entries) => {
	for (let i = 0; i < featured.length; i++) {
		const game = entries.find(e => e.c.id === featured[(day()+i)%featured.length] && !e.mine);
		if (game) return game;
	}
};
export const stories = (title, games) => games.length > 0 && h("section", {class:"stories"}, h("h2", null, title),
	games.map(c => h("a", {href:"#/challenge/"+c.id}, picture(c,"card",true), h("span", null,badge(c), c.title))));
export const rail = (lead) => {
	const state = store.read();
	const list = (title, items, note) => h("section", null, h("h2", null, title), note && h("div", { class:"avg-label" }, "Computer avg."),
		h("ul", { class: "leaders" }, items.slice(0, 5).map(({ c, stat, href }) =>
			h("li", null, h("a", { href: href ?? "#/challenge/" + c.id }, c.title),
				h("div", null, `${c.abbrev} · ${c.year}`, h("b", null, fixed(stat)))))));
	const stock = site.scenarios.map((c) => ({ c, stat: parFor(c) })).filter((e) => e.stat !== null).sort((a, b) => b.stat - a.stat);
	const slots = Math.min(5, Math.ceil(stock.length / 2));
	const scores = [...site.scenarios, ...customChallenges()].flatMap((c) => {
		const r = store.leaderboard(c, state).rows.find((p) => p.isMe);
		return r ? [{ c, stat: r.total, href: "#/result/" + c.id + "/" + r.pid }] : [];
	}).sort((a, b) => b.stat - a.stat);
	const top = scores.length > 0 && list("Your top scores", scores);
	if (!lead) return top;
	return [h("aside", { class: "left" },
		stock.length > 0 && [list("Easiest starts", stock.slice(0, slots), true), stock.length > slots && list("Hardest starts", stock.slice(slots).reverse(), true)]),
		h("aside", { class: "right" },
			h("section", { class: "how" }, h("h2", null, "How to play"),
				h("ol", null,
					h("li", null, h("b", null, "Play"), "Keep the original team and settings."),
					h("li", null, h("b", null, "Export"), "Use Tools > Export League after the last playoffs or if fired."),
					h("li", null, h("b", null, "Upload"), "Save one official score or a private practice run."))),
			top)];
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
	const list = h("ul", { class: "cards" });
	const latest = Object.values(site.bases).sort((a,b)=>b.startingSeason-a.startingSeason)[0];
	const clubs = new Map((latest?.teams ?? []).map(t => [t.name, {...t, team:t.name}]));
	for (const { c } of entries) clubs.set(c.team,c);
	const teams = [...clubs.values()].sort((a,b)=>a.team.localeCompare(b.team));
	const strip = h("div", {class:"teams",role:"group","aria-label":"Filter by team"}, teams.map(c=>
		h("button", { type:"button",title:c.team,"aria-label":c.team, onclick:()=>{
			const team = filter.team === c.team ? "" : c.team;
			resetFilters();
			filter.team = team;
			input.value = "";
			draw();
		}}, badge(c))));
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
	const hero = feature(lead.c, true);
	const cards = new Map(entries.map((e) => [e, card(e)]));
	const tip = h("div", { class: "hint" }, handoffHint());
	const more = h("button", { class: "btn more", onclick: () => {
		list.classList.remove("limited");
		more.hidden = true;
		list.children[12]?.querySelector("a").focus({ preventScroll: true });
	} });
	const labels = h("div", { class: "labels" }, h("span", null, "Team & season"), h("span", { class: "rank" }, "League rank"), h("span", null, "Game"));
	const draw = () => {
		const shown = search(entries.filter(({ c, mine, started, practice, friends }) =>
			filter.team ? c.team === filter.team : filter.era === "all" || c.era === filter.era || (filter.era === "my" && (mine || started || practice || friends))), filter.q);
		for (const button of strip.children) button.setAttribute("aria-pressed", String(filter.team === button.title));
		hero.hidden = !!filter.team || !!filter.q.trim() || filter.era !== "all";
		tip.hidden = !hero.hidden || !shown.some((e) => !e.mine && !e.started);
		const rest = shown.filter((e) => hero.hidden || e !== lead);
		if (!hero.hidden) rest.sort((a,b) => Number(waiting.includes(b)) - Number(waiting.includes(a)));
		list.replaceChildren(...rest.map((entry) => cards.get(entry)));
		more.hidden = hero.hidden || rest.length <= 12;
		more.textContent = "Show all " + shown.length;
		list.classList.toggle("limited", !more.hidden);
		if (!rest.length) list.append(h("li", { class: "empty" },
			filter.team ? ["No challenge yet for the " + filter.team + ". ", h("a",{href:"#/make/"+encodeURIComponent(clubs.get(filter.team).abbrev)}, "Create one")] : "No matching challenges", h("button", { class: "textbtn", onclick: () => { resetFilters(); document.querySelector(".filters input").value = ""; draw(); } }, "Show all challenges")));
		labels.hidden = !rest.length;
		count.textContent = filter.team || shown.length;
		for (const b of buttons) b.setAttribute("aria-pressed", String(!filter.team && b.dataset.era === filter.era));
	};
	const buttons = eras.map(([id, label]) => h("button", { type: "button", "data-era": id, onclick: () => {
		filter.era = id; filter.team = "";
		draw();
	} }, label));
	draw();
	return { title: "", body: h("div", null, h("div", {class:"team-picker"}, h("b",null, "Pick a team"), strip, scroll), h("div", { class: "home" },
		h("div", { class: "center" },
			h("p", { class: "intro" }, h("b", null, "Basketball GM"), " is free to play in your browser. Rebuild a team, export it ", h("span",{class:"phone-help"},"from Tools > Export League "), "and upload it here to compare scores with friends."),
			hero,
			h("section", { class: "index" },
				h("h2", null, "Challenges ", count),
				h("div", { class: "filters" },
					h("div", { class: "tabs", role: "group", "aria-label": "Filter challenges" }, buttons),
					input),
				tip, labels, list, more)),
		rail(lead.c))) };
};
