const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(process.argv[2]||'app/src/main/assets/pomagier.user.js','utf8');
function between(a,b){const x=src.indexOf(a),y=src.indexOf(b,x+a.length);assert(x>=0&&y>x,a);return src.slice(x,y)}
function create(mode){
 let pts=mode==='LAST_POINT'?3:mode==='ZERO_NO_LIST'?0:mode.startsWith('ZERO_')||mode.startsWith('ACTIVE_')?1:8,rolls=0,fights=0,reads=0;
 const a={enabled:true,runtimeBusy:false,allowAutoRoll:true,characterId:1,checkMinutes:5,lastCheckAt:0,actions:[],rollsToday:[],rollCandidates:[]};
 const sample={id:2,nickname:'Rywal',level:5,expectedGain:2};
 if(['ACTIVE_CACHED','ACTIVE_STALE_CONSUMED','ACTIVE_EMPTY_STATUS','ACTIVE_MIGRATED'].includes(mode)){
   a.rollCandidates=[sample];a.lastRollAt=Date.now()-900000;a.lastAttackAt=Date.now()-1000000;
   if(mode==='ACTIVE_STALE_CONSUMED')a.lastAttackAt=Date.now()-100000;
   if(mode==='ACTIVE_MIGRATED')a.rollBlockedUntil=Date.now()+300000;
 }
 const c={Date,prestigeAuto:a,__mgSessionTemplate:true,prestigeAutoGuard(){},prestigeAutoBusyElsewhere:()=>false,pvpLabOwnId:()=>1,
 prestigeAutoSave(){},pvpLabIngestDuelStatus(){},render(){},
 prestigeAutoStop(m){a.enabled=false;a.retryAt=0;a.status=m;},prestigeAutoCandidates:()=>a.rollCandidates.filter(()=>!mode.startsWith('ACTIVE_')||Date.now()-Number(a.lastRollAt||0)<=180000),
 prestigeAutoObserve(kind,data){if(kind==='duel_roll'){a.rollCandidates=data.opponents;a.lastRollAt=Date.now();a.rollListSource='potwierdzone losowanie';a.zeroFightRejectedFingerprint='';}else {a.rollCandidates=[];a.lastRollAt=0;}},
 apiActive:async(path,opt={})=>{
   if(path.endsWith('/status')){
     reads++;
     if((mode==='GET'&&reads<=2)||(mode==='GET_AFTER_ROLL'&&reads===2))throw Error('Timeout API po 25 s');
     if(mode==='ROLL_COST'&&reads===2)pts--;
     if(mode==='UNEXPECTED_COST'&&reads===2)pts-=2;
     if(mode==='ACTIVE_STATUS'&&fights===0)return {success:true,points:pts,currentOpponents:[sample]};
     if(mode==='ACTIVE_STATUS_AFTER_400'&&rolls>0&&fights===0)return {success:true,points:pts,pendingRoll:{opponents:[sample]}};
     if(mode==='ACTIVE_EMPTY_STATUS'&&rolls>0)return {success:true,points:pts,currentOpponents:[]};
     if(mode==='ZERO_AFTER_ROLL'&&pts===0)return {success:true,points:pts,canFight:fights===0};
     if(mode==='ZERO_NO_LIST')return {success:true,points:pts,canFight:true};
     if(['LAST_POINT','ZERO_BLOCKED'].includes(mode)&&pts===0)return {success:true,points:pts,canFight:false};
     return {success:true,points:pts};
   }
   if(path.endsWith('/roll-opponents')){
     rolls++;
     if(['LAST_POINT','ZERO_AFTER_ROLL','ZERO_IMPLICIT','ZERO_REJECT','ZERO_BLOCKED','REPEATED_COST'].includes(mode))pts--;
     assert.equal(opt.body.usePremium,false);
     if(mode==='ROLL')throw Error('Timeout API po 25 s');
     if(mode.startsWith('ACTIVE_'))throw Object.assign(Error('HTTP 400: Masz już wylosowanych przeciwników. Wybierz jednego lub poczekaj.'),{status:400});
     return {success:true,opponents:[{id:2,level:5,history:{wins:3},expectedGain:2}]};
   }
   if(path.endsWith('/fight')){
     fights++;
     if(mode==='FIGHT')throw Error('Timeout API po 25 s');
     if(mode==='ZERO_REJECT')throw Object.assign(Error('HTTP 400: Brak punktów walki'),{status:400});
     if(!['ZERO_AFTER_ROLL','ZERO_IMPLICIT'].includes(mode))pts--;
     return {success:true,won:true,battleId:'test_'+fights};
   }
   throw Error(path);
 }};
 vm.createContext(c);
 vm.runInContext(between('  function prestigeAutoChoose(candidates){','  function prestigeAutoBusyElsewhere(){')+
 between('  function prestigeAutoPoints(d){','  function prestigeAutoServerReady(d){')+
 between('  async function prestigeAutoMaybeRoll(cid,before){','  function prestigeAutoStop(status){')+
 between('  async function prestigeAutoCycle({manual=false}={}){','  function prestigeAutoHTML(){'),c);
 return {c,a,counts:()=>({reads,rolls,fights,pts})};
}
(async()=>{
 let t=create('GET');
 await t.c.prestigeAutoCycle({manual:true});
 assert.equal(t.a.enabled,true);assert.equal(t.a.pendingOperation,undefined);assert.equal(t.counts().fights,0);assert(t.a.retryAt>=Date.now()+29000);
 assert.match(t.a.status,/GET punktów.*Timeout API/);assert(!t.c.prestigeAutoDue());
 await t.c.prestigeAutoCycle({manual:true});assert(t.a.retryAt>=Date.now()+59000);assert.equal(t.a.enabled,true);
 await t.c.prestigeAutoCycle({manual:true});assert.equal(t.counts().fights,8);assert.equal(t.a.enabled,true);
 t=create('GET_AFTER_ROLL');await t.c.prestigeAutoCycle({manual:true});
 assert.equal(t.a.enabled,true);assert.equal(t.a.pendingOperation,null);assert.equal(t.a.rollVerifyBefore,8);assert.equal(t.counts().rolls,1);assert.equal(t.counts().fights,0);
 await t.c.prestigeAutoCycle({manual:true});assert.equal(t.counts().fights,8);assert.equal(t.counts().rolls,8);assert.equal(t.a.rollVerifyBefore,null);
 t=create('ROLL');await t.c.prestigeAutoCycle({manual:true});assert.equal(t.a.enabled,false);assert.equal(t.a.pendingOperation.kind,'roll');assert.match(t.a.status,/POST losowania/);
 await t.c.prestigeAutoCycle({manual:true});assert.equal(t.counts().rolls,1);assert.equal(t.counts().fights,0);
 t=create('FIGHT');await t.c.prestigeAutoCycle({manual:true});assert.equal(t.a.enabled,false);assert.equal(t.a.pendingOperation.kind,'fight');assert.match(t.a.status,/POST ataku/);
 await t.c.prestigeAutoCycle({manual:true});assert.equal(t.counts().fights,1);
 t=create('ROLL_COST');await t.c.prestigeAutoCycle({manual:true});assert.equal(t.a.enabled,true);assert.equal(t.counts().fights,7);assert.equal(t.counts().pts,0);
 t=create('REPEATED_COST');await t.c.prestigeAutoCycle({manual:true});assert.equal(t.a.enabled,true);assert.equal(t.counts().fights,4);assert.equal(t.counts().rolls,4);assert.equal(t.counts().pts,0);
 t=create('LAST_POINT');await t.c.prestigeAutoCycle({manual:true});assert.equal(t.a.enabled,true);assert.equal(t.counts().fights,1);assert.equal(t.counts().rolls,2);assert.equal(t.counts().pts,0);
 for(const mode of ['ZERO_AFTER_ROLL','ZERO_IMPLICIT']){
   t=create(mode);await t.c.prestigeAutoCycle({manual:true});assert.equal(t.a.enabled,true);assert.equal(t.counts().fights,1);assert.equal(t.counts().rolls,1);assert.equal(t.counts().pts,0);
 }
 t=create('ZERO_NO_LIST');await t.c.prestigeAutoCycle({manual:true});assert.equal(t.counts().rolls,0);assert.equal(t.counts().fights,0);
 t=create('ZERO_BLOCKED');await t.c.prestigeAutoCycle({manual:true});assert.equal(t.a.enabled,true);assert.equal(t.counts().rolls,1);assert.equal(t.counts().fights,0);assert.equal(t.counts().pts,0);
 t=create('ZERO_REJECT');await t.c.prestigeAutoCycle({manual:true});assert.equal(t.a.enabled,true);assert.equal(t.counts().fights,1);assert.equal(t.a.pendingOperation,null);assert.match(t.a.status,/odmówił walki/);
 await t.c.prestigeAutoCycle({manual:true});assert.equal(t.counts().fights,1);assert.equal(t.counts().rolls,1);
 t=create('UNEXPECTED_COST');await t.c.prestigeAutoCycle({manual:true});assert.equal(t.a.enabled,false);assert.equal(t.counts().fights,0);assert.match(t.a.status,/spadł o 2/);
 t=create('GET');t.a.enabled=false;await t.c.prestigeAutoRefreshTargets();assert.equal(t.counts().rolls,0);assert.equal(t.counts().fights,0);
 t=create('NONE');await t.c.prestigeAutoRefreshTargets();assert.equal(t.counts().fights,8);
 t=create('ACTIVE_STATUS');await t.c.prestigeAutoCycle({manual:true});assert.equal(t.counts().rolls,0);assert.equal(t.counts().fights,1);assert.equal(t.a.enabled,true);
 t=create('ACTIVE_STATUS_AFTER_400');await t.c.prestigeAutoCycle({manual:true});assert.equal(t.counts().rolls,1);assert.equal(t.counts().fights,1);assert.equal(t.a.pendingOperation,null);assert.equal(t.a.enabled,true);
 t=create('ACTIVE_CACHED');await t.c.prestigeAutoCycle({manual:true});assert.equal(t.counts().rolls,1);assert.equal(t.counts().fights,1);assert.equal(t.a.enabled,true);
 t=create('ACTIVE_MIGRATED');await t.c.prestigeAutoCycle({manual:true});assert.equal(t.counts().rolls,0);assert.equal(t.counts().fights,1);
 for(const mode of ['ACTIVE_NO_CACHE','ACTIVE_STALE_CONSUMED','ACTIVE_EMPTY_STATUS']){
   t=create(mode);await t.c.prestigeAutoCycle({manual:true});
   assert.equal(t.a.enabled,true);assert.equal(t.a.pendingOperation,null);assert.equal(t.counts().fights,0);assert.equal(t.counts().rolls,1);
   assert(t.a.retryAt>=Date.now()+29000);await t.c.prestigeAutoCycle({manual:true});assert.equal(t.counts().rolls,1);
 }
 const l={};vm.createContext(l);
 vm.runInContext(between('  function leagueLabNumber(v){','  function leagueLabNormalizeMatches(')+between('  function leagueLabRankOpponents(','  function leagueLabSave(){'),l);
 const records=[];
 function add(id,won,direction,at,state='resolved',battleId=String(records.length)){records.push({opponentId:id,opponent:'Gracz '+id,won,direction,at,state,battleId,leagueXpChange:won?10:-12});}
 for(let i=0;i<5;i++)add(1,true,'attack',100+i);
 add(1,false,'defense',200);add(2,false,'attack',100);add(2,false,'attack',101);add(2,true,'attack',102);
 add(3,true,'defense',110);add(4,true,'attack',110,'pending');add(1,true,'attack',104,'resolved','4');
 const result=l.leagueLabRankOpponents(records);
 assert.equal(result[0].id,1);assert.equal(result[0].attackWins,5);assert.equal(result[0].defenseLosses,1);assert.equal(result[0].label,'Polecany');assert.equal(result[0].rate,100);
 assert.equal(result.find(x=>x.id===2).label,'Unikaj');assert.equal(result.find(x=>x.id===3).label,'Za mało ataków');assert(!result.some(x=>x.id===4));
 // Per-win reward must reflect an actual successful attack rather than lifetime net XP.
 assert.equal(result[0].xpPerWin,10);
 assert.equal(result.find(x=>x.id===3).xpPerWin,null);
 add(1,true,'attack',300);records.at(-1).leagueXpChange=232;
 add(1,false,'attack',301);records.at(-1).leagueXpChange=-351;
 add(1,true,'defense',302);records.at(-1).leagueXpChange=999;
 add(1,true,'attack',303);records.at(-1).leagueXpChange=null;
 add(1,true,'attack',304,'cancelled');records.at(-1).leagueXpChange=800;
 add(5,true,'attack',305);records.at(-1).leagueXpChange=0;
 add(6,false,'attack',306);
 assert.equal(l.leagueLabRankOpponents(records).find(x=>x.id===1).xpPerWin,232);
 assert.equal(l.leagueLabRankOpponents(records).find(x=>x.id===5).xpPerWin,0);
 assert.equal(l.leagueLabRankOpponents(records).find(x=>x.id===6).xpPerWin,null);
 l.leagueLab={individualFights:records};l.esc=String;
 assert.match(l.leagueLabV2OpponentSummary(l.leagueLabRankOpponents(records)),/<td>\+232<\/td>/);
 assert.match(l.leagueLabV2OpponentSummary(l.leagueLabRankOpponents(records)),/<td>—<\/td>/);
 assert(src.includes('<th>XP / wygraną</th>'));

 assert(src.includes('data-auto="alcoholAutoBuyMissing" type="checkbox"')&&!src.includes('data-auto="alcoholAutoBuyMissing" type="checkbox" disabled'));
 assert(src.includes('autoCfg.autoBuy=false;')&&src.includes('autoCfg.autoDismantle=false;')&&src.includes('autoCfg.localAiGardenAutoBuySeeds=false;'));
 const ac={settings:{characterId:1},autoCfg:{alcoholAutoBuyMissing:false},alcoholAuto:{},alcoholSave(){},calls:[]};
 ac.apiActive=async(path,opt)=>{
   ac.calls.push({path,body:opt?.body});
   if(path.includes('/notes/apply/'))return {missing:[{name:'Składnik'}],allBuyable:true};
   if(path.includes('/notes/auto-apply/'))return {available:{s1:1,s2:2,s3:3}};
   if(path.includes('/start/'))return {success:true,status:'processing'};
   throw Error(path);
 };
 vm.createContext(ac);
 vm.runInContext(between('  function alcoholMissingNames(data){','  function alcoholReplaceCapturedCharacter('),ac);
 const note={id:1,s1_item_id:1,s2_item_id:2,s3_item_id:3,program:1};
 await assert.rejects(ac.alcoholDirectStart(note,2),/Brak składników/);assert.equal(ac.calls.length,1);
 ac.calls=[];ac.autoCfg.alcoholAutoBuyMissing=true;await ac.alcoholDirectStart(note,2);
 assert.equal(ac.calls.length,3);assert(ac.calls[1].path.includes('/notes/auto-apply/'));assert.equal(ac.calls[2].body.autoBuy,true);
 console.log('PASS 1.0.85: final prestige point, valid zero-point fight, explicit rejection wait, independent distillery opt-in, actual XP per league win, previous checks');
})().catch(e=>{console.error(e);process.exit(1)});
