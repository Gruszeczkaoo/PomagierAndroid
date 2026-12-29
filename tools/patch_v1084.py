"""1.0.84: recover an already rolled prestige list without repeating the write."""
from pathlib import Path
import sys
root=Path(sys.argv[1])
p=root/'app/src/main/assets/pomagier.user.js'
s=p.read_text('utf8')
def one(a,b):
 global s
 if s.count(a)!=1: raise RuntimeError(f'anchor expected once ({s.count(a)}): {a[:110]}')
 s=s.replace(a,b,1)
one('// @version      8.8.90','// @version      8.8.91')
one("const VERSION = '8.8.90';","const VERSION = '8.8.91';")
one("const ANDROID_VERSION = '1.0.83';","const ANDROID_VERSION = '1.0.84';")
one("  prestigeAuto.pendingOperation=prestigeAuto.pendingOperation&&typeof prestigeAuto.pendingOperation==='object'?prestigeAuto.pendingOperation:null;","""  prestigeAuto.pendingOperation=prestigeAuto.pendingOperation&&typeof prestigeAuto.pendingOperation==='object'?prestigeAuto.pendingOperation:null;
  prestigeAuto.rollBlockedUntil=Number(prestigeAuto.rollBlockedUntil||0);
  prestigeAuto.rollListSource=String(prestigeAuto.rollListSource||'');
  prestigeAuto.consumedRollFingerprint=String(prestigeAuto.consumedRollFingerprint||'');
  prestigeAuto.rollStatusInfo=prestigeAuto.rollStatusInfo&&typeof prestigeAuto.rollStatusInfo==='object'?prestigeAuto.rollStatusInfo:null;
  // Migrate the definitive rejection persisted by builds 1.0.82/83, not an ambiguous fight.
  if(prestigeAuto.pendingOperation?.kind==='roll'&&prestigeAutoIsExistingRollError({message:prestigeAuto.status})){
    prestigeAuto.pendingOperation=null;prestigeAuto.rollBlockedUntil=Date.now()+300000;
    prestigeAuto.status='Serwer ma aktywne losowanie — odczytam je po włączeniu AUTO';
  }""")
one("      prestigeAuto.pendingOperation=null;prestigeAuto.rollVerifyBefore=null;prestigeAuto.lastRollObservation=null;prestigeAuto.retryAt=0;prestigeAuto.readFailures=0;prestigeAuto.phase='';","""      prestigeAuto.pendingOperation=null;prestigeAuto.rollVerifyBefore=null;prestigeAuto.lastRollObservation=null;prestigeAuto.retryAt=0;prestigeAuto.readFailures=0;prestigeAuto.phase='';
      prestigeAuto.rollBlockedUntil=0;prestigeAuto.rollListSource='';prestigeAuto.rollStatusInfo=null;prestigeAuto.lastRollAt=0;prestigeAuto.consumedRollFingerprint='';""")
one("        prestigeAuto.lastRollAt=Date.now();\n        prestigeAuto.rollCandidates=arr.slice(0,10).map", """        prestigeAuto.lastRollAt=Date.now();
        prestigeAuto.rollListSource='potwierdzone losowanie';prestigeAuto.rollBlockedUntil=0;prestigeAuto.consumedRollFingerprint='';
        prestigeAuto.rollCandidates=arr.slice(0,10).map""")
one("      prestigeAuto.lastRollAt=0;prestigeAuto.rollCandidates=[];\n      if(!data.won", """      prestigeAuto.consumedRollFingerprint=prestigeAutoRollFingerprint(prestigeAuto.rollCandidates);
      prestigeAuto.lastRollAt=0;prestigeAuto.rollCandidates=[];prestigeAuto.rollBlockedUntil=0;prestigeAuto.rollListSource='';
      if(!data.won""")
