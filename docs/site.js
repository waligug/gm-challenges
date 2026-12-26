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
	const [scenarios, bases, par, photos] = await Promise.all([get("scenarios"), get("bases"), get("par").catch(() => null), get("photos").catch(() => null)]);
	Object.assign(site, { scenarios, bases, photos, par: par?.scoreVersion === SCORE_VERSION ? par.par : null });
};

export const fromDef = (def) => challengeFromDef(def, site.bases);
export const customChallenges = () => store.customs(site.bases).map(fromDef);
export const find = (id) => site.scenarios.find((c) => c.id === id) ?? customChallenges().find((c) => c.id === id) ?? null;
export const context = () => ({ bases: site.bases, find, fromDef });
export const parFor = (c, seasons = c.seasons) => site.par?.[c.baseId]?.[c.tid]?.[seasons - 1] ?? null;
export const averageLabel = (c) => c.custom && c.rules.salaryCapType === "hard" ? "Computer's average with a soft cap" :
	c.custom && packDef(c.def).r ? "Computer's average, standard rules" : "Computer's average";
// Rank the stock challenges by their simulated average. Custom teams use the same cutoffs.
export const difficulty = c => {
	const avg = parFor(c);
	if (avg === null) return null;
	const ranked = site.scenarios.map(x => ({id:x.id,avg:parFor(x)})).filter(x=>x.avg !== null).sort((a,b)=>b.avg-a.avg);
	const count = Math.round(ranked.length/3);
	const i = ranked.findIndex(x=>x.id === c.id);
	if (i >= 0) return i < count ? "Easy" : i >= ranked.length-count ? "Hard" : "Medium";
	return avg >= ranked[count-1]?.avg ? "Easy" : avg <= ranked[ranked.length-count]?.avg ? "Hard" : "Medium";
};
export const difficultyTag = c => {
	const level = difficulty(c);
	return level && h("span", {class:"level " + level.toLowerCase()}, level + " start");
};
export const averageHelp = "What the computer scores running this team";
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
	timer = setTimeout(() => { toastBox().classList.remove("on"); toastBox().textContent = ""; }, 3500);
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
		onclick: async (e) => {
			const button = e.currentTarget;
			const text = make();
			try {
				if (window.ClipboardItem && navigator.clipboard?.write) await navigator.clipboard.write([new ClipboardItem({ "text/plain": text.then((t) => new Blob([t], { type: "text/plain" })) })]);
				else await navigator.clipboard.writeText(await text);
				button.textContent = "Copied";
				setTimeout(() => { button.textContent = label; }, 2200);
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

// Keep the parsed league in one worker until both open and score finish.
export const runJob = async (message, onStatus, signal, next) => {
	const worker = new Worker(new URL("worker.js", ROOT), { type: "module" });
	const send = (job) => new Promise((resolve, reject) => {
		signal.throwIfAborted();
		signal.addEventListener("abort", () => reject(signal.reason), { once: true });
		worker.onmessage = ({ data }) => {
			if (data.status) onStatus(data.status);
			else if (data.error) reject(new Error(data.error));
			else resolve(data.result);
		};
		worker.onerror = (e) => {
			e.preventDefault();
			reject(new Error("Try a new league export."));
		};
		worker.postMessage(job);
	});
	try {
		const first = await send(message);
		return next ? await send(next(first)) : first;
	} finally {
		worker.terminate();
	}
};

export const startCheck = (start) => {
	if (!start || start.ok) return null;
	const counts = `${start.matched} of ${start.checked} players match.`;
	return h("p", { class: "error" }, "Different start: ", counts);
};
export const started = (c) => store.read().started[c.id];
export const markStarted = (c, played = 0) => {
	try {
		store.update((s) => { s.started[c.id] = { at: Date.now(), played }; });
	} catch (e) { toast(e.message); }
};
