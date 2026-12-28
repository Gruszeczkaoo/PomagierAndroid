"""Pomagier 1.0.80 / 8.8.87 staged unified update.
Removes gambling and recording UIs, repairs prestige, adds real rzezucha and
stock preparation for future gang operations with strict resource/no-spend rules.
NEVER guesses operation deposit endpoints; that part requires a verified game trace.
"""
from pathlib import Path
import sys
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path('.')
p=root/'app/src/main/assets/pomagier.user.js'
s=p.read_text('utf8')
def one(a,b,tag):
 global s
 n=s.count(a)
 if n!=1 and not ((tag=='no sale reserved items' and n==2 or tag=='no stash disposal reserved items' and n==3 or tag=='no dismantle reserved items' and n==2)): raise RuntimeError(f'{tag}: expected 1 anchor, found {n}')
 s=s.replace(a,b,1)
def region(a,b,new,tag):
 global s
 i=s.find(a);j=s.find(b,i+len(a)) if i>=0 else -1
 if i<0 or j<=i:raise RuntimeError('missing region '+tag)
 s=s[:i]+new+'\n'+s[j:]

one('// @version      8.8.86','// @version      8.8.88','script metadata')
one("const VERSION = '8.8.86';","const VERSION = '8.8.88';",'script version')
one("const ANDROID_VERSION = '1.0.79';","const ANDROID_VERSION = '1.0.81';",'android version')
# No new purchases or dismantling. This is a hard policy after reading persisted settings.
one("  autoCfg.localAiCollections=false; // only dedicated Narzedzia T3 auto", """  autoCfg.localAiCollections=false; // dedicated Narzedzia T3 auto only
  // Uzytkownik sam zaopatruje automaty. Nadpisz nawet zapisane ON z 1.0.79.
  autoCfg.autoBuy=false;
  autoCfg.autoDismantle=false;
  autoCfg.autoUseInventoryDismantle=false;
  autoCfg.alcoholAutoBuyMissing=false;
  autoCfg.localAiGardenAutoBuySeeds=false;
  autoCfg.localAiDismantleDistrictLoot=false;""",'disable auto supply')
# Disabled lab and PvP sync, retained historical battles for prestige.
one("  pvpLabCfg.sourceWeights.prestige = 1;", """  // PvP Lab UI and its periodic sync removed. Keep prior battle wins as read-only history.
  pvpLabCfg.enabled=false;
  pvpLabCfg.autoSync=false;
  pvpLabCfg.passiveCapture=false;
  pvpLabCfg.sourceWeights.prestige = 1;""",'pvp automatic laboratory off')
one("  securityLab.active=!!securityLab.active;", "  securityLab.active=false; // v1.0.80: lab removed; old recording never resumes",'security never resumes')
# Disable both gambling automations even when previously persisted; remove hook install.
one("  blackjackDiagInstallHooks();", "  // blackjack diagnostic capture removed; do not install network hooks.", 'diagnostic hook')
one("    prestigeAutoGuard();blackjackGuard();", "    prestigeAutoGuard();blackjackAuto.enabled=false;rouletteAuto.enabled=false;",'disable gambling scheduler')
one("    if(prestigeAuto.runtimeBusy || blackjackAuto.runtimeBusy) return;", "    if(prestigeAuto.runtimeBusy) return;", 'prestige scheduler guard')
region("    if(blackjackAuto.enabled && __mgSessionTemplate", "    // Liga Meneli: lekki auto-sync", "    // Blackjack/Ruletka removed from scheduled automation.", 'remove gambling ticks')
one(" || !!blackjackAuto.enabled || !!rouletteAuto.enabled);", ");",'remove gambling background flags')
one(" || !!securityLab.active ||", " ||", 'remove security background flags')
# UI: remove obsolete tabs, and their case branches.
for a in ["['blackjack','🃏 Blackjack'],", "['roulette','🎰 Ruletka'],", "['security','🛡️ Security Lab'],", "['pvpLab','PvP Lab'],"]:
 one(a,'','remove UI tab '+a)
for a in ["      case 'blackjack': return blackjackHTML();\n", "      case 'roulette': return rouletteHTML();\n", "      case 'security': return securityLabHTML();\n", "      case 'pvpLab': return pvpLabHTML();\n"]:
 one(a,'','disable obsolete UI branch')
