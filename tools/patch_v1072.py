"""Pomagier by Don 1.0.72 / userscript 8.8.79.
Refactor: disable Menel Mode, every-60s start-only hustling, simpler 3 PvP tabs,
opt-in Narzedzia T3 collection auto using real game APIs and validation.
Apply after v1.0.71; no live game requests during patching.
"""
from pathlib import Path
import sys
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path('.')
p=root/'app/src/main/assets/pomagier.user.js'
s=p.read_text(encoding='utf8')

def one(a,b,desc):
 global s
 n=s.count(a)
 if n!=1: raise RuntimeError(f'{desc}: expected 1 anchor, found {n}')
 s=s.replace(a,b,1)

def region(begin,end,new,desc):
 global s
 i=s.find(begin); assert i>=0,desc+' begin'
 j=s.find(end,i+len(begin)); assert j>=0,desc+' end'
 s=s[:i]+new+'\n'+s[j:]

one('// @version      8.8.78','// @version      8.8.79','script metadata')
one("const VERSION = '8.8.78';", "const VERSION = '8.8.79';",'script VERSION')
one("const ANDROID_VERSION = '1.0.71';", "const ANDROID_VERSION = '1.0.72';",'Android VERSION')
# Hard-disable existing persisted Menel settings and Brain modules, including travel/district sweep.
one('  const autoCfg = Object.assign({}, AUTO_DEFAULTS, __savedAutoCfg);', '''  const autoCfg = Object.assign({}, AUTO_DEFAULTS, __savedAutoCfg);
  // Menel Mode został usunięty z automatyzacji na życzenie użytkownika.
  autoCfg.localAiMenelMode=false;
  autoCfg.localAiMenelCompleteNow=false;
  autoCfg.localAiTravel=false;
  autoCfg.localAiDistrictSweep=false;
  autoCfg.localAiExploreDistricts=false;
  autoCfg.localAiFreeTravelSpeedup=false;
  // Zostaje samodzielny nadzór Kombinowania (bez kończenia sesji).
  autoCfg.localAiHustling=true;
  autoCfg.localAiCollections=false; // only dedicated Narzedzia T3 auto''','turn off legacy Menel')
one("    if(!autoCfg.localAiMenelMode && ['menel_start','menel_complete_now','travel'].includes(type)){",'''    // Menel Mode, przejazdy i sterowanie sesją Hustling przez Brain — wyłączone.
    if(type.startsWith('menel_') || type==='travel' || type.startsWith('travel_') ||
       type==='hustle_start' || type==='hustle_stop')return gate('WYLACZONO — Kombinowanie obsluguje minutowy watchdog');
    if(!autoCfg.localAiMenelMode && ['menel_start','menel_complete_now','travel'].includes(type)){''','hard gate')
# Disable Brain's stale alternative menelAction path as well.
one("    if(m==='start') return localAiExecuteWorldAction({type:'menel_start',label:'MenelMode START'});", "    if(m==='start') return false; // MenelMode removed",'legacy menel path')

# Add implementation after collectionShopClaim, before collectionShopHTML.
module=Path(__file__).with_name('simplify_module_v1072.js').read_text(encoding='utf8')
one('  function collectionShopHTML(){',module+'\n  function collectionShopHTML(){','insert module')
one("      '<div class=\"section\"><b>Rodzaj kolekcji</b>","      collectionTargetHTML()+\n      '<div class=\"section\"><b>Rodzaj kolekcji</b>",'collection UI')

