"""1.0.87: independently protect operation products and plan tomorrow's stock."""
from pathlib import Path
import sys
root=Path(sys.argv[1])
p=root/'app/src/main/assets/pomagier.user.js'
s=p.read_text('utf8')
def one(a,b):
    global s
    if s.count(a)!=1:
        raise RuntimeError(f'anchor expected once ({s.count(a)}): {a[:110]}')
    s=s.replace(a,b,1)

one('// @version      8.8.93','// @version      8.8.94')
one("const VERSION = '8.8.93';","const VERSION = '8.8.94';")
one("const ANDROID_VERSION = '1.0.86';","const ANDROID_VERSION = '1.0.87';")

# Keep the operation itself separate from the workshop's stock target.
# Delivery always uses fresh active missions and is unaffected by craft switches.
one("    requirements:OPS_REQUIREMENTS,phase:'jutro',status:", "    requirements:OPS_REQUIREMENTS,currentOutstanding:[],nextRequirements:OPS_REQUIREMENTS,phase:'jutro',status:")
one("opsAuto.requirements=OPS_REQUIREMENTS;\n      opsAuto.postPending", "opsAuto.requirements=OPS_REQUIREMENTS;opsAuto.currentOutstanding=[];opsAuto.nextRequirements=OPS_REQUIREMENTS;opsAuto.phase='jutro';\n      opsAuto.postPending")
one("""  function opsReserves(itemId){
    if(!opsCraftEnabled(itemId))return false;
    if(!opsAuto.enabled&&!opsAuto.postPending)return false;
    return opsAuto.requirements.some(x=>x.id===Number(itemId)&&x.qty>0) ||
      (!opsAuto.lastAt&&OPS_REQUIREMENTS.some(x=>x.id===Number(itemId)));
  }""", """  // All four operation products are never automatically listed or dismantled,
  // even when crafting or operation AUTO is OFF. Manual game actions are not intercepted.
  function opsReserves(itemId){return OPS_CRAFT_IDS.includes(Number(itemId));}
  function opsSaleBlocked(itemId,sellable){
    const actual=opsInt(sellable?.item_id??sellable?.itemId??sellable?.id);
    return opsReserves(itemId)||opsReserves(actual)||!!(sellable&&!actual);
  }
  function opsProductionTarget(operation){
    const current=operation.phase==='bieżąca'&&operation.requirements.some(r=>r.qty>0&&opsCraftEnabled(r.id));
    return {phase:current?'bieżąca':'jutro',requirements:current?operation.requirements:operation.next};
  }""")
one("      opsAuto.requirements=operation.requirements;opsAuto.phase=operation.phase;","""      const target=opsProductionTarget(operation);
      opsAuto.currentOutstanding=operation.phase==='bieżąca'?operation.requirements.filter(r=>r.qty>0&&!opsCraftEnabled(r.id)):[];
      opsAuto.nextRequirements=operation.next;
      opsAuto.requirements=target.requirements;opsAuto.phase=target.phase;""")
one("""      const eligible=operation.phase==='bieżąca'?operation.inventory.filter(x=>Number(x.enhancement_level)===0):null;""","""      // Current delivery inventory can omit already completed item types.
      // Tomorrow requires the actual backpack + storage, even if the gang still lacks other items.
      const eligible=target.phase==='bieżąca'?operation.inventory.filter(x=>Number(x.enhancement_level)===0):null;""")
one("      opsAuto.lastPlan=opsPlan(cr.recipes,bag,stash,cr.queue,cr.ready,operation.requirements);","      opsAuto.lastPlan=opsPlan(cr.recipes,bag,stash,cr.queue,cr.ready,target.requirements);")
# A full backpack can block collection; keep reporting that rather than declaring
# a physical reserve ready. Queued stock is shown separately.
one("      if(!missing.length){opsAuto.status='Zapas '+opsAuto.phase+' zabezpieczony (w tym kolejka)';return;}","""      if(collect&&bagFull&&!missing.length){opsAuto.status='Brak miejsca w plecaku — gotowe produkty czekają na odbiór';return;}
      if(!missing.length){
        opsAuto.status=opsAuto.craftIds.length
          ?(opsAuto.phase==='jutro'?'Zapas na jutro: włączone produkty zabezpieczone (w tym kolejka)':'Bieżące wymagania włączonych produktów zabezpieczone (w tym kolejka)')
          :'Produkcja operacji wyłączona dla wszystkich produktów';
        return;
      }""")
