"""Pomagier 1.0.73 / 8.8.80: recognize real numeric learned flags in T3 crafting.

The menelgame API represents a learned recipe as is_learned: 1 (not JS true).
Preserve server can_craft, currency and collection safety checks. No external API call.
"""
from pathlib import Path
import sys
root = Path(sys.argv[1]) if len(sys.argv)>1 else Path('.')
p = root/'app/src/main/assets/pomagier.user.js'
s = p.read_text(encoding='utf-8')

def one(old, new, name):
    global s
    hits = s.count(old)
    if hits != 1:
        raise SystemExit(f'v1073 {name}: expected one anchor, found {hits}')
    s = s.replace(old, new, 1)

one('// @version      8.8.79', '// @version      8.8.80', 'metadata')
one("const VERSION = '8.8.79';", "const VERSION = '8.8.80';", 'script version')
one("const ANDROID_VERSION = '1.0.72';", "const ANDROID_VERSION = '1.0.73';", 'android version')
one('''  function collectionTargetRecipe(recipes,itemId){
    return (recipes||[]).find(x=>Number(x.result_item_id||x.resultItemId||0)===Number(itemId)&&
      Number.isSafeInteger(Number(x.id)) && Number(x.id)>0 && x.is_learned===true &&
      x.can_craft===true && !hasForbiddenCoins(x) &&
      (!Array.isArray(recipeCoinTypes(x)) || recipeCoinTypes(x).length===0))||null;
  }''', '''  // Gra zwraca is_learned: 1, a czasem boolean true. 1 to poznana receptura.
  // can_craft musi potwierdzić serwer; nie zgadujemy możliwości produkcji.
  function collectionTargetIsLearned(recipe){
    return recipe?.is_learned===true || Number(recipe?.is_learned)===1;
  }
  function collectionTargetCanCraft(recipe){
    return recipe?.can_craft===true || Number(recipe?.can_craft)===1;
  }
  function collectionTargetRecipe(recipes,itemId){
    return (recipes||[]).find(x=>Number(x.result_item_id||x.resultItemId||0)===Number(itemId)&&
      Number.isSafeInteger(Number(x.id)) && Number(x.id)>0 &&
      collectionTargetIsLearned(x) && collectionTargetCanCraft(x) &&
      !hasForbiddenCoins(x) && recipeCoinTypes(x).length===0)||null;
  }
  function collectionTargetRecipeStatus(recipe){
    if(!recipe)return 'brak receptury w danych warsztatu';
    if(!collectionTargetIsLearned(recipe))return 'receptura niepoznana';
    if(recipeCoinTypes(recipe).length>0 || hasForbiddenCoins(recipe))return 'receptura wymaga monet — pomijam';
    if(!collectionTargetCanCraft(recipe))return 'warsztat nie potwierdza dostępnych surowców lub produkcji';
    return 'gotowa do wytworzenia';
  }''', 'numeric learned/available flags')
one('''      // Równoległa produkcja tego samego przedmiotu w warsztacie — czekamy, nie dublujemy.
      for(const req of col.requiredItems||[]){''', '''      // Równoległa produkcja tego samego przedmiotu w warsztacie — czekamy, nie dublujemy.
      const missingRecipeReasons=[];
      for(const req of col.requiredItems||[]){''', 'reason accumulator')
one("        if(!recipe){collectionTargetAuto.status='BRAK RECEPTURY: '+req.name;continue;}", "        if(!recipe){missingRecipeReasons.push(req.name+': brak receptury');continue;}", 'missing recipe')
one("        if(!known){collectionTargetAuto.status='Czekam na surowce lub naukę receptury: '+req.name;return;}", "        if(!known){missingRecipeReasons.push(req.name+': '+collectionTargetRecipeStatus(recipe));continue;}", 'handle uncraftable and check other recipes')
one("      collectionTargetAuto.status='Wszystko oddane — czekam na możliwość odbioru nagrody';", "      collectionTargetAuto.status=missingRecipeReasons.length?'Czekam: '+missingRecipeReasons.join(' | ').slice(0,170):'Wszystko oddane — czekam na możliwość odbioru nagrody';", 'use detailed status')
p.write_text(s, encoding='utf-8')
g = root/'app/build.gradle.kts'
z=g.read_text(encoding='utf-8')
if z.count('versionCode = 10072')!=1 or z.count('versionName = "1.0.72"')!=1:
    raise SystemExit('v1073 requires Android 1.0.72')
g.write_text(z.replace('versionCode = 10072', 'versionCode = 10073', 1).replace('versionName = "1.0.72"','versionName = "1.0.73"',1),encoding='utf-8')
readme=root/'README.md'
if readme.exists():
    readme.write_text(readme.read_text(encoding='utf-8')+'\n\n## v1.0.73 / userscript 8.8.80\n- Naprawiono rozpoznawanie receptur kolekcji Narzędzia T3: API zwraca is_learned=1, poprzedni kod sprawdzał tylko JS true.\n- Rozróżnienie niepoznanej receptury, braku surowców i wymogu monet; jeśli jednego przedmiotu nie da się wytworzyć, próbuje inne brakujące.\n- Zachowane kontrole serwera, kolejki, bezpiecznych monet i deduplikacja produkcji.\n',encoding='utf-8')
print('PASS: v1.0.73 / 8.8.80; numeric learned flags recognized')