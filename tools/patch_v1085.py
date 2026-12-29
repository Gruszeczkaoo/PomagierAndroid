"""1.0.85: use the last prestige point and restore separate in-game distillery purchases and show XP per league win."""
from pathlib import Path
import sys
root=Path(sys.argv[1])
p=root/'app/src/main/assets/pomagier.user.js'
s=p.read_text('utf8')
def one(a,b):
 global s
 if s.count(a)!=1: raise RuntimeError(f'anchor expected once ({s.count(a)}): {a[:110]}')
 s=s.replace(a,b,1)
one('// @version      8.8.91','// @version      8.8.92')
one("const VERSION = '8.8.91';","const VERSION = '8.8.92';")
one("const ANDROID_VERSION = '1.0.84';","const ANDROID_VERSION = '1.0.85';")
# Separate distillery settings from the workshop's no-purchase policy.
one("    alcoholAutoBuyMissing: true,","    alcoholAutoBuyMissing: false, // opt-in, independent from workshop")
one("  autoCfg.alcoholAutoBuyMissing=false;","  autoCfg.alcoholAutoBuyMissing=autoCfg.alcoholAutoBuyMissing===true; // explicit distillery preference")
one('data-auto="alcoholAutoBuyMissing" type="checkbox" disabled','data-auto="alcoholAutoBuyMissing" type="checkbox"')
one(" Automatycznie dokupuj brakujące składniki</span></label>"," Automatycznie dokupuj brakujące składniki</span><small>Tylko receptura alkoholu w grze, niezależnie od zakupów warsztatu.</small></label>")
# Retain a separate server-permission signal before applying the zero-point roll gate.
one("    if(!d || d.success===false) return {remaining:null,ready:false,keys:[]};","    if(!d || d.success===false) return {remaining:null,ready:false,fightPermission:false,keys:[]};")
one("""    if(remaining===0)ready=false;
    // Jesli serwer nie poda ani stanu punktow, ani canAttack=true, nie wysylamy POST.
    if(remaining===null&&ready!==true)ready=false;
    return {remaining,field,ready:ready!==false,keys};""","""    const fightPermission=ready; // true/false/null before the new-roll point check
    if(remaining===0)ready=false;
    // Jesli serwer nie poda ani stanu punktow, ani canAttack=true, nie wysylamy POST.
    if(remaining===null&&ready!==true)ready=false;
    return {remaining,field,ready:ready!==false,fightPermission,keys};""")
one("      ready:pts.ready,keys:pts.keys};","      ready:pts.ready,fightPermission:pts.fightPermission,keys:pts.keys};")
one("  function prestigeAutoServerReady(d){return prestigeAutoStatusCheck(d).ready;}","""  function prestigeAutoCanFinish(points,candidates){
    if(!points||points.remaining!==0||points.fightPermission===false||!candidates.length)return false;
    const fingerprint=prestigeAutoRollFingerprint(candidates);
    if(!fingerprint||fingerprint===prestigeAuto.zeroFightRejectedFingerprint)return false;
    // Only a server-confirmed list, or explicit permission to fight, may be used at zero.
    const source=String(prestigeAuto.rollListSource||'');
    const confirmed=source==='potwierdzone losowanie'||source.startsWith('stan serwera:');
    return points.fightPermission===true||(points.fightPermission==null&&confirmed);
  }
  function prestigeAutoIsZeroPointsRejection(e){
    const msg=String(e?.message||e||'');
    return (Number(e?.status)===400||/HTTP\\s+400\\b/i.test(msg))&&
      /(?:brak|nie masz|nie posiadasz|niewystarczaj[ąa]c|za ma[łl]o).*punkt/i.test(msg);
  }
  function prestigeAutoServerReady(d){return prestigeAutoStatusCheck(d).ready;}""")
one("  prestigeAuto.consumedRollFingerprint=String(prestigeAuto.consumedRollFingerprint||'');","""  prestigeAuto.consumedRollFingerprint=String(prestigeAuto.consumedRollFingerprint||'');
  prestigeAuto.zeroFightRejectedFingerprint=String(prestigeAuto.zeroFightRejectedFingerprint||'');""")
one("prestigeAuto.lastRollAt=0;prestigeAuto.consumedRollFingerprint='';","prestigeAuto.lastRollAt=0;prestigeAuto.consumedRollFingerprint='';prestigeAuto.zeroFightRejectedFingerprint='';")
one("prestigeAuto.rollBlockedUntil=0;prestigeAuto.consumedRollFingerprint='';","prestigeAuto.rollBlockedUntil=0;prestigeAuto.consumedRollFingerprint='';prestigeAuto.zeroFightRejectedFingerprint='';")
one("""        if(!points.ready){
          prestigeAuto.status=points.remaining===0?'BRAK PUNKTOW AKCJI — czekam na odnowienie':
            'SERWER NIE POTWIERDZIL MOZLIWOSCI WALKI';return;
        }""","""        if(points.remaining>0)prestigeAuto.zeroFightRejectedFingerprint='';
        if(!points.ready&&!prestigeAutoCanFinish(points,prestigeAutoCandidates())){
          prestigeAuto.status=points.remaining===0?'BRAK PUNKTOW AKCJI — czekam na odnowienie':
            'SERWER NIE POTWIERDZIL MOZLIWOSCI WALKI';return;
        }""")
