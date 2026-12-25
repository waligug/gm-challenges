import { CAPS, DIFFICULTIES, LIMITS, RESTRICTIONS, defId, normalizeDef } from "./challenge.js";
import { scene } from "./scenes.js";
import { roster } from "./roster.js";
import { jersey } from "./art.js";
import { h, ordinal } from "./dom.js";
import { site, store } from "./site.js";
import { message } from "./app.js";

const field = (id, label, control, hint) => h("div", { class: "field" }, h("label", { for: id }, label), control, hint && h("p", { class: "hint", id: `${id}-hint` }, hint));

export const makeView = async ({ signal }) => {
	const bases = Object.entries(site.bases).sort(([, a], [, b]) => b.firstSeason - a.firstSeason || b.startingSeason - a.startingSeason);
	if (!bases.length) return message("Nothing to build from yet", "The starting leagues aren't available right now.", h("a", { class: "btn", href: "#/" }, "All challenges"));
	const base = h("select", { id: "base", onchange: () => fillTeams() }, bases.map(([id, b]) => h("option", { value: id }, b.label)));
	const team = h("select", { id: "team", onchange: () => showTeam() });
	const preview = h("div", { class: "teampreview", "aria-live": "polite" });
	const profile = h("section");
	let loading;
	signal.addEventListener("abort", () => loading?.abort(), { once: true });
	const current = () => site.bases[base.value].teams.find((t) => t.tid === Number(team.value));
	const showTeam = () => {
		const t = current();
		loading?.abort();
		loading = new AbortController();
		const b = site.bases[base.value];
		profile.replaceChildren(h("h2", null, t.name), scene({ ...t, year: b.startingSeason }, { size: "card" }),
			roster({ ...t, file: b.file }, loading.signal));
		preview.replaceChildren(jersey(t), h("span", null, h("strong", null, `Rating ${Math.round(t.startOvr)}`), ` · Starts ${ordinal(t.startRank)} of ${b.teams.length}`));
	};
	const fillTeams = () => {
		const b = site.bases[base.value], keep = b.teams.find((t) => t.abbrev === team.selectedOptions[0]?.dataset.abbrev);
		team.replaceChildren(...[...b.teams].sort((x, y) => x.name.localeCompare(y.name)).map((t) => h("option", { value: String(t.tid), "data-abbrev": t.abbrev }, t.name)));
		if (keep) team.value = String(keep.tid);
		showTeam();
	};
	const seasons = h("input", { id: "seasons", type: "number", min: 1, max: 10, step: 1, required: true, value: "5", inputmode: "numeric", oninput: () => mark() });
	const quick = [3, 5, 10].map((n) => h("button", { type: "button", class: "btn small", onclick: () => {
		seasons.value = String(n);
		mark();
	} }, String(n)));
	const mark = () => quick.forEach((b) => b.setAttribute("aria-pressed", String(b.textContent === seasons.value)));
	const options = (list) => list.map(([label, v]) => h("option", { value: String(v) }, label));
	const difficulty = h("select", { id: "difficulty" }, options(DIFFICULTIES));
	difficulty.value = "0";
	const cap = h("select", { id: "cap" }, options(CAPS));
	const checks = RESTRICTIONS.map(([k, label, hint]) => h("label", { class: "choice" }, h("input", { type: "checkbox", name: k }), h("span", null, h("strong", null, label), hint && " " + hint)));
	const deadline = h("input", { id: "deadline", type: "date" });
	const title = h("input", { id: "title", maxlength: LIMITS.title });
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
		title: "Make your own",
		rail: h("aside", null, profile),
		body: h("div", { class: "narrow" }, h("h1", { tabindex: "-1" }, "Make your own"),
			h("p", { class: "lede" }, "Choose a starting point, then invite your friends."),
			h("form", { class: "make", onsubmit: submit },
				h("section", null, h("h2", null, "Team"), h("div", { class: "settings" }, field("base", "Starting point", base), field("team", "Team", team)), preview),
				h("section", null, h("h2", null, "Length and settings"),
					h("div", { class: "field" }, h("label", { for: "seasons" }, "Seasons (1 to 10)"), h("div", { class: "row", role: "group", "aria-label": "Seasons" }, seasons, quick)),
					h("div", { class: "settings" }, field("difficulty", "Difficulty", difficulty), field("cap", "Salary cap", cap)), field("deadline", "Deadline (optional)", deadline, "Results uploaded after this day are marked late.")),
				h("details", { class: "details" }, h("summary", null, "More options"),
					h("fieldset", { class: "choices" }, h("legend", null, h("h2", null, "Restrictions")), checks),
					field("title", "Title (optional)", title), field("story", "Story (optional)", story)),
				error, h("button", { class: "btn primary big" }, "Create challenge"))),
	};
};
