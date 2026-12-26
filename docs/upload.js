import { LIMITS, lastSeason, unpackDef } from "./challenge.js";
import { seasonName, fixed, h, plural } from "./dom.js";
import { ROOT, find, fromDef, markStarted, parFor, runJob, site, startCheck, store } from "./site.js";
import { packResult, scored, unpackResult } from "./store.js";
import { breakdown, scoreBlock } from "./view-result.js";

const dialog = document.querySelector("#review");
const picker = document.querySelector("#league-file");
const trigger = document.querySelector("#upload");
const title = h("h2", { id: "upload-title" });
const status = h("p", { role: "status" });
const body = h("div");
const close = h("button", { class: "close", onclick: () => dialog.close() }, "Close");
dialog.append(h("div", { class: "bar" }, title, close), status, body);

const saveOptions = (c, a) => {
	const locked = store.mine(c.id);
	const seen = !locked && store.seen(c, a);
	const official = !locked && !seen && !a.errors.length;
	const name = h("input", { id: "player-name", maxlength: LIMITS.name, autocomplete: "nickname", required: official, value:store.me.name || "" });
	const save = (kind) => {
		try {
			if (kind === "official" && !store.me.name) store.setName(name.value);
			const rec = kind === "official" ? store.saveOfficial(c, a) : store.savePractice(c, a, Date.now(), name.value);
			site.flash = a.warnings;
			dialog.close();
			location.hash = kind === "official" ? `#/result/${c.id}/${rec.pid}` : `#/practice/${c.id}/${rec.at}`;
		} catch (e) {
			status.textContent = e.message;
			status.className = "error";
		}
	};
	return h("form", { onsubmit: (e) => { e.preventDefault(); save(official ? "official" : "practice"); } },
		locked && h("p", {class:"notice"}, "Official score: ",
			h("a", {href:`#/result/${c.id}/${locked.pid}/report`, onclick:()=>dialog.close()}, fixed(scored(locked,c).total))),
		seen && h("p", {class:"notice"}, "You’ve already seen this score."),
		official && store.me.name && h("p",{class:"saving-as"},"Saving as ",h("b",null,store.me.name)),
		official && h("p",null,"You'll see your score after saving"),
		(!official || !store.me.name) && h("div", { class: "field" }, h("label", { for: name.id }, official ? "Leaderboard name" : "Name (optional)"), name,
			official && h("small",null,"Optional for a recap")),
		h("div", { class: "save-options" },
			official && h("div", null, h("button", { class: "btn primary" }, "Save official score"),h("small",null,"This can't be changed")),
			h("div", null, h("button", { type: "button", class: "btn", onclick: () => save("practice") }, "Get recap"),
				h("small", null, official ? "Not on the leaderboard, even later" : "Not on the leaderboard"))));
};

const review = (c, a) => {
	title.textContent = c.title;
	status.className = "status";
	status.textContent = "";
	const errors = a.errors.filter((t) => !a.start || !t.startsWith("Only "));
	body.append(h("p", { class: "teamline" }, seasonName(c.firstSeason), " ", c.team, a.usable && ", " + plural(a.run.seasons.length, "season")));
	if (a.start && !a.start.ok) body.append(startCheck(a.start));
	if (a.errors.length) body.append(h("div", { class: "notice bad", role: "alert" },
		h("strong", null, a.usable ? "Recap only" : "Can't score this file"), errors.map((e) => h("p", null, e))));
	if (!a.usable) return body.append(...retry());
	body.append(...a.warnings.map((w) => h("p", { class: "notice" }, w)));
	// A finished run must be saved before any of its points are shown.
	if (a.final) {
		body.append(saveOptions(c, a));
		body.querySelector("#player-name")?.focus();
		return;
	}
	const played = a.run.seasons.length;
	if (!a.final) {
		markStarted(c, played);
		body.append(h("h3", { class: "sofar" }, played ? `${played} of ${plural(c.seasons, "season")} complete` : "No finished season yet"),
			h("p", null, `Upload again after the ${lastSeason(c)} playoffs.`));
		if (!played) return;
		body.append(h("p", null, "Current score"));
	}
	// Apply the same field and range checks used for incoming result links before rendering.
	const span = { ...c, seasons: played };
	const now = Date.now();
	const r = scored(unpackResult(packResult({ ...a, cid: c.id, pid: store.me.pid, at: now, u: now }), span), span);
	body.append(scoreBlock(r, parFor(c, span.seasons), c));
	const [bars, seasons, ...report] = breakdown(r, c);
	body.append(bars);
	bars.querySelector(".total")?.remove();
	body.append(h("details", { open: !a.final }, h("summary", null, "Season details"), seasons, report));
};

const retry = () => [h("p", null, "In Basketball GM, use Tools > Export League and choose that file."), h("button", { class: "btn primary", onclick: () => {
	dialog.close();
	picker.click();
} }, "Choose another file")];

let active;
const open = async (file) => {
	if (!file || dialog.open) return;
	active?.abort();
	active = new AbortController();
	const { signal } = active;
	title.textContent = "Upload league";
	body.replaceChildren();
	status.className = "status busy";
	status.textContent = "Reading league";
	dialog.showModal();
	let c;
	try {
		const a = await runJob({ job: "open", file }, (t) => status.textContent = t, signal, ({ id, def }) => {
			if (def !== undefined) {
				c = fromDef(unpackDef(def, site.bases));
				if (id !== c.id) throw new Error("The custom rules don't match this file.");
			} else {
				c = find(id);
			}
			if (!c) throw new Error("Start from a challenge's Play button, then upload that league.");
			return { job: "score", challenge: c, url: new URL(c.file, ROOT).href };
		});
		if (signal.aborted) return;
		if (c.custom && a.usable) store.saveCustom(c.def);
		review(c, a);
	} catch (e) {
		if (signal.aborted) return;
		status.className = "error";
		status.textContent = e.message;
		body.append(...retry());
	}
};

export const enableUpload = () => {
	trigger.disabled = false;
	trigger.onclick = () => picker.click();
	picker.onchange = () => { open(picker.files[0]); picker.value = ""; };
	dialog.onclose = () => {
		if (dialog.open) return;
		active?.abort();
		if (body.querySelector(".sofar")) window.dispatchEvent(new Event("progresschange"));
		body.replaceChildren();
		status.textContent = "";
	};
	addEventListener("drop", (e) => open(e.dataTransfer.files[0]));
};