one("""          if(points.remaining===1&&Number(prestigeAuto.lastRollObservation?.decrease)===1){
            prestigeAuto.status='Pozostał 1 punkt • po poprzednim losowaniu licznik spadł o 1; czekam na odnowienie lub ręczną listę';
            return;
          }
""","")
one("""          if(prestigeAuto.lastStatus?.ready===false){
            prestigeAuto.status=prestigeAuto.lastStatus.remaining===0?'Brak punktów po losowaniu • czekam na odnowienie':'Serwer nie potwierdził możliwości ataku po losowaniu';return;
          }""","""          if(prestigeAuto.lastStatus?.ready===false&&!prestigeAutoCanFinish(prestigeAuto.lastStatus,prestigeAutoCandidates())){
            prestigeAuto.status=prestigeAuto.lastStatus.remaining===0?'Brak punktów po losowaniu • czekam na odnowienie':'Serwer nie potwierdził możliwości ataku po losowaniu';return;
          }""")
one("""        const result=await apiActive(`/api/duels/${cid}/fight`,{method:'POST',body});""","""        let result;
        try{
          result=await apiActive(`/api/duels/${cid}/fight`,{method:'POST',body});
        }catch(e){
          if(prestigeAuto.lastStatus?.remaining!==0||!prestigeAutoIsZeroPointsRejection(e))throw e;
          // Definitive rejection at zero is not an ambiguous write. Don't try the same roll again.
          prestigeAuto.zeroFightRejectedFingerprint=prestigeAutoRollFingerprint(candidates);
          const action=prestigeAuto.actions.findLast(a=>a.origin==='auto'&&a.status==='wyslano'&&a.targetId===choice.id);
          if(action)action.status='odrzucono: brak punktów';
          prestigeAuto.pendingOperation=null;
          prestigeAuto.status='Serwer odmówił walki po ostatnim losowaniu • czekam na odnowienie';
          prestigeAutoSave();return;
        }""")
one("    return prestigeAuto.actions.filter(a=>a.origin==='auto'&&new Date(Number(a.at)||0).toDateString()===today).length;","    return prestigeAuto.actions.filter(a=>a.origin==='auto'&&!String(a.status||'').startsWith('odrzucono:')&&new Date(Number(a.at)||0).toDateString()===today).length;")
one("      lastRollObservation:prestigeAuto.lastRollObservation,rollStatusInfo:prestigeAuto.rollStatusInfo,","      lastRollObservation:prestigeAuto.lastRollObservation,zeroFightRejectedFingerprint:prestigeAuto.zeroFightRejectedFingerprint,rollStatusInfo:prestigeAuto.rollStatusInfo,")
# League ranking displays the actual reward from the latest won attack with known XP,
# not the sum of all fights. Leave the raw history and ranking confidence intact.
one("defenseLosses:0,recent:[],xp:0};","defenseLosses:0,recent:[],xpPerWin:null};")
one("      if(x.leagueXpChange!=null&&Number.isFinite(Number(x.leagueXpChange)))row.xp+=Number(x.leagueXpChange);","""      if(x.direction==='attack'&&x.won===true&&row.xpPerWin===null){
        const gain=leagueLabNumber(x.leagueXpChange??x.xpAmount);
        if(gain!==null&&gain>=0)row.xpPerWin=gain;
      }""")
one("${x.xp>0?'+':''}${x.xp}","${x.xpPerWin==null?'—':'+'+x.xpPerWin}")
one("<th>Ostatnie 5</th><th>XP</th><th>Ocena</th>","<th>Ostatnie 5</th><th>XP / wygraną</th><th>Ocena</th>")
one("Historia Ligi pozostaje niezależna od prestiżu.</div>","XP / wygraną = nagroda z ostatniego wygranego ataku z odnotowanym XP (nie suma; — = brak danych). Historia Ligi pozostaje niezależna od prestiżu.</div>")
p.write_text(s,'utf8')
g=root/'app/build.gradle.kts'
z=g.read_text('utf8')
assert z.count('versionCode = 10084')==1 and z.count('versionName = "1.0.84"')==1
g.write_text(z.replace('versionCode = 10084','versionCode = 10085').replace('versionName = "1.0.84"','versionName = "1.0.85"'),'utf8')
print('PASS: patch 1.0.85')
