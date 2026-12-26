"""Pomagier 1.0.78 / 8.8.85: configurable blackjack profit/loss/round stop limits.

Virtual game currency only. Existing stake and conservative default caps retained;
stop-loss (200..200000), rounds (1..10000), take profit (0 off or 10..1000000).
Config is edited only while AUTO is OFF and confirmed on each session start.
"""
from pathlib import Path
import sys
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path('.')
p=root/'app/src/main/assets/pomagier.user.js'
s=p.read_text(encoding='utf-8')
def one(a,b,tag):
 global s
 n=s.count(a)
 if n!=1: raise RuntimeError(f'v1078 {tag}: expected 1 anchor, found {n}')
 s=s.replace(a,b,1)
one('// @version      8.8.84','// @version      8.8.85','metadata')
one("const VERSION = '8.8.84';","const VERSION = '8.8.85';",'script version')
one("const ANDROID_VERSION = '1.0.77';","const ANDROID_VERSION = '1.0.78';",'Android version')
one("  const bjStored=loadJSON(BJ_KEY,{})||{};", """  const bjStored=loadJSON(BJ_KEY,{})||{};
  // Trzy konfigurowalne ograniczenia. Zero w progu zysku = wyłącz tylko tę
  // przesłankę zatrzymania. Limit straty i liczby rozdań pozostają obowiązkowe.
  function blackjackLimitInt(value,min,max,fallback,allowZero=false){
    const n=Number(value);
    if(!Number.isSafeInteger(n))return fallback;
    if(allowZero && n===0)return 0;
    return n>=min && n<=max?n:fallback;
  }
  function blackjackMoney(n){return Number(n).toLocaleString('pl-PL');}
  const bjStoredForCharacter=!bjStored.characterId || Number(bjStored.characterId)===Number(settings.characterId||0);
""",'safe config helpers')
one("    stopLoss:200,takeProfit:200,maxRounds:20,", """    stopLoss:bjStoredForCharacter?blackjackLimitInt(bjStored.stopLoss,1,200000,200):200,
    takeProfit:bjStoredForCharacter?blackjackLimitInt(bjStored.takeProfit,10,1000000,200,true):200,
    maxRounds:bjStoredForCharacter?blackjackLimitInt(bjStored.maxRounds,1,10000,20):20,""",'stored defaults')
one("    saveJSON(BJ_KEY,{stake:blackjackAuto.stake,history:blackjackAuto.history.slice(-60)});", """    saveJSON(BJ_KEY,{characterId:blackjackAuto.characterId,
      stake:blackjackAuto.stake,stopLoss:blackjackAuto.stopLoss,
      takeProfit:blackjackAuto.takeProfit,maxRounds:blackjackAuto.maxRounds,
      history:blackjackAuto.history.slice(-60)});""",'persist settings')
one("      blackjackAuto.lastDecision=null;blackjackAuto.lastGame=null;\n      blackjackAuto.status='Zmiana postaci — automat wyłączony';", """      blackjackAuto.lastDecision=null;blackjackAuto.lastGame=null;
      // Nowa postać nie dziedziczy wysokich limitów ani stawek poprzednika.
      blackjackAuto.stake=10;blackjackAuto.stopLoss=200;
      blackjackAuto.takeProfit=200;blackjackAuto.maxRounds=20;
      blackjackAuto.status='Zmiana postaci — automat wyłączony, limity przywrócone';
      blackjackSave();""",'account isolation')
