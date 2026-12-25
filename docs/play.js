import { h } from "./dom.js";
import { packDef } from "./challenge.js";
import { ROOT, GAME, challengeLink, copyButton, markStarted, runJob, saveBlob, slug, toast } from "./site.js";

export const handoff = () => "In the game, when it says Done!, press Create league." + (matchMedia("(max-width:740px)").matches ? " Scroll down for it." : "");
export const invite = (c, cls = "textbtn") => copyButton("Invite", () => challengeLink(c), "Invite link copied", cls);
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
	if (!tab) return toast("Allow pop-ups for Play, or download the league from the challenge page.");
	tab.opener = null;
	const doc = tab.document;
	doc.title = "Loading your league";
	doc.body.append(h("h1", null, doc.title), h("p", null, c.title), h("p", null, handoff()));
	button.disabled = true;
	try {
		const url = gameUrl(await dataUrl(await build(c, new AbortController().signal)));
		if (tab.closed) return;
		tab.location.replace(url);
		launched(c);
	} catch (e) {
		if (!tab.closed) doc.body.replaceChildren(h("p", null, e.message), h("p", null, "Close this tab and try the download on the challenge page."));
		toast(e.message);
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

export const fallback = (c, signal) => {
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
	return h("details", { class: "fallback" }, h("summary", null, "Trouble opening the game?"),
		h("div", { class: "actions" }, button, h("a", { href: GAME + "/new_league", target: "_blank", rel: "noopener" }, "Open Basketball GM")),
		h("p", null, "Under Customize, choose Upload league file."));
};
