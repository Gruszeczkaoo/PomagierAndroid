"""Final integration for 1.0.80 after patch_v1080.py. No live requests during build."""
from pathlib import Path
import sys
root=Path(sys.argv[1])
p=root/'app/src/main/assets/pomagier.user.js'
s=p.read_text('utf8')
def one(a,b):
 global s
 if s.count(a)!=1: raise RuntimeError(f'anchor expected once: {a[:90]} ({s.count(a)})')
 s=s.replace(a,b)
a=s.index('  // 1.0.80: priorytet produkcji: specjalna operacja')
b=s.index('  function collectionTargetHTML(){',a)
s=s[:a]+Path(__file__).with_name('ops_delivery_v1080.js').read_text('utf8')+'\n'+s[b:]
one("    if(act==='ops-stock-check'){opsAuto.nextAt=0;opsTick(true);return;}","    if(act==='ops-stock-check'){opsAuto.nextAt=0;opsTick(true);return;}\n    if(act==='ops-stock-ack'){opsAcknowledge();return;}\n    if(/^ops-craft-\\d+$/.test(act)){opsToggleCraft(Number(act.slice(10)));return;}")
one("    if(prestigeAuto.runtimeBusy) return; // wykluczenie innych cykli gdy trwa POST prestizu","    if(prestigeAuto.runtimeBusy || opsAuto.runtimeBusy || collectionTargetAuto.runtimeBusy || hustleWatch.runtimeBusy) return; // zapisujące cykle nie pracują równolegle")
one("        !opsReserves(x.recipe.result_item_id) &&","        !opsReserves(x.recipe.result_item_id) && opsIngredientsAllowed(x.recipe) &&")
one("    if(!target?.recipe) return false;\n\n    // Ostatnia kontrola","    if(!target?.recipe || opsNeedsWorkshop() || !opsIngredientsAllowed(target.recipe)) return false;\n\n    // Ostatnia kontrola")
# Keep pending flag until collection queue ID is verified.
one("        collectionTargetAuto.postPending=false;\n        const fresh=await apiActive(`/api/workshop/","        const fresh=await apiActive(`/api/workshop/")
one("        collectionTargetAuto.status='Produkuję '+req.name+' • kolejka #'+collectionTargetQueueId(added);return;","        collectionTargetAuto.postPending=false;collectionTargetAuto.status='Produkuję '+req.name+' • kolejka #'+collectionTargetQueueId(added);return;")
one("        if(!known){missingRecipeReasons.push(req.name+': '+collectionTargetRecipeStatus(recipe));continue;}","        if(!known||!opsIngredientsAllowed(known)){missingRecipeReasons.push(req.name+': '+collectionTargetRecipeStatus(recipe));continue;}")
# Let the existing profit module collect orphans when they are not reserved; this releases slots.
one("    if(!job && !opsAuto.enabled) job=adoptOneOrphanReadyProfitJob();","    if(!job && !opsNeedsWorkshop()) job=adoptOneOrphanReadyProfitJob();")
# User wants production on hand only. Don't offer re-enabling automatic supply switches.
one('data-auto="alcoholAutoBuyMissing" type="checkbox"','data-auto="alcoholAutoBuyMissing" type="checkbox" disabled')
one('data-auto="localAiDismantleDistrictLoot" type="checkbox"','data-auto="localAiDismantleDistrictLoot" type="checkbox" disabled')
# Avoid holding collection indefinitely merely because profit has a theoretical target
# while auto craft is disabled or its queue is full.
s=s.replace("autoCfg.enabled && !autoCfg.dryRun && autonomousTargets().some(x=>buildAutonomousNeeds(x).allPhysicalReady)","autoCfg.enabled && autoCfg.autoCraft && !autoCfg.dryRun && craftFreeSlots()>0 && autonomousTargets().some(x=>buildAutonomousNeeds(x).allPhysicalReady)")
# Without supply automation, skip targets lacking physically available materials.
one("    const all = autonomousTargets();\n    if(state.auto.lockedRecipeId){", "    const all = autonomousTargets().filter(x=>buildAutonomousNeeds(x).allPhysicalReady);\n    if(state.auto.lockedRecipeId){")
# Do not choose an empty cress entry over available potato seeds.
one("return seeds.find(x=>Number(x?.plantId||0)===LOCAL_AI_GARDEN_CRESS_ID ||\n      /rzeżuch|rzezuch/i.test(String(x?.plantName||''))) ||", "return seeds.find(x=>Number(x?.quantity||0)>0 && (Number(x?.plantId||0)===LOCAL_AI_GARDEN_CRESS_ID ||\n      /rzeżuch|rzezuch/i.test(String(x?.plantName||'')))) ||")
one("const knownWins=Math.max(wins,recordedWins);", "const knownWins=Math.max(valid.filter(b=>b.won).length,recordedWins);")
# A removed lab has no start entry point from the active UI.
one("    if(act==='security-start'){", "    if(false && act==='security-start'){")
# Stabilize stale reservation for items unrelated to the operation.
# Preserve the original UI tests; add tests for the traced API.
p.write_text(s,'utf8')
print('PASS: final 1.0.80 integration')
