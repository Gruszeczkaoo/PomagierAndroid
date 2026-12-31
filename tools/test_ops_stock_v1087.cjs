const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(process.argv[2]||'app/src/main/assets/pomagier.user.js','utf8');
function between(a,b){const x=src.indexOf(a),y=src.indexOf(b,x+a.length);assert(x>=0&&y>x,a);return src.slice(x,y);}
const protectedIds=[540,541,451,452],storage={},posts=[];
const ctx={settings:{characterId:1},state:{auto:{inCycle:false,activeListingCount:0,maxListings:10},localAI:{busy:false},manual:{semi:{inCycle:false}}},
 loadJSON:(k,d)=>storage[k]||d,saveJSON:(k,v)=>storage[k]=JSON.parse(JSON.stringify(v)),
 collectionTargetCanCraft:x=>!!x.can_craft,collectionTargetIsLearned:x=>!!x.is_learned,hasForbiddenCoins:()=>false,recipeCoinTypes:()=>[],
 collectionTargetAuto:{runtimeBusy:false,jobs:[]},hustleWatch:{runtimeBusy:false},prestigeAuto:{runtimeBusy:false},companyAuto:{runtimeBusy:false},alcoholAuto:{runtimeBusy:false},
 __mgSessionTemplate:true,parseRecipes:()=>{},androidSyncBackgroundMode:()=>{},render:()=>{},confirm:()=>true,esc:String};
