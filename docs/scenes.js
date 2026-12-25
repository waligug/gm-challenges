import { s, teamVars, contrast } from "./dom.js";

// Each illustration has a 480 x 300 central plate. The wings continue the same
// space on both sides for the widescreen crop, with no stretched foreground.
export const THEMES = Object.freeze({
	"luka-dal": "lottery", "luka-lal": "arena",
	"giannis-mil": "moving", "giannis-mia": "beach",
	"brown-bos": "locker", "lebron-phi": "trio", "kawhi-lac": "court",
	"ja-mem": "demolition", "kd-phx": "court", "kd-hou": "arena",
	"trae-atl": "moving", "fox-sac": "trade", "butler-gsw": "banners",
	"kat-nyk": "arena", "dame-por": "rookie", "dame-mil": "trade",
	"wemby-sas": "lottery", "kd-bkn": "moving", "gobert-uta": "draft",
	"mitchell-cle": "trio", "russ-lal": "trade", "big3-bkn": "trio",
	"harden-hou": "demolition", "pg-okc": "draft", "kawhi-lac20": "arena",
	"kawhi-tor": "banners", "ad-nop": "rookie", "lebron-cle19": "locker",
	"kd-okc": "locker", "process-phi": "demolition", "nets-bkn": "trade",
	"bobcats-cha": "lottery", "decision-cle": "studio", "heatles-mia": "beach",
	"durant-sea": "seattle", "kg-min": "moving", "shaq-lal": "court",
	"lebron-cle": "draft", "mj-chi": "banners", "shaq-orl": "locker",
});

let serial = 0;
const ink = "#071331", black = "#04091d", white = "#fff", gold = "#ffcc32";
const times = (n, fn) => Array.from({ length:n }, (_,i) => fn(i));
const group = (transform, ...nodes) => s("g", { transform }, nodes);
const at = (x,y,k=1,a=0) => "translate("+x+" "+y+") rotate("+a+") scale("+k+")";
const path = (d, fill, stroke, width=1, opacity=1) => s("path", { d, fill, stroke, "stroke-width":width, opacity });
const line = (d, color, width=1, opacity=1) => path(d, "none", color, width, opacity);
const rect = (x,y,width,height,fill,rx=0,opacity=1) => s("rect", { x,y,width,height,fill,rx,opacity });
const oval = (cx,cy,rx,ry,fill,stroke,width=1,opacity=1) => s("ellipse", { cx,cy,rx,ry,fill,stroke,"stroke-width":width,opacity });
const dot = (x,y,r,...args) => oval(x,y,r,r,...args);
const words = (x,y,str,size,fill,length,stroke,width=3) => s("text", {
	x,y,fill,stroke,"stroke-width":width,"paint-order":"stroke","text-anchor":"middle",
	"font-family":"'Arial Black',Arial,sans-serif", "font-weight":900, "font-size":size,
	textLength:length,lengthAdjust:"spacingAndGlyphs",
}, String(str));

