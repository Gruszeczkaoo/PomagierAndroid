const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(process.argv[2]||'app/src/main/assets/pomagier.user.js','utf8');
const p=src.indexOf('  // Pomagier 1.0.79: wyłącznie wirtualna ruletka');
const q=src.indexOf('  function blackjackOptimalDecision(',p);
assert(p>=0&&q>p,'roulette module missing');
const store={},calls=[];let confirms=0;
const ctx={
 settings:{characterId:462},loadJSON:(key,def)=>store[key]||def,
 saveJSON:(k,v)=>{store[k]=JSON.parse(JSON.stringify(v));},
 state:{activeTab:'roulette',localAI:{busy:false},auto:{inCycle:false},manual:{semi:{inCycle:false}}},
 blackjackAuto:{enabled:false,runtimeBusy:false},prestigeAuto:{runtimeBusy:false},
 collectionTargetAuto:{runtimeBusy:false},hustleWatch:{runtimeBusy:false},
 companyAuto:{runtimeBusy:false},alcoholAuto:{runtimeBusy:false},raidAuto:{runtimeBusy:false},
 pvpLab:{syncing:false},leagueLab:{syncing:false},
 __mgSessionTemplate:{headers:{}},tryHydrateSessionFromGameAuth:()=>{},
 render:()=>{},androidSyncBackgroundMode:()=>{},esc:x=>String(x),
 confirm:()=>{confirms++;return false;},prompt:()=>null,
 pomagierSaveJsonNative:async()=>true,pomagierBrowserDownload:()=>{},
 ANDROID_VERSION:'1.0.79',VERSION:'8.8.86'
};vm.createContext(ctx);vm.runInContext(src.slice(p,q),ctx);
const x=vm.runInContext('rouletteAuto',ctx);
assert.strictEqual(x.enabled,false);
assert.strictEqual(x.stake,10);
assert.strictEqual(x.maxRounds,20);
assert.strictEqual(x.stopLoss,100);
assert.strictEqual(ctx.rouletteWon('red',1),true);
assert.strictEqual(ctx.rouletteWon('red',0),false);
assert.strictEqual(ctx.rouletteWon('black',0),false);
assert.strictEqual(ctx.rouletteWon('black',2),true);
assert.strictEqual(ctx.rouletteWon('even',0),false);
assert.strictEqual(ctx.rouletteWon('odd',3),true);
assert.strictEqual(ctx.rouletteWon('low',18),true);
assert.strictEqual(ctx.rouletteWon('high',19),true);
assert.strictEqual(ctx.rouletteWon('green',0),true);
assert.strictEqual(ctx.rouletteWon('red',37),null);
assert(ctx.rouletteHTML().includes('🎰 Ruletka AUTO'));
assert(ctx.rouletteHTML().includes('data-act="roulette-start"'));
assert.equal(ctx.rouletteSet('stake',100),true);
assert.equal(ctx.rouletteSet('betType','black'),true);
assert.equal(ctx.rouletteSet('betType','number'),false,'unsupported number selection');
assert.equal(ctx.rouletteSet('stake',99999),false);
assert.equal(ctx.rouletteSet('stopLoss',20000),true);
assert.equal(ctx.rouletteSet('maxRounds',100),true);
assert.equal(ctx.rouletteSet('takeProfit',0),true);
assert.equal(store.pomagier_roulette_auto_v1.stopLoss,20000);
assert.equal(x.takeProfit,0);
ctx.rouletteStart();
assert.equal(confirms,1,'must require confirmation');
assert.equal(x.enabled,false,'cancelled confirmation never places a bet');
ctx.rouletteSet('stake',10);ctx.rouletteSet('betType','red');
ctx.rouletteSet('stopLoss',100);ctx.rouletteSet('maxRounds',2);
x.enabled=true;
x.session={rounds:0,profit:0,wins:0,losses:0,startedAt:1};
let answers=[
 {success:true,result:0,won:false,winAmount:0,newMoney:990},
 {success:true,result:1,won:true,winAmount:20,newMoney:1000}
];
ctx.apiActive=async(path,opt={})=>{
 assert.equal(path,'/api/hazard/roulette/spin/462');
 assert.equal(opt.method,'POST');
 assert.equal(opt.body.stake,10);
 assert.equal(opt.body.betType,'red');
 calls.push({path,body:opt.body});
 return answers.shift();
};
(async()=>{
 x.enabled=false;await ctx.rouletteTick();
 assert.equal(calls.length,0,'never bet without opt-in');
 x.enabled=true;
 x.nextAt=0;await ctx.rouletteTick();
 assert.equal(x.session.rounds,1);
 assert.equal(x.session.profit,-10);
 assert.equal(x.enabled,true);
 x.nextAt=0;await ctx.rouletteTick();
 assert.equal(x.session.rounds,2);
 assert.equal(x.session.profit,0);
 assert.equal(x.session.wins,1);
 assert.equal(x.session.losses,1);
 assert.equal(x.enabled,false,'stops at configured round cap');
 assert.equal(calls.length,2,'one POST for each roulette round');
 assert.equal(store.pomagier_roulette_auto_v1.history.length,2);
 assert(ctx.rouletteCanSpin(),'round limit blocks');
 x.enabled=true;
 assert.equal(ctx.rouletteSet('stopLoss',200000),false,'cannot change limits while playing');
 x.enabled=false;
 x.session.rounds=0;x.session.profit=-95;
 assert(ctx.rouletteCanSpin(),'prevent next stake crossing loss cap');
 x.session.profit=0;x.lastMoney=null;x.enabled=true;x.nextAt=0;
 ctx.apiActive=async()=>({success:true,result:0,won:true,winAmount:20,newMoney:1000});
 await ctx.rouletteTick();
 assert.equal(x.enabled,false,'mismatched result must stop');
 x.enabled=true;x.nextAt=0;
 ctx.apiActive=async()=>{throw new Error('timeout');};
 await ctx.rouletteTick();
 assert.equal(x.enabled,false,'uncertain POST stops without retry');
 ctx.settings.characterId=999;ctx.rouletteGuard();
 assert.equal(x.stake,10);assert.equal(x.maxRounds,20);
 assert.equal(store.pomagier_roulette_auto_v1.characterId,999);
 assert(src.includes("case 'roulette': return rouletteHTML();"));
 assert(src.includes("['roulette','🎰 Ruletka']"));
 assert(src.includes("if(act==='roulette-start')"));
 console.log('PASS v1.0.79: fixed-stake roulette, 37 outcomes, payouts, first/next money, limits, opt-in, no retry, isolated account, UI');
})().catch(err=>{console.error(err);process.exit(1)});
