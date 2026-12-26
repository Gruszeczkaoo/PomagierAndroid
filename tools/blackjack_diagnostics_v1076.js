  // v1.0.76: Odczyt PASYWNY Blackjack, bez obstawiania i bez wywolania API.
  // Rejestrujemy tylko odpowiedzi JSON status/start/hit/stand po wyraznym wlaczeniu.
  // Nie pobieramy naglowkow, ciasteczek, tokenow, argumentow POST ani URL query.
  const BJ_DIAG_KEY='pomagier_blackjack_diag_v1';
  const bjDiagStored=loadJSON(BJ_DIAG_KEY,{})||{};
  const blackjackDiag={
    characterId:Number(settings.characterId||0),active:false,
    events:Number(bjDiagStored.characterId||0)===Number(settings.characterId||0) &&
      Array.isArray(bjDiagStored.events)?bjDiagStored.events.slice(-60):[],
    startedAt:0,lastAt:0,status:'Wyłączone — bez żadnych zakładów'
  };
  function blackjackDiagSave(){
    saveJSON(BJ_DIAG_KEY,{characterId:blackjackDiag.characterId,events:blackjackDiag.events.slice(-60)});
  }
  function blackjackDiagGuard(){
    const cid=Number(settings.characterId||0);
    if(cid!==blackjackDiag.characterId){
      blackjackDiag.characterId=cid;
      blackjackDiag.active=false;
      blackjackDiag.events=[];
      blackjackDiag.status='Zmiana postaci — diagnostyka wyłączona, historia wyczyszczona';
      blackjackDiagSave();
    }
  }
  function blackjackDiagEndpoint(url){
    try{
      const u=new URL(String(url||''),location.href);
      if(u.origin!==location.origin)return null;
      const m=u.pathname.match(/^\/api\/hazard\/blackjack\/(status|start|hit|stand)\/(\d+)\/?$/);
      if(!m || Number(m[2])!==Number(blackjackDiag.characterId))return null;
      return m[1];
    }catch(_){return null;}
  }
  function blackjackDiagSensitiveKey(key){
    return /(?:token|authorization|cookie|password|passwd|secret|credential|session|bearer|jwt|csrf|api.?key|access.?key|refresh.?key|private|seed|email|phone|device.?id|fingerprint|payment|address)/i.test(String(key||''));
  }
  function blackjackDiagClean(value,depth=0){
    if(depth>8)return '[MAX_DEPTH]';
    if(value===null||typeof value==='boolean')return value;
    if(typeof value==='number')return Number.isFinite(value)?value:null;
    if(typeof value==='string')return value.length>240?value.slice(0,240)+' [TRUNCATED]':value;
    if(Array.isArray(value)){
      const arr=value.slice(0,75).map(v=>blackjackDiagClean(v,depth+1));
      if(value.length>75)arr.push('[TRUNCATED_ARRAY]');
      return arr;
    }
    if(typeof value==='object'){
      const out={};let count=0;
      for(const [k,v] of Object.entries(value)){
        if(++count>100){out.__truncated__='TOO_MANY_KEYS';break;}
        out[String(k).slice(0,100)]=blackjackDiagSensitiveKey(k)?'[REDACTED]':blackjackDiagClean(v,depth+1);
      }
      return out;
    }
    return '[UNSUPPORTED]';
  }
  function blackjackDiagSchema(value,prefix='',out=[],depth=0){
    if(out.length>=120||depth>5||value===null||typeof value!=='object')return out;
    if(Array.isArray(value)){
      if(value.length)blackjackDiagSchema(value[0],prefix+'[0]',out,depth+1);
      return out;
    }
    for(const [key,val] of Object.entries(value)){
      if(out.length>=120)break;
      if(blackjackDiagSensitiveKey(key))continue;
      const path=prefix?prefix+'.'+key:key;
      out.push({field:path.slice(0,220),type:Array.isArray(val)?'array':val===null?'null':typeof val});
      blackjackDiagSchema(val,path,out,depth+1);
    }
    return out;
  }
  function blackjackDiagObserve(url,response,method='GET',httpStatus=200,source='game'){
    blackjackDiagGuard();
    if(!blackjackDiag.active)return false;
    const operation=blackjackDiagEndpoint(url);
    if(!operation || !response || typeof response!=='object')return false;
    const serial=blackjackDiagClean(response);
    const raw=JSON.stringify(serial);
    // Limit eksportu: odpowiedzi tylko ze znanych endpointow, max 20 KB/event.
    const event={at:Date.now(),operation,method:String(method||'GET').slice(0,8).toUpperCase(),
      status:Number(httpStatus)||0,source:String(source||'game').slice(0,25),
      fields:blackjackDiagSchema(response),
      response:raw.length>20000?'[RESPONSE_TOO_LARGE: field schema retained]':serial};
    blackjackDiag.events.push(event);
    blackjackDiag.events=blackjackDiag.events.slice(-60);
    blackjackDiag.lastAt=event.at;
    blackjackDiag.status='Zebrano '+blackjackDiag.events.length+' odpowiedzi; ostatnia: '+operation+' ('+event.status+')';
    blackjackDiagSave();
    try{if(state.activeTab==='blackjack')render();}catch(_){ }
    return true;
  }
  function blackjackDiagToggle(){
    blackjackDiagGuard();
    blackjackDiag.active=!blackjackDiag.active;
    blackjackDiag.startedAt=blackjackDiag.active?Date.now():blackjackDiag.startedAt;
    blackjackDiag.status=blackjackDiag.active?
      'Nasłuch aktywny. Zagraj ręcznie albo użyj Podpowiedz. Niczego nie obstawiam.':
      'Nasłuch zatrzymany — można eksportować zapis';
    render();
  }
  function blackjackDiagClear(){
    blackjackDiagGuard();
    if(!confirm('Usunąć zapisane odpowiedzi blackjacka z Pomagiera?'))return;
    blackjackDiag.events=[];blackjackDiagSave();
    blackjackDiag.status='Historia wyczyszczona';render();
  }
  async function blackjackDiagExport(){
    blackjackDiagGuard();
    const payload={type:'pomagier-blackjack-api-diag',schema:1,
      exportedAt:new Date().toISOString(),androidVersion:ANDROID_VERSION,userscriptVersion:VERSION,
      characterId:blackjackDiag.characterId,readOnly:true,active:blackjackDiag.active,
      note:'Wyłącznie odpowiedzi API blackjacka. Bez żądań/headers/cookies/tokenów i bez nowych zakładów.',
      events:blackjackDiag.events};
    const file='pomagier_blackjack_api_'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
    const raw=JSON.stringify(payload,null,2);
    if(!await pomagierSaveJsonNative(file,raw))pomagierBrowserDownload(file,raw);
    blackjackDiag.status='Eksportowano '+payload.events.length+' odpowiedzi';render();
  }
  function blackjackDiagHTML(){
    blackjackDiagGuard();
    const events=blackjackDiag.events;
    const counts={status:0,start:0,hit:0,stand:0};
    for(const x of events)if(Object.prototype.hasOwnProperty.call(counts,x.operation))counts[x.operation]++;
    return `<div class="section"><b>🔬 Diagnostyka kart — tylko odczyt</b>
      <div class="simple-notice info">${esc(blackjackDiag.status)}</div>
      <div class="sub">Zapisano ${events.length} odpowiedzi: status ${counts.status}, start ${counts.start}, dobierz ${counts.hit}, pas ${counts.stand}. Obserwacja gry nie wykonuje zakładów ani nie zmienia decyzji AUTO.</div>
      <div class="helper-actions">
      <button class="${blackjackDiag.active?'btn-stop':'btn-main'}" data-act="bj-diag-toggle">${blackjackDiag.active?'■ Zatrzymaj diagnostykę':'▶ Włącz diagnostykę'}</button>
      <button data-act="bj-diag-export">Eksport API JSON</button>
      <button data-act="bj-diag-clear">Wyczyść zapis</button></div>
      <div class="sub">Po włączeniu zagraj ręcznie 2–3 rozdania. Diagnostyka zapisze wyłącznie odpowiedzi API. Bez nagłówków, danych logowania i parametrów zakładów; wrażliwe pola odpowiedzi są maskowane.</div></div>`;
  }
  // Pasyny podsłuch istniejących odpowiedzi gry. Nie wysyła ANI JEDNEGO żądania.
  function blackjackDiagInstallHooks(){
    // Older unit-test sandboxes do not expose DOM globals. Runtime WebView does.
    if(typeof window==='undefined')return;
    if(window.__pomagierBjDiagHooksV1076)return;
    window.__pomagierBjDiagHooksV1076=true;
    const previousFetch=window.fetch;
    if(typeof previousFetch==='function')window.fetch=async function(input,init){
      let url='',method='GET',record=false;
      try{
        url=typeof input==='string'?input:input?.url||'';
        method=String(init?.method||input?.method||'GET').toUpperCase();
        record=blackjackDiag.active && !!blackjackDiagEndpoint(url);
      }catch(_){ }
      const result=await previousFetch.apply(this,arguments);
      if(record){
        try{
          const cloned=result.clone();
          cloned.json().then(data=>blackjackDiagObserve(url,data,method,Number(result.status||0),'fetch'))
            .catch(()=>{});
        }catch(_){ }
      }
      return result;
    };
    const XHR=window.XMLHttpRequest;
    if(XHR?.prototype){
      const previousSend=XHR.prototype.send;
      XHR.prototype.send=function(){
        try{
          const url=this.__mgNativeUrl||'';
          const method=this.__mgNativeMethod||'GET';
          if(blackjackDiag.active && blackjackDiagEndpoint(url)){
            this.addEventListener('loadend',()=>{
              try{
                let data=null;
                if(this.responseType==='json')data=this.response;
                else if(!this.responseType||this.responseType==='text')data=JSON.parse(this.responseText||'null');
                if(data)blackjackDiagObserve(url,data,method,Number(this.status||0),'xhr');
              }catch(_){ }
            },{once:true});
          }
        }catch(_){ }
        return previousSend.apply(this,arguments);
      };
    }
  }
  blackjackDiagInstallHooks();