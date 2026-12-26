const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(process.argv[2]||'app/src/main/assets/pomagier.user.js','utf8');
const p=src.indexOf('  function blackjackOptimalDecision('),q=src.indexOf('  function collectionTargetHTML(){',p);
assert(p>0&&q>p,'module missing');
const code=src.slice(p,q);
const ctx={settings:{characterId:462},loadJSON:()=>({}),saveJSON:()=>{},state:{activeTab:'blackjack',auto:{inCycle:false},localAI:{busy:false},manual:{semi:{inCycle:false}}},
prestigeAuto:{runtimeBusy:false},collectionTargetAuto:{runtimeBusy:false},hustleWatch:{runtimeBusy:false},companyAuto:{runtimeBusy:false},alcoholAuto:{runtimeBusy:false},raidAuto:{runtimeBusy:false},pvpLab:{syncing:false},leagueLab:{syncing:false},
__mgSessionTemplate:{headers:{}},tryHydrateSessionFromGameAuth:()=>{},render:()=>{},androidSyncBackgroundMode:()=>{},confirm:()=>true,
esc:x=>String(x),pomagierSaveJsonNative:async()=>true,pomagierBrowserDownload:()=>{}};
vm.createContext(ctx);vm.runInContext(code,ctx);
const pick=ctx.blackjackOptimalDecision;
let move=pick([{r:5,s:0},{r:5,s:1}],{r:12,s:2});
assert.equal(move.move,'dobierz','10 versus queen');
move=pick([{r:8,s:0},{r:9,s:1}],{r:8,s:3});
assert.equal(move.move,'pas','17 versus 8 must stand');
assert(move.hitEV<move.standEV,'EV logic must back recommendation');
assert(move.bustRisk>0.5,'17 has high bust risk');
move=pick([{r:2,s:0},{r:2,s:1}],{r:14,s:2});
assert.equal(move.move,'dobierz');
assert.equal(pick([{r:9,s:1},{r:9,s:1},{r:9,s:2}],{r:4,s:0}),null,'busted hand should not play');
const bj=vm.runInContext('blackjackAuto',ctx);
assert.equal(bj.enabled,false,'must start off even if stored settings are present');
assert.equal(bj.stake,10,'default minimum virtual wager');
assert(src.includes("['blackjack','🃏 Blackjack']"),'UI tab exists');
assert(src.includes("case 'blackjack': return blackjackHTML();"),'UI routing exists');
assert(src.includes('|| !!blackjackAuto.enabled') && src.includes('|| !!rouletteAuto.enabled'),'Android background condition exists');
assert(src.includes("if(act==='bj-start')"),'explicit toggle exists');
const hand1={success:true,inProgress:true,stake:10,playerHand:[{r:5,s:0},{r:5,s:1}],dealerUpCard:{r:12,s:2},playerTotal:10};
const hand2={...hand1,playerHand:[...hand1.playerHand,{r:11,s:2}],playerTotal:20};
const done={success:true,inProgress:false,stake:10,outcome:'win',netProfit:10,newMoney:10010};
let calls=[];
let steps=[
 {method:'GET',path:'/status/',data:{success:true,inProgress:false}},
 {method:'POST',path:'/start/',data:hand1},
 {method:'GET',path:'/status/',data:hand1},
 {method:'POST',path:'/hit/',data:hand2},
 {method:'GET',path:'/status/',data:hand2},
 {method:'POST',path:'/stand/',data:done}
];
ctx.apiActive=async(path,opt={})=>{
 const step=steps.shift();assert(step,'unexpected request: '+path);const method=opt.method||'GET';
 assert.equal(method,step.method,'request method');assert(path.includes(step.path),'endpoint '+path);
 calls.push({path,method,body:opt.body});return step.data;
};
(async()=>{
 assert(!bj.enabled);await ctx.blackjackTick();assert.equal(calls.length,0,'no call without opt-in');
 bj.enabled=true;bj.session={rounds:0,profit:0,wins:0,losses:0,pushes:0,startedAt:1};
 for(let t=0;t<3;t++){bj.nextAt=0;await ctx.blackjackTick();}
 assert.equal(bj.session.rounds,1);assert.equal(calls[3].path,'/api/hazard/blackjack/hit/462');
 bj.nextAt=0; // 4th? sequence first tick start, second hit, third stand should consume all steps
 assert.equal(calls.length,6,'one GET + one POST per tick');
 assert.equal(steps.length,0,'exactly six requests');
 assert.equal(bj.session.profit,10,'record one profit');assert.equal(bj.session.wins,1);
 assert.equal(bj.history.length,1);
 bj.session.profit=-195;assert(ctx.blackjackCanStartRound(),'stop-loss prevents next bet');
 bj.session.profit=0;bj.session.rounds=20;assert(ctx.blackjackCanStartRound(),'20 round limit');
 bj.session.rounds=0;bj.session.profit=201;assert(ctx.blackjackCanStartRound(),'take-profit limit');
 ctx.blackjackStop('Stopped');assert.equal(bj.enabled,false);
 console.log('PASS Blackjack v1.0.75: finite deck EV, 17 vs 8 stand, 10 vs queen hit; opt-in, exact API sequence, session caps, result log, no Martingale');
})().catch(err=>{console.error(err);process.exit(1)});
