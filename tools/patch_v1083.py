"""1.0.83: a confirmed roll and a one-point counter change must not stop prestige."""
from pathlib import Path
import sys
root=Path(sys.argv[1])
p=root/'app/src/main/assets/pomagier.user.js'
s=p.read_text('utf8')
def one(a,b):
 global s
 if s.count(a)!=1: raise RuntimeError(f'anchor expected once ({s.count(a)}): {a[:110]}')
 s=s.replace(a,b,1)
one('// @version      8.8.89','// @version      8.8.90')
one("const VERSION = '8.8.89';","const VERSION = '8.8.90';")
one("const ANDROID_VERSION = '1.0.82';","const ANDROID_VERSION = '1.0.83';")
one("  prestigeAuto.phase=String(prestigeAuto.phase||'');","""  prestigeAuto.phase=String(prestigeAuto.phase||'');
  prestigeAuto.lastRollObservation=prestigeAuto.lastRollObservation&&typeof prestigeAuto.lastRollObservation==='object'?prestigeAuto.lastRollObservation:null;""")
one("      prestigeAuto.pendingOperation=null;prestigeAuto.rollVerifyBefore=null;prestigeAuto.retryAt=0;prestigeAuto.readFailures=0;prestigeAuto.phase='';","""      prestigeAuto.pendingOperation=null;prestigeAuto.rollVerifyBefore=null;prestigeAuto.lastRollObservation=null;prestigeAuto.retryAt=0;prestigeAuto.readFailures=0;prestigeAuto.phase='';""")
one("""    const before=Number(prestigeAuto.rollVerifyBefore);
    prestigeAuto.rollVerifyBefore=null;
    if(after.remaining<before){prestigeAutoStop('STOP: losowanie zużyło punkty lub stan zmienił się w grze');return false;}
    prestigeAutoSave();
    return true;""","""    const before=Number(prestigeAuto.rollVerifyBefore);
    const remaining=Number(after.remaining);
    const decrease=before-remaining;
    prestigeAuto.rollVerifyBefore=null;
    prestigeAuto.lastRollObservation={at:Date.now(),before,after:remaining,decrease,ready:after.ready===true};
    // One-point changes were observed during normal play with a confirmed opponent list.
    // The counter may reflect a delayed fight or an actual roll cost. Never infer which.
    if(decrease>1){prestigeAutoStop('STOP: po losowaniu stan punktów spadł o '+decrease+' ('+before+' → '+remaining+')');return false;}
    if(decrease===1){
      prestigeAuto.status=remaining>0?'Po losowaniu '+before+' → '+remaining+' pkt • wykorzystam aktualną listę':'Po losowaniu brak punktów • czekam na odnowienie';
    }
    prestigeAutoSave();
    return true;""")
# Reserve the last point when a previous confirmed roll changed the counter. Only fresh
# candidates are used; manual rolling or another regeneration can release the wait.
one("""        if(!prestigeAutoCandidates().length){
          await prestigeAutoMaybeRoll(cid,points);""","""        if(!prestigeAutoCandidates().length){
          if(points.remaining===1&&Number(prestigeAuto.lastRollObservation?.decrease)===1){
            prestigeAuto.status='Pozostał 1 punkt • po poprzednim losowaniu licznik spadł o 1; czekam na odnowienie lub ręczną listę';
            return;
          }
          await prestigeAutoMaybeRoll(cid,points);""")
one("""          if(prestigeAuto.rollVerifyBefore!=null||prestigeAuto.lastStatus?.ready===false){
            prestigeAuto.status='BRAK PUNKTOW PO LOSOWANIU — bez ataku';return;
          }""","""          if(prestigeAuto.rollVerifyBefore!=null){
            prestigeAuto.status='Czekam na potwierdzenie punktów po losowaniu';return;
          }
          if(prestigeAuto.lastStatus?.ready===false){
            prestigeAuto.status=prestigeAuto.lastStatus.remaining===0?'Brak punktów po losowaniu • czekam na odnowienie':'Serwer nie potwierdził możliwości ataku po losowaniu';return;
          }""")
one("      <div class=\"sub\">Etap: ${esc(prestigeAuto.phase||'—')}${prestigeAuto.retryAt>0?' • następna próba '+new Date(prestigeAuto.retryAt).toLocaleTimeString('pl-PL'):''}</div>","""      <div class="sub">Etap: ${esc(prestigeAuto.phase||'—')}${prestigeAuto.retryAt>0?' • następna próba '+new Date(prestigeAuto.retryAt).toLocaleTimeString('pl-PL'):''}</div>
      ${prestigeAuto.lastRollObservation?'<div class="sub">Ostatnie losowanie: '+esc(String(prestigeAuto.lastRollObservation.before))+' → '+esc(String(prestigeAuto.lastRollObservation.after))+' pkt</div>':''}""")
one("      phase:prestigeAuto.phase,retryAt:prestigeAuto.retryAt,readFailures:prestigeAuto.readFailures,pendingOperation:prestigeAuto.pendingOperation};","""      phase:prestigeAuto.phase,retryAt:prestigeAuto.retryAt,readFailures:prestigeAuto.readFailures,pendingOperation:prestigeAuto.pendingOperation,
      lastRollObservation:prestigeAuto.lastRollObservation};""")
p.write_text(s,'utf8')
g=root/'app/build.gradle.kts'
z=g.read_text('utf8')
assert z.count('versionCode = 10082')==1 and z.count('versionName = "1.0.82"')==1
g.write_text(z.replace('versionCode = 10082','versionCode = 10083').replace('versionName = "1.0.82"','versionName = "1.0.83"'),'utf8')
print('PASS: patch 1.0.83')
