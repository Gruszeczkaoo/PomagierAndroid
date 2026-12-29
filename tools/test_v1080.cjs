const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(process.argv[2]||'app/src/main/assets/pomagier.user.js','utf8');
function between(a,b){const x=src.indexOf(a),y=src.indexOf(b,x+a.length);assert(x>=0&&y>x,a);return src.slice(x,y);}
assert(src.includes('8.8.89')&&src.includes('1.0.82'));
for(const tab of ['blackjack','roulette','security','pvpLab'])assert(!src.includes("case '"+tab+"': return"),tab);
assert(src.includes('securityLab.active=false')&&src.includes('pvpLabCfg.passiveCapture=false'));
assert(src.includes('autoCfg.autoBuy=false;')&&src.includes('autoCfg.autoDismantle=false;')&&src.includes('autoCfg.localAiGardenAutoBuySeeds=false;'));
assert(src.includes('LOCAL_AI_GARDEN_CRESS_ID = 3')&&src.includes('LOCAL_AI_GARDEN_CRESS_SEED_ITEM_ID = 1034'));
assert(src.includes("type:'garden_pull_seeds'")&&src.includes('body:{usePremium:false}')&&src.includes('const body={opponentId:choice.id};'));
assert(src.includes("Przegrana • szukam kolejnego rywala"));
const p={Date};vm.createContext(p);vm.runInContext(between('  function prestigeAutoChoose(candidates){','  function prestigeAutoBusyElsewhere(){')+between('  function prestigeAutoPoints(d){','  function prestigeAutoStatusCheck(data){'),p);
assert.equal(p.prestigeAutoChoose([{id:1,level:6,history:{wins:0}},{id:2,level:99,history:{wins:3}}]).choice.id,2);
assert.equal(p.prestigeAutoChoose([{id:1,level:6},{id:2,level:99}]).choice.id,1);
assert.equal(p.prestigeAutoPoints({points:11}).remaining,11);assert.equal(p.prestigeAutoPoints({points:0}).ready,false);
const duel={Date,prestigeAuto:{enabled:true,runtimeBusy:false,allowAutoRoll:true,characterId:1,checkMinutes:5,lastCheckAt:0,actions:[],rollsToday:[],rollCandidates:[]},
 __mgSessionTemplate:true,prestigeAutoGuard:()=>{},prestigeAutoBusyElsewhere:()=>false,pvpLabOwnId:()=>1,
 prestigeAutoSave:()=>{},pvpLabIngestDuelStatus:()=>{},render:()=>{},prestigeAutoStop(msg){duel.prestigeAuto.enabled=false;duel.prestigeAuto.status=msg;},
 prestigeAutoCandidates:()=>duel.prestigeAuto.rollCandidates,
 prestigeAutoObserve(kind,data){if(kind==='duel_roll')duel.prestigeAuto.rollCandidates=data.opponents;else duel.prestigeAuto.rollCandidates=[];}};
let points=3,rolls=0,fights=0;
duel.apiActive=async(path,opt={})=>{
 if(path.endsWith('/status'))return {success:true,points};
 if(path.endsWith('/roll-opponents')){assert.equal(opt.body.usePremium,false);rolls++;return {success:true,opponents:[{id:2,level:5,history:{wins:0}},{id:3,level:15,history:{wins:2}}]};}
 if(path.endsWith('/fight')){assert.equal(opt.body.opponentId,3);points--;fights++;return {success:true,won:false,battleId:'test_'+fights};}
 throw Error(path);
};
vm.createContext(duel);
vm.runInContext(between('  function prestigeAutoChoose(candidates){','  function prestigeAutoBusyElsewhere(){')+
 between('  function prestigeAutoPoints(d){','  function prestigeAutoServerReady(d){')+
 between('  async function prestigeAutoMaybeRoll(cid,before){','  function prestigeAutoStop(status){')+
 between('  async function prestigeAutoCycle({manual=false}={}){','  async function prestigeAutoRefreshTargets(){'),duel);
