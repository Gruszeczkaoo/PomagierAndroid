"""1.0.82: phase-aware prestige recovery and read-only league recommendations."""
from pathlib import Path
import sys
root=Path(sys.argv[1])
p=root/'app/src/main/assets/pomagier.user.js'
s=p.read_text('utf8')
def one(a,b):
 global s
 if s.count(a)!=1: raise RuntimeError(f'anchor expected once ({s.count(a)}): {a[:100]}')
 s=s.replace(a,b,1)
def region(a,b,new):
 global s
 i=s.index(a);j=s.index(b,i+len(a))
 s=s[:i]+new+'\n'+s[j:]
one('// @version      8.8.88','// @version      8.8.89')
one("const VERSION = '8.8.88';","const VERSION = '8.8.89';")
one("const ANDROID_VERSION = '1.0.81';","const ANDROID_VERSION = '1.0.82';")
one("  prestigeAuto.runtimeBusy=false;\n  prestigeAuto.lastResultId", """  prestigeAuto.runtimeBusy=false;
  prestigeAuto.retryAt=Number(prestigeAuto.retryAt||0);
  prestigeAuto.readFailures=Math.max(0,Number(prestigeAuto.readFailures||0));
  prestigeAuto.phase=String(prestigeAuto.phase||'');
  prestigeAuto.pendingOperation=prestigeAuto.pendingOperation&&typeof prestigeAuto.pendingOperation==='object'?prestigeAuto.pendingOperation:null;
  if(prestigeAuto.pendingOperation||prestigeAuto.actions.some(a=>a.origin==='auto'&&a.status==='wyslano')){
    prestigeAuto.enabled=false;
    prestigeAuto.status='STOP — niepotwierdzona operacja. Sprawdź historię gry przed wznowieniem.';
  }
  prestigeAuto.lastResultId""")
one("      prestigeAuto.actions=[];\n      prestigeAuto.lastAttackAt=0;", """      prestigeAuto.actions=[];
      prestigeAuto.pendingOperation=null;prestigeAuto.rollVerifyBefore=null;prestigeAuto.retryAt=0;prestigeAuto.readFailures=0;prestigeAuto.phase='';
      prestigeAuto.lastAttackAt=0;""")
one("      state?.manual?.semi?.inCycle||raidAuto?.runtimeBusy||alcoholAuto?.runtimeBusy||", """      state?.manual?.semi?.inCycle||raidAuto?.runtimeBusy||alcoholAuto?.runtimeBusy||
      (typeof opsAuto!=='undefined'&&opsAuto.runtimeBusy)||
      (typeof collectionTargetAuto!=='undefined'&&collectionTargetAuto.runtimeBusy)||
      (typeof hustleWatch!=='undefined'&&hustleWatch.runtimeBusy)||""")
