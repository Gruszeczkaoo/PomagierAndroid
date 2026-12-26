const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(process.argv[2]||'app/src/main/assets/pomagier.user.js','utf8');
const p=src.indexOf('  function blackjackOptimalDecision('),q=src.indexOf('  // v1.0.76: Odczyt PASYWNY Blackjack',p);
assert(p>=0&&q>p);
const storage={};let renders=0;let ask='';let lastConfirm='';
const ctx={settings:{characterId:462},loadJSON:(key,def)=>storage[key]||def,
 saveJSON:(k,v)=>storage[k]=JSON.parse(JSON.stringify(v)),
 state:{activeTab:'blackjack',auto:{inCycle:false},localAI:{busy:false},manual:{semi:{inCycle:false}}},
 prestigeAuto:{runtimeBusy:false},collectionTargetAuto:{runtimeBusy:false},hustleWatch:{runtimeBusy:false},
 companyAuto:{runtimeBusy:false},alcoholAuto:{runtimeBusy:false},raidAuto:{runtimeBusy:false},
 pvpLab:{syncing:false},leagueLab:{syncing:false},
 __mgSessionTemplate:{},tryHydrateSessionFromGameAuth:()=>{},
 render:()=>{renders++},androidSyncBackgroundMode:()=>{},confirm:(s)=>{lastConfirm=s;return false},
 prompt:()=>ask,blackjackDiagHTML:()=>'',esc:x=>String(x),pomagierSaveJsonNative:async()=>true,pomagierBrowserDownload:()=>{}};
vm.createContext(ctx);vm.runInContext(src.slice(p,q),ctx);
const bj=vm.runInContext('blackjackAuto',ctx);
assert.equal(bj.enabled,false);
assert.equal(bj.stopLoss,200);
assert.equal(bj.takeProfit,200);
assert.equal(bj.maxRounds,20);
assert.equal(ctx.blackjackCanStartRound(),'');
assert.equal(ctx.blackjackSetLimit('stopLoss',20000),true);
assert.equal(ctx.blackjackSetLimit('stopLoss',200000),true);
assert.equal(ctx.blackjackSetLimit('maxRounds',500),true);
assert.equal(ctx.blackjackSetLimit('takeProfit',0),true);
assert.equal(bj.stopLoss,200000);assert.equal(bj.maxRounds,500);assert.equal(bj.takeProfit,0);
assert.equal(storage.pomagier_blackjack_auto_v1.stopLoss,200000);
assert.equal(storage.pomagier_blackjack_auto_v1.takeProfit,0);
assert.equal(storage.pomagier_blackjack_auto_v1.maxRounds,500);
assert.equal(storage.pomagier_blackjack_auto_v1.characterId,462);
bj.session.profit=1000000;assert.equal(ctx.blackjackCanStartRound(),'','take-profit=0 means profit never stops');
bj.session.profit=-199800;bj.stake=200;
assert.equal(ctx.blackjackCanStartRound(),'','at -199800 with 200 bet: no earlier than -200000');
bj.session.profit=-199801;assert.match(ctx.blackjackCanStartRound(),/kolejna stawka/);
bj.session.profit=-200000;assert.match(ctx.blackjackCanStartRound(),/limit straty/);
bj.session.profit=0;bj.session.rounds=500;assert.match(ctx.blackjackCanStartRound(),/500\/500/);
bj.session.rounds=0;
const h=ctx.blackjackHTML();
assert(h.includes('Strata:'), 'UI shows loss cap');
assert(h.includes('Wyłącz +limit'));
assert(h.includes('data-key="stopLoss" data-value="200000"'));
assert(h.includes('data-key="maxRounds" data-value="500"'));
assert(!ctx.blackjackSetLimit('maxRounds',0));
assert(!ctx.blackjackSetLimit('stopLoss',200001));
assert(!ctx.blackjackSetLimit('takeProfit',-100));
assert(!ctx.blackjackSetLimit('__proto__',99999));
assert.equal(bj.stopLoss,200000);
ask='20 000';ctx.blackjackAskLimit('stopLoss');assert.equal(bj.stopLoss,20000);
ask='200 000';ctx.blackjackAskLimit('stopLoss');assert.equal(bj.stopLoss,200000);
ask='0';ctx.blackjackAskLimit('takeProfit');assert.equal(bj.takeProfit,0);
ask=' 1 000 ';ctx.blackjackAskLimit('maxRounds');assert.equal(bj.maxRounds,1000);
ask='-1';ctx.blackjackAskLimit('maxRounds');assert.equal(bj.maxRounds,1000);
ctx.blackjackStart();assert(/200[\s\u00a0]000/.test(lastConfirm) && lastConfirm.includes('1000') && lastConfirm.includes('wyłączony'));
assert.equal(bj.enabled,false,'cancelled prompt never starts wagering');
bj.enabled=true;assert.equal(ctx.blackjackSetLimit('stopLoss',1),false);
assert.equal(ctx.blackjackSetLimit('maxRounds',1),false);
assert.equal(bj.stopLoss,200000,'cannot alter limits during a running session');
ctx.settings.characterId=999;ctx.blackjackGuard();assert.equal(bj.enabled,false);
assert.equal(bj.stopLoss,200);assert.equal(bj.takeProfit,200);assert.equal(bj.maxRounds,20);assert.equal(bj.stake,10);
assert.equal(storage.pomagier_blackjack_auto_v1.characterId,999);
assert(src.includes('function blackjackSetLimit('),'Blackjack limits must remain present');
assert(src.includes("if(act==='bj-custom-limit')"));
assert(renders>0);
console.log('PASS v1.0.78: configurable -20k/-200k, 0=unlimited profit, 1000 rounds, persisted limits, UI, opt-in, non-editable while active, account isolation');