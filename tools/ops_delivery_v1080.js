  // 1.0.80: priorytet produkcji: specjalna operacja > zysk > kolekcja.
  // Kontrakt potwierdzony ręczną dostawą: GET special-operations,
  // POST special-operations/{operationId}/deliver {missionId,inventoryId,quantity}.
  // Nigdy nie przygotowujemy ani nie startujemy operacji automatycznie.
  const OPS_STOCK_KEY='pomagier_special_ops_stock_v1';
  const OPS_REQUIREMENTS=Object.freeze([
    {name:'Chip mocy',qty:50,id:452},{name:'Elegancka kurtka',qty:3,id:214},
    {name:'Elegancki kaszkiet',qty:3,id:230},{name:'Eleganckie buty',qty:3,id:215},
    {name:'Eleganckie rękawice',qty:3,id:232},{name:'Eleganckie spodnie',qty:3,id:231},
    {name:'Fejkowy Katalizator',qty:30,id:451},{name:'Karabin Mosin',qty:3,id:276},
    {name:'Kask MO',qty:5,id:63},{name:'Maska spawacza',qty:10,id:150},
    {name:'Miotacz ognia',qty:2,id:275},{name:'Pies rasy "Kangal"',qty:3,id:234},
    {name:'Przyczłap',qty:40,id:541},{name:'Puszka',qty:10000,id:42},
    {name:'Stary telefon',qty:3,id:211},{name:'Wihajster',qty:80,id:540},
    {name:'Woda z Lichenia',qty:10,id:539}
  ]);
  const OPS_CRAFT_IDS=Object.freeze([540,541,451,452]);
  const OPS_CRAFT_DEFAULT=[540,541,451];
  const opsSaved=loadJSON(OPS_STOCK_KEY,{})||{};
  const opsSameCharacter=Number(opsSaved.characterId||0)===Number(settings.characterId||0);
  const opsAuto={
    characterId:Number(settings.characterId||0),enabled:!!(opsSameCharacter&&opsSaved.enabled),
    craftIds:opsSameCharacter&&Array.isArray(opsSaved.craftIds)?OPS_CRAFT_IDS.filter(id=>opsSaved.craftIds.includes(id)):OPS_CRAFT_DEFAULT.slice(),
    jobs:opsSameCharacter&&Array.isArray(opsSaved.jobs)?opsSaved.jobs:[],
    postPending:!!(opsSameCharacter&&opsSaved.postPending),
    runtimeBusy:false,nextAt:0,lastPlan:[],lastAt:0,workshopNeeded:true,
    requirements:OPS_REQUIREMENTS,phase:'jutro',status:'AUTO wyłączone — produkcja i dostawy z posiadanych zapasów'
  };
  function opsSave(){saveJSON(OPS_STOCK_KEY,{characterId:opsAuto.characterId,enabled:opsAuto.enabled,
    craftIds:opsAuto.craftIds,
    jobs:opsAuto.jobs.slice(-100),postPending:opsAuto.postPending});}
  function opsGuard(){
    const id=Number(settings.characterId||0);
    if(id!==opsAuto.characterId){opsAuto.characterId=id;opsAuto.enabled=false;opsAuto.jobs=[];opsAuto.craftIds=OPS_CRAFT_DEFAULT.slice();
      opsAuto.lastPlan=[];opsAuto.lastAt=0;opsAuto.workshopNeeded=true;opsAuto.requirements=OPS_REQUIREMENTS;
      opsAuto.postPending=false;opsAuto.status='Zmiana postaci — włącz ręcznie';opsSave();}
  }
  if(opsAuto.postPending){opsAuto.enabled=false;opsAuto.status='STOP: niepewny zapis — sprawdź stan i potwierdź odblokowanie';opsSave();}
  function opsInt(n){return Number.isSafeInteger(Number(n))&&Number(n)>=0?Number(n):0;}
  function opsTargetDefinition(x){return Number(x?.id)===1 && String(x?.name||'')==='Napad na lokalny gang';}
  function opsMissionRequirements(missions,remaining){
    if(!Array.isArray(missions))throw Error('Brak misji operacji');
    const req=[];
    for(const m of missions){
      if(m.type!=='deliver_item')continue;
      const id=opsInt(m.item_id),qty=opsInt(m.quantity),missionId=opsInt(m.id);
      if(!id||!qty||!missionId||(remaining&&(!Number.isSafeInteger(Number(m.progress))||Number(m.progress)<0)))
        throw Error('Niepoprawne wymaganie operacji');
      const need=remaining?Math.max(0,qty-opsInt(m.progress)):qty;
      req.push({id,qty:need,name:String(m.target_name||'ID '+id),missionId});
    }
    if(!req.length)throw Error('Brak wymagań przedmiotowych');
    return req;
  }
  function opsReadOperation(data){
    if(data?.success!==true||!Array.isArray(data.definitions)||!Array.isArray(data.inventory))
      throw Error('Niekompletny odczyt operacji specjalnych');
    const def=data.definitions.find(opsTargetDefinition);
    if(!def)throw Error('Brak definicji Napadu na lokalny gang');
    const next=opsMissionRequirements(def.missions,false);
    const a=data.active;
    if(a&&Number(a.definition_id)===1&&a.name===def.name&&a.status==='preparing'){
      const id=opsInt(a.id);if(!id)throw Error('Brak ID aktywnej operacji');
      const missions=opsMissionRequirements(a.missions,true);
      if(missions.some(x=>x.qty>0))return {phase:'bieżąca',id,requirements:missions,next,inventory:data.inventory};
    }
    return {phase:'jutro',id:0,requirements:next,next,inventory:[]};
  }
  function opsDeliveryCandidate(operation){
    if(operation.phase!=='bieżąca'||!operation.id)return null;
    // Serwer zwraca id egzemplarza oraz item_id typu; lista zawiera także schowek.
    for(const m of operation.requirements){
      if(m.qty<=0)continue;
      const rows=operation.inventory.filter(x=>opsInt(x.item_id)===m.id&&opsInt(x.id)>0&&opsInt(x.quantity)>0&&Number(x.enhancement_level)===0);
      // Priorytet plecaka, potem schowek. Używamy wyłącznie pozycji z listy dopuszczonej przez serwer.
      rows.sort((a,b)=>Number(a.in_storage)-Number(b.in_storage));
      const x=rows[0];if(x)return {operationId:operation.id,missionId:m.missionId,inventoryId:opsInt(x.id),itemId:m.id,quantity:Math.min(m.qty,opsInt(x.quantity)),name:m.name};
    }
    return null;
  }
  function opsRecipeFor(req,recipes){return (recipes||[]).find(r=>opsInt(r.result_item_id??r.resultItemId)===req.id)||null;}
  function opsTargetId(req){return req.id;}
  function opsCraftEnabled(id){return opsAuto.craftIds.includes(Number(id));}
  function opsToggleCraft(id){opsGuard();if(opsAuto.runtimeBusy||!OPS_CRAFT_IDS.includes(id))return;opsAuto.craftIds=opsCraftEnabled(id)?opsAuto.craftIds.filter(x=>x!==id):[...opsAuto.craftIds,id];opsAuto.lastAt=0;opsAuto.nextAt=0;opsAuto.workshopNeeded=true;opsSave();render();}
  function opsReserves(itemId){
    if(!opsCraftEnabled(itemId))return false;
    if(!opsAuto.enabled&&!opsAuto.postPending)return false;
    return opsAuto.requirements.some(x=>x.id===Number(itemId)&&x.qty>0) ||
      (!opsAuto.lastAt&&OPS_REQUIREMENTS.some(x=>x.id===Number(itemId)));
  }
  function opsCountInventory(rows,id){
    return (Array.isArray(rows)?rows:[]).reduce((sum,r)=>
      opsInt(r.item_id??r.itemId??r.id)===Number(id)&&Number(r.enhancement_level||0)===0&&!r.is_instance_soulbound&&!r.gang_owned_by
        ?sum+opsInt(r.quantity??1):sum,0);
  }
  function opsQueueItemId(entry,recipes){
    const rec=recipes.find(r=>Number(r.id)===Number(entry.recipe_id??entry.recipeId));
    return opsInt(entry.result_item_id??entry.resultItemId??rec?.result_item_id??rec?.resultItemId);
  }
  function opsPlan(recipes,inventory,storage,queue,ready,requirements=OPS_REQUIREMENTS){
    const entries=[...(Array.isArray(queue)?queue:[]),...(Array.isArray(ready)?ready:[])];
    // Sumujemy misje tego samego typu przedmiotu, aby nie policzyć jednego stosu kilka razy.
    const combined=new Map();
    for(const r of requirements){const old=combined.get(r.id);combined.set(r.id,{...r,qty:r.qty+(old?.qty||0)});}
    return Array.from(combined.values()).map(req=>{
      const recipe=opsRecipeFor(req,recipes),itemId=opsTargetId(req);
      const backpack=opsCountInventory(inventory,itemId),melina=opsCountInventory(storage,itemId);
      const pending=entries.filter(e=>opsQueueItemId(e,recipes)===itemId).length;
      const learned=!!recipe&&collectionTargetIsLearned(recipe);
      const canCraft=opsCraftEnabled(itemId)&&learned&&collectionTargetCanCraft(recipe)&&!hasForbiddenCoins(recipe)&&recipeCoinTypes(recipe).length===0;
      return {name:req.name,itemId,required:req.qty,backpack,melina,pending,need:Math.max(0,req.qty-backpack-melina-pending),recipeId:opsInt(recipe?.id),learned,canCraft};
    });
  }
  function opsCurrentNeed(){return !opsAuto.lastAt||Date.now()-opsAuto.lastAt>180000||opsAuto.lastPlan.some(x=>x.need>0&&opsCraftEnabled(x.itemId));}
  function opsCollectionAllowance(itemId,owned){
    const count=Math.max(0,Number(owned||0));
    if(!opsReserves(itemId))return count;
    if(!opsAuto.lastAt||Date.now()-opsAuto.lastAt>180000)return 0;
    const row=opsAuto.lastPlan.find(x=>Number(x.itemId)===Number(itemId));
    if(!row)return 0;
    return Math.max(0,count-Math.max(0,row.required-row.melina));
  }
  function opsNeedsWorkshop(){return opsAuto.enabled&&(opsAuto.runtimeBusy||opsAuto.workshopNeeded||!opsAuto.lastAt||Date.now()-opsAuto.lastAt>180000);}
  function opsIngredientsAllowed(recipe){
    if(!opsAuto.enabled)return true;
    return (recipe?.extra_ingredients||[]).every(x=>!opsReserves(x.item_id)||opsCollectionAllowance(x.item_id,x.have)>=opsInt(x.quantity));
  }
  function opsSetEnabled(on){
    opsGuard();if(opsAuto.runtimeBusy)return;
    if(on&&opsAuto.postPending){opsAuto.status='Najpierw sprawdź dostawę i kolejkę; użyj Odblokuj';render();return;}
    if(on&&!confirm('Włączyć AUTO operacji? Pomagier będzie oddawać posiadane przedmioty (także ze schowka) w granicach braków gangu i produkować zapas. Bez zakupów, demontażu ani rozpoczynania napadu.'))return;
    opsAuto.enabled=!!on;opsAuto.nextAt=0;opsAuto.lastAt=0;opsAuto.workshopNeeded=true;
    opsAuto.status=on?'AUTO WŁĄCZONE — odczyt wymagań':'AUTO WYŁĄCZONE';
    opsSave();androidSyncBackgroundMode();render();
  }
  function opsAcknowledge(){
    if(opsAuto.runtimeBusy||!opsAuto.postPending)return;
    if(!confirm('Czy ręcznie sprawdziłeś kolejkę oraz postęp i ekwipunek po niepotwierdzonej akcji? Odblokowanie nie ponawia poprzedniego żądania.'))return;
    opsAuto.postPending=false;opsAuto.enabled=false;opsAuto.lastAt=0;opsAuto.status='Odblokowano — włącz AUTO ponownie';opsSave();render();
  }
  function opsStillOwns(id){return opsAuto.enabled&&Number(settings.characterId)===id&&opsAuto.characterId===id;}
  async function opsTick(force=false){
    opsGuard();
    if((!opsAuto.enabled&&!force)||opsAuto.runtimeBusy||!__mgSessionTemplate)return;
    if(opsAuto.postPending){opsAuto.enabled=false;opsAuto.status='STOP: niepewny zapis — sprawdź stan';opsSave();return;}
    if(!force&&Date.now()<opsAuto.nextAt)return;
    if(state?.localAI?.busy||state?.auto?.inCycle||state?.manual?.semi?.inCycle||
       prestigeAuto.runtimeBusy||companyAuto.runtimeBusy||alcoholAuto.runtimeBusy||
       collectionTargetAuto.runtimeBusy||hustleWatch.runtimeBusy||
       (typeof raidAuto!=='undefined'&&raidAuto.runtimeBusy)||(typeof collectionShop!=='undefined'&&collectionShop.busy))return;
    opsAuto.runtimeBusy=true;opsAuto.nextAt=Date.now()+45000;
    try{
      const id=opsAuto.characterId;
      const path='/api/gangs/'+id+'/special-operations';
      const operation=opsReadOperation(await apiActive(path));
      if(Number(settings.characterId)!==id)return;
      opsAuto.requirements=operation.requirements;opsAuto.phase=operation.phase;
      const candidate=opsDeliveryCandidate(operation);
      if(candidate&&opsStillOwns(id)){
        opsAuto.workshopNeeded=true;opsAuto.lastAt=0;
        opsAuto.status='Oddaję: '+candidate.name+' ×'+candidate.quantity;
        opsAuto.postPending=true;opsSave();
        const result=await apiActive(path+'/'+candidate.operationId+'/deliver',{method:'POST',
          body:{missionId:candidate.missionId,inventoryId:candidate.inventoryId,quantity:candidate.quantity}});
        if(result?.success!==true||Number(result.itemId)!==candidate.itemId)throw Error('Niepotwierdzona dostawa');
        // Nie ponawiamy dawnego żądania. kolejny cykl pobierze nowy stan gangu.
        opsAuto.postPending=false;opsAuto.status='Oddano '+candidate.name+' ×'+candidate.quantity;opsAuto.nextAt=Date.now()+2000;opsSave();return;
      }
      const [cr,inv]=await Promise.all([apiActive('/api/workshop/'+id+'/crafting-recipes'),apiActive('/api/character/'+id+'/inventory?view=backpack')]);
      if(cr?.success!==true||!Array.isArray(cr.recipes)||!Array.isArray(cr.queue)||!Array.isArray(cr.ready)||!Array.isArray(inv?.inventory))
        throw Error('Niekompletny warsztat lub ekwipunek');
      const m=await localAiFreshMelina();if(!Array.isArray(m?.storageItems))throw Error('Niekompletny schowek');
      if(Number(settings.characterId)!==id)return;
      parseRecipes(cr);
      const eligible=operation.phase==='bieżąca'?operation.inventory.filter(x=>Number(x.enhancement_level)===0):null;
      const bag=eligible?eligible.filter(x=>Number(x.in_storage)===0):inv.inventory;
      const stash=eligible?eligible.filter(x=>Number(x.in_storage)===1):m.storageItems;
      opsAuto.lastPlan=opsPlan(cr.recipes,bag,stash,cr.queue,cr.ready,operation.requirements);
      opsAuto.lastAt=Date.now();
      const plan=opsAuto.lastPlan,all=[...cr.queue,...cr.ready];
      const used=all.length,capacity=opsInt(cr.maxQueueSize)||10;
      const missing=plan.filter(x=>x.need>0&&opsCraftEnabled(x.itemId));
      const ready=missing.find(x=>x.canCraft&&x.recipeId>0&&opsIngredientsAllowed(cr.recipes.find(r=>Number(r.id)===x.recipeId)));
      // Odbieramy własne i nieprzypisane do innego automatu, wymagane produkty.
      const otherTracked=new Set([
        ...(typeof profitJobs!=='undefined'?profitJobs.filter(j=>j.status==='crafting').map(j=>Number(j.queueId)):[]),
        ...((collectionTargetAuto.jobs||[]).map(j=>Number(j.queueId)))]);
      const ownIds=new Set(opsAuto.jobs.map(j=>Number(j.queueId)));
      const collect=cr.ready.find(q=>ownIds.has(Number(q.id))||
        (!otherTracked.has(Number(q.id))&&(used>=capacity||plan.some(x=>x.itemId===opsQueueItemId(q,cr.recipes)&&x.required>0))));
      const bagFull=Number.isFinite(Number(inv.capacity))&&Number(inv.slotsUsed)>=Number(inv.capacity);
      opsAuto.workshopNeeded=!!((collect&&!bagFull)||(ready&&used<capacity));
      if(!opsStillOwns(id)){opsAuto.status='Podgląd zapasu — AUTO wyłączone';return;}
      // Serwerowe kolejki są źródłem prawdy; zniknięte zadanie nie jest wznawiane jako dawny POST.
      opsAuto.jobs=opsAuto.jobs.filter(j=>all.some(q=>Number(q.id)===Number(j.queueId)));
      if(collect&&!bagFull){
        const qid=opsInt(collect.id);if(!qid)throw Error('Brak ID odbioru');
        opsAuto.status='Odbieram '+String(collect.item_name||qid);opsAuto.postPending=true;opsSave();
        const result=await apiActive('/api/workshop/'+id+'/crafting/'+qid+'/collect',{method:'POST',body:{}});
        if(result?.success!==true)throw Error('Niepotwierdzony odbiór');
        opsAuto.jobs=opsAuto.jobs.filter(j=>Number(j.queueId)!==qid);
        opsAuto.postPending=false;opsAuto.lastAt=0;opsAuto.nextAt=Date.now()+2000;opsSave();return;
      }
      if(!missing.length){opsAuto.status='Zapas '+opsAuto.phase+' zabezpieczony (w tym kolejka)';return;}
      if(!ready){opsAuto.status='Brak materiałów/receptur: '+missing.slice(0,4).map(x=>x.name+' '+x.need).join(' • ');return;}
      if(used>=capacity){opsAuto.status='Kolejka pełna — nie przerywam produkcji';return;}
      if(!opsStillOwns(id))return;
      const ids=new Set(all.map(q=>Number(q.id)));
      opsAuto.status='Produkuję '+ready.name+' ('+opsAuto.phase+')';opsAuto.postPending=true;opsSave();
      const result=await apiActive('/api/workshop/'+id+'/crafting/start',{method:'POST',body:{recipe_id:ready.recipeId}});
      if(result?.success!==true)throw Error('Niepotwierdzony START');
      const fresh=await apiActive('/api/workshop/'+id+'/crafting-recipes');
      if(!Array.isArray(fresh?.queue)||!Array.isArray(fresh?.ready))throw Error('Nie odczytano kolejki po START');
      const added=[...fresh.queue,...fresh.ready].filter(q=>!ids.has(Number(q.id))&&Number(q.recipe_id)===ready.recipeId);
      if(added.length!==1||!opsInt(added[0].id))throw Error('Niepewne ID nowego zadania');
      opsAuto.jobs.push({queueId:opsInt(added[0].id),recipeId:ready.recipeId,itemId:ready.itemId,name:ready.name,at:Date.now()});
      opsAuto.postPending=false;opsAuto.lastAt=0;opsAuto.nextAt=Date.now()+2000;opsSave();
    }catch(e){
      const msg=String(e?.message||e);
      opsAuto.workshopNeeded=false;opsAuto.lastAt=0;
      if(opsAuto.postPending){opsAuto.enabled=false;opsAuto.status='STOP: niepewna operacja — '+msg.slice(0,110)+' (nie ponawiam POST)';}
      else{opsAuto.status='Odczyt odroczony: '+msg.slice(0,110);opsAuto.nextAt=Date.now()+120000;}
    }finally{opsAuto.runtimeBusy=false;opsSave();if(typeof state!=='undefined'&&state.activeTab==='crafting')render();}
  }
  function opsHTML(){
    opsGuard();
    const rows=opsAuto.lastPlan.filter(x=>OPS_CRAFT_IDS.includes(x.itemId)).map(x=>'<tr><td class="left">'+esc(x.name)+'</td><td>'+x.required+'</td><td>'+x.backpack+'+'+x.melina+'</td><td>'+x.pending+'</td><td>'+x.need+'</td></tr>').join('');
    return '<div class="section"><div class="section-title">Operacja specjalna — Napad na lokalny gang</div>'+
      '<div class="sub">Najpierw bieżące braki gangu, potem zapas na jutro. Bez zakupów i demontażu; napad rozpoczynasz ręcznie.</div>'+
      '<div class="simple-notice info">'+esc(opsAuto.status)+'</div><div class="helper-actions"><button data-act="ops-stock-toggle" class="'+(opsAuto.enabled?'btn-stop':'btn-main')+'">'+
      (opsAuto.enabled?'■ STOP':'▶ Włącz AUTO')+'</button><button data-act="ops-stock-check">↻ Sprawdź teraz</button>'+
      (opsAuto.postPending?'<button data-act="ops-stock-ack">Odblokuj po sprawdzeniu</button>':'')+'</div>'+
      '<div class="helper-actions">'+OPS_CRAFT_IDS.map(id=>'<button data-act="ops-craft-'+id+'">'+(opsCraftEnabled(id)?'ON ':'OFF ')+esc(OPS_REQUIREMENTS.find(x=>x.id===id).name)+'</button>').join('')+'</div>'+
      (rows?'<div class="table-wrap"><table><thead><tr><th>Przedmiot</th><th>Cel</th><th>Mam</th><th>W kolejce</th><th>Brakuje</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'')+'</div>';
  }