# Remove stale obsolete tabs after upgrades.
one("  function __mgRenderTabHTML(tab){", """  function __mgRenderTabHTML(tab){
    if(['blackjack','roulette','security','pvpLab'].includes(String(tab)))tab='autopilot';""",'redirect old tabs')
# Avoid exporting securityLab and huge PVP lab when user removed them. History kept in localStorage.
one("securityLab:securityLabSnapshotMeta,", "",'omit securityLab export')
one("pvpLab:{config:pvpLabCfg,summary:pvpLabSummary(),current:pvpLab.current,skillTrees:pvpLab.skillTrees,defenseSnapshots:pvpLab.defenseSnapshots,optimizer:pvpLab.optimizer,battles:pvpLab.battles,opponentRolls:pvpLab.opponentRolls,capabilities:pvpLab.capabilities,errors:pvpLab.errors},", "pvpHistory:{battles:pvpLab.battles.slice(-300)},", 'omit large lab export but retain history')
# Real current Garden API sample (27 Dec 2026): Rzeżucha ID=3, seedItemId=1034,
# quantity 58, backpackQuantity 0 and stashQuantity 58; never auto buy.
one("  const LOCAL_AI_GARDEN_PRIORITY_PLANT_ID = 2;", """  const LOCAL_AI_GARDEN_CRESS_ID = 3;
  const LOCAL_AI_GARDEN_CRESS_NAME = 'Rzeżucha';
  const LOCAL_AI_GARDEN_CRESS_SEED_ITEM_ID = 1034;
  const LOCAL_AI_GARDEN_PRIORITY_PLANT_ID = 2;""",'garden IDs')
one("""  function localAiGardenPrioritySeed(data){
    return (Array.isArray(data?.availableSeeds)?data.availableSeeds:[]).find(x=>
      Number(x?.plantId||0)===LOCAL_AI_GARDEN_PRIORITY_PLANT_ID || /ziemni/i.test(String(x?.plantName||''))
    ) || null;
  }""", """  function localAiGardenPrioritySeed(data){
    const seeds=Array.isArray(data?.availableSeeds)?data.availableSeeds:[];
    // Preferuj Rzezuche z aktualnego GET (bez zgadywania itemId).
    return seeds.find(x=>Number(x?.plantId||0)===LOCAL_AI_GARDEN_CRESS_ID ||
      /rzeżuch|rzezuch/i.test(String(x?.plantName||''))) ||
      seeds.find(x=>Number(x?.plantId||0)===LOCAL_AI_GARDEN_PRIORITY_PLANT_ID ||
      /ziemni/i.test(String(x?.plantName||''))) || null;
  }""",'dynamic preferred garden seed')
region("    if(autoCfg.localAiGardenAutoSow){", "    return null;\n  }\n\n  function localAiGardenCanWrite", """    if(autoCfg.localAiGardenAutoSow){
      const emptySlots=slots.filter(x=>String(x?.status||'')==='empty');
      if(!emptySlots.length)return null;
      const seed=localAiGardenPrioritySeed(data);
      if(!seed || Number(seed.quantity||0)<=0)return null;
      const plantId=Number(seed.plantId||0);
      const plantName=String(seed.plantName||'');
      const backpack=Number(seed.backpackQuantity ?? seed.quantity ?? 0);
      const stash=Number(seed.stashQuantity||0);
      if(backpack<=0 && stash>0){
        return {type:'garden_pull_seeds',plantId,seedItemId:Number(seed.seedItemId||seed.seed_item_id||0),
          label:'Ogród: przenieś nasiona '+plantName+' ze schowka'};
      }
      if(backpack>0 && plantId>0){
        const no=Number(emptySlots[0].slotNumber||0);
        return {type:'garden_sow',slot:no,plantId,plantName,
          conditions:localAiGardenPlanForSlot(no,plantName),label:'Ogród: '+plantName+' #'+no};
      }
    }
""",'dynamic garden sow and stash pull')
# Garden stash pull uses already learned localAiEnsureItemAvailable (doesn't purchase).
one("    if(action.type==='garden_buy_seeds'){", """    if(action.type==='garden_pull_seeds'){
      const seed=localAiGardenPrioritySeed(fresh);
      const itemId=Number(seed?.seedItemId||seed?.seed_item_id||0);
      if(!seed||itemId!==Number(action.seedItemId)||Number(seed.stashQuantity||0)<=0)return false;
      const moved=await localAiEnsureItemAvailable(itemId,1,{reason:'ogród: nasiona',useMelina:true});
      if(Number(moved?.movedFromMelina||0)>0){
        g.lastAction='Nasiona do plecaka: '+seed.plantName;
        g.lastActionAt=Date.now();localAiSavePersistent();g.nextAt=0;return true;
      }
      return false;
    }
    if(action.type==='garden_buy_seeds'){
      // 1.0.80: użytkownik sam kupuje surowce i nasiona; bez wyjątku.
      return false;""", 'no seed buy, stash transfer')
