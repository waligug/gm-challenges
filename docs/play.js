import { h } from "./dom.js";
import { packDef } from "./challenge.js";
import { ROOT, GAME, challengeLink, copyButton, markStarted, runJob, saveBlob, slug, toast } from "./site.js";

const instruction = "In the game tab, wait for Done!, then ";
const phoneHint = "scroll down to the bottom of the long page and ";
const handoff = () => instruction + (matchMedia("(max-width:740px)").matches ? phoneHint : "") + "press Create league.";
export const handoffHint = () => h("small", {class:"handoff"}, instruction, h("span",{class:"phone-help"},phoneHint), "press ",
	h("span", {class:"game-button"}, "Create league", h("img", {src:"pointer.svg",width:14,height:17,alt:""})));
export const invite = (c, cls = "textbtn", label = "Invite") => copyButton(label, () => challengeLink(c), "Invite link copied", cls);
const gameUrl = (url) => GAME + "/new_league#url=" + encodeURIComponent(url);
const build = (c, signal) => runJob({
	job: "build", url: new URL(c.file, ROOT).href, challenge: c, def: packDef(c.def),
}, () => {}, signal);

const launched = (c) => {
	markStarted(c);
	setTimeout(() => window.dispatchEvent(new Event("progresschange")), 0);
};

const dataUrl = (blob) => new Promise((resolve, reject) => {
	const reader = new FileReader();
	reader.onload = () => resolve(reader.result);
	reader.onerror = () => reject(reader.error);
	reader.readAsDataURL(blob.slice(0, blob.size, "application/gzip"));
});

const launchCustom = async (c, button) => {
	// Open while the click still has user activation. The game never gets an opener.
	const tab = window.open("about:blank", "_blank");
	if (!tab) return manualSetup(c, "The game tab was blocked.");
	tab.opener = null;
	const doc = tab.document;
	doc.title = "Loading your league";
	doc.body.append(h("h1", null, doc.title), h("p", null, c.title), h("p", null, handoff()));
	button.disabled = true;
	try {
		const url = gameUrl(await dataUrl(await build(c, new AbortController().signal)));
		if (tab.closed) return manualSetup(c, "The game tab closed before loading.");
		tab.location.replace(url);
		launched(c);
	} catch (e) {
		if (!tab.closed) tab.close();
		manualSetup(c, e.message);
	} finally {
		button.disabled = false;
	}
};

export const play = (c, label = "Play", cls = "btn primary play") => {
	const attrs = { class: cls, "aria-label": label + " " + c.title, title: label === "Play" ? handoff() : null };
	return c.custom
		? h("button", { ...attrs, type: "button", onclick: (e) => launchCustom(c, e.currentTarget) }, label)
		: h("a", { ...attrs, href: gameUrl(new URL(c.file, ROOT).href), target: "_blank", rel: "noopener", onclick: () => launched(c) }, label);
};

export const progressActions = (c) => h("div", { class: "progress-actions" },
	h("button", { type: "button", class: "btn primary", onclick: () => document.getElementById("league-file").click() }, "Upload finished league"),
	play(c, "Open a new copy", "textbtn"));

export const manualSetup = (c, error) => {
	const controller = new AbortController();
	const { signal } = controller;
	const button = h("button", { class: "textbtn", onclick: async () => {
		button.disabled = true;
		try {
			saveBlob(await build(c, signal), slug(c.title) + ".json.gz");
		} catch (e) {
			if (!signal.aborted) toast(e.message);
		} finally {
			button.disabled = false;
		}
	} }, "Download league file");
	const dialog = h("dialog", { class: "fallback", "aria-label":"Manual setup" },
		h("div", {class:"bar"}, h("h2",null,"Manual setup"), h("button",{class:"close",onclick:()=>dialog.close()},"Close")),
		error && h("p",{class:"error"},error),
		h("div", { class: "actions" }, c.custom ? button : h("a",{href:new URL(c.file,ROOT).href,download:""},"Download league file"),
			h("a", { href: GAME + "/new_league", target: "_blank", rel: "noopener" }, "Open Basketball GM")),
		h("p", null, "Under Customize, choose Upload league file."));
	dialog.addEventListener("close",()=>{ controller.abort(); dialog.remove(); });
	document.body.append(dialog);
	dialog.showModal();
};
