const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(process.argv[2]||'app/src/main/assets/pomagier.user.js','utf8');
function between(a,b){const x=src.indexOf(a),y=src.indexOf(b,x+a.length);assert(x>=0&&y>x,a);return src.slice(x,y)}
function create(mode){
 let pts=mode==='LAST_POINT'?3:mode==='ZERO_AFTER_ROLL'||mode.startsWith('ACTIVE_')?1:8,rolls=0,fights=0,reads=0;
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
 prestigeAutoObserve(kind,data){if(kind==='duel_roll'){a.rollCandidates=data.opponents;a.lastRollAt=Date.now();}else {a.rollCandidates=[];a.lastRollAt=0;}},
 apiActive:async(path,opt={})=>{
   if(path.endsWith('/status')){
     reads++;
     if((mode==='GET'&&reads<=2)||(mode==='GET_AFTER_ROLL'&&reads===2))throw Error('Timeout API po 25 s');
     if(mode==='ROLL_COST'&&reads===2)pts--;
     if(mode==='UNEXPECTED_COST'&&reads===2)pts-=2;
     if(mode==='ACTIVE_STATUS'&&fights===0)return {success:true,points:pts,currentOpponents:[sample]};
     if(mode==='ACTIVE_STATUS_AFTER_400'&&rolls>0&&fights===0)return {success:true,points:pts,pendingRoll:{opponents:[sample]}};
     if(mode==='ACTIVE_EMPTY_STATUS'&&rolls>0)return {success:true,points:pts,currentOpponents:[]};
     return {success:true,points:pts};
   }
   if(path.endsWith('/roll-opponents')){
     rolls++;
     if(['LAST_POINT','ZERO_AFTER_ROLL','REPEATED_COST'].includes(mode))pts--;
     assert.equal(opt.body.usePremium,false);
     if(mode==='ROLL')throw Error('Timeout API po 25 s');
     if(mode.startsWith('ACTIVE_'))throw Object.assign(Error('HTTP 400: Masz już wylosowanych przeciwników. Wybierz jednego lub poczekaj.'),{status:400});
     return {success:true,opponents:[{id:2,level:5,history:{wins:3},expectedGain:2}]};
   }
   if(path.endsWith('/fight')){
     fights++;
     if(mode==='FIGHT')throw Error('Timeout API po 25 s');
     pts--;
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
 t=create('LAST_POINT');await t.c.prestigeAutoCycle({manual:true});assert.equal(t.a.enabled,true);assert.equal(t.counts().fights,1);assert.equal(t.counts().rolls,1);assert.equal(t.counts().pts,1);assert.match(t.a.status,/Pozostał 1 punkt/);
 // A manually acquired fresh list may still be used with the final point.
 t.a.rollCandidates=[{id:2,level:5,history:{wins:3},expectedGain:2}];await t.c.prestigeAutoCycle({manual:true});assert.equal(t.counts().fights,2);assert.equal(t.counts().pts,0);
 t=create('ZERO_AFTER_ROLL');await t.c.prestigeAutoCycle({manual:true});assert.equal(t.a.enabled,true);assert.equal(t.counts().fights,0);assert.equal(t.counts().rolls,1);assert.equal(t.counts().pts,0);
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
 vm.runInContext(between('  function leagueLabRankOpponents(','  function leagueLabSave(){'),l);
 const records=[];
 function add(id,won,direction,at,state='resolved',battleId=String(records.length)){records.push({opponentId:id,opponent:'Gracz '+id,won,direction,at,state,battleId,leagueXpChange:won?10:-12});}
 for(let i=0;i<5;i++)add(1,true,'attack',100+i);
 add(1,false,'defense',200);add(2,false,'attack',100);add(2,false,'attack',101);add(2,true,'attack',102);
 add(3,true,'defense',110);add(4,true,'attack',110,'pending');add(1,true,'attack',104,'resolved','4');
 const result=l.leagueLabRankOpponents(records);
 assert.equal(result[0].id,1);assert.equal(result[0].attackWins,5);assert.equal(result[0].defenseLosses,1);assert.equal(result[0].label,'Polecany');assert.equal(result[0].rate,100);
 assert.equal(result.find(x=>x.id===2).label,'Unikaj');assert.equal(result.find(x=>x.id===3).label,'Za mało ataków');assert(!result.some(x=>x.id===4));
 console.log('PASS 1.0.84: existing-list HTTP400 reconciliation, status-list and cache recovery, no repeated roll without list, previous prestige and league checks');
})().catch(e=>{console.error(e);process.exit(1)});