one("""  function blackjackCanStartRound(){
    const x=blackjackAuto.session;
    if(x.rounds>=blackjackAuto.maxRounds)return 'STOP — limit 20 rozdań w sesji';
    if(x.profit>=blackjackAuto.takeProfit)return 'STOP — osiągnięto cel +200 zł';
    if(x.profit<=-blackjackAuto.stopLoss)return 'STOP — limit strat -200 zł';
    if(x.profit-blackjackAuto.stake < -blackjackAuto.stopLoss)
      return 'STOP — następna stawka przekroczyłaby limit strat';
    return '';
  }""", """  function blackjackCanStartRound(){
    const x=blackjackAuto.session;
    if(x.rounds>=blackjackAuto.maxRounds)return 'STOP — wykonano '+x.rounds+'/'+blackjackAuto.maxRounds+' rozdań';
    if(blackjackAuto.takeProfit>0 && x.profit>=blackjackAuto.takeProfit)
      return 'STOP — osiągnięto cel +'+blackjackMoney(blackjackAuto.takeProfit)+' zł';
    if(x.profit<=-blackjackAuto.stopLoss)
      return 'STOP — limit straty -'+blackjackMoney(blackjackAuto.stopLoss)+' zł';
    if(x.profit-blackjackAuto.stake < -blackjackAuto.stopLoss)
      return 'STOP — kolejna stawka mogłaby przekroczyć limit straty';
    return '';
  }
  // Zmiana limitów jest dozwolona wyłącznie przed sesją. Ustawienia są
  // potwierdzane ponownie przy każdym włączeniu AUTO.
  function blackjackSetLimit(key,value){
    if(blackjackAuto.enabled || blackjackAuto.runtimeBusy)return false;
    const bounds={stopLoss:[1,200000],takeProfit:[10,1000000],maxRounds:[1,10000]};
    if(!Object.prototype.hasOwnProperty.call(bounds,key))return false;
    const n=Number(value),range=bounds[key];
    if(!Number.isSafeInteger(n) || !(key==='takeProfit'&&n===0) && (n<range[0]||n>range[1])){
      blackjackAuto.status='Błędna wartość: '+key+' (zakres '+range.join('–')+')';render();return false;
    }
    blackjackAuto[key]=n;
    blackjackAuto.status='Zapisano limit: '+(key==='maxRounds'?'rundy '+n:(key==='stopLoss'?'strata -':'zysk +')+blackjackMoney(n)+(key==='takeProfit'&&n===0?' (wyłączony)':' zł'));
    blackjackSave();render();return true;
  }
  function blackjackAskLimit(key){
    if(blackjackAuto.enabled || blackjackAuto.runtimeBusy)return;
    const names={stopLoss:'straty (np. 20000 lub 200000)',takeProfit:'zysku (0 = wyłącz stop po zysku)',maxRounds:'liczby rozdań'};
    if(!Object.prototype.hasOwnProperty.call(names,key))return;
    const v=prompt('Podaj limit '+names[key]+'. Wpisz samą liczbę.',String(blackjackAuto[key]));
    if(v===null)return;
    const cleaned=String(v).replace(/[\\s\\u00a0]/g,'');
    if(!/^\\d+$/.test(cleaned)){
      blackjackAuto.status='Wpisz poprawną liczbę całkowitą, np. 20000';render();return;
    }
    blackjackSetLimit(key,Number(cleaned));
  }""",'config edit and stop checks')
# Fix accidental double escaping in generated JS regex: raw replacement text was Python double escaped.
s=s.replace("String(v).replace(/[\\\\s\\\\u00a0]/g,'')", "String(v).replace(/[\\s\\u00a0]/g,'')")
s=s.replace("if(!/^\\\\d+$/.test(cleaned))", "if(!/^\\d+$/.test(cleaned))")
one("""      </div><div class="sub">Ostrożne ustawienie: 10 zł. Limit sesji: 20 rozdań, stop po -200 zł lub +200 zł. Przy wyższym zakładzie limit strat może zablokować następne rozdanie.</div>
      <div class="sub">Żadna strategia nie gwarantuje zysku; gra może mieć przewagę kasyna. Nie używam progresji stawek po porażkach ani nie zakładam, że talia przechodzi między rundami.</div></div>""", """      </div><div class="sub">Stawka jest stała. Nie ma podwajania po przegranej ani automatycznego zwiększania stawki.</div></div>
      <div class="section"><b>Limity zakończenia sesji</b>
        <div class="sub">Automat zatrzyma się po pierwszym osiągniętym warunku: limit straty, zysku lub liczby rozdań.</div>
        <div class="sub"><b>Strata:</b> -${blackjackMoney(x.stopLoss)} zł • <b>Zysk:</b> ${x.takeProfit===0?'bez limitu':'+'+blackjackMoney(x.takeProfit)+' zł'} • <b>Rundy:</b> ${blackjackMoney(x.maxRounds)}</div>
        <details><summary>⚙️ Zmień limity (tylko gdy AUTO wyłączone)</summary>
          <div class="sub" style="margin-top:8px">Maksymalna strata wirtualnej waluty</div>
          <div class="helper-actions">
            ${[200,20000,200000].map(n=>`<button data-act="bj-limit" data-key="stopLoss" data-value="${n}" ${x.enabled?'disabled':''} class="${x.stopLoss===n?'btn-main':''}">-${blackjackMoney(n)} zł</button>`).join('')}
            <button data-act="bj-custom-limit" data-key="stopLoss" ${x.enabled?'disabled':''}>Inna kwota…</button>
          </div>
          <div class="sub">Zatrzymanie po osiągnięciu zysku</div>
          <div class="helper-actions">
            ${[0,200,1000,10000].map(n=>`<button data-act="bj-limit" data-key="takeProfit" data-value="${n}" ${x.enabled?'disabled':''} class="${x.takeProfit===n?'btn-main':''}">${n===0?'Wyłącz +limit':'+'+blackjackMoney(n)+' zł'}</button>`).join('')}
            <button data-act="bj-custom-limit" data-key="takeProfit" ${x.enabled?'disabled':''}>Inna kwota…</button>
          </div>
          <div class="sub">Maksymalna liczba rozdań</div>
          <div class="helper-actions">
            ${[20,100,500,1000].map(n=>`<button data-act="bj-limit" data-key="maxRounds" data-value="${n}" ${x.enabled?'disabled':''} class="${x.maxRounds===n?'btn-main':''}">${blackjackMoney(n)}</button>`).join('')}
            <button data-act="bj-custom-limit" data-key="maxRounds" ${x.enabled?'disabled':''}>Inna liczba…</button>
          </div>
        </details>
        <div class="sub">Uwaga: -200 000 zł oznacza możliwość utraty nawet 200 000 zł waluty gry. Limit strat i rund pozostają aktywne, nawet gdy wyłączysz limit zysku. Kontrole wykonywane są między rozdaniami.</div>
      </div>
      <div class="section"><div class="sub">Strategia nie gwarantuje zysku i gra może mieć przewagę kasyna.</div></div>""",'controls UI')