one("""      if(!seed || Number(seed.quantity||0)<=0){
        g.lastAction='Brak sadzeniaków ziemniaka — przy następnym obiegu kupię brakującą liczbę';""", """      if(!seed || Number(seed.plantId||0)!==Number(action.plantId)||Number(seed.backpackQuantity ?? seed.quantity ?? 0)<=0){
        g.lastAction='Brak dostępnych nasion w plecaku — nie kupuję';""",'verify garden seed ID and backpack')
one("""      const cond=localAiGardenConditions(action.conditions||localAiGardenPlanForSlot(action.slot,LOCAL_AI_GARDEN_PRIORITY_PLANT_NAME));""", """      const cond=localAiGardenConditions(action.conditions||localAiGardenPlanForSlot(action.slot,action.plantName||seed.plantName));""",'garden conditions per plant')
one("      g.lastAction=`Zasiano ziemniaki #${Number(action.slot)} • ${cond.sunlight}% / ${cond.water}% / pH ${cond.ph}`;", "      g.lastAction=`Zasiano ${String(seed.plantName)} #${Number(action.slot)} • ${cond.sunlight}% / ${cond.water}% / pH ${cond.ph}`;",'garden label')
# Update garden dashboard text and settings to reflect no seed buying.
one('priorytet: ziemniaki • auto-zakup brakujących:', 'priorytet: rzeżucha (gdy masz nasiona) • auto-zakup brakujących:', 'garden dashboard')
# prestige: use actual status points and direct confirmed nonpremium duel API
one("      'actionPoints','action_points','currentActionPoints','remainingActionPoints'];", "      'actionPoints','action_points','currentActionPoints','remainingActionPoints','points'];", 'server action points')
region("  // Verified target has priority;", "  function prestigeAutoBusyElsewhere(){", """  // Priorytet: jakikolwiek wczesniejszy wygrany pojedynek z tym rywalem.
  // Brak historii: najnizszy level. Nie dobieraj rywali spoza swiezej listy.
  function prestigeAutoChoose(candidates){
    const rows=(Array.isArray(candidates)?candidates:[]).filter(x=>
      Number.isSafeInteger(Number(x.id)) && Number(x.id)>0 &&
      Number.isInteger(Number(x.level)) && Number(x.level)>0);
    const beaten=rows.filter(x=>Number(x?.history?.wins||0)>0)
      .sort((a,b)=>Number(b.history.wins)-Number(a.history.wins)||
        Number(a.history.losses||0)-Number(b.history.losses||0)||
        Number(a.level)-Number(b.level));
    if(beaten.length)return {choice:beaten[0],rule:'history'};
    const sorted=rows.slice().sort((a,b)=>Number(a.level)-Number(b.level)||Number(a.id)-Number(b.id));
    return sorted.length?{choice:sorted[0],rule:'lowest_level'}:{choice:null,rule:'none'};
  }
""", 'new prestige opponent choice')
one("      if(!data.won && prestigeAuto.enabled){prestigeAuto.enabled=false;prestigeAuto.status='STOP — PRZEGRANA: wymagany nowy przeglad';}", "      if(!data.won && prestigeAuto.enabled){prestigeAuto.status='Przegrana zapisana — sprawdzam kolejne punkty';}", 'continue after loss')
region("  function prestigeAutoToggleRoll(){", "  function prestigeAutoStop(status){", """  function prestigeAutoToggleRoll(){
    if(prestigeAuto.allowAutoRoll){
      prestigeAuto.allowAutoRoll=false;prestigeAuto.status='Losowanie AUTO wyłączone';
    }else if(confirm('Zezwolić na automatyczne losowanie przeciwników bez premium? POST usePremium:false. Losowanie zostanie zatrzymane przy niepewnym błędzie.')){
      prestigeAuto.allowAutoRoll=true;
      prestigeAuto.rollMethod='POST';
      prestigeAuto.status='Losowanie AUTO włączone — bez ręcznej kalibracji';
    }
    prestigeAutoSave();render();
  }
  async function prestigeAutoMaybeRoll(cid,before){
    if(!prestigeAuto.allowAutoRoll)return;
    prestigeAuto.rollMethod='POST';
    prestigeAuto.lastAutoRollAt=Date.now();
    prestigeAuto.rollsToday.push(prestigeAuto.lastAutoRollAt);
    prestigeAutoSave();
    const roll=await apiActive(`/api/duels/${cid}/roll-opponents`,{
      method:'POST',body:{usePremium:false}
    });
    if(!roll || roll.success===false || !Array.isArray(roll.opponents)){
      prestigeAuto.enabled=false;prestigeAuto.status='STOP: serwer nie potwierdził losowania';return;
    }
    prestigeAutoObserve('duel_roll',roll,{method:'POST',autoplay:true});
    const status=await apiActive(`/api/duels/${cid}/status`);
    const after=prestigeAutoStatusCheck(status);
    if(before.remaining!=null&&after.remaining!=null&&after.remaining<before.remaining){
      prestigeAuto.enabled=false;prestigeAuto.status='STOP: losowanie zużyło punkty';
    }
  }
""", 'prestige direct no-premium roll')
region("  function prestigeAutoStart(){", "  async function prestigeAutoCycle({manual=false}={}){", """  function prestigeAutoStart(){
    prestigeAutoGuard();
    if(!confirm('Włączyć Prestiż AUTO? Pobiera punkty z serwera, losuje przeciwników bez premium i atakuje najpierw wcześniej pokonanych, następnie najniższy LVL. Po zwykłej przegranej działa dalej.'))return;
    prestigeAuto.enabled=true;
    prestigeAuto.allowAutoRoll=true;
    prestigeAuto.rollMethod='POST';
    prestigeAuto.status='AUTO włączone • wykorzystuję dostępne punkty';
    prestigeAuto.lastCheckAt=0;prestigeAutoSave();render();
  }
""",'prestige start no manual calibration')
one("""    if(!prestigeAuto.calibration||prestigeAuto.calibration.type!=='target-id'||
       prestigeAuto.calibration.ownId!==pvpLabOwnId()){
      prestigeAutoStop('AUTO STOP — brak potwierdzonego formatu ataku');return;
    }""", """    // Akcja gry używa opponentId. Nie potrzebuje starej ręcznej kalibracji.
    if(!prestigeAuto.allowAutoRoll){prestigeAuto.status='Włącz losowanie AUTO';return;}""",'prestige not gated by manual fight calibration')