# While working on current deficiencies, protect the next day's defined reserve
# from collection usage as well. Never count future queued units as current owned.
one("    if(!opsReserves(itemId))return count;", "    if(!opsReserves(itemId)||(!opsAuto.enabled&&!opsAuto.postPending))return count;")
one("    return Math.max(0,count-Math.max(0,row.required-row.melina));","""    const next=opsAuto.phase==='bieżąca'?opsAuto.nextRequirements.filter(r=>r.id===Number(itemId)).reduce((sum,r)=>sum+r.qty,0):0;
    return Math.max(0,count-Math.max(0,row.required+next-row.melina));""")
one("""      '<div class="sub">Najpierw bieżące braki gangu, potem zapas na jutro. Bez zakupów i demontażu; napad rozpoczynasz ręcznie.</div>'+""","""      '<div class="sub">Najpierw braki włączonych produktów, potem zapas na jutro. Wszystkie cztery chronione przed automatyczną sprzedażą. Bez zakupów i demontażu.</div>'+
      (opsAuto.currentOutstanding.length?'<div class="sub">Bieżące braki poza włączoną produkcją: '+esc(opsAuto.currentOutstanding.map(r=>r.name+' ×'+r.qty).join(' • '))+'</div>':'')+""")
one("""<th>Przedmiot</th><th>Cel</th><th>Mam</th><th>W kolejce</th><th>Brakuje</th>""","""<th>Przedmiot</th><th>Cel '+(opsAuto.phase==='jutro'?'na jutro':'bieżący')+'</th><th>Mam</th><th>W kolejce</th><th>Brakuje</th>""")

# Existing normal sale guard relies only on potentially old sale queue metadata.
# Guard both queue and real sellable type, including every emergency listing path.
one("      const ob=await apiActive(`/api/bazaar/${settings.characterId}/queue/${Number(entry.itemId)}/0`);",
    "      if(opsSaleBlocked(entry.itemId,si)){blockers.push(entry.name+': chroniony przed sprzedażą');continue;}\n      const ob=await apiActive(`/api/bazaar/${settings.characterId}/queue/${Number(entry.itemId)}/0`);")
one("""    for(let idx=0; idx<saleQueue.length; idx++){
      const entry=saleQueue[idx];

      if(activeSameItemCount(entry.itemId)""","""    for(let idx=0; idx<saleQueue.length; idx++){
      const entry=saleQueue[idx];
      if(!entry||opsReserves(entry.itemId))continue;

      if(activeSameItemCount(entry.itemId)""")
one("      if(!si) continue; // tylko rzeczy fizycznie w plecaku","      if(!si||opsSaleBlocked(entry.itemId,si)) continue; // tylko niechronione rzeczy fizycznie w plecaku")
one("        if(isCollectionItemProtected(itemId)) return false;\n        if(coinIds.has(itemId))","        if(isCollectionItemProtected(itemId)||opsSaleBlocked(itemId,si)) return false;\n        if(coinIds.has(itemId))")
# Never adjust an old automatic listing's price for a now-protected item.
one("      const itemId=Number(listing.item_id ?? listing.itemId ?? job.itemId ?? 0);\n      const sameOwn=","      const itemId=Number(listing.item_id ?? listing.itemId ?? job.itemId ?? 0);\n      if(opsReserves(itemId)||opsReserves(job.itemId))continue;\n      const sameOwn=")
p.write_text(s,'utf8')
g=root/'app/build.gradle.kts'
z=g.read_text('utf8')
assert z.count('versionCode = 10086')==1 and z.count('versionName = "1.0.86"')==1
g.write_text(z.replace('versionCode = 10086','versionCode = 10087').replace('versionName = "1.0.86"','versionName = "1.0.87"'),'utf8')
print('PASS: patch 1.0.87')
