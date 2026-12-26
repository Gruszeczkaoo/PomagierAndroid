  // Pomagier 1.0.79: wyłącznie wirtualna ruletka MenelGame.
  // Pojedynczy POST = pojedynczy obrót, bez retry po błędzie sieci.
  const ROULETTE_KEY='pomagier_roulette_auto_v1';
  const rouletteStored=loadJSON(ROULETTE_KEY,{})||{};
  function rouletteInt(value,min,max,fallback,zero=false){
    const n=Number(value);
    return Number.isSafeInteger(n) && ((zero&&n===0)||(n>=min&&n<=max))?n:fallback;
  }
  const rouletteBets=['red','black','even','odd','low','high','green'];
  const rouletteBetLabels={red:'Czerwone',black:'Czarne',even:'Parzyste',odd:'Nieparzyste',
    low:'1–18',high:'19–36',green:'Zielone (0)'};
  const rouletteRedNumbers=[1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
  function rouletteWon(bet,number){
    if(!Number.isInteger(number)||number<0||number>36)return null;
    if(bet==='green')return number===0;
    if(number===0)return false;
    if(bet==='red')return rouletteRedNumbers.includes(number);
    if(bet==='black')return !rouletteRedNumbers.includes(number);
    if(bet==='even')return number%2===0;
    if(bet==='odd')return number%2===1;
    if(bet==='low')return number<=18;
    if(bet==='high')return number>=19;
    return null;
  }
  const rouletteStoredForCharacter=Number(rouletteStored.characterId||0)===Number(settings.characterId||0);
  const rouletteAuto={
    characterId:Number(settings.characterId||0),
    enabled:false,runtimeBusy:false,nextAt:0,
    stake:rouletteStoredForCharacter&&[10,50,100].includes(Number(rouletteStored.stake))?Number(rouletteStored.stake):10,
    betType:rouletteStoredForCharacter&&rouletteBets.includes(rouletteStored.betType)?rouletteStored.betType:'red',
    stopLoss:rouletteStoredForCharacter?rouletteInt(rouletteStored.stopLoss,10,200000,100):100,
    takeProfit:rouletteStoredForCharacter?rouletteInt(rouletteStored.takeProfit,10,200000,100,true):100,
    maxRounds:rouletteStoredForCharacter?rouletteInt(rouletteStored.maxRounds,1,10000,20):20,
    session:{rounds:0,profit:0,wins:0,losses:0,startedAt:0},
    history:rouletteStoredForCharacter&&Array.isArray(rouletteStored.history)?rouletteStored.history.slice(-200):[],
    lastMoney:null,lastResult:null,
    status:'Wyłączony — zakłady tylko po osobnym potwierdzeniu'
  };
  function rouletteSave(){
    saveJSON(ROULETTE_KEY,{characterId:rouletteAuto.characterId,
      stake:rouletteAuto.stake,betType:rouletteAuto.betType,
      stopLoss:rouletteAuto.stopLoss,takeProfit:rouletteAuto.takeProfit,
      maxRounds:rouletteAuto.maxRounds,history:rouletteAuto.history.slice(-200)});
  }
  function rouletteStop(reason){
    rouletteAuto.enabled=false;
    rouletteAuto.status=String(reason||'Zatrzymano');
    rouletteSave();
    try{androidSyncBackgroundMode();}catch(_){}
    try{if(state.activeTab==='roulette')render();}catch(_){}
  }
  function rouletteGuard(){
    const id=Number(settings.characterId||0);
    if(id!==rouletteAuto.characterId){
      rouletteAuto.characterId=id;rouletteAuto.enabled=false;
      rouletteAuto.runtimeBusy=false;rouletteAuto.nextAt=0;
      rouletteAuto.stake=10;rouletteAuto.betType='red';
      rouletteAuto.stopLoss=100;rouletteAuto.takeProfit=100;rouletteAuto.maxRounds=20;
      rouletteAuto.session={rounds:0,profit:0,wins:0,losses:0,startedAt:0};
      rouletteAuto.lastMoney=null;rouletteAuto.lastResult=null;rouletteAuto.history=[];
      rouletteAuto.status='Inna postać — reset ustawień i wyłączenie AUTO';
      rouletteSave();
    }
  }
  function rouletteCanSpin(){
    const x=rouletteAuto,s=x.session;
    if(s.rounds>=x.maxRounds)return 'STOP — limit '+x.maxRounds+' obrotów';
    if(x.takeProfit>0 && s.profit>=x.takeProfit)return 'STOP — osiągnięto cel zysku '+x.takeProfit+' zł';
    if(s.profit<=-x.stopLoss)return 'STOP — strata osiągnęła '+x.stopLoss+' zł';
    if(s.profit-x.stake < -x.stopLoss)return 'STOP — kolejny zakład mógłby przekroczyć limit strat';
    if(x.lastMoney!==null&&x.lastMoney<x.stake)return 'STOP — za mało pieniędzy na kolejny obrót';
    return '';
  }
  function rouletteSet(key,value){
    const x=rouletteAuto;
    if(x.enabled||x.runtimeBusy)return false;
    if(key==='betType'){
      if(!rouletteBets.includes(value))return false;
      x.betType=value;
    }else if(key==='stake'){
      if(![10,50,100].includes(Number(value)))return false;
      x.stake=Number(value);
    }else if(['stopLoss','takeProfit','maxRounds'].includes(key)){
      const range=key==='maxRounds'?[1,10000]:[10,200000],n=Number(value);
      if(!Number.isSafeInteger(n)||!(key==='takeProfit'&&n===0)&&(n<range[0]||n>range[1])){
        x.status='Nieprawidłowa wartość '+key;render();return false;
      }
      x[key]=n;
    }else return false;
    x.status='Ustawienia zapisane — AUTO wyłączone';
    rouletteSave();render();return true;
  }
  function rouletteCustomLimit(key){
    if(rouletteAuto.enabled||rouletteAuto.runtimeBusy||
       !['stopLoss','takeProfit','maxRounds'].includes(key))return;
    const v=prompt('Podaj '+(key==='stopLoss'?'maksymalną stratę':key==='takeProfit'?
      'cel zysku (0 = wyłącz)':'maksymalną liczbę obrotów')+' wirtualnej waluty / obrotów:',
      String(rouletteAuto[key]));
    if(v===null)return;
    const n=String(v).replace(/[\s\u00a0]/g,'');
    if(!/^\d+$/.test(n)){rouletteAuto.status='Podaj poprawną liczbę';render();return;}
    rouletteSet(key,Number(n));
  }
  function rouletteRecordResult(data,stake,bet){
    const number=Number(data?.result),isWon=rouletteWon(bet,number);
    const balance=Number(data?.newMoney);
    const winAmount=data?.won===true?Number(data.winAmount):0;
    if(data?.success!==true||isWon===null||typeof data.won!=='boolean'||
       data.won!==isWon||!Number.isFinite(balance)||balance<0||
       !Number.isFinite(winAmount)||winAmount<0||
       (isWon&&winAmount<=0)){
      throw new Error('Niekompletny lub niespójny wynik serwera — STOP, bez ponawiania');
    }
    const predictedNet=(isWon?winAmount:0)-stake;
    const net=rouletteAuto.lastMoney===null?predictedNet:balance-rouletteAuto.lastMoney;
    if(rouletteAuto.lastMoney!==null && Math.abs(net-predictedNet)>0.02)
      throw new Error('Zmiana salda nie zgadza się z wynikiem — STOP, sprawdź grę');
    rouletteAuto.lastMoney=balance;
    rouletteAuto.session.rounds++;
    rouletteAuto.session.profit+=net;
    if(isWon)rouletteAuto.session.wins++;else rouletteAuto.session.losses++;
    rouletteAuto.lastResult={at:Date.now(),number,won:isWon,netProfit:net,stake,betType:bet};
    rouletteAuto.history.push(rouletteAuto.lastResult);
    rouletteAuto.history=rouletteAuto.history.slice(-200);
    rouletteAuto.status=(isWon?'Wygrana':'Przegrana')+' • wypadło '+number+
      ' • wynik '+(net>=0?'+':'')+Math.round(net*100)/100+' zł';
    rouletteSave();
    return true;
  }
  async function rouletteTick(){
    rouletteGuard();
    if(!rouletteAuto.enabled||rouletteAuto.runtimeBusy||!__mgSessionTemplate||
       Date.now()<rouletteAuto.nextAt)return;
    if(blackjackAuto.enabled||blackjackAuto.runtimeBusy||
       state?.localAI?.busy||state?.auto?.inCycle||state?.manual?.semi?.inCycle||
       prestigeAuto?.runtimeBusy||collectionTargetAuto?.runtimeBusy||
       hustleWatch?.runtimeBusy||companyAuto?.runtimeBusy||alcoholAuto?.runtimeBusy||
       raidAuto?.runtimeBusy||pvpLab?.syncing||leagueLab?.syncing)return;
    const stop=rouletteCanSpin();
    if(stop){rouletteStop(stop);return;}
    rouletteAuto.runtimeBusy=true;
    rouletteAuto.nextAt=Date.now()+5000;
    const stake=rouletteAuto.stake,bet=rouletteAuto.betType,cid=rouletteAuto.characterId;
    try{
      // Żadnego losowania po stronie telefonu: wynik przychodzi WYŁĄCZNIE z serwera.
      const res=await apiActive('/api/hazard/roulette/spin/'+cid,
        {method:'POST',body:{stake,betType:bet}});
      rouletteRecordResult(res,stake,bet);
      const reason=rouletteCanSpin();
      if(reason)rouletteStop(reason);
    }catch(e){
      // Timeout po POST może oznaczać, że serwer już pobrał stawkę.
      // Zatrzymaj, nie wysyłaj automatycznego retry.
      rouletteStop('STOP — '+String(e?.message||e).replace(/^STOP\s*[—-]\s*/,'').slice(0,150));
    }finally{
      rouletteAuto.runtimeBusy=false;
      rouletteSave();
      try{if(state.activeTab==='roulette')render();}catch(_){}
    }
  }
  function rouletteStart(){
    rouletteGuard();
    if(rouletteAuto.enabled||rouletteAuto.runtimeBusy)return;
    if(blackjackAuto.enabled){rouletteAuto.status='Najpierw wyłącz Blackjack AUTO';render();return;}
    if(!__mgSessionTemplate)tryHydrateSessionFromGameAuth();
    if(!__mgSessionTemplate){rouletteAuto.status='Brak zalogowanej sesji';render();return;}
    const x=rouletteAuto;
    const ok=confirm('WŁĄCZYĆ AUTO RULETKĘ za wirtualną walutę?\nZakład: '+
      rouletteBetLabels[x.betType]+' / '+x.stake+' zł za obrót.\n'+
      'Maksymalnie '+x.maxRounds+' obrotów.\nStrata do '+x.stopLoss+' zł.\n'+
      'Cel zysku: '+(x.takeProfit===0?'wyłączony':x.takeProfit+' zł')+'.\n'+
      'Na uczciwej europejskiej ruletce oczekiwany wynik jest ujemny. '+
      'Automat nie przewiduje numerów i nie gwarantuje wygranej. Potwierdzasz?');
    if(!ok)return;
    x.session={rounds:0,profit:0,wins:0,losses:0,startedAt:Date.now()};
    x.lastMoney=null;x.lastResult=null;
    x.enabled=true;x.nextAt=0;x.status='AUTO włączone — przygotowuję pierwszy obrót';
    rouletteSave();androidSyncBackgroundMode();rouletteTick();render();
  }
  async function rouletteExport(){
    const x=rouletteAuto;
    const json=JSON.stringify({type:'pomagier-roulette-lab',androidVersion:ANDROID_VERSION,
      userscriptVersion:VERSION,at:new Date().toISOString(),characterId:x.characterId,
      settings:{stake:x.stake,betType:x.betType,stopLoss:x.stopLoss,
        takeProfit:x.takeProfit,maxRounds:x.maxRounds},
      session:x.session,status:x.status,history:x.history},null,2);
    const name='pomagier_roulette_'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
    if(!await pomagierSaveJsonNative(name,json))pomagierBrowserDownload(name,json);
  }
  function rouletteHTML(){
    rouletteGuard();const x=rouletteAuto,s=x.session;
    const bets=rouletteBets.map(t=>'<button data-act="roulette-bet" data-bet="'+t+'" '+
      (x.enabled?'disabled ':'')+'class="'+(x.betType===t?'btn-main':'')+'">'+rouletteBetLabels[t]+'</button>').join('');
    const stakes=[10,50,100].map(n=>'<button data-act="roulette-stake" data-value="'+n+'" '+
      (x.enabled?'disabled ':'')+'class="'+(x.stake===n?'btn-main':'')+'">'+n+' zł</button>').join('');
    const options=(key,values,off)=>values.map(n=>'<button data-act="roulette-limit" data-key="'+key+'" data-value="'+n+'" '+
      (x.enabled?'disabled ':'')+'class="'+(x[key]===n?'btn-main':'')+'">'+
      (off&&n===0?'Bez limitu':n.toLocaleString('pl-PL'))+'</button>').join('');
    return '<div class="helper-hero"><div class="helper-name">🎰 Ruletka AUTO — kontrolowana sesja</div>'+
      '<div class="sub">Europejskie koło 0–36 • stała stawka • bez Martingale i przewidywania wyników. '+
      'Oczekiwana strata: 2,7% obrotu na czerwone/czarne, 5,4% na zero przy wypłacie x35.</div></div>'+
      '<div class="section"><b>'+(x.enabled?'🟢 AUTO WŁĄCZONE':'⚫ AUTO WYŁĄCZONE')+'</b>'+
      '<div class="simple-notice info">'+esc(x.status)+'</div>'+
      '<div class="sub">Obroty: '+s.rounds+'/'+x.maxRounds+
      ' • bilans: '+(s.profit>=0?'+':'')+(Math.round(s.profit*100)/100)+' zł'+
      ' • wygrane: '+s.wins+' • przegrane: '+s.losses+'</div>'+
      '<div class="helper-actions">'+(x.enabled?
      '<button class="btn-stop" data-act="roulette-stop">■ STOP</button>':
      '<button class="btn-main" data-act="roulette-start">▶ Start AUTO</button>')+
      '<button data-act="roulette-export">Eksport wyników JSON</button></div></div>'+
      '<div class="section"><b>Stawka za obrót</b><div class="helper-actions">'+stakes+
      '</div><div class="sub">Rodzaj zakładu</div><div class="helper-actions">'+bets+'</div></div>'+
      '<div class="section"><b>Limity sesji</b>'+
      '<div class="sub">Strata: -'+x.stopLoss+' zł • zysk: '+
        (x.takeProfit===0?'bez limitu':'+'+x.takeProfit+' zł')+' • obroty: '+x.maxRounds+'</div>'+
      '<details><summary>⚙️ Zmień limity (gdy AUTO wyłączone)</summary>'+
      '<div class="sub">Maksymalna strata</div><div class="helper-actions">'+
        options('stopLoss',[100,1000,20000,200000],false)+
        '<button data-act="roulette-custom" data-key="stopLoss" '+(x.enabled?'disabled':'')+'>Inna kwota…</button></div>'+
      '<div class="sub">Zatrzymaj po zysku</div><div class="helper-actions">'+
        options('takeProfit',[0,100,1000,10000],true)+
        '<button data-act="roulette-custom" data-key="takeProfit" '+(x.enabled?'disabled':'')+'>Inna kwota…</button></div>'+
      '<div class="sub">Liczba obrotów</div><div class="helper-actions">'+
        options('maxRounds',[20,100,500,1000],false)+
        '<button data-act="roulette-custom" data-key="maxRounds" '+(x.enabled?'disabled':'')+'>Inna liczba…</button></div>'+
      '</details><div class="sub">Limity są kontrolowane pomiędzy obrotami; jeden obrót może '+
      'przekroczyć cel zysku. Po niepewnym POST automat się wyłącza, bez ponowienia zakładu.</div></div>'+
      '<div class="section"><b>Ostatni wynik</b><div class="sub">'+
      (x.lastResult?'Wypadło '+x.lastResult.number+' • '+(x.lastResult.won?'wygrana':'przegrana'):
       'Brak wyników w bieżącej sesji')+'</div></div>';
  }