region('  async function prestigeAutoMaybeRoll(cid,before){','  function prestigeAutoStop(status){', """  async function prestigeAutoMaybeRoll(cid,before){
    if(!prestigeAuto.allowAutoRoll||!prestigeAuto.enabled)return;
    prestigeAuto.rollMethod='POST';
    prestigeAuto.lastAutoRollAt=Date.now();
    prestigeAuto.rollsToday.push(prestigeAuto.lastAutoRollAt);
    prestigeAuto.phase='POST losowania';
    prestigeAuto.pendingOperation={kind:'roll',at:Date.now()};
    prestigeAutoSave();
    const roll=await apiActive(`/api/duels/${cid}/roll-opponents`,{
      method:'POST',body:{usePremium:false}
    });
    if(!roll || roll.success===false || !Array.isArray(roll.opponents)){
      prestigeAutoStop('STOP: serwer nie potwierdził losowania');return;
    }
    prestigeAutoObserve('duel_roll',roll,{method:'POST',autoplay:true});
    prestigeAuto.pendingOperation=null;
    prestigeAuto.rollVerifyBefore=before.remaining;
    prestigeAutoSave();
    prestigeAuto.phase='GET punktów po losowaniu';
    const status=await apiActive(`/api/duels/${cid}/status`);
    prestigeAutoVerifyRoll(prestigeAutoStatusCheck(status));
  }
  function prestigeAutoVerifyRoll(after){
    if(prestigeAuto.rollVerifyBefore==null)return true;
    if(after.remaining==null){prestigeAuto.status='Czekam na potwierdzenie punktów po losowaniu';return false;}
    const before=Number(prestigeAuto.rollVerifyBefore);
    prestigeAuto.rollVerifyBefore=null;
    if(after.remaining<before){prestigeAutoStop('STOP: losowanie zużyło punkty lub stan zmienił się w grze');return false;}
    prestigeAutoSave();
    return true;
  }
  function prestigeAutoDue(now=Date.now()){
    return Number(prestigeAuto.retryAt||0)>0?now>=Number(prestigeAuto.retryAt):
      now-Number(prestigeAuto.lastCheckAt||0)>=prestigeAuto.checkMinutes*60000;
  }
  function prestigeAutoHandleError(e){
    const msg=String(e?.message||e).slice(0,150);
    const phase=String(prestigeAuto.phase||'nieznany etap');
    const transient=/timeout|timed out|failed to fetch|network|abort|HTTP (?:408|429|5\\d\\d)/i.test(msg)||[408,429,500,502,503,504].includes(Number(e?.status));
    if(!prestigeAuto.pendingOperation&&phase.startsWith('GET')&&transient){
      prestigeAuto.readFailures=Math.min(8,Number(prestigeAuto.readFailures||0)+1);
      const seconds=Math.min(300,30*2**(prestigeAuto.readFailures-1));
      prestigeAuto.retryAt=Date.now()+seconds*1000;
      prestigeAuto.status='Ponowię odczyt za '+seconds+' s • '+phase+' • '+msg;
    }else{
      prestigeAuto.enabled=false;
      prestigeAuto.retryAt=0;
      prestigeAuto.status='STOP — '+(prestigeAuto.pendingOperation?'niepotwierdzony zapis: ':'błąd: ')+phase+' • '+msg;
    }
    prestigeAutoSave();
  }
""")
one("    prestigeAuto.enabled=false;prestigeAuto.status=String(status||'AUTO WYLACZONE');prestigeAutoSave();render();","""    prestigeAuto.enabled=false;prestigeAuto.retryAt=0;prestigeAuto.status=String(status||'AUTO WYLACZONE');prestigeAutoSave();
    if(typeof androidSyncBackgroundMode==='function')androidSyncBackgroundMode();
    render();""")
one("  function prestigeAutoStart(){\n    prestigeAutoGuard();", """  function prestigeAutoStart(){
    prestigeAutoGuard();
    if(prestigeAuto.runtimeBusy)return;""")
one("    prestigeAuto.enabled=true;\n    prestigeAuto.allowAutoRoll=true;", """    if(prestigeAuto.pendingOperation||prestigeAuto.actions.some(a=>a.origin==='auto'&&a.status==='wyslano')){
      if(!confirm('Poprzedni zapis nie został potwierdzony. Sprawdź w grze historię walk i liczbę punktów. Czy potwierdzasz sprawdzenie i rozpoczęcie NOWEJ serii?'))return;
      for(const row of prestigeAuto.actions)if(row.status==='wyslano')row.status='niepotwierdzony';
      prestigeAuto.pendingOperation=null;prestigeAuto.rollVerifyBefore=null;
    }
    prestigeAuto.enabled=true;
    prestigeAuto.retryAt=0;prestigeAuto.readFailures=0;prestigeAuto.phase='oczekiwanie';
    prestigeAuto.allowAutoRoll=true;""")
one("    prestigeAuto.lastCheckAt=0;prestigeAutoSave();render();\n  }\n\n  async function prestigeAutoCycle", """    prestigeAuto.lastCheckAt=0;prestigeAutoSave();
    if(typeof androidSyncBackgroundMode==='function')androidSyncBackgroundMode();
    render();
  }

  async function prestigeAutoCycle""")
