// The downloadable result picture.
import { MAX } from "./lib/score.js";
import { fixed, record } from "./dom.js";

const FONT = 'Arial, sans-serif';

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
	const rect = (color, left, top, w, h) => {
		x.fillStyle = color;
		x.fillRect(left, top, w, h);
	};
	const navy = "#003285", red = "#bc111a", ink = "#06182e";
	const on = { color: vars["on-team"], align: "center" };
	rect(navy, 0, 0, 1200, 630);
	rect("#fff", 20, 20, 1160, 590);
	rect("#060606", 20, 20, 1160, 65);
	text("GM CHALLENGES", 44, 66, 39, { weight: "italic 900" });
	text(challenge.title, 1150, 64, 34, { align: "right", max: 730 });
	rect(vars.team, 36, 101, 360, 492);
	rect(vars.team2, 36, 202, 360, 10);
	rect(vars.team2, 36, 479, 360, 10);
	text(challenge.abbrev + "  /  " + challenge.year, 216, 170, 42, { ...on, max: 330 });
	text(fixed(result.total), 216, 366, 152, { ...on, max: 327 });
	text("Grade " + result.grade, 216, 437, 42, on);
	text(par === null ? "Out of 100" : "Par " + fixed(par), 216, 555, 36, on);
	text(result.name === "No name" ? "Practice" : result.name, 424, 161, 60, { max: 720, color: red });
	text(detail, 424, 207, 26, { max: 730, weight: 400, color: ink });
	Object.entries(result.categories).forEach(([k, cat], i) => {
		const y = 233 + i * 59;
		rect(i % 2 ? "#e8f3ff" : "#c7e4ff", 420, y, 742, 58);
		text(cat.label, 436, y + 39, 26, { max: 225, color: ink });
		rect("#fff", 680, y + 18, 321, 23);
		rect(navy, 680, y + 18, 321 * cat.points / MAX[k], 23);
		text(`${fixed(cat.points)} / ${cat.max}`, 1148, y + 39, 26, { align: "right", color: ink });
	});
	const best = [...result.run.seasons].sort((a, b) => b.won - a.won)[0];
	if (best) text(`Best season: ${record(best)} in ${best.season}`, 424, 577, 27, { color: navy });
	c.toBlob((b) => (b ? resolve(b) : reject(new Error("The image couldn't be made."))), "image/png");
});