one("        if(!prestigeAutoCandidates().length || prestigeAuto.rollMethod==='GET'){", "        if(!prestigeAutoCandidates().length){",'prestige roll when no targets')
one("""          if(candidates.length && candidates.every(x=>Number(x.expectedGain)<=0)){""", """          if(candidates.length && candidates.every(x=>!Number.isInteger(Number(x.level)) || Number(x.level)<=0)){""",'prestige reroll missing levels instead of +0')
one("""            const canReroll=prestigeAuto.rollMethod==='GET' ||
              (prestigeAuto.rollMethod==='POST'&&prestigeAuto.allowAutoRoll&&
               prestigeAuto.rollCalibration?.ownId===cid);""", "            const canReroll=prestigeAuto.allowAutoRoll;",'prestige reroll allowed')
one("""        const call=prestigeAuto.calibration;
        if(!prestigeAuto.enabled || prestigeAuto.characterId!==cid || pvpLabOwnId()!==cid)return;
        const body={...call.base,[call.field]:choice.id};""", """        if(!prestigeAuto.enabled || prestigeAuto.characterId!==cid || pvpLabOwnId()!==cid)return;
        const body={opponentId:choice.id};""",'prestige direct fight body')
one("        if(!result.won){prestigeAuto.enabled=false;prestigeAuto.status='PRZEGRANA — AUTO STOP';return;}", "        if(!result.won){prestigeAuto.status='Przegrana • szukam kolejnego rywala';continue;}", 'prestige continue after loss')
one("""        if(result.prestigeChange!=null && Number(result.prestigeChange)===0){
          prestigeAuto.enabled=false;
          prestigeAuto.status='AUTO STOP — wygrana dala 0 prestizu mimo prognozy';return;
        }""", """        if(result.prestigeChange!=null && Number(result.prestigeChange)===0){
          prestigeAuto.status='Wygrana bez prestiżu • kontynuuję dostępne walki';
        }""",'prestige continue after 0 prestige')
