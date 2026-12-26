// The downloadable result picture.
import { scene } from "./scenes.js";
import { jersey, logoURL } from "./art.js";
import { photo } from "./photos.js";
import { colors, segments } from "./sheet.js";
import { MAX } from "./lib/score.js";
import { fixed } from "./dom.js";

const FONT = 'Arial, sans-serif';

export const resultCard = async ({ challenge, result, par, vars, detail, averageLabel }) => {
	const c = document.createElement("canvas");
	c.width = 1200;
	c.height = 630;
	const x = c.getContext("2d");
	const text = (t, px, py, size, { color = "#ffffff", weight = 700, align = "left", max } = {}) => {
		x.textAlign = align;
		x.fillStyle = color;
		do x.font = `${weight} ${size}px ${FONT}`;
		while (max && x.measureText(t).width > max && (size -= 2) >= 16);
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
	const on = { color: "#fff", align: "center" };
	rect(navy, 0, 0, 1200, 630);
	rect("#fff", 20, 20, 1160, 590);
	rect("#060606", 20, 20, 1160, 65);
	const mark = new Image();
	const url = logoURL(challenge);
	if (url) {
		mark.crossOrigin = "anonymous";
		mark.src = url;
		try { await mark.decode(); } catch { /* Use the jersey. */ }
	}
	if (!mark.naturalWidth) {
		const svg = jersey(challenge).querySelector("svg");
		svg.setAttribute("width", "112");
		svg.setAttribute("height", "142");
		const xml = new XMLSerializer().serializeToString(svg).replace(/var\(--([\w-]+)\)/g, (_, k) => vars[k]);
		mark.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
		await mark.decode();
	}
	rect("#fff", 28, 24, 57, 57);
	const mw = 55 * mark.naturalWidth / mark.naturalHeight;
	x.drawImage(mark, 56.5 - mw/2, 25, mw, 55);
	text("GM CHALLENGES", 100, 65, 34, { weight: "italic 900" });
	text(challenge.title, 1150, 64, 34, { align: "right", max: 730 });
	const p = photo(challenge);
	const image = new Image();
	if (p) {
		image.src = p.file;
		try { await image.decode(); } catch { /* Use the scene below. */ }
	}
	const hasPhoto = p && image.naturalWidth > 0;
	const left = 36, top = 101, width = 360, height = 228;
	rect(vars.team, left, top, width, 492);
	rect("rgba(0,0,0,.57)",left,top,width,492);
	if (!hasPhoto) {
		const drawing = scene(challenge, { size: "card" });
		drawing.setAttribute("width", "480");
		drawing.setAttribute("height", "300");
		image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(drawing));
		await image.decode();
	}
	const scale = hasPhoto && p.crop ? width / (image.naturalWidth * p.crop[2]/100) : Math.max(width / image.naturalWidth, height / image.naturalHeight);
	const w = width / scale, h = height / scale;
	if (hasPhoto && p.crop) x.drawImage(image, image.naturalWidth * p.crop[0]/100 - w/2, image.naturalHeight * p.crop[1]/100,w,h,left,top,width,height);
	else x.drawImage(image, (image.naturalWidth - w) * (p?.x ?? 50) / 100, (image.naturalHeight - h) * (p?.y ?? 50) / 100, w, h, left, top, width, height);
	rect(vars.team2, left, top + height, width, 4);
	text(fixed(result.total), 216, 422, 104, { ...on, max: 330 });
	text("out of 100", 216, 457, 24, on);
	if (par !== null) {
		const gap = Math.round((result.total - par) * 10) / 10;
		text(!gap ? "Level with the computer" : fixed(Math.abs(gap)) + (gap > 0 ? " above" : " below") + " the computer", 216, 515, 22, { ...on, max:335 });
	}
	if (hasPhoto) {
		const lines = [""];
		x.font = "700 16px " + FONT;
		for (const word of (p.credit + " · " + p.license).split(" ")) {
			const line = (lines.at(-1) + " " + word).trim();
			if (x.measureText(line).width > 338) lines.push(word);
			else lines[lines.length - 1] = line;
		}
		lines.forEach((line, i) => text(line, 216, 580 - (lines.length - 1 - i) * 18, 16, {...on, max:338}));
	}
	text(result.name === "No name" ? "Practice" : result.name, 420, 149, 54, { max: 730, color: red });
	text(detail, 420, 185, 23, { max: par === null ? 730 : 410, weight: 400, color: ink });
	const entries = Object.entries(result.categories);
	rect("#d4e1ef", 420, 202, 742, 22);
	let offset = 420;
	for (const {color, points} of segments(result)) {
		rect(color, offset, 202, points * 7.42, 22);
		offset += points * 7.42;
	}
	if (par !== null) {
		rect(ink,846,156,316,38);
		text(averageLabel + " " + fixed(par),1004,182,21,{...on,max:302});
		rect("#fff", 416 + par * 7.42, 198, 8, 30);
		rect(ink, 418 + par * 7.42, 196, 4, 34);
	}
	const row = (y, label, earned, max, color = "#fff") => {
		text(label, 434, y, 23, { color, max: 230 });
		text(earned, 1032, y, 23, { align: "right", color });
		text(max, 1146, y, 23, { align: "right", color });
	};
	rect(ink, 420, 237, 742, 43);
	row(267, "Category", "Earned", "Max");
	entries.forEach(([k, cat], i) => {
		const y = 280 + i * 52;
		rect(i % 2 ? "#e8f3ff" : "#c7e4ff", 420, y, 742, 52);
		row(y + 34, cat.label, fixed(cat.points), MAX[k], ink);
		rect("#fff", 680, y + 20, 262, 12);
		rect(colors[k], 680, y + 20, 262 * cat.points / MAX[k], 12);
	});
	rect(navy, 420, 540, 742, 53);
	row(575, "Total", fixed(result.total), 100);
	return new Promise((resolve, reject) => c.toBlob((b) => b ? resolve(b) : reject(new Error("Image unavailable")), "image/png"));
};