# Simple opponent tab: without deep diagnoses, all data and exports stay intact.
region('  function opponentLabHTML(){','  async function opponentLabExport(){', '''  function opponentLabHTML(){
    const all=opponentLabAggregate();
    const term=String(opponentLab.filter||'').trim().toLowerCase();
    const rows=all.filter(x=>!term || String(x.nickname||'').toLowerCase().includes(term) || String(x.id||'').includes(term));
    const items=rows.slice(0,40).map(x=>`<tr><td class="left">${esc(x.nickname||'ID '+x.id)}</td><td>${x.wins} / ${x.losses}</td><td>${x.n}</td><td>${x.confirmed?'Tak':'Nie'}</td></tr>`).join('');
    return `<div class="helper-hero"><div class="helper-name">🔎 Przeciwnicy — prosta historia</div>
      <div class="sub">Wygrane i przegrane z faktycznych walk. Statystyki rywali tylko jeśli potwierdzi je gra.</div>
      <div class="helper-actions"><button data-act="opp-sync">↻ Aktualizuj</button>
      <button data-act="opp-filter">🔍 Szukaj gracza</button><button data-act="opp-export">Eksport JSON</button></div></div>
      <div class="section"><b>${rows.length} rozpoznanych przeciwników</b>
      <div class="sub">Synchronizacja zapisuje historię; niczego nie kupuje ani nie atakuje.</div></div>
      <div class="section table-wrap"><table><thead><tr><th>Gracz</th><th>W / P</th><th>Walk</th><th>Potwierdzony build</th></tr></thead>
      <tbody>${items||'<tr><td colspan="4">Brak walk — otwórz PvP i kliknij Aktualizuj.</td></tr>'}</tbody></table></div>`;
  }
''','simple opponent tab')
region('  function prestigeAutoHTML(){','  async function prestigeAutoExport(){', '''  function prestigeAutoHTML(){
    const candidates=prestigeAutoCandidates();
    const pick=prestigeAutoChoose(candidates);
    const today=prestigeAutoDayCount();
    const rows=candidates.slice(0,8).map(x=>`<tr><td class="left">${esc(x.nickname||'ID '+x.id)}</td>
      <td>${Number(x.level)||'—'}</td><td>${x.history.wins} / ${x.history.losses}</td>
      <td>${Number(x.expectedGain)>0?'+'+x.expectedGain:'0'}</td></tr>`).join('');
    return `<div class="helper-hero"><div class="helper-name">🎯 Prestiż AUTO</div>
      <div class="sub">Wybiera sprawdzonego rywala (min. 4 wygrane bez porażki), a jeśli go nie ma — najniższy LVL z dodatnim prestiżem.</div></div>
      <div class="section"><b>${prestigeAuto.enabled?'🟢 Automat działa':'⚫ Automat wyłączony'}</b>
      <div class="simple-notice info">${esc(prestigeAuto.status||'—')}</div>
      <div class="sub">Punkty: ${prestigeAuto.lastStatus?.remaining==null?'brak odczytu':prestigeAuto.lastStatus.remaining} /12
      • dziś: ${today} walk • kontrola co ${prestigeAuto.checkMinutes} minut</div>
      <div class="helper-actions">
      ${prestigeAuto.enabled?'<button data-act="prestige-auto-stop">■ STOP</button>':'<button class="btn-main" data-act="prestige-auto-start">▶ Włącz AUTO</button>'}
      <button data-act="prestige-auto-roll-toggle">${prestigeAuto.allowAutoRoll?'🎲 Losowanie AUTO: ON':'🎲 Zezwól na losowanie'}</button>
      <button data-act="prestige-auto-check">↻ Sprawdź teraz</button><button data-act="prestige-auto-export">Eksport JSON</button></div>
      <div class="sub">${prestigeAuto.calibration?'✓ Format walki rozpoznany':'⚠ Potrzebny 1 ręczny pojedynek'}
      • ${prestigeAuto.rollCalibration?'✓ Format losowania rozpoznany':'⚠ Potrzebne 1 ręczne losowanie'}
      • po przegranej lub niepewnym POST automat się zatrzymuje</div></div>
      <div class="section"><b>Aktualne cele: ${candidates.length}</b><div class="sub">Wybór: ${pick.choice?esc(pick.choice.nickname||'ID '+pick.choice.id)+' ('+(pick.rule==='history'?'historia':'najniższy LVL')+')':'brak dostępnego celu'}</div>
      <div class="table-wrap"><table><thead><tr><th>Przeciwnik</th><th>LVL</th><th>Wygrane / porażki</th><th>Prestiż</th></tr></thead><tbody>${rows||'<tr><td colspan="4">Pusta lista. Włącz losowanie AUTO i sprawdź punkty.</td></tr>'}</tbody></table></div></div>`;
  }
''','simple prestige tab')
region('  function leagueLabHTML(){','  // ============================================================\n  // PRESTIZ AUTO', '''  function leagueLabHTML(){
    const f=Array.isArray(leagueLab.individualFights)?leagueLab.individualFights:[];
    const fights=f.filter(x=>x.won===true||x.won===false);
    const wins=fights.filter(x=>x.won===true).length;
    const losses=fights.length-wins;
    const last=(leagueLab.matches||[]).slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).slice(0,12)
      .map(x=>`<tr><td>${esc(x.date||'—')}</td><td class="left">${esc(x.home||'—')} – ${esc(x.away||'—')}</td><td>${esc(x.status==='open'?'W toku':x.winner||'—')}</td></tr>`).join('');
    return `<div class="helper-hero"><div class="helper-name">🏆 Liga Meneli</div>
      <div class="sub">Osobna historia Ligi — nie łączymy jej z Prestiż AUTO. Tylko odczyt, bez automatycznych ataków.</div></div>
      <div class="section"><b>${(leagueLab.matches||[]).length} meczów gangów • ${fights.length} rozstrzygniętych pojedynków</b>
      <div class="sub">Indywidualne walki: ${wins} wygranych / ${losses} przegranych</div>
      <div class="simple-notice info">${esc(leagueLab.status||'Czekam na dane')}</div>
      <div class="helper-actions"><button class="btn-main" data-act="league-sync">↻ Aktualizuj Ligę</button>
      <button data-act="league-export">Eksport JSON</button></div>
      <div class="sub">Otwórz Ligę w grze, następnie kliknij Aktualizuj. Pomagier zapamiętuje poznane odczyty API.</div></div>
      <div class="section table-wrap"><b>Ostatnie mecze</b><table><thead><tr><th>Data</th><th>Gangi</th><th>Wynik</th></tr></thead><tbody>${last||'<tr><td colspan="3">Brak historii.</td></tr>'}</tbody></table></div>
      <details class="section"><summary>📊 Szczegóły walk i bilans z rywalami</summary>${leagueLabIndividualHTML()}</details>`;
  }
''','simple league tab')
# Update background mode for independent watchers even when main economy auto is off.
one("|| !!securityLab.active);", "|| !!securityLab.active || !!autoCfg.localAiHustling || !!prestigeAuto.enabled || !!collectionTargetAuto.enabled);",'Android service')
# Prevent old UI from enabling Menel Mode, and display only Hustling status on simple home.
one('''            <button data-act="menel-master-toggle"><b>${autoCfg.localAiMenelMode?'🟢 MenelMode + dzielnice: ON':'⚫ MenelMode + dzielnice: OFF'}</b></button>''','''            <button data-act="hustle-check"><b>💼 Kombinowanie • sprawdź teraz</b></button>''','remove Menel AI button')
one('''          <button class="${autoCfg.localAiMenelMode?'btn-main':'btn-stop'}" data-act="menel-master-toggle">🧭 MenelMode / dzielnice: ${autoCfg.localAiMenelMode?'ON':'OFF'}</button>''','''          <button class="btn-main" data-act="hustle-check">💼 Kombinowanie • sprawdź</button>''','replace Menel simple button')
one('''        <div class="sub" style="margin-top:8px">MenelMode/dzielnice ${autoCfg.localAiMenelMode?'włączone — Pomagier może czyścić dzielnice':'wyłączone — reszta Pomagiera nadal działa'}</div>''','''        <div class="sub" style="margin-top:8px">Menel Mode: wyłączony • Kombinowanie: ${esc(hustleWatch.status)} • kontrola co 60 sekund, bez zatrzymywania aktywnej sesji.</div>''','simple home text')
one('''          <label><span><input data-auto="localAiMenelMode" type="checkbox" ${autoCfg.localAiMenelMode?'checked':''}> MenelMode + dzielnice — główny przełącznik</span><small>OFF: nie startuje nowego MenelMode ani nowych przejazdów/sweepu. Pozostałe moduły Pomagiera dalej działają.</small></label>''','''          <div class="sub">Menel Mode i dzielnice: usunięte z automatu.</div>''','remove Menel option')
# Prevent Menel click toggles from enabling it (two UI handlers retained for compatibility).
assert s.count('      autoCfg.localAiMenelMode=!autoCfg.localAiMenelMode;')==2
s=s.replace('      autoCfg.localAiMenelMode=!autoCfg.localAiMenelMode;',
            '      autoCfg.localAiMenelMode=false; // Menel Mode permanently off in this release')