function draw(c, kind, wide) {
	const {team, team2, "on-team":type} = teamVars(c.colors);
	const abbr = typeof c.abbrev === "string" ? c.abbrev.slice(0,4) : "";
	const year = String(c.year ?? c.startingSeason ?? "").slice(-2);
	const bright = contrast(team, white) < 2.6;
	const accent = contrast(team2, team) >= 2.6 ? team2 : type;
	const prefix = "gms"+(++serial)+"-";
	const defs = s("defs");
	const define = (el) => {
		el.id = prefix + defs.childElementCount;
		defs.append(el);
		return "url(#"+el.id+")";
	};
	const gradient = ({radial, ...attrs}, ...stops) => define(s(radial ? "radialGradient" : "linearGradient", attrs,
		stops.map((item,i) => {
			const [color, offset=i/(stops.length-1), opacity=1] = Array.isArray(item) ? item : [item];
			return s("stop", { offset, "stop-color":color, "stop-opacity":opacity });
		})));
	const down = (...stops) => gradient({x2:0,y2:1}, ...stops);
	const across = (...stops) => gradient({}, ...stops);
	const radial = (...stops) => gradient({radial:true,cx:".32",cy:".23",r:".8"}, ...stops);
	const pattern = (width,height,...items) => define(s("pattern",{width,height,patternUnits:"userSpaceOnUse"},items));
	const plate = fill => rect(-520,-20,1520,360,fill);
	const screen = pattern(5,5,dot(1.5,1.5,1,black,"none",0,.25));
	const glint = gradient({radial:true}, white, ["#fff9bf",.22,.78], ["#ffca66",1,0]);
	const shine = across("#5a749c","#f9feff","#84a3c9","#3a5276","#b9d9fb");
	const brass = across("#ae5109","#ffb520","#fffdb3","#ffc427","#bd5f05","#ffe46a");
	const steel = down("#ecfaff","#98a9c2","#334469","#596d87");
	const shadow = down([ink,0,0],[black,1,.77]);
	const paint = down(bright ? white : team2,team,team,ink);
	const stamp = (x,y,k=1) => group(at(x,y,k), dot(0,0,29,glint),
		path("M-35 0L-3-2L0-28L2-2L35 0L2 2L0 28L-2 2Z",white),
		line("M-9-9L9 9M-9 9L9-9",white,1.5));
	const sun = (x,y,r) => [dot(x,y,r*2,glint),dot(x,y,r,down("#fffedf","#ffde69","#ff7844"))];
	const rays = (x,y,color,angle=0) => group(at(x,y,1,angle),
		times(24,i=>group("rotate("+15*i+")",path("M0 0L-53-1050H52Z",color,undefined,0,.12))));
	const pebbles = pattern(4,4,dot(1,1,.8,black,"none",0,.31));
	const leather = radial("#ffed92","#ff9b2f","#ed5518","#8e200c","#ff9a25");
	const ball = (x,y,r,a=-23) => group(at(x,y,r/50,a),
		dot(0,0,50,leather,ink,3),dot(0,0,49,pebbles),
		line("M-49 7Q0-16 49 7M4-50Q-27 0 4 50M-36-34C-7-22-12 18-32 38M37-34C4-17 8 18 33 37","#24141b",3),
		line("M-45-15Q-38-38-14-45","#ffebb4",2.2));
	const windows = pattern(9,9,rect(2,1,5,3,"#ffe996"),rect(2,6,4,1,"#9eeaff"));
	const city = (y,color,seed,lit=false,scale=1) => {
		let x = -530, d="";
		for(let i=0;x<1010;i++){
			const w = (12+((i*13+i*i*37+seed)%39))*scale;
			const top = y - (17+Math.abs(Math.sin(i*i*11.23+seed))**3*85)*scale;
			d+="M"+x+" "+y+"V"+top+"h"+w+"V"+y+"Z";
			x+=w;
		}
		return [path(d,color), lit && path(d,windows,undefined,0,.36)];
	};
	const clouds = (y,color) => times(19,i=>group(at(i*84-490,y+(i*53)%85,.6+i%5*.2),
		path("M-28 0L0-3H65L96-5L161 0L27 3Z",color,undefined,0,.43)));
	const stadium = () => pattern(99,41, times(65,i=>dot(
		3+i%13*7.55+Math.sin(i*35)*2.1, 5+Math.floor(i/13)*8+Math.cos(i*27)*2.6,1+i%4*.63,
		[white,team,accent,"#8696bc","#3e5580","#ffde87"][i%6],undefined,1,.76)));
	const audience = (y) => [
		rect(-520,y,1520,330,down("#1f3055",black)),
		rect(-520,y,1520,330,stadium()),
		times(19,i=>stamp(i*80-470,y+9+i*49%90,.29+(i*7)%11*.042)),
	];
	const shirt = (x,y,k,angle=0,mark=year,invert=false) => {
		const body="M-64 2L-32-9Q0 37 32-9L64 2Q53 54 82 70L79 215Q0 227-79 215L-82 70Q-53 54-64 2Z";
		const base=invert ? white : team, trim=invert ? (bright?ink:team) : accent;
		const letters=invert ? trim : type;
		return group(at(x,y,k,angle),
			group("translate(6 7)",path(body,black,black,7)),
			path("M-35-7Q0-2 35-7L23 46H-29Z",ink,"#91a8cc",5),
			path(body,base,white,6),
			path(body,across([ink,0,.53],[white,.43,.09],[black,.66,0],[ink,1,.54])),
			path("M-80 69L-56 92L-62 216L-78 214ZM80 69L56 92L62 216L78 214Z",trim),
			path("M-59 183L27 161L-21 182L63 169L-34 197ZM-43 35L-26 66L-45 48ZM51 9L29 54L48 35Z",black,undefined,0,.3),
			path(body,screen),
			line("M-38-7Q0 51 38-7M-58 1Q-45 55-77 73M58 1Q45 55 77 73M-78 202Q0 213 78 202",trim,6),
			line("M-63 1Q-53 53-81 69M63 1Q53 53 81 69M-55 91L-59 213M55 91L59 213",letters,2),
			words(0,76,abbr,36,letters,94,base,4),
			words(0,153,mark,88,letters,98,base,6));
	};
	const truss = (x,y,k=1,a=0) => group(at(x,y,k,a),rect(-1300,-9,2600,18,black),
		line("M-1300-9H1300M-1300 9H1300", "#748ab0",3),
		path("M-1300-8h2600v16h-2600z",pattern(34,16,line("M0 0L17 16L34 0","#576787",2))));

	// A lit stage with a clear lottery globe and the winning draw in front.
	function lottery() {
		const dallas = c.id === "luka-dal", pick = c.id === "bobcats-cha" ? "2" : "1";
		const sphere = radial(white,"#fffec7","#ffd02a","#b95b04","#ffb31f");
		const bubble = (x,y,r,n) => group(at(x,y,r/40,-12),
			dot(0,0,40,sphere,ink,2.4),dot(1,1,27,"#fffcec","#b57c20",1.2),
			words(0,18,n,51,ink,n.length===1?26:42),oval(-19,-26,9,3,white));
		return [plate(down("#040e38",team,"#de6965","#ffb24b")), rays(204,150,white),
			sun(79,166,70), clouds(92,"#ffde8a"),city(251,"#29224e",16,true),
			dallas && group("translate(45 89)", path("M-9 144L-5 20H5L9 144Z",ink),line("M0-26V20",ink,3),
				dot(0,0,20,ink,"#ffdc7b",2),dot(0,0,18,windows),oval(0,10,20,5,ink)),
			rect(-520,231,1520,80,down("#a8c9df","#2b5281",black)),
			times(22,i=>line("M206 216L"+(i*94-780)+" 312","#e5fbff",1,.42)),
			group("translate(179 137)",
				oval(9,120,164,15,black),
				path("M-83 81H83L107 111V128H-107V111Z",steel,ink,4),
				rect(-98,110,196,16,ink),rect(-94,113,188,3,accent),
				dot(0,0,110,radial("#c6faff","#3478b7","#09224e","#539fce"),ink,6),
				dot(0,0,107,"none","#edffff",3),
				line("M-85 32Q-114-14-74-62M-77-67L-68-76","#fff",7,.8),
				times(15,i=>bubble([-53,-18,17,52,-79,-41,0,41,78,-32,17,61,-56,5,40][i],
					[63,80,68,69,27,28,32,26,16,-12,-9,-28,-51,-70,-57][i],19+(i%3),String(i+2))),
				path("M-80-60Q-7-135 83-47L-31 31Z",white,undefined,0,.18),
				line("M-62 77Q9 130 84 44","#a9faff",5),
				path("M-37-104L-28-121H29L38-104Z",shine,ink,2),
				stamp(-63,-86,1.35)),
			shirt(356,70,.95,9),
			oval(255,277,80,10,ink),bubble(250,221,61,pick),stamp(206,187,.95)];
	}


	// The clock has expired. Net strands sit behind the front lip of the rim.
	function arena() {
		const swish = c.id==="kat-nyk" || c.id==="kd-hou";
		const net = pattern(28,38,line("M0 0L28 38M0 38L28 0",ink,5,.5),line("M0 0L28 38M0 38L28 0",white,3));
		return [plate(down("#04142e",team,"#394995","#012041")),
			rays(112,163,"#7395e0",6),truss(48,28,1,-3),
			times(17,i=>group(at(-477+i*94,29+(i%3)*5),dot(0,0,8,white),dot(0,0,34,glint))),
			audience(161),
			group(swish ? "rotate(4 240 220)" : "rotate(-5 245 220)",rect(-550,212,1700,43,team),rect(-550,212,1700,3,white),rect(-550,248,1700,7,accent),
				times(9,i=>i!==4 && (i%2 ? words(-482+i*180,242,abbr+"  "+year,31,type,105) :
					times(3,j=>group(at(-515+i*180+j*31,231),path("M0-13L3-4L13-4L5 2L8 12L0 6L-8 12L-5 2L-13-4L-3-4Z",type)))))),
			path("M-345 47L66 195L-86 200Z M10 39L228 241L116 221Z M703 22L538 175L328 201Z",white,undefined,0,.19),
			group(swish ? "translate(5 -4) rotate(5 245 145)" : "translate(-3 12) rotate(-9 251 149)",
				path("M192-80H629L612 137H192Z",ink,"#03112e",13),
				path("M204-78H612L595 120H204Z",across("#173869","#6695b8",team),"#dcf4ff",7),
				path("M204-78H612L595 120H204Z",screen),
				line("M269 116V9H429V116",white,9),
				path("M230 120L359-57H404L270 120ZM299 120L425-57H437L312 120Z",white,undefined,0,.2),
				rect(331,101,71,40,"#c63712",5), line("M335 104H396","#ffb33a",4),
				oval(241,118,111,25,"none",ink,13), oval(241,118,111,25,"none","#ff6431",7),
				swish ? [line("M204-48L241 86M166-15L201 105M266-23L289 87","#fff7b7",5,.67),ball(242,129,72,19)] : [line("M-64-33L199 36M-15 5L169 60M11 39L184 80","#ffd370",4,.72),ball(205,68,73,-34)],
				path("M132 120Q224 164 350 123L299 268Q235 289 178 268Z",ink,undefined,0,.19),
				path("M132 120Q224 164 350 123L299 268Q235 289 178 268Z",net,"#e5efff",3),
				line("M150 131L189 269M189 142L214 278M235 146L241 279M294 140L269 275M333 131L292 271",white,1.5),
				line("M129 115C133 151 349 154 353 115",ink,17),
				line("M129 115C133 151 349 154 353 115","#ed4919",11),
				line("M129 113C133 149 349 152 353 113","#ffb04a",3),
				stamp(293,137,1.3)),stamp(38,85,1.25),stamp(410,195,.8)];
	}

	function banners() {
		const chi = c.id === "mj-chi";
		const dates = chi ? ["91","92","93","96","97","98"] : c.id === "kawhi-tor" ? ["19"] : ["15","17","18","22"];
		const pennant = (x,y,k,year,slant) => group(at(x,y,k,slant),
			path("M-53 3H53V216L0 188L-53 216Z",black,ink,5),
			path("M-50 0H50V208L0 180L-50 208Z",team,"#ffeaaf",5),
			path("M-47 5H47V198L0 173L-47 198Z",across([white,0,.35],[ink,.3,.16],[white,.67,.12],[black,1,.46]),accent,3),
			rect(-59,-5,118,9,brass,4),line("M-45-4V-32M45-4V-32","#d8eaff",3),
			words(0,48,abbr,35,type,78,team,3),
			line("M-36 60H36M-36 134H36",type,3),
			words(0,119,year,66,type,78,team,4),
			path("M0 139L6 154H22L9 163L14 179L0 169L-14 179L-9 163L-22 154H-6Z",gold,ink,2));
		return [plate(down(black,"#201f43",team)),truss(140,100,1,-6),truss(250,80,1,8),
			audience(190),truss(240,10,1.4),
			times(12,i=>group(at(i*131-451,30,1,5),path("M-4 0L-92 292H94L4 0Z",down(["#ffe7a0",0,.5],[white,1,0])),
				rect(-12,-10,28,14,black),oval(2,4,13,5,"#fffbd9"),stamp(2,5,.88))),
			dates.map((t,i)=>{
				const n = dates.length, center = i-(n-1)/2;
				const k = n===6 ? .69 : n===1 ? 1.15 : .91;
				return pennant(240+center*114*k,36+Math.abs(center)*10,k,t,center*1.6);
			}),
			chi && group(at(238,263,1,-3),line("M-800 6Q0-26 800 6",ink,23),line("M-800-2Q0-32 800-2",steel,5),
				rect(-96,-36,192,59,ink,5),rect(-91,-32,182,50,team,4),words(0,6,"1999",48,type,157)),
			stamp(49,203,1.02),stamp(409,186,.92)];
	}

	function palm(x,y,k,a) {
		const leaf = "M0 0Q24-56 115-38L93-31L100-39L76-27L81-35L53-19L57-28L33-11L34-18L15-4Z";
		return group(at(x,y,k,a),path("M-16 263Q18 89-3 0L4-1Q39 113 4 263Z",black),
			times(8,i=>group("rotate("+[0,24,58,97,151,195,236,289][i]+") scale("+(i%3===0?.94:1.13)+" 1)",path(leaf,black))));
	}

	function beach() {
		const modern = c.id === "giannis-mia";
		const deco = (x,k) => group(at(x,209,k),
			path("M0 0V-93L57-112V-140H87V-107H145V0Z","#25194c",ink,3),
			line("M8-7V-88L64-107V-133H80V-102H145","#ff8abd",5),
			times(4,i=>rect(11,-89+i*21,136,7, i%2 ? "#04e9f6":"#ff549a")),
			rect(59,-120,18,119,"#f64f9c"),line("M68-124V-7",white,2));
		return [plate(modern ? down("#090c4d","#602099","#f757c2","#ec318c","#ff606f") : down("#220c56","#a23296","#ff5967","#ffbc47","#ffa344")),
			sun(270,135,112),times(8,i=>rect(136,104+i*15,280,1+i,"#ff665d",0,.95)),
			clouds(75,"#ffddb1"), city(202,"#5f1d62",25,false,.7),
			deco(-65,.81),deco(372,.75),deco(-231,1.25),deco(654,1.15),
			rect(-500,200,1480,102,down("#dc4489","#4e296b","#140f44")),
			times(24,i=>rect(231+(i*83)%117-65,203+i*4,19+(i*37)%113,2,i%3?"#fc9476":"#fece5a")),
			palm(-247,67,1.1,-17),palm(573,51,1,8),palm(397,112,.46,-8),palm(105,81,.65,14),
			palm(3,38,1.26,-10),palm(480,16,1.15,13),
			group(at(229,68,.96,modern ? -10:6),
				rect(-97,31,15,222,ink),rect(82,31,15,222,ink),
				path("M-138 51L0-8L138 51V116L0 168L-138 116Z",team,ink,16),
				path("M-138 51L0-8L138 51V116L0 168L-138 116Z","none","#ff68b3",9),
				path("M-138 51L0-8L138 51V116L0 168L-138 116Z","none",white,2),
				path("M-130 56L0 3L130 56V110L0 156L-130 110Z",screen,"#68ffff",4),
				words(0,102,abbr,90,type,212,ink,7),
				line("M-162 112H-93M-170 102H-92M92 65H171M93 75H165","#8ffbff",4),
				stamp(-107,38,1.2),stamp(138,101,.8)),
			modern ? ball(313,242,54,21) : times(3,i=>group(at(166+i*77,238+(i===1?8:0),.8),path("M0-43L10-14L43-12L17 7L25 39L0 19L-25 39L-17 7L-43-12L-10-14Z",gold,ink,5),stamp(-12,-12,.55)))];
	}

	function court() {
		const la = abbr==="LAL" || abbr==="LAC";
		const pole = la ? 326 : 290;
		return [plate(c.abbrev==="LAL" ? down("#0c1453","#9e419e","#f6a45d","#fa9768","#cb4d36") : down("#1c1b60","#c14370","#ff9842","#ffd070","#cb4d36")),
			clouds(19,"#f79973"),sun(125,134,82),
			path("M-511 163L-283 76L-162 135L-86 90L-38 112L12 99L92 169L176 136L226 158L316 87L344 95L391 59L424 90L445 83L538 98L678 31L858 164V240H-500Z","#9b3954"),
			city(204,"#532548",5,false,.56),
			la && [palm(6,132,.46,-9),palm(57,94,.64,10),palm(451,83,.66,-4),palm(611,43,.85,10)],
			!la && times(11,i=>group(at(i*116-349,205,.46+i%4*.17),
				path("M-6 0V-29Q-29-24-28-48V-68Q-23-76-18-68V-49Q-17-40-6-41V-97Q0-106 6-97V-55Q16-53 16-61V-75Q21-83 26-74V-58Q29-41 6-42V0Z",ink)) ),
			rect(-500,155,1500,55,pattern(17,25,line("M0 0L17 25M0 25L17 0",ink,1.4,.8))),
			line("M-500 155H992M-500 204H992",ink,4),
			times(14,i=>rect(i*100-437,149,5,66,ink)),
			rect(-500,208,1500,96,down("#fb9151",team,ink)),
			path("M10 300L103 208H153L209 300Z","#ffaf55",undefined,0,.65),
			line("M-521 227H1000M-99 310L67 218H373L599 310M71 310C71 261 406 261 432 310","#ffd791",3),
			group(at(pole,90),
				path("M-7 126V-37H12V126Z",ink,black,4),path("M-4 126V-35H0V126Z","#db7762"),
				path("M-72-67L76-44V37L-72 22Z",team,ink,7),
				path("M-72-67L76-44V37L-72 22Z",screen),
				line("M-66-59L69-39V30L-66 17ZM-31 12V-20L25-13V18",type,4),
				oval(-27,12,47,9,ink,black,5),oval(-27,10,46,8,"none","#fb5624",5),
				path("M-72 14L-51 79L3 76L17 17Z",pattern(13,18,line("M0 0L13 18M13 0L0 18",white,2)),white,2),
				line("M-72 12Q-24 30 19 13","#fd6318",5)),
			group(at(pole-290,0),path("M203 310L282 215H305L335 312Z",black,undefined,0,.7)),
			oval(159,273,89,9,ink),ball(118,237,37),stamp(69,212,.8)];
	}


	function lockers(trio) {
		const wood=across("#392435","#a14c2c","#f8b665","#a05539","#552439");
		const cabinet=(x,i)=>group(at(x,0),
			rect(-96,-5,192,320,wood),rect(-87,-6,174,298,ink),
			rect(-79,4,158,239,down("#03102d","#4c3852","#111229")),
			rect(-86,9,172,6,"#f4cab1"),rect(-86,46,172,9,wood),rect(-76,56,152,6,steel),
			rect(-47,17,94,25,team,2),words(0,37,i===0?String(c.year ?? c.startingSeason ?? ""):String(5+i).padStart(2,"0"),22,type,i===0?63:31),
			line("M-60 97L-4 71C-9 49 11 48 7 62L2 68L63 97Z",shine,5),
			((trio && Math.abs(i)<=1) || !i) && shirt(0,72,.78,i*4,trio ? "0"+(i+2) : year,trio && (c.id==="big3-bkn" ? i===0 : i===-1)),
			rect(-87,244,174,18,wood),line("M-87 244H87","#f5ca88",3),
			rect(-86,266,172,49,team),rect(-34,276,68,8,ink,4),
			(!trio && i!==0 || Math.abs(i)>1) && rect(-86,0,172,277,shadow));
		const cx = trio ? 240 : 194;
		return [plate(black),group(trio?"translate(39 16) scale(.84 .95)":null,times(wide?11:5,i=>cabinet(cx+192*(i-(wide?5:2)),i-(wide?5:2)))),
			rect(-500,0,1450,20,shadow),
			times(9,i=>group(at(cx+(i-4)*(trio?161.28:192),trio?19:3),
				path("M-29 0L-113 245H113L29 0Z",down(["#ffdda7",0,.31],[white,1,0])),
				rect(-41,-2,82,8,"#ffffdc",3),oval(0,0,90,22,glint))),
			!trio && [path("M283 310L321 244H408L471 310Z",black),
				rect(-500,269,1500,35,down("#ffc582","#7b3c29","#3d1d28")),
				line("M-500 282H900M-500 296H900",ink,4),
				oval(367,270,68,9,ink),ball(352,221,48,22),
				group(at(367,246,1,-3),rect(-39,-3,115,14,"#aabedd",5),rect(-40,-8,110,13,white,5),
					path("M-21 2H31Q49 21 41 65H-28Q-10 25-21 2Z","#dee9f0",ink,2),line("M-20 32H42M-22 38H42",team,3))]];
	}

	function moving() {
		const night = c.abbrev==="BKN" || c.abbrev==="MIL";
		const wheel = x=>group(at(x,244),dot(0,0,39,black,"#55627a",3),dot(0,0,22,shine,ink,3),dot(0,0,10,steel,ink,4),
			times(6,i=>group("rotate("+(i*60)+")",dot(0,15,2,ink))));
		const siding=pattern(7,12,rect(0,0,7,1,white,0,.3),rect(0,1,7,2,black,0,.18));
		return [plate(night ? down("#091446","#303481","#e87575","#432341") : down("#29216b","#d94f60","#ffb14d","#432341")),sun(414,93,night?40:74),clouds(20,"#ffb580"),
			city(208,"#782344",6,true,.94),
			group("translate(-73 25)",
				rect(-158,124,390,60,ink),rect(-150,152,358,30,windows),
				path("M-211 9H272L231 149H-162Z",ink),path("M-211 9Q24-45 272 9Z",steel,ink,3),
				path("M-198 17H259L242 61H-184Z",windows,"#8992af",4),line("M-197 43H258",white,3),
				times(11,i=>path("M"+(i*42-199)+" 11l14 147h18L"+(i*42-187)+" 11Z",steel,ink,2))),
			line("M-500 195H1000","#edb36f",2),
			rect(-500,208,1460,110,down("#664961",ink,black)),
			line("M-513 279H990","#f0a056",4),rect(-506,213,1501,6,"#ffaf54"),
			times(13,i=>rect(i*130-516,292,88,6,"#ffdda4")),
			path("M375 191L985 145V263L375 220Z",across(["#fff7af",0,.8],[gold,1,0])),
			group("rotate(-3 240 197)",oval(246,275,228,14,black),
				rect(50,73,262,156,ink,4),rect(56,79,250,144,team),
				rect(64,85,234,128,siding),path("M73 84H142L89 211H71Z",white,undefined,0,.08),rect(55,78,250,7,steel),rect(56,212,252,13,shine),
				line("M64 91V202M293 91V202",accent,5),
				times(5,i=>rect(66+i*51,215,19,6,"#e33e29")),rect(47,204,10,19,"#ff412b",3),
				path("M99 178H185V195L264 152L185 106V124H99Z",type),
				words(150,167,abbr,42,team,87),
				rect(65,226,332,22,ink),rect(19,228,117,10,steel),
				path("M312 224V112Q315 95 339 100L387 104L413 166L453 180V240H306Z",steel,ink,5),
				path("M329 117H382L400 166H329Z",ink,white,4),
				path("M357 120H375L345 162H331Z","#91cfff"),
				path("M393 139H422V181H394Z",shine,ink,3),rect(397,143,20,33,ink,3),rect(312,180,140,17,team),rect(324,180,19,6,black),
				rect(446,185,8,29,"#fff6ba",3),rect(429,226,35,14,steel,4),
				rect(189,238,89,22,shine,5),
				wheel(119),wheel(389),stamp(452,190,1.4)),
			times(5,i=>rect(-204+i*16,145+i*15,217,2+i%2,"#fff1c0",0,.7))];
	}

	function demolition() {
		const bricks=pattern(74,38,rect(0,0,73,17,team),rect(-37,19,72,17,team),rect(37,19,72,17,team),
			line("M0 1H73M0 20H73",white,2,.42));
		const rubble="M-513 125H99V146H148V195L194 204L228 268L287 245L328 177L382 169L381 108H992V320H-513Z";
		return [plate(down("#162755","#ec6143","#ffec76")),sun(263,169,125),rays(244,187,white),
			city(247,"#762d39",7,true,1.2),
			times(4,i=>group(at(i*409-361,i%2?6:34,1,i%2?-4:4),rect(-6,5,18,212,ink),
				line("M-148 28H167L0 0L-148 28M115 28V121",ink,4),truss(0,34,.23))),
			path(rubble,"#393348",ink,5),path(rubble,bricks),path(rubble,shadow),
			path("M57 256L165 219L98 137L179 164L160 71L239 152L300 100L296 166L419 96L335 205L436 235L304 239L373 300H87L181 252Z","#ff8c17"),
			path("M75 218L194 204L149 129L239 184L343 146L288 221L345 256L261 247L233 301L205 238Z","#fff3a2"),
			times(25,i=>group(at(232+(i%2?-1:1)*(65+i*23%169),90+i*49%217,.4+i%6*.16,i*29),
				path("M0 0H37V24H0Z",team,black,3),path("M0 0L8-6H44L37 1Z","#ffd963"),rect(0,15,37,6,black,0,.62))),
			group(at(232,152,1,27),
				times(7,i=>oval(0,-83-i*23,i%2?6:13,19,"none",ink,10)),
				times(7,i=>oval(0,-83-i*23,i%2?6:13,19,"none",shine,4)),
				path("M-21-74L-12-94H12L21-74Z",steel,ink,4),
				dot(0,0,84,radial("#f5fbff","#708bac","#293e68","#0b1431","#323655","#eb8941"),black,6),
				dot(0,0,80,screen),line("M-68-32Q-49-69-10-73",white,4),
				words(0,14,abbr,52,"#ffe396",122,ink,4),stamp(-55,-56,.96)),
			times(29,i=>group(at(-486+i*55,301-i*29%31,.71+i%6*.13,i*43),rect(0,0,49,26,ink),rect(0,0,49,7,"#4e5664")))];
	}

	function seattle() {
		const rain=pattern(93,91,line("M17 0L2 36M69 5L42 66M91 47L82 69M19 67L9 90","#b2faff",1.5,.56));
		return [plate(down("#07234c","#3b7f93","#abe8bb","#ffdb77")),
			clouds(17,"#9fe6de"),
			path("M-503 185L-352 35L-123 159L-56 116L16 140L76 85L168 129L287 42L361 117L450 95L538 124L701 32L877 152L993 106V244H-503Z","#477493"),
			path("M181 124L287 42L352 109L305 82L312 98L274 71L257 96L257 83Z",white,undefined,0,.69),
			city(222,"#205061",18,true,.86),city(241,"#0d2c44",9,true,.64),
			group(at(115,36),line("M0-35V38",ink,4),
				path("M-38 206Q5 126-22 49H22Q-5 118 38 206H21L0 106L-21 206Z",ink),
				line("M0 37V204",ink,8),rect(-14,13,28,13,steel),
				path("M-59 34L-13 20H13L59 34L34 46L10 61H-10L-34 46Z",steel,ink,4),
				line("M-47 38H47",ink,7),line("M-44 37H44","#ffe465",4),
				oval(0,68,19,5,ink),stamp(-36,34,.8)),
			rect(-500,232,1500,86,down("#2b7590","#142a47",black)),
			times(80,i=>rect(-504+(i*213)%1490,232+i*53%65,11+i%10*4,2,i%3?"#52bbc7":"#ffe397",0,.8)),
			plate(rain),
			group(at(348,60,1.05,12),shirt(0,0,1,0),
				line("M-69 112L59 75M-58 114L64 78","#72eeee",1,.24)),
			ball(214,260,52,-5),stamp(398,79,.65),
			times(16,i=>line("M"+(i*109-433)+" "+(i*71%280)+"l-22 45","#aefaff",2,.66))];
	}


	function studio() {
		const camera = (x,y,k) => group("translate("+x+" "+y+") scale("+k+" "+Math.abs(k)+")",
			path("M-54 173L-9 47H10L54 173M0 46V173","none",black,14),
			rect(-59,-27,123,99,black,8),rect(-54,-22,111,75,"#17233a",4),
			rect(-41,-12,85,55,"#679aba",4),rect(-33,-6,68,42,"#173966"),
			rect(-13,1,26,22,team,3),rect(-2,21,4,10,white),rect(-8,30,16,2,white),line("M-28 6V0H-21M29 6V0H22M-28 23V30H-21M29 23V30H22","#c5efff",1.6),
			rect(-13,-45,26,16,"#fc392a",2),dot(0,-39,24,glint),
			path("M60-7L96-28V42L60 25Z",black),line("M-55 38L-80 80",black,12));
		return [plate(down(black,"#152c75","#698bcc")),
			truss(177,19),times(14,i=>rect(-397+i*100,35,93,139,i%3===1 ? team : "#132353",2)),
			rect(-507,35,1510,156,pattern(5,5,rect(0,0,5,1,white,0,.22))),
			rect(-510,175,1510,20,black),rect(-510,186,1510,3,"#6ae8ff"),
			rect(-510,195,1510,145,down("#2d4263",black)),
			oval(240,242,218,52,"#3d5790",ink,7),
			oval(240,236,216,49,radial("#8de1ff","#4877c2","#0f1533"),white,2),
			times(5,i=>group(at(i*291-343,18),path("M-23 0L-171 218Q0 282 171 218L23 0Z",down([white,0,.51],["#b0eaff",1,0])),
				rect(-37,0,74,21,black,5),rect(-31,17,62,6,white),stamp(0,20,1.35))),
			group(at(243,155),
				oval(0,89,84,10,black),rect(-8,11,16,66,shine),oval(0,79,51,8,steel,ink,3),
				path("M-58 5L-66-56Q-65-74-41-74H41Q65-74 66-56L58 5Z",ink,black,4),
				rect(-55,-70,110,83,paint,12),
				line("M-48 3V-52Q-47-64-34-64H34Q47-64 48-52V3",accent,2),
				words(0,-20,abbr,33,type,69,team,4),
				rect(-63,1,126,30,black,12),rect(-61,0,122,18,team,10),
				line("M-59 20H59","#bee6ff",2),
				[-1,1].map(i=>group("scale("+i+" 1)",path("M52 26L56-18H81L73 36H52Z",team,ink,4),
					rect(55,-21,27,10,steel,4)))),
			group(at(337,49),rect(-43,-18,86,36,"#e72122",3),words(0,10,"LIVE",28,white,73)),
			camera(43,175,1.13),camera(459,138,-.91)];
	}

	function draft(){
		const curtain=pattern(49,8,rect(0,0,49,8,across(ink,team,black)));
		const mic = (x,y,k) => group("translate("+x+" "+y+") scale("+k+" 1)",
			line("M-54 99V51L-18 7",black,7),line("M-54 97V54L-18 9","#dfeaff",2),
			path("M-31 13L-6-9L8 6L-21 23Z",steel,black,2),dot(0,0,14,ink,black,3),dot(-5,-4,6,"#404766"));
		return [plate(curtain),plate(shadow),truss(240,16),
			times(9,i=>group(at(i*166-429,28,1,i%2?-28:27),path("M-12 0L-85 278H85L12 0Z",down(["#fffbd1",0,.53],[white,1,0])),stamp(0,0,1.15))),
			group(at(240,60),rect(-145,-35,290,80,ink,4),rect(-138,-29,276,68,brass,3),
				rect(-132,-24,264,57,team),words(0,22,"DRAFT",53,type,233,team,2)),
			mic(180,113,1),mic(300,113,-1),
			path("M83 170H397L342 325H138Z",across("#442538","#934327","#d98546","#783426","#2e1528"),ink,6),
			rect(71,166,338,22,ink,5),rect(76,169,328,11,brass,4),
			group(at(239,147,1,-8),
				rect(-70,-29,140,58,white,2),path("M-69-27L0 10L69-27Z","#cfdee8","#97a8bb",2),dot(0,7,11,brass,ink,1)),
			path("M147 197H333L313 283L240 309L167 283Z",team,gold,5),
			words(240,251,abbr,54,type,133,team,3),words(240,282,c.year,27,type,82),
			stamp(106,177,1.3),stamp(374,47,.83),stamp(421,223,1.2),
			times(9,i=>i!==4 && group(at(-530+i*191,294,1,i%2?-9:7),rect(-41,-9,82,59,black,6),rect(-18,-25,36,21,black),dot(0,23,32,ink,black,5),dot(0,23,18,"#234564")))];
	}

	function trade(){
		const slip=(x,y,a,label)=>group(at(x,y,1,a),
			rect(-87,-107,181,232,black,1,.7),rect(-91,-112,182,232,"#eda942",3),
			rect(-86,-111,172,220,down("#fffef2","#cfddef")),
			rect(-77,-102,154,33,team),words(0,-76,label,28,type,133),
			times(10,i=>rect(-70,-55+i*10,114+(i*7)%28,3,"#53647c",0,i%5?.65:1)),
			line("M-63 83H66",ink,2),line("M-53 87L-31 61L-39 86L-15 59L-19 82L-6 70L-8 82L2 75Q21 68 13 80L49 74","#0044aa",3),
			rect(24,92,46,8,team),line("M46-98V-123Q53-137 61-123V-84Q57-72 51-84V-108","#6c7e96",3));
		const telephone=group(at(128,152,1.02,-17),
			path("M-84-58H84L117 101L96 121H-96L-117 101Z",ink,black,6),
			path("M-84-67H84L111 94H-111Z",across("#28496d","#597599","#16213b"),black,4),
			rect(-52,-20,104,108,ink,7),rect(-47,-15,94,6,"#63fdc9"),
			times(12,i=>group(at(-31+i%3*31,6+Math.floor(i/3)*22),rect(-13,-8,27,19,black,3),
				rect(-13,-9,27,16,i===(reverse?9:11) ? "#f74037":steel,2),words(0,4,(reverse ? "321654987#0*" : "123456789*0#")[i],14,ink,10))),
			times(6,i=>rect(66,9+i*10,17,4,i===0?"#ff6850":ink)),
			path("M-111-36Q-117-82-95-95C-53-124 53-124 95-95Q117-82 111-36Q90-18 56-29L47-61Q0-74-47-61L-56-29Q-90-18-111-36Z",down("#566f91","#1a365c",black),black,5),
			line("M-102-67Q-96-106-18-105H45Q88-102 99-78","#cbe2ff",4),
			line("M-106-47L-57-42M106-47L57-42","#53709a",4));
		return [plate(c.abbrev==="BKN" || c.abbrev==="SAC" ? down("#455989","#26324e","#0f1732") : down("#ce8146","#7c392e","#281737")),
			times(12,i=>line("M-540 "+(i*31+33)+"l1530 -142","#ffc582",3,.38)),
			plate(screen),slip(-205,184,-11,c.year),slip(660,110,12,abbr),
			slip(313,147,-12,c.year),slip(345,142,14,abbr),
			group(at(339,138,1,-12),rect(-88,-29,176,58,"#fff2da"),rect(-85,-26,170,52,"#bb1423"),
				rect(-81,-22,162,44,"#fff7e2"),words(0,15,"TRADE",42,"#bb1423",151)),
			line("M43 117C-80 143 94 277-115 274",ink,12),times(15,i=>oval(25-i*i*.6,142+i*10,10,8,"none",black,4)),
			telephone,
			group(at(440,222,1,23),rect(-9,-75,18,133,ink,6),rect(-6,-49,5,97,"#4470a2"),rect(-9,-55,18,6,brass),path("M-9 55L0 85L9 55Z",brass)),
			stamp(186,42,.82)];
	}

	function rookie(){
		const shoe = (x,y,k,a,reverse)=>group(at(x,y,k,a),
			path("M-147 27L-139-88Q-116-97-82-78L-48-88Q-43-124-26-120L-1-114L47-28Q70-1 119 2Q154 6 149 39Q105 69-144 55Z",reverse?team:white,ink,6),
			path("M-140-44L-100-37L-68-60L-34-35L-90 5L-141 19ZM-21-100L4-80L45-17L20 6L-43-78Z",reverse?white:team,ink,3),
			path("M-95-26L-75-42L-28-15L-19 15L-65 11Z",reverse?team:accent,ink,3),
			path("M-132-73L-115-77L-81-62L-43-74L-50-55L-77-43L-126-52Z",steel,ink,3),
			path("M-141 37L-141 5L-89-22L-51 8H4L48-6L78 2L49 31L-67 40Z",reverse?team:white,ink,4),
			path("M-139 38L-139 8L-92-16L-56 15L-76 31Z",reverse?white:team),
			words(-100,21,year,30,reverse?ink:type,40),
			path("M69 30Q78-5 110 1Q152 3 148 34Z",reverse?white:team,ink,3),
			path("M-151 24Q41 42 149 23L153 48Q122 70-82 55L-149 52Z",steel,black,5),
			line("M-147 44Q112 62 146 40",team,6),
			times(6,i=>group(at(-26+i*10,-83+i*13,1,-24),rect(-21,-4,47,10,ink,3),rect(-19,-3,43,6,white,3))),
			line("M-42-85Q-93-121-95-92T-42-85Q-50-128-17-134T-42-85L-83-16",ink,7),
			line("M-42-85Q-93-121-95-92T-42-85Q-50-128-17-134T-42-85L-83-16",white,3));
		return [plate(down("#091633",team,"#86acf0")),truss(170,30),
			times(17,i=>stamp(i*88-496,45,.86)), audience(83),
			rect(-505,187,1500,127,down("#ffe180","#a8501b","#541828")),
			line("M-505 231H1000M-505 278H1000",ink,6),line("M-505 235H1000M-505 282H1000","#ffc36a",3),
			path("M85 39L-140 299H422L102 36Z",white,undefined,0,.21),
			oval(236,240,201,31,ink),shoe(295,131,.89,-12,true),shoe(202,191,1.11,5,false),stamp(77,111,1.2)];
	}


	function victory(){
		const metal = across("#763911","#e38113","#ffe982","#fffddb","#ffdc55","#bf6606","#ffde68","#fff2a6","#be6308");
		return [plate(down("#050f3b","#274fc3","#f48e27")),sun(240,151,141),rays(240,151,white),audience(199),
			[-1,1].map(sign=>group("translate(240 0) scale("+sign+" 1)",
				path("M-77 74H-131Q-128 148-53 144","none",ink,22),
				path("M-77 74H-131Q-128 148-53 144","none",metal,15),
				line("M-86 69H-136Q-133 151-53 149","#fff9c8",3))),
			path("M144 51H336Q327 139 264 168H216Q153 139 144 51Z",metal,ink,5),
			oval(240,52,96,14,metal,ink,4),oval(240,52,83,7,"#713311"),
			path("M216 166H264Q239 203 299 215V232H181V215Q241 203 216 166Z",metal,ink,4),
			rect(206,164,68,11,brass,4),rect(168,224,144,51,ink,6),
			rect(183,234,114,29,brass,3),line("M195 248H285","#8b4e0f",4),
			path("M240 76L250 99L277 100L257 118L263 142L240 128L217 142L223 118L203 100L230 99Z","#ad5914","#fff6b8",4),
			stamp(165,46,1.64),stamp(333,85,.94),stamp(280,222,.73),
			times(164,i=>{
				const x = (i*413)%1277-383;
				return (x<113 || x>367) && group(at(x, i*71%312,.6+i%4*.23,i*73),rect(-3,-7,7,16,[gold,white,"#66ffff","#ff4765","#42ff92"][i%5]));
			})];
	}

	function exit(){
		const box = down("#ffda94","#dd9855","#9e572d");
		return [plate(down("#192743","#7589a3","#e99d71")),
			clouds(66,"#ffce89"),city(230,"#2f3546",7,true),
			times(8,i=>rect(i*188-444,-60,16,303,ink)),
			rect(-500,0,1500,222,pattern(8,23,rect(0,0,8,7,ink,1,.52))),
			rect(-500,226,1500,84,down("#baa6a3","#65526b",ink)),
			oval(249,263,210,18,black),
			path("M104 121L166 102H327L370 122Z","#854624",ink,4),
			group(at(169,111,.89,-6),rect(-50,-77,104,112,ink),rect(-43,-69,90,97,white),rect(-34,-60,72,79,"#81c1d9"),
				ball(1,-23,30)),
			group(at(318,103,.89,10),path("M-31 8H31L21 63H-21Z","#dd6d32",ink,4),rect(-36,-3,72,14,"#ffaf4b",3),
				line("M0 4V-56M0-15L41-45M0-5L-45-24","#113e35",5),
				path("M0-38Q-37-85 9-97Q34-70 0-38M10-25Q24-76 74-61Q59-11 10-25M-10-17Q-62-8-69-66Q-24-66-10-17M14-11Q47-40 67 4Q33 27 14-11Z","#56b75d","#093d37",4)),
			path("M100 119H378V255L148 270L100 247Z",box,ink,5),
			path("M100 119L150 145L148 270L100 247Z","#b4723f",ink,3),
			path("M100 119L150 144L102 187L58 149ZM150 144L378 119L432 161L200 188Z",box,ink,4),
			rect(226,207,87,18,"#63381c",9),
			group(at(67,239,1,-4),oval(33,-11,20,18,"none",white,9),rect(-28,-44,58,68,steel,9),oval(1,-42,29,7,white),oval(1,-42,22,4,"#392017"))];
	}

	const painters = {lottery, arena, banners, beach, court, locker:()=>lockers(false), trio:()=>lockers(true),
		moving, demolition, seattle, studio, draft, trade, rookie, trophy:victory, fired:exit};
	// Reverse the direction of travel on the return side of a trade.
	const reverse = ["kg-min","kd-bkn","dame-mil","nets-bkn","giannis-mia","shaq-lal","ad-nop","kd-okc","shaq-orl","bobcats-cha","pg-okc","kd-hou","kawhi-lac20","process-phi"].includes(c.id);
	const plateGroup = group(reverse ? "translate(480 0) scale(-1 1)" : null, painters[kind]());
	if (reverse) {
		for (const word of plateGroup.querySelectorAll("text")) {
			word.setAttribute("transform","translate("+2*Number(word.getAttribute("x"))+" 0) scale(-1 1)");
		}
	}
	const svg = s("svg", {
		viewBox:wide ? "-460 10 1400 280" : "0 0 480 300",
		preserveAspectRatio:"xMidYMid slice", "aria-hidden":"true", focusable:"false",
		"stroke-linejoin":"round", "stroke-linecap":"round", class:"scene",
	},defs,plateGroup,rect(-500,-15,1500,340,screen,0,.28));
	return svg;
}

export function scene(challenge, {size="card"}={}) {
	const classic = challenge.era==="classic" || challenge.year < 2020;
	const theme = !challenge.custom && typeof challenge.id === "string" && Object.hasOwn(THEMES,challenge.id) ? THEMES[challenge.id] : classic ? "court" : "locker";
	return draw(challenge,theme,size==="header");
}
export const trophy = () => draw({}, "trophy", true);
export const fired = () => draw({}, "fired", true);