one("""    if(!__mgSessionTemplate) tryHydrateSessionFromGameAuth();
    if(!__mgSessionTemplate){prestigeAuto.status='CZEKAM NA SESJE GRY';prestigeAutoSave();render();return;}
    try{
      const cid=pvpLabOwnId();
      const status=await apiActive(`/api/duels/${cid}/status`);
      pvpLabIngestDuelStatus(status);prestigeAutoStatusCheck(status);
      if(prestigeAuto.rollMethod==='GET'){
        const roll=await apiActive(`/api/duels/${cid}/roll-opponents`);
        prestigeAutoObserve('duel_roll',roll,{method:'GET'});
      } else prestigeAuto.status='Otworz liste przeciwnikow w grze (losowanie wymaga obslugi recznej)';""", """    if(!__mgSessionTemplate) tryHydrateSessionFromGameAuth();
    if(!__mgSessionTemplate){prestigeAuto.status='CZEKAM NA SESJE GRY';prestigeAutoSave();render();return;}
    try{
      const cid=pvpLabOwnId();
      const status=await apiActive(`/api/duels/${cid}/status`);
      pvpLabIngestDuelStatus(status);const pts=prestigeAutoStatusCheck(status);
      if(pts.ready&&prestigeAuto.allowAutoRoll)await prestigeAutoMaybeRoll(cid,pts);""",'prestige refresh')
one('Wybiera sprawdzonego rywala (min. 4 wygrane bez porażki), a jeśli go nie ma — najniższy LVL z dodatnim prestiżem.', 'Wybiera rywala z wcześniejszymi zwycięstwami, a jeśli go nie ma — najniższy LVL. Pobiera punkty z serwera i wykonuje kolejne ataki.', 'prestige UI header')
one("'⚠ Potrzebny 1 ręczny pojedynek'", "'✓ Atak bez ręcznej kalibracji'",'prestige fight UI calibration')
one("'⚠ Potrzebne 1 ręczne losowanie'", "'✓ Losowanie bez ręcznej kalibracji'",'prestige roll UI calibration')
one('po przegranej lub niepewnym POST automat się zatrzymuje', 'po zwykłej przegranej kontynuuje, a przy niepewnym POST zatrzymuje się', 'prestige UI policy')
# Unified warehouse stock autopilot; shared API and inventory truth. Module inserted before collectionTargetHTML.
mod=Path(__file__).with_name('ops_stock_v1080.js').read_text('utf8')
one('  function collectionTargetHTML(){',mod+'\n  function collectionTargetHTML(){','operation module')
# Keep lightweight manual duel capture for Prestiż AUTO; other PvP Lab endpoints remain off.
one("    if(!pvpLabCfg.enabled || !pvpLabCfg.passiveCapture) return;\n    try{\n      if(kind==='pvp_attributes'", """    if(!pvpLabCfg.enabled || !pvpLabCfg.passiveCapture){
      if(kind==='duel_status'){prestigeAutoStatusCheck(data);return;}
      if(kind==='duel_roll'){prestigeAutoObserve('duel_roll',data,meta);return;}
      if(kind==='duel_fight'){prestigeAutoObserve('duel_fight',data,meta);return;}
      return;
    }
    try{
      if(kind==='pvp_attributes'""",'lightweight manual prestige history')