# Independent watchdog takes precedence over old Brain decisions and throttles to 1 tick / minute.
one('''    if(pvpLab.syncing) return;
    if(prestigeAuto.enabled''','''    if(pvpLab.syncing) return;
    if(__mgSessionTemplate && autoCfg.localAiHustling && !hustleWatch.runtimeBusy &&
       Date.now()>=hustleWatch.nextAt){
      hustleWatchTick();return;
    }
    if(__mgSessionTemplate && collectionTargetAuto.enabled && !collectionTargetAuto.runtimeBusy &&
       Date.now()>=collectionTargetAuto.nextAt){
      collectionTargetTick();return;
    }
    if(prestigeAuto.enabled''','scheduler watchdog')
# Action handler for opt-in collection and watchdog manual check.
one("    if(act==='collections-refresh'){",'''    if(act==='hustle-check'){
      hustleWatch.nextAt=0;hustleWatchTick(true);render();return;
    }
    if(act==='collection-t3-toggle'){
      collectionTargetGuard();
      if(collectionTargetAuto.enabled){collectionTargetStop('Zatrzymano przez użytkownika');}
      else if(confirm('Włączyć automatyczne WYTwarzanie, odbieranie i oddawanie wyłącznie do Narzędzia T3? Bez zakupów. Wymaga dostępnych surowców i receptur.')){
        collectionTargetAuto.enabled=true;collectionTargetAuto.status='Włączony — sprawdzę kolekcję';
        collectionTargetAuto.nextAt=0;collectionTargetSave();androidSyncBackgroundMode();
        collectionTargetTick(true);
      }
      render();return;
    }
    if(act==='collection-t3-check'){
      collectionTargetAuto.nextAt=0;collectionTargetTick(true);render();return;
    }
    if(act==='collections-refresh'){''','action handlers')
