"""Pomagier 1.0.76 / 8.8.83: Passive, privacy-filtered blackjack API diagnostics.
Captures existing game/API JSON responses for status/start/hit/stand. No bets or
new game calls are made. Explicit opt-in; disabled after application restart.
"""
from pathlib import Path
import sys
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path('.')
p=root/'app/src/main/assets/pomagier.user.js'
s=p.read_text(encoding='utf-8')
def one(a,b,tag):
 global s
 n=s.count(a)
 if n!=1: raise RuntimeError(f'v1076 {tag}: expected 1 anchor, found {n}')
 s=s.replace(a,b,1)
one('// @version      8.8.82','// @version      8.8.83','metadata')
one("const VERSION = '8.8.82';","const VERSION = '8.8.83';",'script')
one("const ANDROID_VERSION = '1.0.75';","const ANDROID_VERSION = '1.0.76';",'android')
module=Path(__file__).with_name('blackjack_diagnostics_v1076.js').read_text('utf-8')
one('  function collectionTargetHTML(){',module+'\n  function collectionTargetHTML(){','module insertion')
# Append diag section to the Blackjack panel only.
first=s.find('  function blackjackHTML(){')
last=s.find('  async function blackjackExport(){',first)
if first<0 or last<0:raise RuntimeError('blackjack HTML boundaries missing')
section=s[first:last]
anchor='      </div>`;\n  }\n'
if section.count(anchor)!=1:raise RuntimeError('blackjack HTML close anchor unexpected')
s=s[:first]+section.replace(anchor,'      </div>${blackjackDiagHTML()}`;\n  }\n')+s[last:]
one("    if(act==='bj-start'){blackjackStart();return;}", """    if(act==='bj-diag-toggle'){blackjackDiagToggle();return;}
    if(act==='bj-diag-export'){await blackjackDiagExport();return;}
    if(act==='bj-diag-clear'){blackjackDiagClear();return;}
    if(act==='bj-start'){blackjackStart();return;}""",'controls')
p.write_text(s,encoding='utf-8')
g=root/'app/build.gradle.kts'
z=g.read_text(encoding='utf-8')
if z.count('versionCode = 10075')!=1 or z.count('versionName = "1.0.75"')!=1:raise RuntimeError('requires 1.0.75')
g.write_text(z.replace('versionCode = 10075','versionCode = 10076',1).replace('versionName = "1.0.75"','versionName = "1.0.76"',1),encoding='utf-8')
r=root/'README.md'
if r.exists():
 r.write_text(r.read_text(encoding='utf-8')+'''\n\n## Pomagier 1.0.76 / 8.8.83
- Osobna, domyślnie wyłączona diagnostyka Blackjacka: odczyt istniejących odpowiedzi status/start/hit/stand (fetch/XHR) bez zakładów i dodatkowych zapytań.
- Eksport JSON z nazwami pól i odpowiedziami po maskowaniu tokenów, sekretów i danych kontaktowych. Maksymalnie 60 zdarzeń; po zmianie postaci zapis jest usuwany.
- Podpowiedź i gra AUTO nie zostały zmienione.\n''',encoding='utf-8')
print('PASS: Blackjack passive API diagnostics v1.0.76 / 8.8.83')