one("""    const ok=confirm('Włączyć samodzielny BLACKJACK? To wydaje walutę gry. Stawka '+blackjackAuto.stake+
      ' zł na rozdanie, max 20 rozdań, STOP po -200 zł / +200 zł. Blackjack ma przewagę kasyna i można stracić wszystkie postawione środki. Bez gwarancji zysku.');""", """    const ok=confirm('Włączyć samodzielny BLACKJACK? To wydaje walutę gry.\\n'+
      'Stawka: '+blackjackMoney(blackjackAuto.stake)+' zł za rozdanie.\\n'+
      'Rundy maks.: '+blackjackMoney(blackjackAuto.maxRounds)+'.\\n'+
      'Stop straty: -'+blackjackMoney(blackjackAuto.stopLoss)+' zł.\\n'+
      'Stop zysku: '+(blackjackAuto.takeProfit===0?'wyłączony':'+'+blackjackMoney(blackjackAuto.takeProfit)+' zł')+'.\\n'+
      'Zwiększenie limitów może oznaczać dużą stratę wirtualnej waluty. Brak gwarancji zysku. Potwierdzasz?');""",'dynamic consent')
one("""      exportedAt:new Date().toISOString(),characterId:x.characterId,stake:x.stake,
      session:x.session,status:x.status,lastDecision:x.lastDecision,history:x.history""", """      exportedAt:new Date().toISOString(),characterId:x.characterId,stake:x.stake,
      stopLoss:x.stopLoss,takeProfit:x.takeProfit,maxRounds:x.maxRounds,
      session:x.session,status:x.status,lastDecision:x.lastDecision,history:x.history""",'export limits')
one("    if(act==='bj-start'){blackjackStart();return;}", """    if(act==='bj-limit'){blackjackSetLimit(String(btn.dataset.key||''),Number(btn.dataset.value));return;}
    if(act==='bj-custom-limit'){blackjackAskLimit(String(btn.dataset.key||''));return;}
    if(act==='bj-start'){blackjackStart();return;}""",'buttons')
p.write_text(s,encoding='utf-8')
g=root/'app/build.gradle.kts'
z=g.read_text(encoding='utf-8')
if z.count('versionCode = 10077')!=1 or z.count('versionName = "1.0.77"')!=1:raise RuntimeError('requires Android 1.0.77')
g.write_text(z.replace('versionCode = 10077','versionCode = 10078',1).replace('versionName = "1.0.77"','versionName = "1.0.78"',1),encoding='utf-8')
r=root/'README.md'
if r.exists(): r.write_text(r.read_text(encoding='utf-8')+'''\n\n## Pomagier 1.0.78 / userscript 8.8.85
- Blackjack: konfiguracja STOP straty (do 200 000 zł), STOP zysku (0 wyłącza próg zysku), liczba rozdań (1–10 000); wygrywa pierwsze osiągnięte ograniczenie.
- Podtrzymane limity bezpieczeństwa domyślnie: -200 zł, +200 zł, 20 rozdań. Wysokie wartości wymagają wyboru użytkownika i potwierdzenia sesji.
- Konfiguracja zapisywana dla postaci; po zmianie postaci wysokie limity resetowane. Eksport blackjacka dołącza ustawienia.
''',encoding='utf-8')
print('PASS: Blackjack configurable stop limits v1.0.78 / 8.8.85')