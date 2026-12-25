// Shared state for the screens: loaded data, saved results, links, notices.
import { SCORE_VERSION } from "./lib/score.js";
import { challengeFromDef, packDef } from "./challenge.js";
import { decode, encode } from "./codec.js";
import { Store } from "./store.js";
import { h } from "./dom.js";

export const ROOT = new URL(".", import.meta.url);
export const GAME = "https://play.basketball-gm.com";
const storage = (() => {
	try {
		localStorage.setItem("gm-challenges-test", "1");
		localStorage.removeItem("gm-challenges-test");
		return localStorage;
	} catch { // blocked: the site still works until the tab closes
		const map = new Map();
		return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
	}
})();
export const store = new Store(storage);
// flash: a notice shown once on the next challenge or result page
export const site = { scenarios: [], bases: {}, par: null, flash: null };

export const loadData = async () => {
	const get = async (name) => {
		const res = await fetch(new URL(`data/${name}.json`, ROOT), { cache: "no-cache" });
		if (!res.ok) throw new Error(`${name} ${res.status}`);
		return res.json();
	};
	const [scenarios, bases, par] = await Promise.all([get("scenarios"), get("bases"), get("par").catch(() => null)]);
	Object.assign(site, { scenarios, bases, par: par?.scoreVersion === SCORE_VERSION ? par.par : null });
};

export const fromDef = (def) => challengeFromDef(def, site.bases);
export const customChallenges = () => store.customs(site.bases).map(fromDef);
export const find = (id) => site.scenarios.find((c) => c.id === id) ?? customChallenges().find((c) => c.id === id) ?? null;
export const context = () => ({ bases: site.bases, find, fromDef });
export const parFor = (c, seasons = c.seasons) => site.par?.[c.baseId]?.[c.tid]?.[seasons - 1] ?? null;
export const teamCount = (c) => site.bases[c.baseId]?.teams.length ?? 30;

// ---- links
const page = (hash) => `${location.origin}${location.pathname}${hash}`;
export const challengeHash = async (c) => (c.custom ? `#/custom/${await encode(packDef(c.def))}` : `#/challenge/${c.id}`);
export const challengeLink = async (c) => page(await challengeHash(c));
export const resultLink = async (c, results) => page(`#/r/${await encode(store.bundle(c, results))}`);
export const boardLink = async (c) => page(`#/r/${await encode(store.bundleAll(c))}`);
export const backupCode = async () => `GMC1.${await encode(store.backup())}`;
export const readBackup = (text) => decode(text.replace(/\s+/g, "").replace(/^GMC1\./, ""), 20_000_000);

// ---- notices
const toastBox = () => document.getElementById("toast");
let timer;
export const toast = (text) => {
	toastBox().textContent = text;
	toastBox().classList.add("on");
	clearTimeout(timer);
	timer = setTimeout(() => toastBox().classList.remove("on"), 3500);
};
// make() must be called straight from the click, or Safari refuses the clipboard
export const copyButton = (label, make, done = "Link copied", cls = "btn") => {
	const show = (text) => {
		const input = h("input", { readonly: true, value: text, "aria-label": "Text to copy" });
		const box = h("dialog", { "aria-label": "Copy this" }, h("p", null, "Copy this:"), input, h("form", { method: "dialog" }, h("button", { class: "btn" }, "Close")));
		box.addEventListener("close", () => box.remove());
		document.body.append(box);
		box.showModal();
		input.select();
	};
	return h("button", {
		type: "button", class: cls,
		onclick: async () => {
			const text = make();
			try {
				if (window.ClipboardItem && navigator.clipboard?.write) await navigator.clipboard.write([new ClipboardItem({ "text/plain": text.then((t) => new Blob([t], { type: "text/plain" })) })]);
				else await navigator.clipboard.writeText(await text);
				toast(done);
			} catch {
				show(await text);
			}
		},
	}, label);
};
export const saveBlob = (blob, name) => {
	const url = URL.createObjectURL(blob);
	const a = h("a", { href: url, download: name });
	document.body.append(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 60_000);
};
export const slug = (text) => text.normalize("NFD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "challenge";

// One worker per job, so a huge file's memory is released when it ends
export const runJob = (message, onStatus, signal) => new Promise((resolve, reject) => {
	const worker = new Worker(new URL("worker.js", ROOT), { type: "module" });
	const end = (fn, value) => {
		worker.terminate();
		fn(value);
	};
	signal?.addEventListener("abort", () => end(reject, new DOMException("Cancelled", "AbortError")));
	worker.onmessage = ({ data }) => (data.status ? onStatus(data.status) : data.error ? end(reject, new Error(data.error)) : end(resolve, data.result));
	worker.onerror = (e) => {
		e.preventDefault();
		end(reject, new Error("That didn't work in this browser. Try an up-to-date Chrome, Firefox, Edge or Safari on a computer."));
	};
	worker.postMessage(message);
});
