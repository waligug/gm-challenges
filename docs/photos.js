import { badge } from "./art.js";
import { h, plural, teamVars } from "./dom.js";
import { scene } from "./scenes.js";
import { site } from "./site.js";

const clean = (v) => typeof v === "string" ? v.trim() : "";
const percent = (v) => Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 50;
const external = (url, label) => {
	try {
		const link = new URL(clean(url));
		if (link.protocol === "https:") return h("a", { href: link.href, target: "_blank", rel: "noopener noreferrer" }, label);
	} catch {}
	return label;
};

// Keep faces in frame in the shared 8:5 crop.
const frameY = new Map([["ad-nop", 6], ["nets-bkn", 5], ["kd-bkn", 17], ["dame-por", 5]]);

export const photo = (c) => {
	if (c.custom || !site.photos || !Object.hasOwn(site.photos, c.id)) return null;
	const p = site.photos[c.id];
	if (!p || !/^photos\/[a-z0-9_-]+\.jpe?g$/i.test(clean(p.file))) return null;
	return { file: clean(p.file), w: Number.isSafeInteger(p.w) && p.w > 0 ? p.w : 480,
		h: Number.isSafeInteger(p.h) && p.h > 0 ? p.h : 300, alt: clean(p.alt) || c.team, x: percent(p.x), y: frameY.get(c.id) ?? percent(p.y),
		credit: clean(p.credit), license: clean(p.license), licenseUrl: clean(p.licenseUrl), source: clean(p.source) };
};

export const picture = (c, size, lazy = false) => {
	const p = photo(c);
	if (!p) return scene(c, { size });
	return h("img", { src: p.file, alt: p.alt, class: "news-photo", width: p.w, height: p.h,
		vars: { x: p.x + "%", y: p.y + "%" }, loading: lazy ? "lazy" : "eager",
		onerror: (e) => e.currentTarget.replaceWith(scene(c, { size })) });
};

export const credit = (c) => {
	const p = photo(c);
	return p && h("small", { class: "credit" }, external(p.source, p.credit), " · ", external(p.licenseUrl, p.license));
};

export const creditsView = () => {
	const available = site.scenarios.filter(photo);
	return { title: "Photo credits", body: h("div", { class: "credits" },
		h("h1", { tabindex: -1 }, "Photo credits"),
		available.length ? h("ul", null, available.map((c) => {
			const p = photo(c);
			return h("li", null, picture(c, "card", true),
				h("div", null, h("a", { href: "#/challenge/" + c.id }, p.alt), h("div", null, p.credit),
					h("div", { class: "sources" }, external(p.licenseUrl, p.license), external(p.source, "Source"))));
		})) : h("p", null, "No photos available.")) };
};


export const banner = (c, report = false, attribution = false) => {
	const title = report ? h("a", { href: "#/challenge/" + c.id }, c.title) : h("h1", { tabindex:-1 }, c.title);
	const header = h("div", { class:"team-banner", vars: teamVars(c.colors) },
		badge(c), h("div", { class:"team-title" }, title,
			h("div", { class:"teamline" }, c.year + " " + c.team + " · " + plural(c.seasons,"season"))),
		h("div", {class:"team-photo"}, picture(c,"hero"), attribution && photo(c) && h("span",{class:"corner-credit"}, external(photo(c).source,"Photo credit"))));
	return attribution ? [header,credit(c)] : header;
};