one("    if(!prestigeAuto.enabled || prestigeAuto.runtimeBusy || prestigeAutoBusyElsewhere())return;", """    if(!prestigeAuto.enabled||prestigeAuto.runtimeBusy||prestigeAuto.pendingOperation)return;
    if(prestigeAutoBusyElsewhere()){
      if(manual){prestigeAuto.retryAt=0;prestigeAuto.lastCheckAt=0;prestigeAuto.status='Czekam na zakończenie innego automatu';prestigeAutoSave();render();}
      return;
    }""")
one("    if(!manual && now-prestigeAuto.lastCheckAt<prestigeAuto.checkMinutes*60000)return;\n    prestigeAuto.lastCheckAt=now;", """    if(!manual&&!prestigeAutoDue(now))return;
    prestigeAuto.retryAt=0;
    prestigeAuto.lastCheckAt=now;""")
one("        const status=await apiActive(`/api/duels/${cid}/status`);\n        const points=prestigeAutoStatusCheck(status);", """        prestigeAuto.phase='GET punktów';
        const status=await apiActive(`/api/duels/${cid}/status`);
        const points=prestigeAutoStatusCheck(status);
        if(!prestigeAutoVerifyRoll(points))return;""")
one("          if(prestigeAuto.lastStatus?.ready===false){","          if(prestigeAuto.rollVerifyBefore!=null||prestigeAuto.lastStatus?.ready===false){")
one("        prestigeAuto.status='ATAKUJE ID '+choice.id+' • +'+choice.expectedGain+' prestizu (prognoza)';", """        prestigeAuto.status='ATAKUJE ID '+choice.id+' • +'+choice.expectedGain+' prestizu (prognoza)';
        prestigeAuto.phase='POST ataku';
        prestigeAuto.pendingOperation={kind:'fight',at:Date.now(),targetId:choice.id};""")
one("        const pending=meta.autoplay?prestigeAuto.actions.findLast(a=>a.origin==='auto'&&a.status==='wyslano'&&a.targetId===targetId):null;", """        const autoPending=meta.autoplay||(prestigeAuto.pendingOperation?.kind==='fight'&&Number(prestigeAuto.pendingOperation.targetId)===targetId);
        const pending=autoPending?prestigeAuto.actions.findLast(a=>a.origin==='auto'&&a.status==='wyslano'&&a.targetId===targetId):null;""")
one("        prestigeAutoObserve('duel_fight',result,{method:'POST',requestBody:body,autoplay:true});\n        completed++;", """        prestigeAutoObserve('duel_fight',result,{method:'POST',requestBody:body,autoplay:true});
        prestigeAuto.pendingOperation=null;prestigeAuto.readFailures=0;prestigeAutoSave();
        completed++;""")
one("""      // Timeout po POST może oznaczać, że atak DOSZEDŁ. Nigdy nie ponawiaj na ślepo.
      prestigeAuto.enabled=false;
      prestigeAuto.status='STOP — BLAD/STATUS NIEPEWNY: '+String(e?.message||e).slice(0,120);""","""      prestigeAutoHandleError(e);""")
one("      prestigeAuto.runtimeBusy=false;prestigeAutoSave();try{render();}catch(_){}", """      if(!prestigeAuto.retryAt&&!prestigeAuto.pendingOperation)prestigeAuto.readFailures=0;
      prestigeAuto.runtimeBusy=false;prestigeAutoSave();
      if(typeof androidSyncBackgroundMode==='function')androidSyncBackgroundMode();
      try{render();}catch(_){}""")
