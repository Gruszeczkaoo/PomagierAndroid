"""Pomagier 1.0.79 / 8.8.86 — opt-in virtual roulette AUTO.

Based on MenelGame roulette UI: /api/hazard/roulette/spin/:id
POST {stake:10|50|100,betType:red|black|green|even|odd|low|high}.
Keep fixed stakes, no Martingale, no future-number claims, limits and once-only POST.
"""
from pathlib import Path
import sys
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path('.')
p=root/'app/src/main/assets/pomagier.user.js'
s=p.read_text('utf-8')
def one(a,b,tag):
 global s
 n=s.count(a)
 if n!=1: raise RuntimeError(f'v1079 {tag}: expected 1 anchor, found {n}')
 s=s.replace(a,b,1)
one('// @version      8.8.85','// @version      8.8.86','metadata')
one("const VERSION = '8.8.85';","const VERSION = '8.8.86';",'script version')
one("const ANDROID_VERSION = '1.0.78';","const ANDROID_VERSION = '1.0.79';",'Android version')
mod=Path(__file__).with_name('roulette_auto_module_v1079.js').read_text('utf-8')
one('  function blackjackOptimalDecision(',mod+'\n  function blackjackOptimalDecision(','roulette module')
one("      case 'blackjack': return blackjackHTML();","      case 'blackjack': return blackjackHTML();\n      case 'roulette': return rouletteHTML();",'tab routing')
one("['blackjack','🃏 Blackjack'],['purchases'", "['blackjack','🃏 Blackjack'],['roulette','🎰 Ruletka'],['purchases'",'tab strip')
one("|| !!blackjackAuto.enabled);","|| !!blackjackAuto.enabled || !!rouletteAuto.enabled);",'background service')
one("    if(act==='bj-start'){blackjackStart();return;}",'''    if(act==='roulette-start'){rouletteStart();return;}
    if(act==='roulette-stop'){rouletteStop('Zatrzymano przez użytkownika');render();return;}
    if(act==='roulette-export'){await rouletteExport();render();return;}
    if(act==='roulette-bet'){rouletteSet('betType',String(btn.dataset.bet||''));return;}
    if(act==='roulette-stake'){rouletteSet('stake',Number(btn.dataset.value));return;}
    if(act==='roulette-limit'){rouletteSet(String(btn.dataset.key||''),Number(btn.dataset.value));return;}
    if(act==='roulette-custom'){rouletteCustomLimit(String(btn.dataset.key||''));return;}
    if(act==='bj-start'){blackjackStart();return;}''','actions')
one('''    if(blackjackAuto.enabled && __mgSessionTemplate && !blackjackAuto.runtimeBusy &&
       Date.now()>=blackjackAuto.nextAt){
      blackjackTick();return;
    }''', '''    if(blackjackAuto.enabled && __mgSessionTemplate && !blackjackAuto.runtimeBusy &&
       Date.now()>=blackjackAuto.nextAt){
      blackjackTick();return;
    }
    if(rouletteAuto.enabled && __mgSessionTemplate && !rouletteAuto.runtimeBusy &&
       Date.now()>=rouletteAuto.nextAt){
      rouletteTick();return;
    }''','scheduler')
one('''  function blackjackStart(){
    blackjackGuard();
    if(blackjackAuto.enabled)return;''','''  function blackjackStart(){
    blackjackGuard();
    if(typeof rouletteAuto!=='undefined'&&rouletteAuto.enabled){
      blackjackAuto.status='Wyłącz najpierw Ruletka AUTO';render();return;
    }
    if(blackjackAuto.enabled)return;''','no simultaneous blackjack/roulette')
one('''       raidAuto?.runtimeBusy||pvpLab?.syncing||leagueLab?.syncing)return;
    blackjackAuto.runtimeBusy=true;''','''       raidAuto?.runtimeBusy||pvpLab?.syncing||leagueLab?.syncing||
       (typeof rouletteAuto!=='undefined'&&rouletteAuto.runtimeBusy))return;
    blackjackAuto.runtimeBusy=true;''','race guard blackjack')
p.write_text(s,'utf-8')
g=root/'app/build.gradle.kts'
z=g.read_text('utf-8')
if z.count('versionCode = 10078')!=1 or z.count('versionName = "1.0.78"')!=1:raise RuntimeError('v1079 expects 1.0.78')
g.write_text(z.replace('versionCode = 10078','versionCode = 10079',1).replace('versionName = "1.0.78"','versionName = "1.0.79"',1),'utf-8')
r=root/'README.md'
if r.exists(): r.write_text(r.read_text('utf-8')+'''
 
## Pomagier 1.0.79 / userscript 8.8.86
- Ruletka AUTO: niezależna zakładka; jedno żądanie POST = jeden obrót, tylko wirtualna waluta. Obsługa stawek 10, 50, 100 zł i zakładów z interfejsu gry.
- Wyłącznie jawna zgoda dla każdej sesji, domyślnie wyłączony, limity straty i obrotów obowiązkowe, zysk opcjonalny.
- Brak Martingale, przewidywania numerów, retry po niepewnym POST. Odczyt wyniku z serwera, kontrola wartości i zgodności z typem zakładu, eksport historii.
- Podczas aktywnej sesji nie można zmieniać ustawień; dwa automaty hazardowe wzajemnie się wykluczają.
- Testy syntetyczne. Pierwszą rzeczywistą odpowiedź ruletki trzeba jeszcze potwierdzić na koncie w grze (test z minimalną stawką).
''','utf-8')
print('PASS: Roulette AUTO v1.0.79 / 8.8.86')
