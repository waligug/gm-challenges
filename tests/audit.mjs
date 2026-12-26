// Measure the rendered page, including gradients, without sampling anti-aliased glyphs.
export const findings = new Map();
export async function audit(page, screen) {
	const { modal, samples, problems } = await page.evaluate(() => {
		const dialog = document.querySelector("dialog[open]");
		const root = dialog || document.body;
		const problems = [], samples = [];
		const tag = e => e.localName + (e.classList.length ? "." + [...e.classList].join(".") : "");
		const visible = e => e.checkVisibility({visibilityProperty:true,opacityProperty:true}) && !e.closest(".sr,#skip:not(:focus),option,script,style,svg:not(.chart svg)");
		for (const row of root.querySelectorAll("tr")) {
			const sizes = [...row.cells].filter(visible).map(c=>getComputedStyle(c).fontSize);
			if (new Set(sizes).size > 1) problems.push("cell sizes " + tag(row.closest("table")) + " " + tag(row) + " " + sizes.join("/"));
		}
		for (const chart of root.querySelectorAll(".chart svg")) {
			if (!visible(chart)) continue;
			const labels = [], box = chart.viewBox.baseVal;
			for (const label of chart.querySelectorAll("text")) {
				const r = label.getBBox();
				if (r.x < box.x || r.y < box.y || r.x+r.width > box.width || r.y+r.height > box.height)
					problems.push("chart label outside SVG: "+label.textContent);
				if (labels.some(b=>r.x < b.x+b.width && r.x+r.width > b.x && r.y < b.y+b.height && r.y+r.height > b.y))
					problems.push("chart label overlap: "+label.textContent);
				labels.push(r);
			}
		}
		const location = (e,text) => tag(e)+" "+JSON.stringify(text.trim().slice(0,36));
		const add = (e,text,r,color) => {
			if (!r.width || !r.height) return;
			const label = location(e,text);
			let left = r.left, right = r.right, top = r.top, bottom = r.bottom;
			let firstBox = true;
			for (let p=e; p; p=p.parentElement) {
				const css = getComputedStyle(p);
				if (css.display === "inline" || css.display === "contents") continue;
				const b = p.getBoundingClientRect();
				const clipX = ["hidden","clip"].includes(css.overflowX);
				const clipY = ["hidden","clip"].includes(css.overflowY);
				if ((firstBox || clipX || p.matches("td,th")) && (left < b.left-2 || right > b.right+2) ||
					(firstBox || clipY) && (top < b.top-2 || bottom > b.bottom+2))
					problems.push("overflow " + label + " in " + tag(p));
				firstBox=false;
				if (css.overflowX !== "visible") { left=Math.max(left,b.left); right=Math.min(right,b.right); }
				if (css.overflowY !== "visible") { top=Math.max(top,b.top+p.clientTop); bottom=Math.min(bottom,b.top+p.clientTop+p.clientHeight); }
			}
			if (right <= left || bottom <= top) return;
			const dx = dialog ? 0 : scrollX, dy = dialog ? 0 : scrollY;
			samples.push({label,color,left:left+dx,right:right+dx,y:(top+bottom)/2+dy});
		};
		const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
		const range = new Range();
		while (walk.nextNode()) {
			const n = walk.currentNode, e = n.parentElement;
			if (!n.data.trim() || !visible(e)) continue;
			if (/\b(undefined|NaN|null)\b/.test(n.data)) problems.push("stray value "+location(e,n.data));
			if (!e.closest("pre")) for (const m of n.data.matchAll(/(?<![\p{L}\d'])[\p{L}\d']{2,10}(?![\p{L}\d'])/gu)) {
				range.setStart(n,m.index); range.setEnd(n,m.index+m[0].length);
				if (new Set([...range.getClientRects()].map(r=>Math.round(r.top))).size > 1) problems.push("split word "+m[0]+" in "+tag(e));
			}
			range.selectNodeContents(n);
			const css = getComputedStyle(e);
			for (const rect of range.getClientRects()) add(e,n.data,rect,e instanceof SVGElement ? css.fill : css.color);
		}
		const ctx = document.createElement("canvas").getContext("2d");
		for (const e of root.querySelectorAll("input,select,textarea")) {
			if (!visible(e) || ["file","checkbox","radio","date"].includes(e.type)) continue;
			const text = e.selectedOptions?.[0]?.text || e.value || e.placeholder;
			if (!text) continue;
			const css = getComputedStyle(e, e.value || e.selectedOptions ? null : "::placeholder");
			ctx.font = css.font;
			const r = e.getBoundingClientRect();
			const left = r.left + parseFloat(css.paddingLeft) + 2;
			const available = r.width - parseFloat(css.paddingRight) - (e.selectedOptions ? 22 : 4) - (left-r.left);
			const width = ctx.measureText(text).width;
			if (width > available + 2 && !e.matches("textarea")) problems.push("control overflow "+location(e,text));
			add(e,text,{...r.toJSON(),left,right:left+Math.min(width,available)},css.color);
		}
		const sheet = new CSSStyleSheet();
		sheet.replaceSync("body,body *,input::placeholder,textarea::placeholder { -webkit-text-fill-color:transparent!important; text-shadow:none!important; text-decoration-color:transparent!important; caret-color:transparent!important } .chart text { fill:transparent!important }");
		document.adoptedStyleSheets.push(sheet);
		return {modal:!!dialog,samples,problems};
	});
	let png;
	try {
		png = await page.screenshot({fullPage:!modal,scale:"css",animations:"disabled"});
	} finally {
		await page.evaluate(()=>document.adoptedStyleSheets.pop());
	}
	const contrast = await page.evaluate(async ({data,samples})=>{
		const img = new Image();
		img.src = "data:image/png;base64,"+data;
		await img.decode();
		const canvas = document.createElement("canvas");
		canvas.width = img.width; canvas.height = img.height;
		const ctx = canvas.getContext("2d",{willReadFrequently:true});
		ctx.drawImage(img,0,0);
		function lum(rgb) {
			return [.2126,.7152,.0722].reduce((sum,w,i)=>{
				const v = rgb[i]/255;
				return sum+w*(v<=.04045 ? v/12.92 : ((v+.055)/1.055)**2.4);
			},.05);
		}
		const errors = [];
		for (const {label,color,left,right,y} of samples) {
			if (y<0 || y>=img.height || !color.startsWith("rgb")) continue;
			const [r,g,b,a=1] = color.match(/[\d.]+/g).map(Number);
			let min = Infinity;
			for (const f of [.12,.35,.5,.65,.88]) {
				const x = left+(right-left)*f;
				if (x<0 || x>=img.width) continue;
				const bg = ctx.getImageData(x,y,1,1).data;
				const ratio = lum([r,g,b].map((v,i)=>a*v+(1-a)*bg[i])) / lum(bg);
				min = Math.min(min,Math.max(ratio,1/ratio));
			}
			if (min < 4.5) errors.push("contrast "+min.toFixed(2)+" "+label);
		}
		return errors;
	},{data:png.toString("base64"),samples});
	for (const error of problems.concat(contrast)) {
		if (!findings.has(error)) {
			findings.set(error,screen);
			console.error(screen,error);
		}
	}
}
