import { h, plural } from "./dom.js";
import { lastSeason, packDef } from "./challenge.js";
import { ROOT, GAME, challengeLink, copyButton, markStarted, runJob, saveBlob, slug, toast } from "./site.js";

const handoff = () => "Wait for Done!, then press Create league at the bottom of the game page.";
const gamePreview = () => h("span",{class:"preview-screen","aria-hidden":true},
	h("span",null,"Basketball GM"),h("b",null,"Done!"),
	h("strong",null,"Create league",h("img",{src:"pointer.svg",width:13,height:16,alt:""})));
export const steps = (c,home) => h("ol",{class:"steps"},
	h("li",{class:"handoff"},h("div",null,h("span",{class:"desktop-help"},"Play and press Create league"),
		h("strong",{class:"phone-help"},"Scroll to the bottom and press Create league"),h("small",null,"Wait for Done!")),gamePreview()),
	h("li",null,"Play " + c.seasons + (c.seasons === 1 ? " season" : " seasons")),
	h("li",null,h("div",null,"Tools > Export League",h("small",null,home?"After the last playoffs or if fired":"After the " + lastSeason(c) + " playoffs or if fired"))),
	h("li",null,h("button",{type:"button",class:"textbtn",onclick:()=>document.getElementById("league-file").click()},"Upload here")));
export const invite = (c, cls = "textbtn", label = "Invite") => copyButton(label, async () => c.title + ", " + plural(c.seasons, "season") + ". Play it and compare: " + await challengeLink(c), "Invite link copied", cls);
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
	play(c, "Start over", "textbtn"));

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
