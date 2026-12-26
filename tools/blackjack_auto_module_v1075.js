  // Blackjack AUTO: wyłącznie gra, jawne włączenie na każdą sesję. Brak podwajania stawek.
  const BJ_KEY='pomagier_blackjack_auto_v1';
  const bjStored=loadJSON(BJ_KEY,{})||{};
  const blackjackAuto={
    characterId:Number(settings.characterId||0),
    enabled:false, // Nowe uruchomienie aplikacji nigdy nie obstawia samo.
    runtimeBusy:false,nextAt:0,
    stake:[10,50,100,200].includes(Number(bjStored.stake))?Number(bjStored.stake):10,
    session:{rounds:0,profit:0,wins:0,losses:0,pushes:0,startedAt:0},
    stopLoss:200,takeProfit:200,maxRounds:20,
    status:'Wyłączony — tryb podpowiedzi jest bezpłatny',
    lastDecision:null,lastGame:null,history:Array.isArray(bjStored.history)?bjStored.history.slice(-60):[],
    recorded:false,hasLiveGame:false
  };
  function blackjackSave(){
    saveJSON(BJ_KEY,{stake:blackjackAuto.stake,history:blackjackAuto.history.slice(-60)});
  }
  function blackjackStop(reason){
    blackjackAuto.enabled=false;
    blackjackAuto.status=String(reason||'Zatrzymano');
    blackjackSave();try{androidSyncBackgroundMode();}catch(_){}
    try{if(state.activeTab==='blackjack')render();}catch(_){}
  }
  function blackjackGuard(){
    const id=Number(settings.characterId||0);
    if(id!==blackjackAuto.characterId){
      blackjackAuto.characterId=id;
      blackjackAuto.enabled=false;
      blackjackAuto.session={rounds:0,profit:0,wins:0,losses:0,pushes:0,startedAt:0};
      blackjackAuto.lastDecision=null;blackjackAuto.lastGame=null;
      blackjackAuto.status='Zmiana postaci — automat wyłączony';
    }
  }
  function blackjackCanStartRound(){
    const x=blackjackAuto.session;
    if(x.rounds>=blackjackAuto.maxRounds)return 'STOP — limit 20 rozdań w sesji';
    if(x.profit>=blackjackAuto.takeProfit)return 'STOP — osiągnięto cel +200 zł';
    if(x.profit<=-blackjackAuto.stopLoss)return 'STOP — limit strat -200 zł';
    if(x.profit-blackjackAuto.stake < -blackjackAuto.stopLoss)
      return 'STOP — następna stawka przekroczyłaby limit strat';
    return '';
  }
  function blackjackRecordResult(data){
    if(!data || data.success!==true || data.inProgress!==false ||
       !['win','loss','push','bust','player_blackjack','dealer_blackjack'].includes(String(data.outcome||'')) ||
       !Number.isFinite(Number(data.netProfit))){
      blackjackStop('STOP — serwer nie potwierdził wyniku lub zysku');return false;
    }
    if(blackjackAuto.recorded)return true;
    const net=Number(data.netProfit),outcome=String(data.outcome);
    blackjackAuto.recorded=true;
    blackjackAuto.session.profit+=net;
    if(outcome==='push')blackjackAuto.session.pushes++;
    else if(net>0)blackjackAuto.session.wins++;
    else blackjackAuto.session.losses++;
    blackjackAuto.history.push({at:Date.now(),stake: Number(data.stake||blackjackAuto.stake),
      netProfit:net,outcome});
    blackjackAuto.history=blackjackAuto.history.slice(-60);
    blackjackAuto.status='Wynik: '+outcome+', '+(net>=0?'+':'')+net+' zł';
    blackjackSave();return true;
  }
  async function blackjackRefresh(){
    blackjackGuard();
    if(blackjackAuto.runtimeBusy)return;
    if(!__mgSessionTemplate)tryHydrateSessionFromGameAuth();
    if(!__mgSessionTemplate){blackjackAuto.status='Brak zalogowanej sesji gry';render();return;}
    blackjackAuto.runtimeBusy=true;
    try{
      const cid=blackjackAuto.characterId;
      const status=await apiActive('/api/hazard/blackjack/status/'+cid);
      if(!status||status.success!==true)throw new Error('Błąd odczytu stołu');
      blackjackAuto.lastGame=status;
      if(status.inProgress===true){
        const decision=blackjackOptimalDecision(status.playerHand,status.dealerUpCard);
        if(!decision)throw new Error('Nie rozpoznano kart — bez automatycznych decyzji');
        blackjackAuto.lastDecision=decision;
        blackjackAuto.status='Podpowiedź: '+decision.move.toUpperCase()+' • '+decision.total+' pkt';
      }else{
        blackjackAuto.lastDecision=null;
        blackjackAuto.status='Stół wolny — można rozpocząć rozdanie';
      }
    }catch(e){blackjackAuto.status='Odczyt: '+String(e?.message||e).slice(0,125);}
    finally{blackjackAuto.runtimeBusy=false;render();}
  }
  async function blackjackTick(){
    blackjackGuard();
    if(!blackjackAuto.enabled || blackjackAuto.runtimeBusy || !__mgSessionTemplate ||
       Date.now()<blackjackAuto.nextAt)return;
    if(state?.localAI?.busy||state?.auto?.inCycle||state?.manual?.semi?.inCycle||
       prestigeAuto?.runtimeBusy||collectionTargetAuto?.runtimeBusy||
       hustleWatch?.runtimeBusy||companyAuto?.runtimeBusy||alcoholAuto?.runtimeBusy||
       raidAuto?.runtimeBusy||pvpLab?.syncing||leagueLab?.syncing)return;
    blackjackAuto.runtimeBusy=true;
    blackjackAuto.nextAt=Date.now()+3500;
    try{
      const cid=blackjackAuto.characterId;
      const status=await apiActive('/api/hazard/blackjack/status/'+cid);
      if(!status||status.success!==true||typeof status.inProgress!=='boolean')
        throw new Error('STOP — brak jednoznacznego statusu stołu');
      blackjackAuto.lastGame=status;
      if(status.inProgress){
        const decision=blackjackOptimalDecision(status.playerHand,status.dealerUpCard);
        if(!decision)throw new Error('STOP — nieznane karty lub niezgodna talia');
        blackjackAuto.lastDecision=decision;
        blackjackAuto.status=decision.move.toUpperCase()+' • '+decision.total+' pkt • oczekiwany wynik '+Math.max(decision.standEV,decision.hitEV).toFixed(3);
        if(!blackjackAuto.enabled)return;
        const path=decision.move==='dobierz'?'hit':'stand';
        // Każda akcja zmieniająca saldo jest wykonywana tylko raz. Przy timeout STOP.
        const result=await apiActive('/api/hazard/blackjack/'+path+'/'+cid,{method:'POST',body:{}});
        if(!result || result.success!==true || typeof result.inProgress!=='boolean')
          throw new Error('STOP — niepewny wynik '+path+' (bez ponawiania)');
        if(result.inProgress===false && !blackjackRecordResult(result))return;
      }else{
        if(blackjackAuto.hasLiveGame&&!blackjackAuto.recorded)
          throw new Error('STOP — poprzednie rozdanie zniknęło bez potwierdzonego wyniku');
        const stopReason=blackjackCanStartRound();
        if(stopReason){blackjackStop(stopReason);return;}
        const stake=blackjackAuto.stake;
        if(!blackjackAuto.enabled)return;
        // Domyślna stawka 10 zł. Nigdy nie stawiamy całego salda ani nie stosujemy martingale.
        blackjackAuto.recorded=false;
        blackjackAuto.session.rounds++;
        blackjackAuto.hasLiveGame=true;
        blackjackAuto.status='Rozdaję • stawka '+stake+' zł';
        const result=await apiActive('/api/hazard/blackjack/start/'+cid,{method:'POST',body:{stake}});
        if(!result || result.success!==true || typeof result.inProgress!=='boolean')
          throw new Error('STOP — wynik rozdania niepotwierdzony (bez ponawiania)');
        if(result.inProgress===false && !blackjackRecordResult(result))return;
      }
    }catch(e){blackjackStop('STOP — '+String(e?.message||e).slice(0,130));}
    finally{
      blackjackAuto.runtimeBusy=false;
      blackjackSave();try{if(state.activeTab==='blackjack')render();}catch(_){}
    }
  }
  function blackjackHTML(){
    blackjackGuard();
    const x=blackjackAuto,s=x.session,d=x.lastDecision;
    return `<div class="helper-hero"><div class="helper-name">🃏 Blackjack — inteligentna strategia</div>
      <div class="sub">1 talia • dealer 17 • bez split/double • wyliczanie oczekiwanego wyniku DOBIERZ/PAS z widocznych kart.</div></div>
      <div class="section"><b>${x.enabled?'🟢 AUTO WŁĄCZONE':'⚫ AUTO WYŁĄCZONE'}</b>
        <div class="simple-notice info">${esc(x.status)}</div>
        <div class="sub">Rozdania: ${s.rounds}/${x.maxRounds} • bilans sesji: ${s.profit>=0?'+':''}${s.profit} zł • wygrane: ${s.wins}, przegrane: ${s.losses}, remisy: ${s.pushes}</div>
        <div class="helper-actions">
          ${x.enabled?'<button class="btn-stop" data-act="bj-stop">■ STOP</button>':'<button class="btn-main" data-act="bj-start">▶ Start AUTO</button>'}
          <button data-act="bj-check">↻ Podpowiedz (bez stawiania)</button>
          <button data-act="bj-export">Eksport wyników</button></div></div>
      <div class="section"><b>Stawka za rozdanie</b><div class="helper-actions">
        ${[10,50,100,200].map(b=>`<button data-act="bj-stake" data-stake="${b}" ${x.enabled?'disabled':''} class="${x.stake===b?'btn-main':''}">${b} zł</button>`).join('')}
      </div><div class="sub">Ostrożne ustawienie: 10 zł. Limit sesji: 20 rozdań, stop po -200 zł lub +200 zł. Przy wyższym zakładzie limit strat może zablokować następne rozdanie.</div>
      <div class="sub">Żadna strategia nie gwarantuje zysku; gra może mieć przewagę kasyna. Nie używam progresji stawek po porażkach ani nie zakładam, że talia przechodzi między rundami.</div></div>
      <div class="section"><b>Aktualna podpowiedź</b><div class="sub">${d?'Ruch: '+d.move.toUpperCase()+' • razem '+d.total+' • ryzyko przebicia po dobraniu: '+Math.round(d.bustRisk*100)+'%':'Otwórz Blackjack w grze i kliknij Podpowiedz.'}</div>
        ${d?'<div class="sub">EV dobierz: '+d.hitEV+' • EV pas: '+d.standEV+' (jednostki stawki, model S17)</div>':''}
      </div>`;
  }
  async function blackjackExport(){
    const x=blackjackAuto;
    const json=JSON.stringify({type:'pomagier-blackjack-lab',androidVersion:ANDROID_VERSION,userscriptVersion:VERSION,
      exportedAt:new Date().toISOString(),characterId:x.characterId,stake:x.stake,
      session:x.session,status:x.status,lastDecision:x.lastDecision,history:x.history},null,2);
    const name='pomagier_blackjack_'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
    if(!await pomagierSaveJsonNative(name,json))pomagierBrowserDownload(name,json);
  }
  function blackjackStart(){
    blackjackGuard();
    if(blackjackAuto.enabled)return;
    if(!__mgSessionTemplate)tryHydrateSessionFromGameAuth();
    if(!__mgSessionTemplate){blackjackAuto.status='Brak sesji gry';render();return;}
    const ok=confirm('Włączyć samodzielny BLACKJACK? To wydaje walutę gry. Stawka '+blackjackAuto.stake+
      ' zł na rozdanie, max 20 rozdań, STOP po -200 zł / +200 zł. Blackjack ma przewagę kasyna i można stracić wszystkie postawione środki. Bez gwarancji zysku.');
    if(!ok)return;
    blackjackAuto.session={rounds:0,profit:0,wins:0,losses:0,pushes:0,startedAt:Date.now()};
    blackjackAuto.recorded=false;blackjackAuto.hasLiveGame=false;
    blackjackAuto.enabled=true;blackjackAuto.nextAt=0;
    blackjackAuto.status='Startuję sesję; sprawdzam status stołu';
    blackjackSave();androidSyncBackgroundMode();blackjackTick();render();
  }
