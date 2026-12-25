// The downloadable result picture.
import { MAX } from "./lib/score.js";
import { fixed, record } from "./dom.js";

const FONT = '"Avenir Next Condensed","Bahnschrift Condensed","Bahnschrift","Roboto Condensed","Arial Narrow",sans-serif-condensed,sans-serif';

export const resultCard = ({ challenge, result, par, vars, detail }) => new Promise((resolve, reject) => {
	const c = document.createElement("canvas");
	c.width = 1200;
	c.height = 630;
	const x = c.getContext("2d");
	const text = (t, px, py, size, { color = "#f2f4f7", weight = 700, align = "left", max } = {}) => {
		x.textAlign = align;
		x.fillStyle = color;
		do x.font = `${weight} ${size}px ${FONT}`;
		while (max && x.measureText(t).width > max && (size -= 2) > 22);
		if (max && x.measureText(t).width > max) {
			let cut = [...t];
			while (cut.length > 1 && x.measureText(`${cut.join("")}…`).width > max) cut.pop();
			t = `${cut.join("").trimEnd()}…`;
		}
		x.fillText(t, px, py);
	};
	x.fillStyle = "#0c0f14";
	x.fillRect(0, 0, 1200, 630);
	x.fillStyle = vars.team;
	x.beginPath();
	x.moveTo(0, 0);
	x.lineTo(470, 0);
	x.lineTo(380, 630);
	x.lineTo(0, 630);
	x.fill();
	x.fillStyle = vars.accent;
	x.beginPath();
	x.moveTo(470, 0);
	x.lineTo(482, 0);
	x.lineTo(392, 630);
	x.lineTo(380, 630);
	x.fill();
	const on = { color: vars["on-team"] };
	text(challenge.abbrev, 48, 96, 64, { ...on, max: 320 });
	text(fixed(result.total), 40, 360, 190, { ...on, max: 345 });
	text(`Grade ${result.grade}`, 48, 440, 52, on);
	if (par !== null) text(`Par ${fixed(par)}`, 48, 500, 36, { ...on, weight: 400 });
	text(result.name, 530, 92, 60, { max: 620 });
	text(challenge.title, 530, 148, 38, { max: 620, weight: 400, color: vars.accent });
	text(detail, 530, 200, 28, { max: 620, weight: 400, color: "#a3adbb" });
	Object.entries(result.categories).forEach(([k, cat], i) => {
		const y = 262 + i * 58;
		text(cat.label, 530, y, 28, { weight: 400, max: 215 });
		x.fillStyle = "#2a3240";
		x.fillRect(760, y - 20, 290, 20);
		x.fillStyle = vars.accent;
		x.fillRect(760, y - 20, 290 * Math.min(1, Math.max(0, cat.points / MAX[k])), 20);
		text(`${fixed(cat.points)}/${cat.max}`, 1150, y, 28, { align: "right" });
	});
	const rows = result.run.seasons, best = [...rows].sort((a, b) => b.won - a.won)[0];
	text(`Best season: ${record(best)} in ${best.season}`, 530, 580, 28, { weight: 400, color: "#a3adbb", max: 400 });
	text("GM Challenges", 1150, 580, 28, { align: "right" });
	c.toBlob((b) => (b ? resolve(b) : reject(new Error("The image couldn't be made."))), "image/png");
});