# Candidate sources are limited to explicit current-roll containers, never history.
one("  function prestigeAutoStatusCheck(data){","""  function prestigeAutoIsExistingRollError(e){
    const msg=String(e?.message||e||'');
    return (Number(e?.status)===400||/HTTP\\s+400\\b/i.test(msg))&&/masz ju[żz] wylosowanych przeciwnik[óo]w/i.test(msg);
  }
  function prestigeAutoRollFingerprint(rows){
    return (Array.isArray(rows)?rows:[]).map(x=>Number(x.id)).filter(x=>Number.isSafeInteger(x)&&x>0).sort((a,b)=>a-b).join(',');
  }
  function prestigeAutoStatusRoll(data){
    const scopes=[];
    const add=(v,path)=>{if(v&&typeof v==='object'&&!Array.isArray(v)&&!scopes.some(x=>x.v===v))scopes.push({v,path});};
    add(data,'status');add(data?.data,'data');add(data?.status,'status.status');add(data?.duels,'duels');
    for(const {v,path} of scopes.slice())for(const k of ['roll','currentRoll','activeRoll','pendingRoll','opponentRoll','pendingOpponentRoll','activeOpponentRoll','rolledOpponents','currentOpponents','pendingOpponents','activeOpponents'])add(v[k],path+'.'+k);
    const keys=['currentOpponents','pendingOpponents','rolledOpponents','activeOpponents','availableOpponents','opponents','opponentList'];
    const flags=['hasActiveRoll','hasPendingRoll','hasRolledOpponents','hasPendingOpponents','hasOpponents','rollActive'];
    let active=null,empty=false;
    for(const {v,path} of scopes){
      for(const k of flags)if(typeof v[k]==='boolean')active=active===true||v[k]===true;
      for(const k of keys){
        const arr=v[k];
        if(!Array.isArray(arr))continue;
        if(!arr.length){empty=true;continue;}
        const cache=Array.isArray(prestigeAuto.rollCandidates)?prestigeAuto.rollCandidates:[];
        const rows=arr.slice(0,10).map(x=>{
          if(!x||typeof x!=='object')return null;
          const id=Number(x.id??x.characterId??x.opponentId??0);
          if(!Number.isSafeInteger(id)||id<=0||id===Number(pvpLabOwnId()))return null;
          const old=cache.find(y=>Number(y.id)===id)||{};
          return {id,nickname:String(x.nickname??x.name??old.nickname??'').slice(0,65),
            level:Number(x.level??old.level??0),expectedGain:Number(x.expectedGain??old.expectedGain??0),
            expectedLoss:Number(x.expectedLoss??old.expectedLoss??0)};
        }).filter(Boolean);
        if(rows.length)return {active:true,source:path+'.'+k,rows,empty:false};
      }
    }
    return {active,source:'',rows:[],empty};
  }
  function prestigeAutoApplyStatusRoll(data){
    if(!data||typeof data!=='object'||data.success===false)return null;
    const info=prestigeAutoStatusRoll(data);
    prestigeAuto.rollStatusInfo={at:Date.now(),active:info.active,source:info.source,count:info.rows.length,empty:info.empty};
    if(info.rows.length&&prestigeAuto.consumedRollFingerprint&&prestigeAutoRollFingerprint(info.rows)===prestigeAuto.consumedRollFingerprint){
      prestigeAuto.rollStatusInfo.staleConsumed=true;
      return info;
    }
    if(info.rows.length){
      prestigeAuto.rollCandidates=info.rows;prestigeAuto.lastRollAt=Date.now();
      prestigeAuto.rollListSource='stan serwera: '+info.source;prestigeAuto.rollBlockedUntil=0;
    }else if(info.active===false||(info.empty&&info.active!==true&&!(prestigeAuto.rollListSource==='potwierdzone losowanie'&&Date.now()-Number(prestigeAuto.lastRollAt||0)<180000))){
      // An explicit empty current-list response invalidates the local copy. Don't restore it.
      prestigeAuto.rollCandidates=[];prestigeAuto.lastRollAt=0;prestigeAuto.rollListSource='';
      if(info.active===false)prestigeAuto.rollBlockedUntil=0;
    }else if(info.active===true){
      prestigeAuto.rollBlockedUntil=Math.max(Number(prestigeAuto.rollBlockedUntil||0),Date.now()+300000);
      prestigeAutoRecoverCachedRoll();
    }else if(info.active==null&&!info.empty&&Number(prestigeAuto.rollBlockedUntil||0)>Date.now()){
      prestigeAutoRecoverCachedRoll();
    }
    return info;
  }
  function prestigeAutoRecoverCachedRoll(){
    const at=Number(prestigeAuto.lastRollAt||0);
    const rows=Array.isArray(prestigeAuto.rollCandidates)?prestigeAuto.rollCandidates:[];
    // Only the last confirmed, unconsumed list of this account can be restored.
    // The server still validates that the chosen ID is part of the current list.
    if(!rows.length||!at||at<=Number(prestigeAuto.lastAttackAt||0)||at<=Number(prestigeAuto.lastSeenResultAt||0)||prestigeAuto.pendingOperation?.kind==='fight')return false;
    if(prestigeAuto.rollStatusInfo?.empty||prestigeAuto.rollStatusInfo?.active===false)return false;
    if(!rows.some(x=>Number.isSafeInteger(Number(x.id))&&Number(x.id)>0&&Number(x.level)>0))return false;
    prestigeAuto.lastRollAt=Date.now();prestigeAuto.rollListSource='ostatnia zapisana lista • serwer potwierdził aktywne losowanie';
    prestigeAuto.rollBlockedUntil=0;
    prestigeAutoSave();return true;
  }
  function prestigeAutoStatusCheck(data){""")