const code=between('  // 1.0.80: priorytet produkcji: specjalna operacja','  function collectionTargetHTML(){');
const store={},calls=[],ctx={settings:{characterId:1},state:{recipes:[],auto:{inCycle:false},localAI:{busy:false},manual:{semi:{inCycle:false}}},
 loadJSON:(k,d)=>store[k]||d,saveJSON:(k,v)=>store[k]=JSON.parse(JSON.stringify(v)),
 collectionTargetCanCraft:x=>!!x.can_craft,collectionTargetIsLearned:x=>!!x.is_learned,hasForbiddenCoins:()=>false,recipeCoinTypes:()=>[],
 collectionTargetAuto:{runtimeBusy:false,jobs:[]},hustleWatch:{runtimeBusy:false},prestigeAuto:{runtimeBusy:false},companyAuto:{runtimeBusy:false},alcoholAuto:{runtimeBusy:false},
 __mgSessionTemplate:true,parseRecipes:()=>{},localAiFreshMelina:async()=>({storageItems:[]}),androidSyncBackgroundMode:()=>{},render:()=>{},confirm:()=>true,esc:x=>x};
vm.createContext(ctx);vm.runInContext(code,ctx);
const op=vm.runInContext('opsAuto',ctx),req=vm.runInContext('OPS_REQUIREMENTS',ctx);
assert.equal(req.length,17);assert.equal(req.find(r=>r.id===540).qty,80);
assert.equal(ctx.opsCraftEnabled(452),false);assert.equal(ctx.opsCraftEnabled(150),false);assert.equal(ctx.opsCraftEnabled(275),false);
assert.equal(ctx.opsCraftEnabled(540),true);assert.equal(ctx.opsCraftEnabled(541),true);assert.equal(ctx.opsCraftEnabled(451),true);
op.enabled=true;assert.equal(ctx.opsReserves(452),false);assert.equal(ctx.opsReserves(540),true);op.enabled=false;
const chip={id:12,result_item_id:452,is_learned:1,can_craft:1};
assert.equal(ctx.opsPlan([chip],[],[],[],[]).find(x=>x.itemId===452).canCraft,false);
ctx.opsToggleCraft(452);assert.equal(ctx.opsCraftEnabled(452),true);ctx.opsToggleCraft(452);
ctx.opsToggleCraft(150);assert.equal(ctx.opsCraftEnabled(150),false);
const recipe={id:25,result_item_id:540,item_name:'Wihajster',is_learned:1,can_craft:1};
const mission=(qty=80,progress=0)=>({id:93,item_id:540,target_name:'Wihajster',quantity:qty,progress,type:'deliver_item'});
const definition={id:1,name:'Napad na lokalny gang',missions:[mission()]};
const getOps=(active=null,inventory=[])=>({success:true,definitions:[definition],active,inventory});
const active=(progress)=>({id:22,definition_id:1,name:definition.name,status:'preparing',missions:[mission(80,progress)]});
const rows=[{id:100,item_id:540,quantity:8,enhancement_level:0,in_storage:1}];
assert.equal(ctx.opsDeliveryCandidate(ctx.opsReadOperation(getOps(active(77),rows))).quantity,3);
assert.equal(ctx.opsDeliveryCandidate(ctx.opsReadOperation(getOps(active(80),rows))),null);
assert.equal(ctx.opsReadOperation(getOps(active(80),rows)).phase,'jutro');
assert.equal(ctx.opsReadOperation(getOps(null,rows)).requirements[0].qty,80);
assert.equal(ctx.opsDeliveryCandidate(ctx.opsReadOperation(getOps(active(77),[{...rows[0],enhancement_level:1}]))),null);
assert.equal(ctx.opsDeliveryCandidate(ctx.opsReadOperation(getOps({...active(77),definition_id:2},rows))),null);
const plan=ctx.opsPlan([recipe],[{id:540,quantity:75}],[{id:540,quantity:3}],[{recipe_id:25,id:89}],[]);
assert.equal(plan.find(x=>x.itemId===540).need,1);
assert.equal(ctx.opsCollectionAllowance(542,5),5);
let queue=[],ready=[],backpack=79,spent=0,delivered=0,nextId=105,operation=getOps(),failDelivery=false,posts=[];
ctx.apiActive=async(path,opt={})=>{
 calls.push({path,method:opt.method||'GET'});
 if(path==='/api/gangs/1/special-operations')return operation;
 if(path==='/api/workshop/1/crafting-recipes')return {success:true,recipes:[recipe],queue,ready,maxQueueSize:5};
 if(path==='/api/character/1/inventory?view=backpack')return {success:true,inventory:[{id:540,quantity:backpack}]};
 if(path==='/api/gangs/1/special-operations/22/deliver'){
  posts.push(JSON.parse(JSON.stringify(opt.body)));if(failDelivery)throw Error('timeout');
  delivered+=opt.body.quantity;operation=getOps(active(80),[]);backpack=79;return {success:true,itemId:540};
 }
 if(path==='/api/workshop/1/crafting/start'){assert.equal(opt.body.recipe_id,25);spent++;queue.push({id:nextId++,recipe_id:25,result_item_id:540});return {success:true};}
 if(/\/crafting\/\d+\/collect$/.test(path)){const job=ready.find(x=>Number(x.id)===Number(path.match(/\/crafting\/(\d+)/)[1]));assert(job);backpack++;ready=ready.filter(x=>x!==job);return {success:true};}
 throw Error('unexpected path '+path);
};
(async()=>{
 await duel.prestigeAutoCycle({manual:true});assert.equal(fights,3);assert.equal(rolls,3);assert.equal(duel.prestigeAuto.enabled,true);assert.equal(points,0);
 await ctx.opsTick(true);assert.equal(spent,0);assert.equal(delivered,0);
 op.enabled=true;operation=getOps(active(77),rows);await ctx.opsTick(true);
 assert.deepEqual(posts,[{missionId:93,inventoryId:100,quantity:3}]);assert.equal(delivered,3);assert.equal(spent,0);
 await ctx.opsTick(true);assert.equal(op.phase,'jutro');assert.equal(spent,1);assert.equal(op.jobs.length,1);
 const job=queue.shift();ready.push(job);await ctx.opsTick(true);assert.equal(backpack,80);assert.equal(op.jobs.length,0);
 await ctx.opsTick(true);assert.equal(spent,1);assert.equal(ctx.opsCollectionAllowance(540,80),0);assert.equal(ctx.opsCollectionAllowance(540,83),3);assert.equal(ctx.opsCollectionAllowance(542,5),5);
 backpack=79;recipe.can_craft=0;await ctx.opsTick(true);assert.equal(spent,1);assert.equal(ctx.opsNeedsWorkshop(),false);
 recipe.can_craft=1;queue=Array.from({length:5},(_,i)=>({id:200+i,recipe_id:25,result_item_id:540}));backpack=70;await ctx.opsTick(true);assert.equal(spent,1);assert.equal(queue.length,5,'no cancellation');assert.equal(ctx.opsNeedsWorkshop(),false);
 operation=getOps(active(77),rows);failDelivery=true;await ctx.opsTick(true);assert.equal(op.enabled,false);assert.equal(op.postPending,true);
 const count=posts.length;await ctx.opsTick(true);assert.equal(posts.length,count,'no retry after timeout');assert.equal(store.pomagier_special_ops_stock_v1.postPending,true);
 ctx.opsAcknowledge();assert.equal(op.postPending,false);assert.equal(op.enabled,false);
 assert.equal(calls.filter(x=>x.method==='POST'&&/buy|dismantle|prepare|execute/.test(x.path)).length,0);
 console.log('PASS 1.0.80: UI, settings, prestige, cress, API progress and stash, bounded delivery, tomorrow stock, queue, priority, no purchase or cancellation, timeout lock');
})().catch(err=>{console.error(err);process.exit(1)});