# Profit must not acquire, adopt, list, sell or dismantle reserved operation items.
one('''    if(collectionTargetAuto.enabled)return; // kolekcja ma wyłączność na warsztat''', '''    if(opsNeedsWorkshop()){
      state.auto.stage='OPERACJA SPECJALNA';state.auto.stageDetail='Najpierw zapas na jutro';return;
    }
    // Kolekcja używa tylko wolnych mocy; nigdy nie wyłącza produkcji pod zysk.''','profit dispatcher priority')
one("""    const rows=sanitizeRankings()
      .filter(x =>
        x?.recipe &&
        x.learned &&
        !x.forbidden &&""", """    const rows=sanitizeRankings()
      .filter(x =>
        x?.recipe &&
        x.learned &&
        !opsReserves(x.recipe.result_item_id) &&
        !x.forbidden &&""",'avoid reserved items in profit targets')
one("    if(!job) job=adoptOneOrphanReadyProfitJob();", "    if(!job && !opsAuto.enabled) job=adoptOneOrphanReadyProfitJob();",'orphan job adoption safe')
one("      if(activeSameItemCount(entry.itemId)>=Number(autoCfg.maxSameProductListings||2)){", "      if(opsReserves(entry.itemId)){blockers.push(entry.name+': zarezerwowany do operacji');continue;}\n      if(activeSameItemCount(entry.itemId)>=Number(autoCfg.maxSameProductListings||2)){",'no sale reserved items')
one("    if(isCollectionItemProtected(itemId)) return false;", "    if(isCollectionItemProtected(itemId) || opsReserves(itemId)) return false;",'no stash disposal reserved items')
one("    if(isCraftIngredientProtected(itemId)){", "    if(opsReserves(itemId))return {allowed:false,reason:'zapas operacji specjalnej',value:null,name};\n    if(isCraftIngredientProtected(itemId)){", 'no dismantle reserved items')
# Collection must yield to operations and any available profit target.
one("    if(!collectionTargetAuto.enabled || collectionTargetAuto.runtimeBusy || !__mgSessionTemplate)return;", "    if(!collectionTargetAuto.enabled || collectionTargetAuto.runtimeBusy || !__mgSessionTemplate)return;\n    if(opsNeedsWorkshop() || (autoCfg.enabled && !autoCfg.dryRun && autonomousTargets().some(x=>buildAutonomousNeeds(x).allPhysicalReady))) {\n      collectionTargetAuto.status='Czekam: operacja i zysk mają pierwszeństwo';return;\n    }",'collection idle only')
# Protect operations from collection donation too (Wihajster/Przyczlap are shared).
one("        if(Number(req.owned||0)>0){", "        if(!opsAuto.enabled && Number(req.owned||0)>0){",'do not donate operation reserves to collection')
# Transient GET failures should not turn off collection auto. No automatic repeat if POST uncertain.
one("""      // Po niepewnym POST nie próbujemy ponownie. Wymagany ręczny restart.
      collectionTargetAuto.enabled=false;
      collectionTargetAuto.status='STOP: '+String(e?.message||e).slice(0,150);""", """      const msg=String(e?.message||e);
      if(/HTTP 50[234]|HTTP 429|Failed to fetch/i.test(msg)){
        collectionTargetAuto.nextAt=Date.now()+120000;
        collectionTargetAuto.status='Błąd serwera: '+msg.slice(0,90)+' • weryfikacja po 2 min; bez ponawiania POST';
      }else{
        collectionTargetAuto.enabled=false;
        collectionTargetAuto.status='STOP: '+msg.slice(0,150);
      }""",'transient collection error')
# Add ops actions in same event handler as collection buttons.
one("    if(act==='collection-t3-check'){", """    if(act==='ops-stock-toggle'){opsSetEnabled(!opsAuto.enabled);return;}
    if(act==='ops-stock-check'){opsAuto.nextAt=0;opsTick(true);return;}
    if(act==='collection-t3-check'){""",'UI action')
one("  function craftingHTML() {\n    const rows = sortRankings(filteredRankings());", "  function craftingHTML() {\n    const rows = sortRankings(filteredRankings());", 'crafting function anchor')
one("""      ${rankingTable(rows)}
      <div class="sub" style="margin-top:8px">Kliknij wiersz produktu""", """      ${opsHTML()}
      ${rankingTable(rows)}
      <div class="sub" style="margin-top:8px">Kliknij wiersz produktu""",'operation stock UI')