vm.createContext(ctx);
vm.runInContext(between('  // 1.0.80: priorytet produkcji: specjalna operacja','  function collectionTargetHTML(){')+'\nthis.op=opsAuto;',ctx);
const op=ctx.op;
op.enabled=true;op.craftIds=[540,541];
const mission=(id,name,quantity,progress=0)=>({id:id+1000,item_id:id,target_name:name,quantity,progress,type:'deliver_item'});
const def={id:1,name:'Napad na lokalny gang',missions:[mission(452,'Chip mocy',50),mission(451,'Fejkowy Katalizator',30),mission(541,'Przyczłap',40),mission(540,'Wihajster',80)]};
let active={id:22,definition_id:1,name:def.name,status:'preparing',missions:[mission(452,'Chip mocy',50,5),mission(451,'Fejkowy Katalizator',30,30),mission(541,'Przyczłap',40,40),mission(540,'Wihajster',80,80)]};
let eligible=[],bag=[],stash=[],queue=[],ready=[],nextId=1;
const recipes=def.missions.map(m=>({id:m.item_id+100,result_item_id:m.item_id,item_name:m.target_name,is_learned:1,can_craft:1}));
ctx.localAiFreshMelina=async()=>({storageItems:stash});
ctx.apiActive=async(path,opt={})=>{
 if(path==='/api/gangs/1/special-operations')return {success:true,definitions:[def],active,inventory:eligible};
 if(path==='/api/workshop/1/crafting-recipes')return {success:true,recipes,queue,ready,maxQueueSize:5};
 if(path==='/api/character/1/inventory?view=backpack')return {success:true,inventory:bag,capacity:30,slotsUsed:bag.length};
 if(path.endsWith('/crafting/start')){posts.push({path,body:opt.body});queue.push({id:nextId++,recipe_id:opt.body.recipe_id});return {success:true};}
 if(path.endsWith('/deliver')){posts.push({path,body:opt.body});return {success:true,itemId:540};}
 throw Error(path);
};
const count=id=>op.lastPlan.find(r=>r.itemId===id);
(async()=>{
 for(const id of protectedIds)assert.equal(ctx.opsReserves(id),true);
 op.enabled=false;for(const id of protectedIds)assert.equal(ctx.opsReserves(id),true);
 assert.equal(ctx.opsReserves(999),false);op.enabled=true;
 // Exact screenshot: 45 disabled chips missing, both enabled missions fully delivered.
 await ctx.opsTick(true);
 assert.equal(op.phase,'jutro');assert.equal(count(540).required,80);assert.equal(count(541).required,40);
 assert.equal(count(540).need,80);assert.equal(count(541).need,40);
 assert.equal(op.currentOutstanding[0].qty,45);
 assert.equal(posts.length,1);assert.equal(posts[0].body.recipe_id,641);
 assert.match(ctx.opsHTML(),/Bieżące braki poza włączoną produkcją: Chip mocy ×45/);
 // Tomorrow's stock is read from actual inventory and storage, not incomplete delivery inventory.
 bag=[{item_id:541,quantity:38},{item_id:540,quantity:75}];
 stash=[{id:541,quantity:1},{id:540,quantity:4}];
 await ctx.opsTick(true);
 assert.equal(count(541).need,0);assert.equal(count(540).need,1);assert.equal(posts.at(-1).body.recipe_id,640);
 await ctx.opsTick(true);assert.equal(count(540).need,0);assert.equal(posts.length,2);
 assert.match(op.status,/Zapas na jutro/);assert.equal(ctx.opsNeedsWorkshop(),false);
 // If actual enabled mission is incomplete, switch back to current first.
 active.missions[3]=mission(540,'Wihajster',80,77);
 queue=[];bag=[];stash=[];eligible=[{id:900,item_id:540,quantity:2,enhancement_level:0,in_storage:1}];
 await ctx.opsTick(true);
 assert.equal(op.phase,'bieżąca');assert.equal(posts.at(-1).path.endsWith('/deliver'),true);assert.equal(posts.at(-1).body.quantity,2);
 eligible=[];await ctx.opsTick(true);
 assert.equal(op.phase,'bieżąca');assert.equal(count(540).required,3);assert.equal(posts.at(-1).body.recipe_id,640);
 // Re-enable chips: actual missing chips should again have priority.
 op.craftIds=[540,541,452];active.missions[3]=mission(540,'Wihajster',80,80);queue=[];
 await ctx.opsTick(true);assert.equal(op.phase,'bieżąca');assert.equal(posts.at(-1).body.recipe_id,552);
 // OFF for all four: no starts.
 op.craftIds=[];queue=[];const n=posts.length;await ctx.opsTick(true);assert.equal(posts.length,n);assert.match(op.status,/wyłączona/);
 // Three actual automatic listing functions and automatic repricing, extracted from the release.
 const c={autoCfg:{autoSell:true,autoRepriceListings:true},settings:{characterId:1},
 state:{auto:{activeListingCount:0,maxListings:20,activeListings:[]},localAI:{garden:{}}},
 saleQueue:[],opsReserves:ctx.opsReserves,opsSaleBlocked:ctx.opsSaleBlocked,activeSameItemCount:()=>0,
 findSellableItem:(items,id)=>items.find(x=>x.inventory_id===id),
 isCraftIngredientProtected:()=>false,isCollectionItemProtected:()=>false,localAiIsProfitProductProtected:()=>false,
 profitJobForActiveListing:l=>({itemId:l.item_id}),listingListedAtMs:()=>0,saveProfitPipeline(){},
 inventoryItemMarketValue:()=>({value:10}),chooseSmartListingPrice:()=>({price:20,breakEven:1,expectedProfit:19}),money:String,
 localAiFreshInventory:async()=>({inventory:c.items,slotsUsed:c.items.length}),items:[],getSellable:async()=>({items:c.items})};
 let attempted=[];
 c.apiActive=async(path,opt={})=>{
   if(path.endsWith('/equipment'))return {equipment:[]};
   if(path.includes('/my-listings'))return {listings:[],activeCount:0,maxListings:20};
   if(path.includes('/queue/'))return {listings:[]};
   if(opt.method==='POST'||opt.method==='PATCH'){attempted.push(path);throw Error('test-write');}
   throw Error(path);
 };
 vm.createContext(c);
 vm.runInContext(between('  async function sellOneProfitItem(){','  function listingIdOf(x){')+
 between('  async function repriceOneOverpricedProfitListing(){','  // ============================================================\n  // AUTONOMICZNA LINIA ZYSKU'),c);
 for(const id of protectedIds){
   c.items=[{inventory_id:100,item_id:id,quantity:1}];c.saleQueue=[{itemId:id,inventoryId:100,name:'protected'}];
   assert.equal(await c.sellOneProfitItem(),false);
   assert.equal(await c.sellOneBackpackProfitItemForSpace(),false);
   assert.equal(await c.sellOneSafeBackpackItemForSpace(),false);
   // Stale job metadata must not allow listing the actual protected product.
   c.saleQueue=[{itemId:999,inventoryId:100,name:'stale'}];
   assert.equal(await c.sellOneProfitItem(),false);
   assert.equal(await c.sellOneBackpackProfitItemForSpace(),false);
   c.state.auto.activeListings=[{id:44,item_id:id,status:'active',price_per_unit:1000,market_min_price:20}];
   assert.equal(await c.repriceOneOverpricedProfitListing(),false);
 }
 assert.equal(attempted.length,0);
 // Non-protected products must still reach a normal automatic sale.
 c.items=[{inventory_id:100,item_id:999,quantity:1}];c.saleQueue=[{itemId:999,inventoryId:100,name:'normal'}];
 await assert.rejects(c.sellOneProfitItem(),/test-write/);assert.equal(attempted.length,1);
 await assert.rejects(c.sellOneBackpackProfitItemForSpace(),/test-write/);
 await assert.rejects(c.sellOneSafeBackpackItemForSpace(),/test-write/);
 assert.equal(attempted.length,3);
 console.log('PASS 1.0.87: 45 disabled chips, immediate tomorrow stock, true bag/stash/queue count, current priority, all OFF, all three sale paths and repricing, stale metadata, ordinary sale unaffected');
})().catch(e=>{console.error(e);process.exit(1)});
