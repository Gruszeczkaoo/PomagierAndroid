"""Pomagier 1.0.77 / 8.8.84 — fix blackjack API string face-card ranks.

Actual MenelGame JSON represents face ranks as 'A', 'K', 'Q', 'J',
while the blackjack EV evaluator used Number('A') -> NaN and rejected the hand.
Recognize both real API ranks and legacy numeric encodings, retain finite deck
checks, money safety limits and explicit opt-in. Clear a stale suggestion on
unknown cards and make error wording user-readable.
"""
from pathlib import Path
import sys
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path('.')
p=root/'app/src/main/assets/pomagier.user.js'
s=p.read_text(encoding='utf-8')
def one(a,b,tag):
 global s
 n=s.count(a)
 if n!=1: raise RuntimeError(f'v1077 {tag}: expected exactly one occurrence; found {n}')
 s=s.replace(a,b,1)
one('// @version      8.8.83','// @version      8.8.84','metadata')
one("const VERSION = '8.8.83';","const VERSION = '8.8.84';",'script version')
one("const ANDROID_VERSION = '1.0.76';","const ANDROID_VERSION = '1.0.77';",'android version')
one('''    const v=c=>{
      const x=Number(c?.r??c?.rank??c?.value??c);
      if(x===1||x===14)return 1;
      if(x>=10&&x<=13)return 10;
      return Number.isInteger(x)&&x>=2&&x<=9?x:0;
    };''','''    // Ranki z realnego API: {r:'A'|'K'|'Q'|'J'|'10'|'2'..'9', s:'H'..}.
    // Poprzedni Number('K') === NaN wyłączał całe AUTO mimo poprawnej karty.
    // Zachowujemy kompatybilność z testowymi numerycznymi 11..14.
    const v=c=>{
      const raw=c?.r??c?.rank??c?.value??c;
      if(typeof raw!=='string' && typeof raw!=='number')return 0;
      const r=String(raw).trim().toUpperCase();
      if(r==='A'||r==='ACE'||r==='1'||r==='14')return 1;
      if(r==='J'||r==='Q'||r==='K'||r==='T'||r==='JACK'||r==='QUEEN'||r==='KING')return 10;
      if(!/^(?:[2-9]|10|11|12|13)$/.test(r))return 0;
      const x=Number(r);
      return x>=10?10:x;
    };''','recognize real API rank strings')
one("        if(!decision)throw new Error('STOP — nieznane karty lub niezgodna talia');", "        if(!decision){blackjackAuto.lastDecision=null;throw new Error('nierozpoznane karty lub niezgodna talia (bez kolejnego zakładu)');}",'fix vague stop and stale decision')
one("    }catch(e){blackjackStop('STOP — '+String(e?.message||e).slice(0,130));}", "    }catch(e){blackjackAuto.lastDecision=null;blackjackStop('STOP — '+String(e?.message||e).replace(/^STOP\\s*[—-]\\s*/,'').slice(0,130));}",'avoid duplicate STOP')
p.write_text(s,encoding='utf-8')
g=root/'app/build.gradle.kts'
z=g.read_text(encoding='utf-8')
if z.count('versionCode = 10076')!=1 or z.count('versionName = "1.0.76"')!=1:raise RuntimeError('v1077 requires Android 1.0.76')
g.write_text(z.replace('versionCode = 10076','versionCode = 10077',1).replace('versionName = "1.0.76"','versionName = "1.0.77"',1),encoding='utf-8')
r=root/'README.md'
if r.exists(): r.write_text(r.read_text(encoding='utf-8')+'''
 
## Pomagier 1.0.77 / 8.8.84
- Naprawa Blackjack AUTO: rozpoznawanie kart K/Q/J/A z prawdziwego API gry, przy zachowaniu numerycznych 11/12/13/14 i kontroli liczby kart w talii.
- Przy nierozpoznanych danych automat nadal nie stawia kolejnego zakładu; nie pokazuje nieaktualnej podpowiedzi i nie powiela słowa STOP.
- Poprawny STOP +200 zł jest zgodny z zabezpieczeniem zysku, więc limit nie został zmieniony.
''',encoding='utf-8')
print('PASS: Blackjack string face ranks v1.0.77 / 8.8.84')
