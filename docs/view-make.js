import { CAPS, DIFFICULTIES, LIMITS, RESTRICTIONS, defId, defaultTitle, normalizeDef } from "./challenge.js";
import { badge } from "./art.js";
import { byline, photo, picture } from "./photos.js";
import { roster } from "./roster.js";
import { fixed, h, teamVars } from "./dom.js";
import { difficultyTag, parFor, site, store } from "./site.js";
import { message } from "./app.js";

const field = (id, label, control, hint) => h("div", { class: "field" }, h("label", { for: id }, label), control, hint && h("p", { class: "hint", id: `${id}-hint` }, hint));

export const makeView = async ({ signal, teamCode }) => {
	const bases = Object.entries(site.bases).sort(([, a], [, b]) => b.firstSeason - a.firstSeason || b.startingSeason - a.startingSeason);
	if (!bases.length) return message("No starting leagues", "Try again later.", h("a", { class: "btn", href: "#/" }, "All challenges"));
	const base = h("select", { id: "base", onchange: () => fillTeams() }, bases.map(([id, b]) => h("option", { value: id }, b.label)));
	const team = h("select", { id: "team", onchange: () => showTeam() });
	const profile = h("section", { class: "preview", "aria-live": "polite" });
	const side = h("aside", {class:"side-b"});
	const mobile = h("aside",{class:"mobile-preview"});
	const phone = matchMedia("(max-width:740px)");
	const position = () => (phone.matches ? mobile : side).append(profile);
	position();
	phone.addEventListener("change", position, {signal});
	let loading;
	signal.addEventListener("abort", () => loading?.abort(), { once: true });
	const expected = h("div",{class:"expected"});
	const benchmark = () => {
		const selection = {baseId:base.value, tid:Number(team.value), seasons:Number(seasons.value)};
		const average = parFor(selection);
		profile.querySelector(".teampreview .level")?.remove();
		const tag = difficultyTag(selection);
		if (tag) profile.querySelector(".teampreview").append(tag);
		expected.hidden = average === null;
		expected.replaceChildren(cap.value === "hard" ? "Computer's average with a soft cap" : "Computer's average, standard rules", h("b",null,average === null ? "" : fixed(average)));
	};
	const current = () => site.bases[base.value].teams.find((t) => t.tid === Number(team.value));
	const showTeam = () => {
		const t = current();
		updateTitle();
		loading?.abort();
		loading = new AbortController();
		const b = site.bases[base.value];
		// These source photos match both the club and the season of the save.
		const matching = { "2005-0": "shaq-lal", "2008-0": "durant-sea", "2019-0": "kawhi-tor" };
		const club = site.scenarios.find(c => c.id === matching[base.value] && c.team === t.name && photo(c));
		profile.replaceChildren(...[h("h2", null, t.name),
			h("div", {class:club ? "club-preview" : "club-emblem",vars:teamVars(t.colors)}, club && picture(club, "card"),badge(t)),
			h("div", { class: "teampreview" }, h("strong", null, `Rating ${Math.round(t.shownOvr ?? t.startOvr)}`)),
			roster({ ...t, file: b.file }, loading.signal), club && byline(club), expected].filter(Boolean));
		benchmark();
	};
	const fillTeams = () => {
		const b = site.bases[base.value], keep = b.teams.find((t) => t.abbrev === team.selectedOptions[0]?.dataset.abbrev);
		team.replaceChildren(...[...b.teams].sort((x, y) => x.name.localeCompare(y.name)).map((t) => h("option", { value: String(t.tid), "data-abbrev": t.abbrev }, t.name)));
		const initial = keep ?? b.teams.find(t=>t.abbrev === teamCode);
		if (initial) team.value = String(initial.tid);
		showTeam();
	};
	const seasons = h("input", { id: "seasons", type: "number", min: 1, max: 10, step: 1, required: true, value: "5", inputmode: "numeric", oninput: () => mark() });
	const quick = [3, 5, 10].map((n) => h("button", { type: "button", class: "btn small", onclick: () => {
		seasons.value = String(n);
		mark();
	} }, String(n)));
	const mark = () => {
		quick.forEach((b) => b.setAttribute("aria-pressed", String(b.textContent === seasons.value)));
		benchmark();
	};
	const options = (list) => list.map(([label, v]) => h("option", { value: String(v) }, label));
	const difficulty = h("select", { id: "difficulty" }, options(DIFFICULTIES));
	difficulty.value = "0";
	const cap = h("select", { id: "cap", onchange: () => { updateTitle(); benchmark(); } }, options(CAPS));
	const checks = RESTRICTIONS.map(([k, label, hint]) => h("label", { class: "choice" }, h("input", { type: "checkbox", name: k }), h("span", null, h("strong", null, label), hint && " " + hint)));
	const deadline = h("input", { id: "deadline", type: "date" });
	const title = h("input", { id: "title", maxlength: LIMITS.title });
	const tax = checks.find(label => label.querySelector("input").name === "challengeFiredLuxuryTax");
	let suggested;
	const updateTitle = () => {
		const next = defaultTitle(current().name, {salaryCapType:cap.value});
		if (!title.value || title.value === suggested) title.value = next;
		suggested = next;
		const input = tax.querySelector("input");
		input.disabled = cap.value !== "soft";
		if (input.disabled) input.checked = false;
		tax.querySelector("span").lastChild.textContent = input.disabled ? " No luxury tax with this cap setting." : "";
	};
	const story = h("textarea", { id: "story", maxlength: LIMITS.story, rows: 4 });
	const error = h("p", { class: "status error", role: "alert" });
	fillTeams();
	mark();
	const submit = (e) => {
		e.preventDefault();
		try {
			const [y, m, d] = deadline.value.split("-").map(Number);
			const def = normalizeDef({
				base: base.value, tid: Number(team.value), seasons: Number(seasons.value),
				rules: { difficulty: Number(difficulty.value), salaryCapType: cap.value, ...Object.fromEntries(checks.map((c) => c.querySelector("input")).map((i) => [i.name, i.checked])) },
				deadline: deadline.value ? new Date(y, m - 1, d, 23, 59, 59).getTime() : null, title: title.value, story: story.value,
			}, site.bases);
			store.saveCustom(def);
			location.hash = `#/challenge/${defId(def)}`;
		} catch (err) {
			error.textContent = err.message;
		}
	};
	return {
		title: "Create a challenge",
		body: h("div", { class:"columns builder" }, h("div", { class: "narrow" }, h("h1", { tabindex: "-1" }, "Create a challenge"),
			h("form", { class: "make", onsubmit: submit },
				h("section", null, h("h2", null, "Team"), h("div", { class: "settings" }, field("base", "Starting point", base), field("team", "Team", team)), mobile),
				h("section", null, h("h2", null, "Length and settings"),
					h("div", { class: "field" }, h("label", { for: "seasons" }, "Seasons (1 to 10)"), h("div", { class: "row", role: "group", "aria-label": "Seasons" }, seasons, quick)),
					h("div", { class: "settings" }, field("difficulty", "Game difficulty", difficulty), field("cap", "Salary cap", cap)), field("title", "Title", title), field("deadline", "Deadline (optional)", deadline, "Later results are marked late.")),
				h("details", { class: "details" }, h("summary", null, "More options"),
					h("fieldset", { class: "choices" }, h("legend", null, h("h2", null, "Restrictions")), checks),
					field("story", "Story (optional)", story)),
				error, h("button", { class: "btn primary big" }, "Create challenge"))),
			side),
	};
};
