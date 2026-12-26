import { h, s } from "./dom.js";

const W = 380, H = 138, R = 35, T = 13, B = 32;
const niceTicks = (min, max) => {
	const span = Math.max(max - min, 1e-9), raw = span / 3, mag = 10 ** Math.floor(Math.log10(raw));
	const step = [1, 2, 5, 10].map((m) => m * mag).find((x) => x >= raw);
	const out = [];
	for (let v = Math.floor(min / step) * step; v < max + step; v += step) out.push(v);
	return out;
};

// series: [{ name, values: [number|null], main }]. labels: x labels. format: number -> text
export const lineChart = ({ title, labels, series, format }) => {
	const all = series.flatMap((x) => x.values).filter((v) => v !== null);
	if (!all.length) return null;
	const min = Math.min(...all), max = Math.max(...all), pad = max === min ? Math.max(1, Math.abs(max) * 0.05) : 0;
	const ticks = niceTicks(min - pad, max + pad), lo = ticks[0], hi = ticks.at(-1);
	const L = Math.max(36, ...ticks.map(t => format(t).length * 9 + 12));
	const stride = Math.ceil((labels.length - 1) / 4) || 1;
	const x = (i) => (labels.length === 1 ? (L + W - R) / 2 : L + 8 + (i * (W - L - R - 8)) / (labels.length - 1));
	const y = (v) => T + ((hi - v) / (hi - lo)) * (H - T - B);
	const summary = series.map((ser) => `${ser.name}: ${ser.values.map((v, i) => (v === null ? null : `${labels[i]} ${format(v)}`)).filter(Boolean).join(", ")}`).join(". ");
	return h("figure", { class: "chart" },
		h("figcaption", null, h("h3", null, title),
			series.length > 1 && h("span", { class: "legend" }, series.map((ser) => h("span", { class: ser.main ? "key lead" : "key" }, ser.name)))),
		s("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `${title}. ${summary}` },
			ticks.map((t) => [s("line", { class: "grid", x1: L, x2: W - R, y1: y(t), y2: y(t) }), s("text", { x: L - 8, y: y(t) + 4, "text-anchor": "end" }, format(t))]),
			labels.map((t, i) => (i === 0 || (labels.length - 1 - i) % stride === 0) && (i !== 1 || stride === 1) &&
				s("text", { x: x(i), y: H - 6, "text-anchor": "middle" }, t)),
			series.map((ser) => {
				const pts = ser.values.map((v, i) => (v === null ? null : [x(i), y(v), v, labels[i]])).filter(Boolean);
				return s("g", { class: ser.main ? "line lead" : "line" },
					s("polyline", { points: pts.map((p) => `${p[0]},${p[1]}`).join(" ") }),
					pts.map((p) => s("circle", { cx: p[0], cy: p[1], r: ser.main ? 4 : 2.5 }, s("title", null, `${ser.name}, ${p[3]}: ${format(p[2])}`))));
			})));
};