one("    const pts=prestigeAutoPoints(data);\n    prestigeAuto.lastStatus", """    const pts=prestigeAutoPoints(data);
    prestigeAutoApplyStatusRoll(data);
    prestigeAuto.lastStatus""")
one("""    const roll=await apiActive(`/api/duels/${cid}/roll-opponents`,{
      method:'POST',body:{usePremium:false}
    });""","""    let roll;
    try{
      roll=await apiActive(`/api/duels/${cid}/roll-opponents`,{
        method:'POST',body:{usePremium:false}
      });
    }catch(e){
      if(!prestigeAutoIsExistingRollError(e))throw e;
      // This exact HTTP 400 is an explicit rejection, not an ambiguous write.
      prestigeAuto.pendingOperation=null;prestigeAuto.rollVerifyBefore=null;
      prestigeAuto.rollBlockedUntil=Date.now()+300000;
      prestigeAuto.status='Serwer ma już listę — odzyskuję przeciwników';
      prestigeAuto.phase='GET istniejącej listy';
      prestigeAutoSave();
      const status=await apiActive(`/api/duels/${cid}/status`);
      prestigeAutoStatusCheck(status);
      if(!prestigeAutoCandidates().length)prestigeAutoRecoverCachedRoll();
      if(!prestigeAutoCandidates().length){
        prestigeAuto.rollBlockedUntil=Date.now()+300000;
        prestigeAuto.retryAt=Date.now()+30000;
        prestigeAuto.status='Serwer ma już listę, ale jej nie zwrócił • otwórz Prestiż w grze lub poczekaj';
      }else prestigeAuto.status='Odzyskano istniejącą listę przeciwników';
      prestigeAutoSave();return;
    }""")
# Do not force a new roll when the known active list couldn't be recovered yet.
one("""        if(!prestigeAutoCandidates().length){
          if(points.remaining===1""","""        if(!prestigeAutoCandidates().length){
          if(Number(prestigeAuto.rollBlockedUntil||0)>Date.now()){
            prestigeAuto.retryAt=Math.min(Number(prestigeAuto.rollBlockedUntil),Date.now()+30000);
            prestigeAuto.status='Czekam na listę już wylosowanych przeciwników • otwórz Prestiż w grze';
            return;
          }
          if(points.remaining===1""")
one("""          if(prestigeAuto.rollVerifyBefore!=null){
            prestigeAuto.status='Czekam na potwierdzenie punktów po losowaniu';return;
          }""","""          if(prestigeAuto.rollVerifyBefore!=null){
            prestigeAuto.status='Czekam na potwierdzenie punktów po losowaniu';return;
          }
          if(!prestigeAutoCandidates().length&&Number(prestigeAuto.rollBlockedUntil||0)>Date.now())return;""")
# The old 3-min cache cutoff remains for unconfirmed lists; a server status or exact
# already-rolled rejection can refresh the last confirmed unconsumed list.
one("      lastRollObservation:prestigeAuto.lastRollObservation};","""      lastRollObservation:prestigeAuto.lastRollObservation,rollStatusInfo:prestigeAuto.rollStatusInfo,
      rollListSource:prestigeAuto.rollListSource,rollBlockedUntil:prestigeAuto.rollBlockedUntil,lastRollAt:prestigeAuto.lastRollAt,
      cachedCandidates:prestigeAuto.rollCandidates};""")
one("      <div class=\"section\"><b>Aktualne cele: ${candidates.length}</b><div class=\"sub\">Wybór:","""      <div class="section"><b>Aktualne cele: ${candidates.length}</b>${prestigeAuto.rollListSource&&candidates.length?'<div class="sub">Lista: '+esc(prestigeAuto.rollListSource)+'</div>':''}<div class="sub">Wybór:""")
# Don't overwrite a diagnostic message when exporting; keep the exact cause for migration.
one("    prestigeAuto.status='ZAPISANO: '+name;prestigeAutoSave();render();","    prestigeAutoSave();render();")
p.write_text(s,'utf8')
g=root/'app/build.gradle.kts'
z=g.read_text('utf8')
assert z.count('versionCode = 10083')==1 and z.count('versionName = "1.0.83"')==1
g.write_text(z.replace('versionCode = 10083','versionCode = 10084').replace('versionName = "1.0.83"','versionName = "1.0.84"'),'utf8')
print('PASS: patch 1.0.84')
