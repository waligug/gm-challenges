// Real team identities by the ID the game stores for each franchise era. [region, name, abbrev, [main, second, third], ESPN logo or null]
export const NBA = {
ATL:["Atlanta","Hawks","ATL",["#c8102e","#fdb927","#000000"],"atl"], BOS:["Boston","Celtics","BOS",["#007a33","#ffffff","#ba9653"],"bos"],
BRK:["Brooklyn","Nets","BKN",["#000000","#ffffff","#777d84"],"bkn"], NJN:["New Jersey","Nets","NJN",["#002a60","#cd1041","#c6cfd4"],null],
CHA:["Charlotte","Bobcats","CHA",["#f26532","#2e5a8b","#959da0"],null], CHH:["Charlotte","Hornets","CHH",["#00778b","#280071","#f9423a"],"cha"], CHO:["Charlotte","Hornets","CHA",["#00788c","#1d1160","#a1a1a4"],"cha"],
CHI:["Chicago","Bulls","CHI",["#ce1141","#000000","#ffffff"],"chi"], CLE:["Cleveland","Cavaliers","CLE",["#860038","#fdbb30","#041e42"],"cle"],
DAL:["Dallas","Mavericks","DAL",["#00538c","#b8c4ca","#002b5e"],"dal"], DEN:["Denver","Nuggets","DEN",["#0e2240","#fec524","#8b2131"],"den"],
DET:["Detroit","Pistons","DET",["#1d42ba","#c8102e","#bec0c2"],"det"], GSW:["Golden State","Warriors","GSW",["#1d428a","#ffc72c","#ffffff"],"gs"],
HOU:["Houston","Rockets","HOU",["#ce1141","#ffffff","#000000"],"hou"], IND:["Indiana","Pacers","IND",["#002d62","#fdbb30","#bec0c2"],"ind"],
LAC:["Los Angeles","Clippers","LAC",["#c8102e","#1d428a","#bec0c2"],"lac"], LAL:["Los Angeles","Lakers","LAL",["#552583","#fdb927","#000000"],"lal"],
MEM:["Memphis","Grizzlies","MEM",["#5d76a9","#12173f","#f5b112"],"mem"], VAN:["Vancouver","Grizzlies","VAN",["#00b2a9","#e43c40","#bc7844"],null],
MIA:["Miami","Heat","MIA",["#98002e","#f9a01b","#000000"],"mia"], MIL:["Milwaukee","Bucks","MIL",["#00471b","#eee1c6","#0077c0"],"mil"],
MIN:["Minnesota","Timberwolves","MIN",["#0c2340","#78be20","#236192"],"min"],
NOH:["New Orleans","Hornets","NOH",["#00778b","#280071","#f9a01b"],null], NOP:["New Orleans","Pelicans","NOP",["#0c2340","#c8102e","#85714d"],"no"],
NYK:["New York","Knicks","NYK",["#006bb6","#f58426","#bec0c2"],"ny"], OKC:["Oklahoma City","Thunder","OKC",["#007ac1","#ef3b24","#fdbb30"],"okc"], SEA:["Seattle","SuperSonics","SEA",["#00653a","#ffc200","#ffffff"],null],
ORL:["Orlando","Magic","ORL",["#0077c0","#000000","#c4ced4"],"orl"], PHI:["Philadelphia","76ers","PHI",["#006bb6","#ed174c","#002b5c"],"phi"],
PHO:["Phoenix","Suns","PHX",["#1d1160","#e56020","#f9ad1b"],"phx"], POR:["Portland","Trail Blazers","POR",["#e03a3e","#000000","#ffffff"],"por"],
SAC:["Sacramento","Kings","SAC",["#5a2d81","#63727a","#000000"],"sac"], SAS:["San Antonio","Spurs","SAS",["#000000","#c4ced4","#8a8d8f"],"sa"],
TOR:["Toronto","Raptors","TOR",["#ce1141","#000000","#a1a1a4"],"tor"], UTA:["Utah","Jazz","UTA",["#002b5c","#f9a01b","#00471b"],"utah"],
WAS:["Washington","Wizards","WAS",["#002b5c","#e31837","#c4ced4"],"wsh"], WSB:["Washington","Bullets","WAS",["#002b5c","#e31837","#ffffff"],null],
_SET:["Seattle","SuperSonics","SEA",["#00653a","#ffc200","#ffffff"],null], _LV:["Las Vegas","Expansion","LV",["#1a1a1a","#c5a04a","#ffffff"],null],
};
const FAKE = /Snipers|Lowriders|Gangsters|Cheesemakers|Cheesesteaks|Massacre|Bagels|Unicorns|Symphony|Queens|Churros|Vultures|Missionaries|Raccoons|Cyclones|Earthquakes|Gold Club|Blue Chips|66ers|Bayou|Swamp Dragons|Whalers|Monuments|Bankers|Apollos|Crossroads|Muscle|Curses|Blizzard|Roses|Gold Rush|Juice/;
const apply = (t, id) => {
	const [region, name, abbrev, colors, logo] = NBA[id];
	Object.assign(t, { region, name, abbrev, colors });
	delete t.imgURLSmall;
	if (logo) t.imgURL = `https://a.espncdn.com/i/teamlogos/nba/500/${logo}.png`; else delete t.imgURL;
};
export const useRealTeams = (d) => {
	for (const t of d.teams) { const id = t.srID; if (!NBA[id]) throw new Error(`No real identity for ${id} ${t.region} ${t.name}`); apply(t, id); for (const s of t.seasons ?? []) apply(s, NBA[s.srID] ? s.srID : id); }
	for (const e of d.scheduledEvents ?? []) {
		if (e.type === "teamInfo" && NBA[e.info.srID]) apply(e.info, e.info.srID);
		if (e.type === "expansionDraft") for (const t of e.info.teams ?? []) apply(t, NBA[t.srID] ? t.srID : (() => { throw new Error("expansion " + t.srID); })());
	}
	const left = JSON.stringify({ ...d, players: undefined }).match(FAKE);
	if (left) throw new Error(`Made-up team name left over: ${left[0]}`);
	return d;
};