# Scheduler: move ops first, then profit, only spare capacity to collection. Disabled lab sync.
one("    if(pvpLab.syncing) return;\n    if(__mgSessionTemplate && autoCfg.localAiHustling", "    // PvP Lab wyłączony; tylko pasywna historia rozstrzygniętych pojedynków.\n    if(__mgSessionTemplate && autoCfg.localAiHustling", 'no blocking pvp sync')
one("    if(__mgSessionTemplate && collectionTargetAuto.enabled && !collectionTargetAuto.runtimeBusy &&", "    if(__mgSessionTemplate && opsAuto.enabled && !opsAuto.runtimeBusy && Date.now()>=opsAuto.nextAt){\n      opsTick();return;\n    }\n    if(__mgSessionTemplate && collectionTargetAuto.enabled && !collectionTargetAuto.runtimeBusy && !opsNeedsWorkshop() &&",'operations before collections')
one("       Date.now()>=collectionTargetAuto.nextAt){", "       Date.now()>=collectionTargetAuto.nextAt && !(autoCfg.enabled && !autoCfg.dryRun && autonomousTargets().some(x=>buildAutonomousNeeds(x).allPhysicalReady))){",'collection lower than profit')
# Avoid PVP sync even if old setting came from profile.
one("      pvpLabCfg.enabled && pvpLabCfg.autoSync && __mgSessionTemplate && !pvpLab.syncing &&", "      false && pvpLabCfg.enabled && pvpLabCfg.autoSync && __mgSessionTemplate && !pvpLab.syncing &&",'disable PVP periodic network')
# Background service must remain active with operations stock.
one(" || !!prestigeAuto.enabled || !!collectionTargetAuto.enabled", " || !!prestigeAuto.enabled || !!collectionTargetAuto.enabled || !!opsAuto.enabled",'ops background')
# UI disclosure of no buys; do not allow user re-enable persisted settings by UI.
one('data-auto="autoBuy" type="checkbox"', 'data-auto="autoBuy" type="checkbox" disabled', 'buy disabled UI')
one('data-auto="autoDismantle" type="checkbox"', 'data-auto="autoDismantle" type="checkbox" disabled', 'dismantle disabled UI')
one('data-auto="localAiGardenAutoBuySeeds" type="checkbox"', 'data-auto="localAiGardenAutoBuySeeds" type="checkbox" disabled', 'seeds buy disabled UI')
# Add operation stock status in snapshot without dumping private data.
one('profitPipeline:{jobs:profitJobs,', 'specialOperations:{enabled:opsAuto.enabled,stock:opsAuto.lastPlan,trackedJobs:opsAuto.jobs,status:opsAuto.status},profitPipeline:{jobs:profitJobs,', 'ops snapshot')
# 1.0.80 safety follow-ups: preserve manually controlled collection entries, and
# reserve only the number of items still needed by the operation.
one("        if(!opsAuto.enabled && Number(req.owned||0)>0){", "        if(Number(req.owned||0)>0){",'manual collection unaffected')
one("  function opsNeedsWorkshop(){", """  function opsCollectionAllowance(itemId,owned){
    const count=Math.max(0,Number(owned||0));
    if(!opsAuto.enabled)return count;
    const row=opsAuto.lastPlan.find(x=>Number(x.itemId)===Number(itemId));
    if(!row)return 0; // unverifiable inventory: reserve all
    const neededInBackpack=Math.max(0,row.required-row.melina-row.pending);
    return Math.max(0,count-neededInBackpack);
  }
  function opsNeedsWorkshop(){""",'reserve only operation target')
one("        if(collectionShopNeed(req)<=0 || Number(req.owned||0)<=0)continue;", "        if(collectionShopNeed(req)<=0 || opsCollectionAllowance(req.itemId,req.owned)<=0)continue;",'collection safe deposit surplus')
one("        const need=collectionShopNeed(req)-Math.max(0,Number(req.owned||0));", "        const need=collectionShopNeed(req)-opsCollectionAllowance(req.itemId,req.owned);",'collection crafts only surplus')
# Directly observe the confirmed outcome even though old PvP Lab passive capture is OFF.
one("        pvpLabObserveApi(`/api/duels/${cid}/fight`,result,{method:'POST',requestBody:body,autoplay:true});", "        prestigeAutoObserve('duel_fight',result,{method:'POST',requestBody:body,autoplay:true});",'persist prestige outcomes independently')
one("    return {n:matches.length,wins,losses,total:valid.length,recentLoss,lower,", """    const recordedWins=prestigeAuto.actions.filter(a=>Number(a.targetId)===Number(id)&&a.won===true).length;
    // Stary PvP Lab pozostaje historyczna baza, nowe zwyciestwa sa dopisywane w Prestiż AUTO.
    const knownWins=Math.max(wins,recordedWins);
    return {n:matches.length,wins:knownWins,losses,total:valid.length,recentLoss,lower,""",'count recent prestige history wins')
