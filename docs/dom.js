// Small DOM helpers. Text always goes in as text nodes, never as HTML.
const SVG = "http://www.w3.org/2000/svg";
const build = (el, attrs, children) => {
	for (const [k, v] of Object.entries(attrs ?? {})) {
		if (v === undefined || v === null || v === false) continue;
		if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
		else if (k === "vars") for (const [name, x] of Object.entries(v)) el.style.setProperty(`--${name}`, x);
		else if (k === "value") el.value = v;
		else el.setAttribute(k, v === true ? "" : v);
	}
	el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
	return el;
};
export const h = (tag, attrs, ...children) => build(document.createElement(tag), attrs, children);
export const s = (tag, attrs, ...children) => build(document.createElementNS(SVG, tag), attrs, children);

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const ordinal = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
export const fixed = (n) => n.toFixed(1);
// League files store money in thousands
export const money = (k) => `${k < 0 ? "-" : ""}$${Math.abs(k / 1000).toFixed(Math.abs(k) >= 99950 ? 0 : 1)}M`;
export const record = (r) => [r.won, r.lost, ...(r.otl ? [r.otl] : []), ...(r.tied ? [r.tied] : [])].join("-");
export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---- team colours, kept readable on a dark page
const BG = "#0c0f14";
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lum = (hex) => {
	const [r, g, b] = rgb(hex).map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a, b) => {
	const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
	return (x + 0.05) / (y + 0.05);
};
const saturation = (hex) => {
	const c = rgb(hex), max = Math.max(...c);
	return max ? (max - Math.min(...c)) / max : 0;
};
// Lightens while keeping the colour vivid: navy becomes a clear blue, not grey
const lighten = (hex, t) => {
	const c = rgb(hex), max = Math.max(...c, 1), up = c.map((v) => v * Math.min(255 / max, 1 + t * 6));
	return `#${up.map((v) => Math.round(v + (255 - v) * t).toString(16).padStart(2, "0")).join("")}`;
};
export const teamVars = (colors) => {
	const ok = (Array.isArray(colors) ? colors : []).map((c) => (/^#[0-9a-f]{3}$/i.test(c) ? `#${[...c.slice(1)].map((x) => x + x).join("")}` : c)).filter((c) => /^#[0-9a-f]{6}$/i.test(c));
	const team = ok[0] ?? "#39465a", team2 = ok[1] ?? "#c5ccd6";
	const on = [team2, ok[2], "#ffffff", "#000000"].filter(Boolean).find((c) => contrast(c, team) >= 4.5) ?? "#ffffff";
	let accent = ok.find((c) => saturation(c) > 0.35 && lum(c) > 0.01) ?? "#dfe5ee";
	for (let t = 0.04, c = accent; contrast(accent, BG) < 6 && t < 1; t += 0.04) accent = lighten(c, t);
	return { team, team2, "on-team": on, accent };
};


export const seasonName = end => (end - 1) + "-" + String(end).slice(-2);
