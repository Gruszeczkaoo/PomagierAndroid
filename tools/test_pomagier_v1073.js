const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(process.argv[2],'utf8');
const start=src.indexOf('  // v1.0.72: Jedyny automat kolekcji');
const end=src.indexOf('  function collectionShopHTML(){',start);
assert(start>=0&&end>start,'v1072 module present');
const code=src.slice(start,end);
function create(overrides={}){
 const store={},requests=[];let current=462,active=false,hustleStarts=0,claimCount=0,depositCount=0,collectCount=0;
 let collection={id:48,name:'Narzędzia T3',isRepeatable:true,claimable:false,requiredItems:[540,541,542,543].map((id,i)=>({itemId:id,name:['Wihajster','Przyczłap','Pipsztak','Bulgulator'][i],required:5,owned:0,deposited:0}))};
 // Actual menelgame API represents a learned schematic with integer 1.
 let recipes=[540,541,542,543].map((id,i)=>({id:i+100,result_item_id:id,is_learned:1,can_craft:true,extra_ingredients:[]}));
 let queue=[],ready=[],nextId=900;
 const api=async(path,args={})=>{
  requests.push({path,method:args.method||'GET'});
  if(path==='/api/hustling/462/status')return {success:true,types:[{id:3,name:'vendor',displayName:'Uliczny handlarz',minEarningPerHour:56},{id:1,name:'pickpocket',minEarningPerHour:11}],activeSession:active?{hustlingTypeId:3}:null,isBusy:false};
  if(path==='/api/hustling/462/start'){hustleStarts++;active=true;return {success:true};}
  if(path==='/api/scavenging/462/menel-mode/status')return {success:true};
  if(path==='/api/collections/462')return {success:true,repeatableCollections:[collection]};
  if(path==='/api/workshop/462/crafting-recipes')return {success:true,recipes,queue,ready,maxQueueSize:10};
  if(path==='/api/workshop/462/crafting/start'){
   const rec=recipes.find(x=>x.id===args.body.recipe_id);assert(rec);
   queue.push({id:nextId++,recipe_id:rec.id});return {success:true};
  }
  if(/^\/api\/workshop\/462\/crafting\/\d+\/collect$/.test(path)){
   const id=Number(path.split('/')[5]);const row=ready.find(x=>x.id===id);
   assert(row,'ready job required');collectCount++;
   const rec=recipes.find(x=>x.id===row.recipe_id);collection.requiredItems.find(x=>x.itemId===rec.result_item_id).owned++;
   ready=ready.filter(x=>x.id!==id);return {success:true};
  }
  if(/^\/api\/collections\/462\/deposit\/48\/\d+$/.test(path)){
   let itemId=Number(path.split('/').pop());let item=collection.requiredItems.find(x=>x.itemId===itemId);assert(item&&item.owned>0);
   item.owned--;item.deposited++;depositCount++;
   collection.claimable=collection.requiredItems.every(x=>x.deposited>=x.required);return {success:true};
  }
  if(path==='/api/collections/462/claim/48'){
   assert(collection.claimable);claimCount++;collection.claimable=false;for(let x of collection.requiredItems)x.deposited=0;return {success:true};
  }
  throw Error('unmocked '+path);
 };
 const cx={Date,Number,String,Array,JSON,Math,console,settings:{characterId:462},autoCfg:{localAiHustling:true},__mgSessionTemplate:{},
   loadJSON:(k,d)=>store[k]||d,saveJSON:(k,v)=>{store[k]=JSON.parse(JSON.stringify(v))},
   state:{localAI:{busy:false},auto:{inCycle:false},manual:{semi:{inCycle:false}},activeTab:'autopilot',craftMaxQueueSize:10},
   collectionShop:{busy:false,data:null},alcoholAuto:{runtimeBusy:false},companyAuto:{runtimeBusy:false},prestigeAuto:{runtimeBusy:false},
   collectionShopFind:(data,id)=>data.repeatableCollections.find(x=>x.id===id),collectionShopNeed:r=>Math.max(0,r.required-r.deposited),
   collectionShopDeposit:async(id,item)=>api('/api/collections/462/deposit/'+id+'/'+item,{method:'POST'}),
   parseRecipes:()=>{},hasForbiddenCoins:()=>false,recipeCoinTypes:()=>[],
   apiActive:api,render:()=>{},esc:x=>x,autoSaveCfg:()=>{},...overrides};
 vm.createContext(cx);
 vm.runInContext(code+`\nthis.test={collectionTargetTick,collectionTargetVerified,collectionTargetRecipe,collectionTargetAuto,collectionTargetHTML,hustleWatchTick,hustleWatch}`,cx);
 const t=cx.test;
 return {t,requests,get starts(){return hustleStarts},get claimed(){return claimCount},get deposited(){return depositCount},get collected(){return collectCount},
    get queue(){return queue},get ready(){return ready},get collection(){return collection},get recipes(){return recipes},
    activate:()=>{t.collectionTargetAuto.enabled=true;t.collectionTargetAuto.nextAt=0},
    queueReady:()=>{ready=queue.slice();queue=[]},resetHustle:()=>{active=false},get activeHustle(){return active}}
}
(async()=>{
 let x=create();
 await x.t.hustleWatchTick(true);assert(x.activeHustle&&x.starts===1,'inactive starts');
 await x.t.hustleWatchTick(true);assert(x.starts===1,'active never restarted');
 assert(!x.requests.some(r=>r.path.includes('/hustling/462/stop')),'no stop');
 console.log('PASS: Kombinowanie checks 60s, start only inactive, no stop');
 x=create();x.activate();
 await x.t.collectionTargetTick(true);assert(x.queue.length===1&&x.t.collectionTargetAuto.jobs.length===1,'started one craft');
 x.queueReady();await x.t.collectionTargetTick(true);assert(x.collected===1,'collected owned job');
 await x.t.collectionTargetTick(true);assert(x.deposited===1,'deposited one');
 for(let i=0;i<60&&!x.claimed;i++){
   if(x.queue.length)x.queueReady();await x.t.collectionTargetTick(true);
 }
 assert(x.claimed===1,'reward claimed');
 await x.t.collectionTargetTick(true);assert(x.queue.length===1,'starts next cycle');
 assert(!x.requests.some(r=>r.path.includes('/bazaar/')),'never purchases');
 console.log('PASS: real API is_learned=1, production -> collect -> deposit -> claim -> repeat');
 x=create();x.collection.name='Fake collection';x.activate();await x.t.collectionTargetTick(true);
 assert(x.t.collectionTargetAuto.enabled===false,'wrong collection safely stopped');
 assert(!x.requests.some(r=>r.method==='POST'),'no POST on wrong target');
 console.log('PASS: exact collection identity / items required');
 x=create({hasForbiddenCoins:()=>true});x.activate();await x.t.collectionTargetTick(true);
 assert(!x.requests.some(r=>r.method==='POST'),'coin craft forbidden');
 console.log('PASS: no paid currency crafting');
 x=create();x.activate();x.recipes[0].can_craft=false;
 await x.t.collectionTargetTick(true);
 assert(x.queue.length===1 && x.queue[0].recipe_id===101,'skip non-craftable and start Przyczłap');
 assert(x.t.collectionTargetAuto.status.includes('Przyczłap'),'correct chosen recipe');
 console.log('PASS: one recipe unavailable, choose next available instead of deadlock');
 x=create();x.activate();for(const r of x.recipes)r.is_learned=0;
 await x.t.collectionTargetTick(true);
 assert(x.queue.length===0 && x.t.collectionTargetAuto.status.includes('receptura niepoznana'),'unlearned stopped with accurate reason');
 console.log('PASS: unlearned recipes are not crafted, status distinguishes cause');
 x=create();x.activate();for(const r of x.recipes)r.can_craft=false;
 await x.t.collectionTargetTick(true);
 assert(x.queue.length===0 && x.t.collectionTargetAuto.status.includes('warsztat nie potwierdza'),'real shortage: no unsafe POST');
 console.log('PASS: can_craft=false remains authoritative to protect resources');
})().catch(err=>{console.error(err);process.exit(1)});