# Always persist disabled Menel options, even from stale settings forms.
one("      if(k==='localAiMenelMode'){",'''      if(k==='localAiMenelMode' || k==='localAiCollections' || k==='localAiTravel' || k==='localAiDistrictSweep' ||
         k==='localAiExploreDistricts' || k==='localAiFreeTravelSpeedup'){
        autoCfg[k]=false; // do not re-enable Menel from historical settings
      }
      if(k==='localAiMenelMode'){''','old setting change guard')
# Pausing independent profit crafting avoids selling collection items and fighting for workshop slots.
one('''  async function autonomousProfitCycle(force=false){
    if(!autoCfg.enabled && !force) return;''','''  async function autonomousProfitCycle(force=false){
    if(collectionTargetAuto.enabled)return; // kolekcja ma wyłączność na warsztat
    if(!autoCfg.enabled && !force) return;''','collection workshop exclusivity')
# Re-add specific collection identifier in user-facing intro to avoid broad automation confusion.

p.write_text(s,encoding='utf8')
g=root/'app/build.gradle.kts'
z=g.read_text(encoding='utf8')
assert z.count('versionCode = 10071')==1 and z.count('versionName = "1.0.71"')==1
z=z.replace('versionCode = 10071','versionCode = 10072',1).replace('versionName = "1.0.71"','versionName = "1.0.72"',1)
g.write_text(z,encoding='utf8')
readme=root/'README.md'
if readme.exists(): readme.write_text(readme.read_text(encoding='utf8')+'''\n\n## v1.0.72 / userscript 8.8.79\n- Usunięto automatyzację Menel Mode i dzielnic; nie pozwala jej przywrócić stara konfiguracja.\n- Kombinowanie ma oddzielny nadzór co 60 s; jeśli sesja działa, nie przerywa jej ani nie wysyła nowego startu.\n- Uproszczone widoki Przeciwników, Prestiż AUTO i Ligi Meneli bez wymazania danych.\n- Opcjonalny automat powtarzalnej kolekcji Narzędzia T3 (ID 48), wyłącznie na podstawie świeżych danych API: produkcja z posiadanych surowców, odbiór, oddanie, nagroda, nowy cykl. Nie kupuje zasobów.\n- Niejednoznaczne POST zatrzymują działanie zamiast niebezpiecznego ponowienia.\n''',encoding='utf8')
print('OK v1.0.72 / 8.8.79')