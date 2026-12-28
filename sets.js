// Set times, shared by the app and the alert sender. Order matters: saved plans and links store one bit per set.
export const STAGES=["Dragon's Keep",'The Forge','Sanctum'];
// start, end (24h), name, headliner, note
const DATA=[[
[1400,1500,'Adam Bartas'],[1500,1600,'Niotech'],[1600,1700,'Havana Brown'],[1700,1800,'Darude',1],[1800,1900,'Crusy'],[1900,2000,'Claptone',1],[2000,2200,'Boris Brejcha',1,'120 mins'],[2200,2300,'Steve Aoki',1]],[
[1400,1500,'Efesian'],[1500,1600,'Paraçek'],[1600,1700,'ASLØ'],[1700,1800,'Nik Kastel',1],[1800,1900,'Samuel Moriero'],[1900,2000,'6EJOU'],[2000,2100,'Holy Priest',1],[2100,2200,'Sub Zero Project',1],[2200,2245,'Anderex',1,'Simulation live set']],[
[1400,1500,'Marákus'],[1500,1550,'Blaize Bass'],[1550,1640,'Kitsune'],[1640,1740,'Kaya'],[1740,1830,'Ben Zen'],[1830,2000,'Ish K b2b Miss Jade',0,'90 mins'],[2000,2100,'Dekel'],[2100,2200,'Neelix',1],[2200,2300,'Shtuby']]];
const mins=t=>(t/100|0)*60+t%100;
export const SETS=DATA.flatMap((a,g)=>a.map(([s,e,name,big,note])=>({id:g+'-'+s,g,s:mins(s),e:mins(e),name,big,note})));
export const MIDNIGHT=Date.UTC(2027,0,15,13); // 16 Jan 2027, 00:00 in Sydney (UTC+11)
export const OPEN=840,CLOSE=1380;
export const fmt=m=>((m/60|0)%12||12)+(m%60?':'+String(m%60).padStart(2,'0'):'');
