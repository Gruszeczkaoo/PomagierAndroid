"""Pomagier 1.0.75 / 8.8.82: explicit opt-in Blackjack AUTO for virtual money.

Uses confirmed game API status/start/hit/stand. An exact finite-single-deck
expected-value policy selects hit/stand, with no external OCR or hidden-card
access. Defaults off at every app start. Capped sessions: 20 hands, stop loss
200 virtual PLN, take profit 200, fixed selected 10/50/100/200 stake.
"""
from pathlib import Path
import sys
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path('.')
p=root/'app/src/main/assets/pomagier.user.js'
s=p.read_text(encoding='utf-8')

def one(a,b,tag):
    global s
    n=s.count(a)
    if n!=1: raise RuntimeError(f'v1075 {tag}: expected 1 anchor, found {n}')
    s=s.replace(a,b,1)

one('// @version      8.8.81','// @version      8.8.82','userscript metadata')
one("const VERSION = '8.8.81';","const VERSION = '8.8.82';",'userscript version')
one("const ANDROID_VERSION = '1.0.74';","const ANDROID_VERSION = '1.0.75';",'android version')
strategy=Path(__file__).with_name('blackjack_strategy_v1075.js').read_text('utf-8')
module=Path(__file__).with_name('blackjack_auto_module_v1075.js').read_text('utf-8')
one('  function collectionTargetHTML(){',strategy+'\n'+module+'\n  function collectionTargetHTML(){','insert blackjack strategy and automation')
one("      case 'collections': return collectionShopHTML();", "      case 'collections': return collectionShopHTML();\n      case 'blackjack': return blackjackHTML();", 'tab router')
one("['collections','🧩 Kolekcje'],['purchases','🛒 Zakupy']", "['collections','🧩 Kolekcje'],['blackjack','🃏 Blackjack'],['purchases','🛒 Zakupy']", 'tab nav')
one(' || !!collectionTargetAuto.enabled);',' || !!collectionTargetAuto.enabled || !!blackjackAuto.enabled);','Android background mode')
one('    prestigeAutoGuard();\n    if(prestigeAuto.runtimeBusy) return;',
    '    prestigeAutoGuard();blackjackGuard();\n    if(prestigeAuto.runtimeBusy || blackjackAuto.runtimeBusy) return;', 'scheduler busy exclusion')
one('''    if(prestigeAuto.enabled && !prestigeAuto.runtimeBusy && !prestigeAutoBusyElsewhere() &&
       Date.now()-prestigeAuto.lastCheckAt>=prestigeAuto.checkMinutes*60000){
      prestigeAutoCycle({manual:false});
      return;
    }''', '''    if(prestigeAuto.enabled && !prestigeAuto.runtimeBusy && !prestigeAutoBusyElsewhere() &&
       Date.now()-prestigeAuto.lastCheckAt>=prestigeAuto.checkMinutes*60000){
      prestigeAutoCycle({manual:false});
      return;
    }
    if(blackjackAuto.enabled && __mgSessionTemplate && !blackjackAuto.runtimeBusy &&
       Date.now()>=blackjackAuto.nextAt){
      blackjackTick();return;
    }''','scheduler blackjack')
one("    if(act==='collection-t3-toggle'){", '''    if(act==='bj-start'){blackjackStart();return;}
    if(act==='bj-stop'){blackjackStop('Zatrzymano przez użytkownika');render();return;}
    if(act==='bj-check'){await blackjackRefresh();return;}
    if(act==='bj-export'){await blackjackExport();render();return;}
    if(act==='bj-stake'){
      if(!blackjackAuto.enabled){
        const stake=Number(btn.dataset.stake);
        if([10,50,100,200].includes(stake)){
          blackjackAuto.stake=stake;blackjackSave();render();
        }
      }
      return;
    }
    if(act==='collection-t3-toggle'){''','buttons handling')
p.write_text(s,encoding='utf-8')
g=root/'app/build.gradle.kts'
z=g.read_text('utf-8')
if z.count('versionCode = 10074')!=1 or z.count('versionName = "1.0.74"')!=1:raise RuntimeError('v1075 expects Android 1.0.74')
g.write_text(z.replace('versionCode = 10074','versionCode = 10075',1).replace('versionName = "1.0.74"','versionName = "1.0.75"',1),encoding='utf-8')
r=root/'README.md'
if r.exists(): r.write_text(r.read_text('utf-8')+'''\n\n## v1.0.75 / userscript 8.8.82
- Blackjack: standalone EV calculator for one deck and server-confirmed status/start/hit/stand; no OCR or hidden-card guessing.
- Optional autonomous virtual-money play; every new app run starts OFF, explicit in-app consent with fixed stake 10/50/100/200.
- No Martingale or card-counting claims. 20 hands/session, stop loss 200 PLN, take profit 200 PLN, no retry after uncertain POST.
- Free GET-only advice mode, export win/loss and EV; stops on unknown cards and account changes.
''',encoding='utf-8')
print('PASS: Blackjack opt-in Pomagier v1.0.75 / 8.8.82')