region('  async function prestigeAutoRefreshTargets(){','  function prestigeAutoHTML(){',"""  async function prestigeAutoRefreshTargets(){
    if(prestigeAuto.enabled){await prestigeAutoCycle({manual:true});return;}
    if(prestigeAuto.runtimeBusy||prestigeAutoBusyElsewhere())return;
    if(!__mgSessionTemplate)tryHydrateSessionFromGameAuth();
    if(!__mgSessionTemplate){prestigeAuto.status='CZEKAM NA SESJE GRY';prestigeAutoSave();render();return;}
    prestigeAuto.runtimeBusy=true;
    try{
      const cid=pvpLabOwnId();
      const status=await apiActive(`/api/duels/${cid}/status`);
      pvpLabIngestDuelStatus(status);prestigeAutoStatusCheck(status);
      if(!prestigeAuto.pendingOperation&&!prestigeAuto.actions.some(a=>a.status==='wyslano'))prestigeAuto.status='Stan punktów odświeżony — AUTO wyłączone';
    }catch(e){if(!prestigeAuto.pendingOperation)prestigeAuto.status='BLAD ODCZYTU: '+String(e?.message||e).slice(0,110);}
    finally{prestigeAuto.runtimeBusy=false;prestigeAutoSave();render();}
  }""")
one("      • dziś: ${today} walk • kontrola co ${prestigeAuto.checkMinutes} minut</div>", """      • dziś: ${today} walk • kontrola co ${prestigeAuto.checkMinutes} minut</div>
      <div class="sub">Etap: ${esc(prestigeAuto.phase||'—')}${prestigeAuto.retryAt>0?' • następna próba '+new Date(prestigeAuto.retryAt).toLocaleTimeString('pl-PL'):''}</div>""")
one("      candidates:prestigeAutoCandidates(),actions:prestigeAuto.actions,status:prestigeAuto.status};","""      candidates:prestigeAutoCandidates(),actions:prestigeAuto.actions,status:prestigeAuto.status,
      phase:prestigeAuto.phase,retryAt:prestigeAuto.retryAt,readFailures:prestigeAuto.readFailures,pendingOperation:prestigeAuto.pendingOperation};""")
# Schedule a due prestige cycle before workshop tasks; never collide with active writers.
a=s.index("    if(prestigeAuto.enabled && !prestigeAuto.runtimeBusy && !prestigeAutoBusyElsewhere() &&\n       Date.now()-prestigeAuto.lastCheckAt>=prestigeAuto.checkMinutes*60000){")
b=s.index("    // Blackjack/Ruletka removed",a)
s=s[:a]+s[b:]
one("    // PvP Lab wyłączony; tylko pasywna historia rozstrzygniętych pojedynków.", """    if(prestigeAuto.enabled && !prestigeAuto.runtimeBusy && !prestigeAutoBusyElsewhere() && prestigeAutoDue()){
      prestigeAutoCycle({manual:false});return;
    }
    // PvP Lab wyłączony; tylko pasywna historia rozstrzygniętych pojedynków.""")
# Historical league results only; don't imply opponents are currently available.
region('  function leagueLabV2OpponentSummary(){','  function leagueLabSave(){',"""  function leagueLabRankOpponents(fights=leagueLab.individualFights||[]){
    const byId=new Map(),seen=new Set();
    const ordered=fights.slice().sort((a,b)=>Number(b.resolvedAt||b.at||0)-Number(a.resolvedAt||a.at||0));
    for(const x of ordered){
      if(typeof x.won!=='boolean'||!Number(x.opponentId)||!['attack','defense'].includes(x.direction))continue;
      if(x.state==='pending'||x.state==='cancelled')continue;
      if(x.battleId&&seen.has(x.battleId))continue;
      if(x.battleId)seen.add(x.battleId);
      const id=Number(x.opponentId);
      const row=byId.get(id)||{id,name:x.opponent||'ID '+id,attackWins:0,attackLosses:0,defenseWins:0,defenseLosses:0,recent:[],xp:0};
      if(x.opponent&&row.name==='ID '+id)row.name=x.opponent;
      if(x.direction==='attack'){
        if(x.won)row.attackWins++;else row.attackLosses++;
        if(row.recent.length<5)row.recent.push(x.won);
      }else if(x.won)row.defenseWins++;else row.defenseLosses++;
      if(x.leagueXpChange!=null&&Number.isFinite(Number(x.leagueXpChange)))row.xp+=Number(x.leagueXpChange);
      byId.set(id,row);
    }
    return [...byId.values()].map(row=>{
      const n=row.attackWins+row.attackLosses, recentWins=row.recent.filter(Boolean).length;
      const weighted=(row.attackWins+recentWins+1)/(n+row.recent.length+2);
      const label=n<3?'Za mało ataków':weighted>=0.76&&row.recent[0]?'Polecany':weighted>=0.55?'Ostrożnie':'Unikaj';
      return {...row,n,weighted,label,rate:n?Math.round(100*row.attackWins/n):null};
    }).sort((a,b)=>Number(b.n>=3)-Number(a.n>=3)||b.weighted-a.weighted||b.n-a.n||a.name.localeCompare(b.name));
  }
  function leagueLabV2OpponentSummary(){
    return leagueLabRankOpponents().map(x=>`<tr><td class="left">${esc(x.name)}</td><td>${x.attackWins}/${x.attackLosses}</td><td>${x.defenseWins}/${x.defenseLosses}</td><td>${x.rate==null?'—':x.rate+'%'}</td><td>${x.recent.map(v=>v?'W':'P').join(' ')||'—'}</td><td>${x.xp>0?'+':''}${x.xp}</td><td>${esc(x.label)}</td></tr>`).join('');
  }""")