# Never retry uncertain collection POST. Only GET errors retain AUTO.
for prefix in [
 "        const claim=await apiActive(`/api/collections/${cid}/claim/",
 "          const result=await apiActive(`/api/workshop/${cid}/crafting/${job.queueId}/collect`",
 "        const deposit=await collectionShopDeposit(COLLECTION_T3_ID,Number(req.itemId));",
 "        const started=await apiActive(`/api/workshop/${cid}/crafting/start`"
]:
 one(prefix,"        collectionTargetAuto.postPending=true;collectionTargetSave();\n"+prefix if not prefix.startswith('          ') else "          collectionTargetAuto.postPending=true;collectionTargetSave();\n"+prefix,'mark collection POST')
# Each successful write must clear the pending flag before next GET can fail.
one("        collectionTargetAuto.jobs=[];\n        collectionTargetAuto.status='Nagroda odebrana", "        collectionTargetAuto.postPending=false;collectionTargetAuto.jobs=[];\n        collectionTargetAuto.status='Nagroda odebrana",'claim cleared')
one("          collectionTargetAuto.jobs=tracked.filter(j=>Number(j.queueId)!==Number(job.queueId));", "          collectionTargetAuto.postPending=false;collectionTargetAuto.jobs=tracked.filter(j=>Number(j.queueId)!==Number(job.queueId));",'collection cleared')
one("        collectionTargetAuto.status='Oddano '+String(req.name||'przedmiot')+' — sprawdzę resztę';return;", "        collectionTargetAuto.postPending=false;collectionTargetAuto.status='Oddano '+String(req.name||'przedmiot')+' — sprawdzę resztę';return;",'deposit cleared')
one("        if(!started || started.success===false)throw new Error('Start produkcji niepotwierdzony; bez ponawiania');", "        if(!started || started.success===false)throw new Error('Start produkcji niepotwierdzony; bez ponawiania');\n        collectionTargetAuto.postPending=false;",'craft cleared')
one("""      if(/HTTP 50[234]|HTTP 429|Failed to fetch/i.test(msg)){
        collectionTargetAuto.nextAt=Date.now()+120000;""", """      if(collectionTargetAuto.postPending){
        collectionTargetAuto.enabled=false;
        collectionTargetAuto.status='STOP: niepewny POST ('+msg.slice(0,95)+') • sprawdź stan ręcznie';
      }else if(/HTTP 50[234]|HTTP 429|Failed to fetch/i.test(msg)){
        collectionTargetAuto.nextAt=Date.now()+120000;""",'do not retry collection unknown POST')
p.write_text(s,'utf8')
g=root/'app/build.gradle.kts'
z=g.read_text('utf8')
if z.count('versionCode = 10079')!=1 or z.count('versionName = "1.0.79"')!=1:raise RuntimeError('expected Android 1.0.79')
g.write_text(z.replace('versionCode = 10079','versionCode = 10081').replace('versionName = "1.0.79"','versionName = "1.0.81"'),'utf8')
r=root/'README.md'
if r.exists(): r.write_text(r.read_text('utf8')+'\n\n## 1.0.80 / 8.8.87: Warsztat: operacje specjalne > zysk > kolekcje; rzeżucha ID3, nasiona 1034 ze schowka; bez automatycznych zakupów i demontażu; Prestiż AUTO bez kalibracji i sztucznej blokady po porażce; gry hazardowe i stare Labs ukryte i dezaktywowane. Dostawy i dynamiczne wymagania dopełnia patch_v1080_finalize.py, po potwierdzonym formacie API.\n','utf8')
print('PASS: applied Pomagier 1.0.80 patch')
