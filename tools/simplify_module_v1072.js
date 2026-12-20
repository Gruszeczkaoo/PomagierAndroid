  // v1.0.72: Jedyny automat kolekcji — Narzędzia T3 (ID 48).
  // Dane historyczne: 5x 540 Wihajster, 541 Przyczłap, 542 Pipsztak, 543 Bulgulator.
  // Wszystkie POST tylko po świeżym GET. Automat nie kupuje przedmiotów ani surowców.
  const COLLECTION_T3_ID=48;
  const COLLECTION_T3_ITEMS=[540,541,542,543];
  const COLLECTION_T3_KEY='pomagier_collection_t3_auto_v1';
  let collectionTargetAuto=loadJSON(COLLECTION_T3_KEY,null);
  if(!collectionTargetAuto||typeof collectionTargetAuto!=='object')collectionTargetAuto={};
  collectionTargetAuto.enabled=collectionTargetAuto.enabled===true;
  collectionTargetAuto.characterId=Number(collectionTargetAuto.characterId||settings.characterId||0);
  collectionTargetAuto.jobs=Array.isArray(collectionTargetAuto.jobs)?collectionTargetAuto.jobs:[];
  collectionTargetAuto.nextAt=Number(collectionTargetAuto.nextAt||0);
  collectionTargetAuto.status=String(collectionTargetAuto.status||'Wyłączony');
  collectionTargetAuto.runtimeBusy=false;
  function collectionTargetSave(){
    const busy=collectionTargetAuto.runtimeBusy;collectionTargetAuto.runtimeBusy=false;
    try{saveJSON(COLLECTION_T3_KEY,collectionTargetAuto);}finally{collectionTargetAuto.runtimeBusy=busy;}
  }
  function collectionTargetStop(msg){
    collectionTargetAuto.enabled=false;
    collectionTargetAuto.status=String(msg||'Zatrzymano');
    collectionTargetSave();try{render();}catch(_){ }
  }
  function collectionTargetGuard(){
    const id=Number(settings.characterId||0);
    if(id!==Number(collectionTargetAuto.characterId||0)){
      collectionTargetAuto.enabled=false;collectionTargetAuto.jobs=[];
      collectionTargetAuto.characterId=id;
      collectionTargetAuto.status='Inna postać — włącz ręcznie';collectionTargetSave();
    }
  }
  function collectionTargetVerified(data){
    const col=collectionShopFind(data,COLLECTION_T3_ID);
    if(!col || !col.isRepeatable || String(col.name||'').trim().toLowerCase()!=='narzędzia t3')return null;
    const ids=(col.requiredItems||[]).map(x=>Number(x.itemId)).sort((a,b)=>a-b);
    if(ids.length!==4 || !COLLECTION_T3_ITEMS.every(id=>ids.includes(id)))return null;
    return col;
  }
  function collectionTargetRecipe(recipes,itemId){
    return (recipes||[]).find(x=>Number(x.result_item_id||x.resultItemId||0)===Number(itemId)&&
      Number.isSafeInteger(Number(x.id)) && Number(x.id)>0 && x.is_learned===true &&
      x.can_craft===true && !hasForbiddenCoins(x) &&
      (!Array.isArray(recipeCoinTypes(x)) || recipeCoinTypes(x).length===0))||null;
  }
  function collectionTargetQueueItem(job,recipes){
    const recipe=(recipes||[]).find(x=>Number(x.id)===Number(job.recipeId));
    return Number(recipe?.result_item_id||0);
  }
  function collectionTargetHTML(){
    collectionTargetGuard();
    const x=collectionTargetAuto;
    return `<div class="section"><div class="section-title">🔁 Narzędzia T3 — produkcja do kolekcji</div>
      <div class="sub">Wyłącznie kolekcja ID 48: po 5 Wihajstrów, Przyczłapów, Pipsztaków i Bulgulatorów. Wytwarzaj → odbierz → oddaj → odbierz nagrodę → od nowa.</div>
      <div class="simple-notice ${x.enabled?'ok':'info'}"><b>${x.enabled?'AUTO WŁĄCZONE':'AUTO WYŁĄCZONE'}</b> • ${esc(x.status)}</div>
      <div class="sub">Zaplanowane produkty: ${(x.jobs||[]).length} • bez zakupów, bez wydawania monet, bez automatycznego demontażu. Wymaga dostępnych surowców i poznanych receptur.</div>
      <div class="helper-actions"><button class="${x.enabled?'btn-stop':'btn-main'}" data-act="collection-t3-toggle">${x.enabled?'■ Zatrzymaj':'▶ Włącz produkcję AUTO'}</button>
      <button data-act="collection-t3-check">↻ Sprawdź teraz</button></div></div>`;
  }
  async function collectionTargetTick(force=false){
    collectionTargetGuard();
    if(!collectionTargetAuto.enabled || collectionTargetAuto.runtimeBusy || !__mgSessionTemplate)return;
    const now=Date.now();
    if(!force && now<collectionTargetAuto.nextAt)return;
    if(state?.localAI?.busy || state?.auto?.inCycle || state?.manual?.semi?.inCycle ||
       collectionShop.busy || alcoholAuto.runtimeBusy || companyAuto?.runtimeBusy ||
       prestigeAuto?.runtimeBusy || hustleWatch?.runtimeBusy)return;
    collectionTargetAuto.runtimeBusy=true;
    collectionTargetAuto.nextAt=now+60000;
    try{
      const cid=Number(settings.characterId||0);
      if(!cid)return;
      const data=await apiActive(`/api/collections/${cid}`);
      if(!data || data.success===false)throw new Error('Nie udało się odczytać kolekcji');
      collectionShop.data=data;collectionShop.lastRefreshAt=Date.now();
      const col=collectionTargetVerified(data);
      if(!col){collectionTargetStop('STOP — kolekcja Narzędzia T3 nie zgadza się z API');return;}
      if(col.claimable){
        collectionTargetAuto.status='Odbieram nagrodę Narzędzia T3';collectionTargetSave();
        const claim=await apiActive(`/api/collections/${cid}/claim/${COLLECTION_T3_ID}`,{method:'POST',body:{}});
        if(!claim || claim.success===false)throw new Error('Odbiór nagrody odrzucony; bez ponawiania');
        collectionTargetAuto.jobs=[];
        collectionTargetAuto.status='Nagroda odebrana — nowy cykl za minutę';
        return;
      }
      // Przed każdą operacją odświeżamy warsztat. Jego kolejka jest serwerowym źródłem prawdy.
      const cr=await apiActive(`/api/workshop/${cid}/crafting-recipes`);
      if(!cr || cr.success===false || !Array.isArray(cr.recipes))throw new Error('Nie odczytano receptur warsztatu');
      parseRecipes(cr);
      const queue=[...(Array.isArray(cr.queue)?cr.queue:[]),...(Array.isArray(cr.ready)?cr.ready:[])];
      const tracked=collectionTargetAuto.jobs;
      for(const job of tracked.slice()){
        const match=queue.find(q=>Number(q.id)===Number(job.queueId));
        if(!match){
          collectionTargetStop('STOP — nie odnaleziono śledzonej produkcji '+job.itemId+'; sprawdź warsztat');return;
        }
        const ready=Array.isArray(cr.ready)&&cr.ready.some(q=>Number(q.id)===Number(job.queueId));
        if(ready){
          // Odbieramy WYŁĄCZNIE produkcję uruchomioną przez ten automat.
          collectionTargetAuto.status='Odbieram z produkcji: '+job.name;collectionTargetSave();
          const result=await apiActive(`/api/workshop/${cid}/crafting/${job.queueId}/collect`,{method:'POST',body:{}});
          if(!result || result.success===false)throw new Error('Odbiór produkcji niepotwierdzony; bez ponawiania');
          collectionTargetAuto.jobs=tracked.filter(j=>Number(j.queueId)!==Number(job.queueId));
          collectionTargetAuto.status='Odebrano '+job.name+' — oddam do kolekcji';return;
        }
      }
      // Oddawanie jest wykonywane jednostkowo, tak jak w ręcznej zakładce kolekcji.
      for(const req of col.requiredItems||[]){
        if(collectionShopNeed(req)<=0 || Number(req.owned||0)<=0)continue;
        collectionTargetAuto.status='Oddaję '+String(req.name||req.itemId);collectionTargetSave();
        const deposit=await collectionShopDeposit(COLLECTION_T3_ID,Number(req.itemId));
        if(!deposit || deposit.success===false)throw new Error('Oddanie niepotwierdzone');
        collectionTargetAuto.status='Oddano '+String(req.name||'przedmiot')+' — sprawdzę resztę';return;
      }
      // Równoległa produkcja tego samego przedmiotu w warsztacie — czekamy, nie dublujemy.
      for(const req of col.requiredItems||[]){
        const need=collectionShopNeed(req)-Math.max(0,Number(req.owned||0));
        if(need<=0)continue;
        const recipe=(cr.recipes||[]).find(x=>Number(x.result_item_id||x.resultItemId||0)===Number(req.itemId));
        if(!recipe){collectionTargetAuto.status='BRAK RECEPTURY: '+req.name;continue;}
        const already=queue.filter(q=>Number(q.recipe_id||q.recipeId||0)===Number(recipe.id)).length;
        if(already>0 || tracked.some(j=>Number(j.itemId)===Number(req.itemId))){
          collectionTargetAuto.status='Czekam na produkcję: '+req.name;return;
        }
        const known=collectionTargetRecipe(cr.recipes,req.itemId);
        if(!known){collectionTargetAuto.status='Czekam na surowce lub naukę receptury: '+req.name;return;}
        const used=Number((cr.queue||[]).length)+Number((cr.ready||[]).length);
        if(used>=Number(cr.maxQueueSize||state.craftMaxQueueSize||10)){
          collectionTargetAuto.status='Czekam na wolne miejsce w warsztacie';return;
        }
        const beforeIds=new Set(queue.map(x=>Number(x.id)));
        collectionTargetAuto.status='Rozpoczynam produkcję: '+req.name;collectionTargetSave();
        const started=await apiActive(`/api/workshop/${cid}/crafting/start`,{method:'POST',body:{recipe_id:Number(known.id)}});
        if(!started || started.success===false)throw new Error('Start produkcji niepotwierdzony; bez ponawiania');
        const fresh=await apiActive(`/api/workshop/${cid}/crafting-recipes`);
        if(!fresh || !Array.isArray(fresh.queue))throw new Error('Produkcja ruszyła, ale brak odczytu kolejki — STOP');
        parseRecipes(fresh);
        const added=fresh.queue.find(q=>!beforeIds.has(Number(q.id))&&Number(q.recipe_id||q.recipeId||0)===Number(known.id));
        if(!added){collectionTargetStop('STOP — po rozpoczęciu produkcji nie wykryłem jej ID');return;}
        collectionTargetAuto.jobs.push({queueId:Number(added.id),recipeId:Number(known.id),itemId:Number(req.itemId),name:String(req.name||''),at:Date.now()});
        collectionTargetAuto.status='Produkuję '+req.name+' • kolejka #'+Number(added.id);return;
      }
      collectionTargetAuto.status='Wszystko oddane — czekam na możliwość odbioru nagrody';
    }catch(e){
      // Po niepewnym POST nie próbujemy ponownie. Wymagany ręczny restart.
      collectionTargetAuto.enabled=false;
      collectionTargetAuto.status='STOP: '+String(e?.message||e).slice(0,150);
    }finally{
      collectionTargetAuto.runtimeBusy=false;collectionTargetSave();
      try{if(state.activeTab==='collections')render();}catch(_){ }
    }
  }

  // Kombinowanie — własny nadzór co 60 s. Nie przerywa aktywnej sesji.
  const HUSTLE_WATCH_KEY='pomagier_hustling_watch_v1';
  let hustleWatch=loadJSON(HUSTLE_WATCH_KEY,null);
  if(!hustleWatch||typeof hustleWatch!=='object')hustleWatch={};
  hustleWatch.nextAt=Number(hustleWatch.nextAt||0);
  hustleWatch.runtimeBusy=false;
  hustleWatch.status=String(hustleWatch.status||'Czekam na kontrolę');
  hustleWatch.lastTypeId=Number(hustleWatch.lastTypeId||0);
  hustleWatch.characterId=Number(hustleWatch.characterId||settings.characterId||0);
  function hustleWatchSave(){
    const b=hustleWatch.runtimeBusy;hustleWatch.runtimeBusy=false;
    try{saveJSON(HUSTLE_WATCH_KEY,hustleWatch);}finally{hustleWatch.runtimeBusy=b;}
  }
  async function hustleWatchTick(force=false){
    if(!autoCfg.localAiHustling || hustleWatch.runtimeBusy || !__mgSessionTemplate)return;
    const now=Date.now();if(!force && now<hustleWatch.nextAt)return;
    if(state?.localAI?.busy || state?.auto?.inCycle || state?.manual?.semi?.inCycle ||
       collectionTargetAuto.runtimeBusy || collectionShop.busy || alcoholAuto.runtimeBusy ||
       companyAuto?.runtimeBusy || prestigeAuto?.runtimeBusy)return;
    hustleWatch.runtimeBusy=true;hustleWatch.nextAt=now+60000;
    try{
      const cid=Number(settings.characterId||0);if(!cid)return;
      if(hustleWatch.characterId!==cid){hustleWatch.characterId=cid;hustleWatch.lastTypeId=0;}
      const hs=await apiActive(`/api/hustling/${cid}/status`);
      if(!hs||hs.success===false)throw new Error('Brak statusu kombinowania');
      if(hs.activeSession){
        const active=Number(hs.activeSession.hustlingTypeId||0);
        if(active>0)hustleWatch.lastTypeId=active;
        hustleWatch.status='Kombinowanie działa — nie dotykam aktywnej sesji';return;
      }
      if(hs.interruptedSession || hs.isBusy){
        hustleWatch.status='Przerwana sesja / zajęty gracz — bez zmian';return;
      }
      // Nie startuj, jeśli trwa manualny MenelMode lub podróż. Pomagier sam ich nie rozpoczyna.
      const mm=await apiActive(`/api/scavenging/${cid}/menel-mode/status`);
      if(mm?.activeActivity||mm?.currentActivity||mm?.pendingCompletion || mm?.traveling){
        hustleWatch.status='Inna czynność w grze — czekam';return;
      }
      const types=Array.isArray(hs.types)?hs.types:[];
      const permitted=types.filter(x=>Number.isSafeInteger(Number(x.id)) && Number(x.id)>0 &&
        x.isUnlocked!==false && x.available!==false && x.canStart!==false);
      const selected=permitted.find(x=>Number(x.id)===hustleWatch.lastTypeId)||
        permitted.slice().sort((a,b)=>Number(b.minEarningPerHour||0)-Number(a.minEarningPerHour||0)||
          Number(a.guardInterruptChance||0)-Number(b.guardInterruptChance||0))[0];
      if(!selected){hustleWatch.status='Brak dostępnego rodzaju kombinowania';return;}
      hustleWatch.status='Włączam kombinowanie: '+String(selected.displayName||selected.name||selected.id);
      hustleWatchSave();
      const started=await apiActive(`/api/hustling/${cid}/start`,{method:'POST',body:{hustlingTypeId:Number(selected.id)}});
      if(!started||started.success===false)throw new Error('START niepotwierdzony — STOP');
      // Nigdy nie powtarzaj START-u, jeżeli odpowiedź serwera jest niepewna.
      hustleWatch.lastTypeId=Number(selected.id);
      hustleWatch.status='Włączono kombinowanie';
    }catch(e){
      hustleWatch.status='STOP: '+String(e?.message||e).slice(0,150);
      autoCfg.localAiHustling=false;autoSaveCfg();
    }finally{hustleWatch.runtimeBusy=false;hustleWatchSave();}
  }