one('      <details class="section"><summary>📊 Szczegóły walk i bilans z rywalami</summary>${leagueLabIndividualHTML()}</details>', '      <div class="section">${leagueLabIndividualHTML()}</div>')
one('      return `<tr><td>${stamp}</td><td class="left">${esc(x.opponent||\'ID \'+x.opponentId)}</td><td>${result}</td><td>${xp}</td></tr>`;','      return `<tr><td>${stamp}</td><td class="left">${esc(x.opponent||\'ID \'+x.opponentId)}</td><td>${x.direction===\'attack\'?\'Atak\':\'Obrona\'}</td><td>${result}</td><td>${xp}</td></tr>`;')
one('      <table><thead><tr><th>Data</th><th>Rywal</th><th>Wynik</th><th>XP</th></tr></thead><tbody>${rows||\'<tr><td colspan="4">Brak historii ligi. Otwórz Ligę Meneli albo wykonaj synchronizację.</td></tr>\'}</tbody></table>','      <details><summary>Historia ostatnich pojedynków</summary><table><thead><tr><th>Data</th><th>Rywal</th><th>Typ</th><th>Wynik</th><th>XP</th></tr></thead><tbody>${rows||\'<tr><td colspan="5">Brak historii ligi. Otwórz Ligę Meneli albo wykonaj synchronizację.</td></tr>\'}</tbody></table></details>')
one('      <div class="sub">Zapisane zwycięstwa nie gwarantują kolejnej wygranej. Liga ma osobną historię i nie zasila automatycznie ataków o prestiż.</div>','      <div class="sub">Ranking historyczny, nie lista obecnych rywali. W/P = wygrane/przegrane. Ostatnie 5 ataków (od najnowszego) ma podwójną wagę; mniej niż 3 ataki to za mało danych. Wynik nie gwarantuje wygranej. Historia Ligi pozostaje niezależna od prestiżu.</div>')
one('      <table><thead><tr><th>Rywal</th><th>Wygrane</th><th>Przegrane</th></tr></thead><tbody>${summary||\'<tr><td colspan="3">Za mało danych.</td></tr>\'}</tbody></table></div>`;','      <table><thead><tr><th>Rywal</th><th>Atak W/P</th><th>Obrona W/P</th><th>% ataków</th><th>Ostatnie 5</th><th>XP</th><th>Ocena</th></tr></thead><tbody>${summary||\'<tr><td colspan="7">Za mało danych.</td></tr>\'}</tbody></table></div>`;')
p.write_text(s,'utf8')
g=root/'app/build.gradle.kts'
z=g.read_text('utf8')
assert z.count('versionCode = 10081')==1 and z.count('versionName = "1.0.81"')==1
g.write_text(z.replace('versionCode = 10081','versionCode = 10082').replace('versionName = "1.0.81"','versionName = "1.0.82"'),'utf8')
print('PASS: patch 1.0.82')
