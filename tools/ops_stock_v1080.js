  // 1.0.80: priorytet produkcji: specjalna operacja > zysk > kolekcja.
  // Świadomie tylko bezpieczne znane GET i warsztatowe POST. Nie zgadujemy
  // API wpłat do operacji, operację rozpoczyna lider ręcznie.
  const OPS_STOCK_KEY='pomagier_special_ops_stock_v1';
  const OPS_REQUIREMENTS = Object.freeze([
    {name:'Chip mocy',qty:50,id:452},
    {name:'Elegancka kurtka',qty:3,id:0},
    {name:'Elegancki kaszkiet',qty:3,id:0},
    {name:'Eleganckie buty',qty:3,id:0},
    {name:'Eleganckie rękawice',qty:3,id:0},
    {name:'Eleganckie spodnie',qty:3,id:0},
    {name:'Fejkowy Katalizator',qty:30,id:451},
    {name:'Karabin Mosin',qty:3,id:0},
    {name:'Kask MO',qty:5,id:0},
    {name:'Maska spawacza',qty:10,id:0},
    {name:'Miotacz ognia',qty:2,id:0},
    {name:'Pies rasy "Kangal"',qty:3,id:0},
    {name:'Przyczłap',qty:40,id:541},
    {name:'Puszka',qty:10000,id:0},
    {name:'Stary telefon',qty:3,id:0},
    {name:'Wihajster',qty:80,id:540},
    {name:'Woda z Lichenia',qty:10,id:0}
  ]);
  function opsNormalizeName(s){return String(s||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]/g,'').toLowerCase();}
  const opsSaved=loadJSON(OPS_STOCK_KEY,{})||{};
  const opsAuto={
    characterId:Number(settings.characterId||0),
    enabled:!!(opsSaved.enabled && Number(opsSaved.characterId||0)===Number(settings.characterId||0)),
    jobs:Number(opsSaved.characterId||0)===Number(settings.characterId||0)&&Array.isArray(opsSaved.jobs)?opsSaved.jobs:[],
    // Przy przerwanym POST serwer mógł wykonać operację. Nie ponawiaj bez ręcznej weryfikacji.
    postPending:!!(opsSaved.postPending&&Number(opsSaved.characterId||0)===Number(settings.characterId||0)),
    runtimeBusy:false,nextAt:0,
    lastPlan:[],lastAt:0,observedRequests:[],
    status:'Zapas na kolejny dzień • zakupy i demontaż OFF • oddawanie czeka na potwierdzenie API'
  };
  function opsSave(){saveJSON(OPS_STOCK_KEY,{characterId:opsAuto.characterId,enabled:opsAuto.enabled,
    jobs:opsAuto.jobs.slice(-100),postPending:opsAuto.postPending});}
  function opsGuard(){
    const id=Number(settings.characterId||0);
    if(id!==opsAuto.characterId){opsAuto.characterId=id;opsAuto.enabled=false;
      opsAuto.jobs=[];opsAuto.lastPlan=[];opsAuto.lastAt=0;
      opsAuto.postPending=false;opsAuto.status='Zmiana postaci: włącz ręcznie';opsSave();}
  }
  if(opsAuto.postPending){
    opsAuto.enabled=false;
    opsAuto.status='STOP: przerwany zapis w warsztacie — sprawdź stan przed ponownym włączeniem';
    opsSave();
  }
  function opsRecipeFor(req,recipes){
    const wanted=opsNormalizeName(req.name);
    const list=Array.isArray(recipes)?recipes:[];
    return list.find(r=>req.id>0 && Number(r.result_item_id??r.resultItemId)===req.id)
      ||list.find(r=>opsNormalizeName(r.item_name??r.itemName??r.result_item_name)===wanted)
      ||null;
  }
  function opsTargetId(req,recipes){
    const rec=opsRecipeFor(req,recipes);
    return Number(rec?.result_item_id??rec?.resultItemId??req.id??0);
  }
  function opsReserves(itemId){
    const id=Number(itemId);
    if(!id)return false;
    return OPS_REQUIREMENTS.some(x=>Number(x.id)===id) ||
      (state.recipes||[]).some(r=>Number(r.result_item_id||0)===id&&OPS_REQUIREMENTS.some(x=>opsNormalizeName(x.name)===opsNormalizeName(r.item_name)));
  }
  function opsCountInventory(rows,id){
    return (Array.isArray(rows)?rows:[]).reduce((sum,r)=>
      Number(r.id??r.item_id??r.itemId??0)===Number(id)
        ?sum+Math.max(1,Number(r.quantity||1)):sum,0);
  }
  function opsQueueItemId(entry,recipes){
    const rec=recipes.find(r=>Number(r.id)===Number(entry.recipe_id??entry.recipeId));
    return Number(rec?.result_item_id??rec?.resultItemId??0);
  }
  function opsPlan(recipes,inventory,storage,queue,ready){
    const entries=[...(Array.isArray(queue)?queue:[]),...(Array.isArray(ready)?ready:[])];
    return OPS_REQUIREMENTS.map(req=>{
      const recipe=opsRecipeFor(req,recipes),itemId=opsTargetId(req,recipes);
      const backpack=itemId?opsCountInventory(inventory,itemId):0;
      const melina=itemId?opsCountInventory(storage,itemId):0;
      const pending=itemId?entries.filter(e=>opsQueueItemId(e,recipes)===itemId).length:0;
      const need=Math.max(0,req.qty-backpack-melina-pending);
      const learned=!!recipe && (recipe.is_learned===true || Number(recipe.is_learned)===1);
      const canCraft=learned && (recipe.can_craft===true || Number(recipe.can_craft)===1);
      return {name:req.name,itemId,required:req.qty,backpack,melina,pending,need,
        recipeId:Number(recipe?.id||0),learned,canCraft};
    });
  }
  function opsCurrentNeed(){
    // Gdy ostatni GET nie jest świeży, nie zakładamy, że zapas jest kompletny.
    return !opsAuto.lastAt || Date.now()-opsAuto.lastAt>180000 ||
      opsAuto.lastPlan.some(x=>x.need>0);
  }
  function opsNeedsWorkshop(){return opsAuto.enabled && (!opsAuto.lastAt || (Date.now()-opsAuto.lastAt>180000) || opsAuto.lastPlan.some(x=>x.need>0&&x.canCraft&&x.recipeId>0));}
  function opsSetEnabled(on){
    opsGuard();
    if(opsAuto.runtimeBusy)return;
    if(on && opsAuto.postPending){opsAuto.status='Najpierw sprawdź i wyczyść niepewny zapis warsztatu';render();return;}
    if(on && !confirm('Włączyć przygotowanie przedmiotów do operacji „Napad na lokalny gang”? ' +
      'Produkcja z posiadanych surowców, bez kupowania ani demontażu. ' +
      'Przedmioty zostaną zarezerwowane przed sprzedażą. ' +
      'Do automatycznego oddawania potrzebne będzie potwierdzenie formatu API gry.'))return;
    opsAuto.enabled=!!on;opsAuto.nextAt=0;
    opsAuto.status=on?'AUTO WŁĄCZONE — przygotowuję zapas na jutro':'AUTO WYŁĄCZONE';
    opsSave();androidSyncBackgroundMode();render();
  }
  async function opsTick(force=false){
    opsGuard();
    if((!opsAuto.enabled&&!force)||opsAuto.runtimeBusy||!__mgSessionTemplate)return;
    if(opsAuto.postPending){opsAuto.enabled=false;
      opsAuto.status='STOP: niepewny POST warsztatu — sprawdź kolejkę';opsSave();return;}
    if(!force && Date.now()<opsAuto.nextAt)return;
    if(state?.localAI?.busy||state?.auto?.inCycle||state?.manual?.semi?.inCycle||
       prestigeAuto.runtimeBusy||companyAuto.runtimeBusy||alcoholAuto.runtimeBusy||
       collectionTargetAuto.runtimeBusy||hustleWatch.runtimeBusy)return;
    opsAuto.runtimeBusy=true;opsAuto.nextAt=Date.now()+45000;
    try{
      const id=opsAuto.characterId;
      const [cr,inv]=await Promise.all([
        apiActive(`/api/workshop/${id}/crafting-recipes`),
        apiActive(`/api/character/${id}/inventory`)
      ]);
      if(!cr || cr.success===false || !Array.isArray(cr.recipes)||!Array.isArray(inv?.inventory))
        throw new Error('Niekompletny odczyt warsztatu/ekwipunku');
      parseRecipes(cr);
      let storage=[];
      try{const m=await localAiFreshMelina();storage=Array.isArray(m?.storageItems)?m.storageItems:[];}
      catch(_e){/* Schowek może być niedostępny: nie traktuj tego jako pustego zapasu. */
        opsAuto.status='Nie odczytałem schowka — odraczam produkcję, żeby nie robić duplikatów';return;}
      opsAuto.lastPlan=opsPlan(cr.recipes,inv.inventory,storage,cr.queue,cr.ready);
      opsAuto.lastAt=Date.now();
      if(!opsAuto.enabled){opsAuto.status='Podgląd zapasu — AUTO wyłączone';return;}
      const all=[...(cr.queue||[]),...(cr.ready||[])];
      // Nigdy nie wykonuj powtórnego POST startu, gdy lokalnie zaginął ID zlecenia.
      for(const job of opsAuto.jobs.slice()){
        const found=all.some(q=>Number(q.id)===Number(job.queueId));
        if(found)continue;
        const plan=opsAuto.lastPlan.find(x=>x.itemId===job.itemId);
        if(plan && plan.backpack+plan.melina>Number(job.stockAtStart||0)){
          opsAuto.jobs=opsAuto.jobs.filter(x=>x.queueId!==job.queueId);opsSave();continue;
        }
        opsAuto.status='NIEPEWNA KOLEJKA #'+job.queueId+' ('+job.name+'): sprawdź warsztat; nie produkuję duplikatu';return;
      }
      for(const job of opsAuto.jobs.slice()){
        const ready=Array.isArray(cr.ready)&&cr.ready.find(x=>Number(x.id)===Number(job.queueId));
        if(!ready)continue;
        opsAuto.status='Odbieram '+job.name+' • kolejka #'+job.queueId;
        opsAuto.postPending=true;opsSave();
        const done=await apiActive(`/api/workshop/${id}/crafting/${job.queueId}/collect`,{method:'POST',body:{}});
        if(!done || done.success===false)throw new Error('Niepotwierdzony odbiór '+job.name);
        opsAuto.postPending=false;
        opsAuto.jobs=opsAuto.jobs.filter(x=>x.queueId!==job.queueId);
        opsAuto.lastAt=0;opsSave();return;
      }
      const missing=opsAuto.lastPlan.filter(x=>x.need>0);
      if(!missing.length){opsAuto.status='Zapas na jutro gotowy; wolne moce produkcyjne: pod zysk';return;}
      const ready=missing.find(x=>x.canCraft&&x.recipeId>0&&x.itemId>0);
      if(!ready){opsAuto.status='Czekam na materiały/receptury: '+missing.slice(0,4).map(x=>x.name+' '+x.need).join(' • ');return;}
      const used=(cr.queue||[]).length+(cr.ready||[]).length;
      if(used>=Number(cr.maxQueueSize||state.craftMaxQueueSize||10)){
        opsAuto.status='Czekam: kolejka warsztatu pełna';return;}
      // Świeży serwerowy can_craft i weryfikacja braku waluty premium.
      const recipe=cr.recipes.find(x=>Number(x.id)===ready.recipeId);
      if(!recipe || !collectionTargetCanCraft(recipe)||!collectionTargetIsLearned(recipe)||
         hasForbiddenCoins(recipe)||recipeCoinTypes(recipe).length){
        opsAuto.status='Czekam: receptura '+ready.name+' wymaga surowców albo monet';return;
      }
      const ids=new Set((cr.queue||[]).map(x=>Number(x.id)));
      opsAuto.status='Produkuję na zapas: '+ready.name;opsSave();
      opsAuto.postPending=true;opsSave();
      const started=await apiActive(`/api/workshop/${id}/crafting/start`,{
        method:'POST',body:{recipe_id:ready.recipeId}
      });
      if(!started||started.success===false)throw new Error('Niepewny POST startu — bez retry');
      const fresh=await apiActive(`/api/workshop/${id}/crafting-recipes`);
      if(!Array.isArray(fresh?.queue))throw new Error('START potwierdzony, nie można odczytać ID zlecenia');
      parseRecipes(fresh);
      const added=fresh.queue.find(x=>!ids.has(Number(x.id))&&Number(x.recipe_id)===ready.recipeId);
      if(!added){opsAuto.status='NIEPEWNY ID po starcie: wstrzymuję, by nie dublować';
        opsAuto.enabled=false;opsSave();return;}
      opsAuto.jobs.push({queueId:Number(added.id),recipeId:ready.recipeId,itemId:ready.itemId,
        name:ready.name,stockAtStart:ready.backpack+ready.melina,at:Date.now()});
      opsAuto.postPending=false;opsSave();opsAuto.lastAt=0;
    }catch(e){
      const msg=String(e?.message||e);
      if(opsAuto.postPending){
        opsAuto.enabled=false;
        opsAuto.status='STOP: niepewna operacja warsztatu — '+msg.slice(0,95)+' (nie ponawiam POST)';
      }else if(/HTTP 5\d\d|timeout|Failed to fetch/i.test(msg)){
        // Nie ponawiaj write po timeout; zanim ruszy kolejny POST wymagana weryfikacja.
        opsAuto.status='Serwer: '+msg.slice(0,100)+' • weryfikacja po 2 min';
        opsAuto.nextAt=Date.now()+120000;
      }else{
        opsAuto.status='STOP: '+msg.slice(0,130);opsAuto.enabled=false;
      }
    }finally{opsAuto.runtimeBusy=false;opsSave();if(state.activeTab==='crafting')render();}
  }
  function opsHTML(){
    opsGuard();
    const rows=opsAuto.lastPlan.slice(0,17).map(x=>'<tr><td class="left">'+esc(x.name)+'</td>'+ 
      '<td>'+x.required+'</td><td>'+x.backpack+'+'+x.melina+'</td><td>'+x.pending+'</td><td>'+x.need+'</td></tr>').join('');
    return '<div class="section"><div class="section-title">🚨 Operacja specjalna — zapas na jutro</div>'+ 
      '<div class="sub">Napad na lokalny gang. Przedmioty chronione przed sprzedażą. Pierwszeństwo nad zyskiem i kolekcją. ' +
      'Bez kupowania, bez demontażu i bez automatycznego rozpoczynania napadu.</div>'+ 
      '<div class="simple-notice info">'+esc(opsAuto.status)+'</div>'+ 
      '<div class="helper-actions"><button data-act="ops-stock-toggle" class="'+(opsAuto.enabled?'btn-stop':'btn-main')+'">'+
      (opsAuto.enabled?'■ STOP':'▶ Włącz zapas AUTO')+'</button>'+ 
      '<button data-act="ops-stock-check">↻ Sprawdź teraz</button></div>'+ 
      '<div class="sub">Auto oddawanie zostanie odblokowane dopiero po odczytaniu poprawnego API aktywnej operacji; obecne zrzuty ekranu nie ujawniają ścieżki POST.</div>'+ 
      (rows?'<div class="table-wrap"><table><thead><tr><th>Przedmiot</th><th>Cel</th><th>Mam</th><th>W kolejce</th><th>Brakuje</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<div class="sub">Włącz AUTO, żeby odczytać zapas i kolejkę.</div>')+'</div>';
  }
