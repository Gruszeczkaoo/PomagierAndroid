const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const js=fs.readFileSync(process.argv[2]||'app/src/main/assets/pomagier.user.js','utf8');
const x=js.indexOf('  // LIGA MENELI LAB v8.8.67'),y=js.indexOf('  // PvP ENGINE V2 SCANNER v8.8.55',x);
assert(x>=0&&y>x);let own=462,now=Date.now();
class Clock extends Date {static now(){return now}}
const db={},calls=[];let next;
const ctx={URL,URLSearchParams,Date:Clock,location:{href:'https://menelgame.online/',origin:'https://menelgame.online'},
 pvpLabUrl:u=>new URL(u,'https://menelgame.online/'),loadJSON:(key,d)=>db[key]||d,saveJSON:(key,v)=>{db[key]=JSON.parse(JSON.stringify(v))},
 pvpLabOwnId:()=>own,document:{querySelector:()=>({innerText:'Liga Meneli'})},
 esc:x=>String(x).replace(/</g,'&lt;'),render(){},confirm:()=>true,alert(){},sleep:async()=>{},
 nowIso:()=>new Date().toISOString(),ANDROID_VERSION:'1.0.86',VERSION:'8.8.93',__mgSessionTemplate:{},
 apiActive:async path=>{calls.push(path);return next||{success:true}},tryHydrateSessionFromGameAuth:()=>true};
vm.createContext(ctx);
vm.runInContext(js.slice(x,y)+'\nthis.t={capture:leagueLabCapture,lab:()=>leagueLab,html:leagueLabHTML,current:leagueLabCurrentMatch,rows:leagueLabCurrentOpponents,due:leagueLabOverviewDue,refresh:leagueLabRefreshOverview,sync:leagueLabSync}',ctx);
const t=ctx.t,p='/api/rivals/462/overview';
function win(id,name,xp){return {id,attacker_id:own,defender_id:id+100,attacker_name:'Me',defender_name:name,started_at:now-600000,resolved_at:now-400000,state:'resolved',winner_id:own,xp_amount:xp,xp_loss_amount:xp}}
function overview(gangId=147,gangName='Senator',matchId=701){
 return {success:true,enabled:true,myGang:{id:108,name:'ŻabkaSquad'},day:{day_key:'2026-12-29',closes_at:now+3600000,state:'open'},match:{id:matchId,opponentGangId:gangId,opponentName:gangName},opponents:[
  {character_id:101,nickname:'Dzisiejszy',gang_id:gangId},{characterId:102,characterName:'Nowy',gangId},
  {character:{id:103,nickname:'Zagnieżdżony'}},{id:101,name:'Dzisiejszy',gang_id:gangId},
  {id:999,nickname:'Obcy',gangId:321},{id:own,nickname:'Ja'},{nickname:'Bez ID'}],
  todayMatches:[{id:99,gang_a_name:'Inny',gang_b_name:'Jeszcze inny',gang_a:14,gang_b:16,state:'open'}],
  history:[win(1,'Dzisiejszy',232),win(80,'Stary Rywal',900)]};
}
(async()=>{
 // Large overview has no persisted raw sample, but current normalized roster still survives.
 let o=overview();o.rules={large:Array.from({length:100},()=> 'x'.repeat(500))};
 assert(t.capture(p,o,{method:'GET'}));
 assert.equal(t.lab().endpoints['GET '+p].truncated,true);
 assert.equal(t.current().gangName,'Senator');
 assert.equal(t.rows().length,4);
 assert.equal(t.rows()[0].name,'Dzisiejszy');
 assert.equal(t.rows()[0].xpPerWin,232);
 assert.equal(t.rows().find(r=>r.name==='Nowy').label,'Brak historii');
 assert(!t.rows().some(r=>r.name==='Obcy'||r.name==='Stary Rywal'));
 let html=t.html();assert(html.includes('Aktualny gang: Senator')&&html.includes('Dzisiejszy')&&html.includes('Nowy')&&!html.includes('Ostatnie mecze'));
 // The historical individual-fight section is still present, not the gang archive.
 assert(html.includes('Historia ostatnich pojedynków'));
 assert(t.lab().individualFights.some(x=>x.opponent==='Stary Rywal'));
 assert.equal(t.capture('/api/rivals/999/overview',overview(999,'Obcy gang'),{method:'GET'}),false);
 assert.equal(t.current().gangName,'Senator');
 // Other league captures must never replace today's roster.
 t.capture('/api/rivals/462/matches',{success:true,matches:[{id:777,gang_a_name:'A',gang_b_name:'B',state:'open'}]},{method:'GET'});
 assert.equal(t.rows().length,4);
 // Replacement even if a new gang has no history; old roster disappears.
 o=overview(148,'Nowy gang',702);o.opponents=[{id:444,nickname:'Nowy rywal'}];
 assert(t.capture(p,o,{method:'GET'}));assert.equal(t.current().gangName,'Nowy gang');
 assert.equal(t.rows().length,1);assert.equal(t.rows()[0].name,'Nowy rywal');
 o.opponents=[];t.capture(p,o,{method:'GET'});assert.equal(t.rows().length,0);assert(t.html().includes('Serwer nie udostępnia'));
 t.capture(p,{...o,match:null,opponents:[]},{method:'GET'});assert(t.html().includes('Brak aktualnego meczu'));
 t.capture(p,overview(),{method:'GET'});assert(!t.due());
 now+=5*60000+1;assert(t.due());
 next=overview(149,'Kolejny gang',703);next.opponents=[{characterId:555,nickname:'Świeży'}];
 await t.refresh();assert.deepEqual(calls,[p]);assert.equal(t.rows()[0].name,'Świeży');
 assert(!t.due());now+=46*60000;assert.equal(t.current(),null);assert.equal(t.rows().length,0);
 o=overview();o.day.closes_at=now+1000;t.capture(p,o,{method:'GET'});now+=2000;assert.equal(t.current(),null);
 t.capture(p,overview(),{method:'GET'});own=999;assert.equal(t.rows().length,0);
 own=462;next=overview();calls.length=0;await t.sync({silent:true});assert.equal(calls[0],p);
 console.log('PASS 1.0.86: current gang roster, history join, unknown players, truncation, expiry, refresh, match rotation, account isolation, hidden archive');
})().catch(e=>{console.error(e);process.exit(1)});
