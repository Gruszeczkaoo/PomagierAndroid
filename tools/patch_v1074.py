"""Pomagier 1.0.74 / 8.8.81: safely recover T3 crafting jobs that vanish from workshop queue.

The job may be externally collected (or completed by another game module); when
its item is visible in the collection-owned inventory or deposit progress,
stop tracking the obsolete queue ID and deposit the real item. Never repeat an
unconfirmed crafting POST or assume ownership without server confirmation.
"""
from pathlib import Path
import sys
root = Path(sys.argv[1]) if len(sys.argv)>1 else Path('.')
p = root/'app/src/main/assets/pomagier.user.js'
s = p.read_text(encoding='utf-8')
def one(old, new, tag):
    global s
    count = s.count(old)
    if count != 1: raise RuntimeError(f'{tag}: expected 1 anchor, found {count}')
    s = s.replace(old, new, 1)

one('// @version      8.8.80','// @version      8.8.81','metadata')
one("const VERSION = '8.8.80';","const VERSION = '8.8.81';",'script version')
one("const ANDROID_VERSION = '1.0.73';","const ANDROID_VERSION = '1.0.74';",'Android version')

one('''  function collectionTargetQueueItem(job,recipes){''', '''  // Zlecenie znika z kolejki po odebraniu / zakończeniu; to nie musi być błąd.
  // Uznajemy je za rozliczone tylko po świeżym GET kolekcji, który potwierdza
  // posiadanie przedmiotu lub postęp wpłat/ukończeń od momentu startu.
  function collectionTargetOrphanResolved(job,col){
    const req=(col?.requiredItems||[]).find(r=>Number(r.itemId)===Number(job?.itemId));
    if(!req)return '';
    if(collectionShopNeed(req)<=0)return 'przedmiot już oddany';
    if(Number(req.owned||0)>0)return 'gotowy przedmiot jest w ekwipunku';
    if(Number.isFinite(Number(job?.depositedAtStart)) && job?.depositedAtStart!=null &&
       Number(req.deposited||0)>Number(job.depositedAtStart))return 'potwierdzono postęp oddawania';
    if(Number.isFinite(Number(job?.completionCountAtStart)) && job?.completionCountAtStart!=null &&
       Number(col.completionCount||0)>Number(job.completionCountAtStart))return 'kolekcja już ukończona';
    return '';
  }
  function collectionTargetQueueId(entry){
    return Number(entry?.id??entry?.queue_id??entry?.queueId??0);
  }
  function collectionTargetQueueItem(job,recipes){''','recovery helpers')

one('''      const queue=[...(Array.isArray(cr.queue)?cr.queue:[]),...(Array.isArray(cr.ready)?cr.ready:[])];
      const tracked=collectionTargetAuto.jobs;
      for(const job of tracked.slice()){
        const match=queue.find(q=>Number(q.id)===Number(job.queueId));
        if(!match){
          collectionTargetStop('STOP — nie odnaleziono śledzonej produkcji '+job.itemId+'; sprawdź warsztat');return;
        }
        const ready=Array.isArray(cr.ready)&&cr.ready.some(q=>Number(q.id)===Number(job.queueId));''', '''      const queue=[...(Array.isArray(cr.queue)?cr.queue:[]),...(Array.isArray(cr.ready)?cr.ready:[])];
      const tracked=collectionTargetAuto.jobs;
      for(const job of tracked.slice()){
        const match=queue.find(q=>collectionTargetQueueId(q)===Number(job.queueId));
        if(!match){
          const recovered=collectionTargetOrphanResolved(job,col);
          if(recovered){
            // Np. Bulgulator +1 widoczny w kolekcji, mimo że stary ID
            // zniknął z kolejki. Skasuj tylko lokalny wpis, NIE produkt.
            collectionTargetAuto.jobs=collectionTargetAuto.jobs.filter(j=>Number(j.queueId)!==Number(job.queueId));
            collectionTargetAuto.status='Odzyskano '+String(job.name||job.itemId)+': '+recovered+' — oddaję do kolekcji';
            collectionTargetSave();
            continue;
          }
          // Nie uruchamiaj następnego craftu bez dowodu zakończenia poprzedniego.
          // Pozostaw automat aktywny: stan może się uaktualnić po kolejnym GET.
          job.missingChecks=Math.min(100,Number(job.missingChecks||0)+1);
          collectionTargetAuto.status='Sprawdzam znikniętą produkcję '+String(job.name||job.itemId)+
            ' (kolejka #'+Number(job.queueId)+', kontrola '+job.missingChecks+'). Nie produkuję duplikatu.';
          collectionTargetSave();return;
        }
        job.missingChecks=0;
        const ready=Array.isArray(cr.ready)&&cr.ready.some(q=>collectionTargetQueueId(q)===Number(job.queueId));''','stale queue recovery')

one('''        const beforeIds=new Set(queue.map(x=>Number(x.id)));''', '''        const beforeIds=new Set(queue.map(x=>collectionTargetQueueId(x)));''','start queue snapshot')
one('''        const added=fresh.queue.find(q=>!beforeIds.has(Number(q.id))&&Number(q.recipe_id||q.recipeId||0)===Number(known.id));''', '''        const added=fresh.queue.find(q=>!beforeIds.has(collectionTargetQueueId(q))&&Number(q.recipe_id||q.recipeId||0)===Number(known.id));''', 'queue id after start')
one('''        collectionTargetAuto.jobs.push({queueId:Number(added.id),recipeId:Number(known.id),itemId:Number(req.itemId),name:String(req.name||''),at:Date.now()});
        collectionTargetAuto.status='Produkuję '+req.name+' • kolejka #'+Number(added.id);return;''', '''        collectionTargetAuto.jobs.push({queueId:collectionTargetQueueId(added),recipeId:Number(known.id),
          itemId:Number(req.itemId),name:String(req.name||''),at:Date.now(),
          depositedAtStart:Number(req.deposited||0),completionCountAtStart:Number(col.completionCount||0)});
        collectionTargetAuto.status='Produkuję '+req.name+' • kolejka #'+collectionTargetQueueId(added);return;''','track progress snapshots')
one('''        if(!added){collectionTargetStop('STOP — po rozpoczęciu produkcji nie wykryłem jej ID');return;}''', '''        if(!added || collectionTargetQueueId(added)<=0){collectionTargetStop('STOP — po rozpoczęciu produkcji nie wykryłem jej ID');return;}''','require positive queue ID')

p.write_text(s,encoding='utf-8')
g=root/'app/build.gradle.kts'
z=g.read_text(encoding='utf-8')
if z.count('versionCode = 10073')!=1 or z.count('versionName = "1.0.73"')!=1:
    raise SystemExit('v1074 requires Android 1.0.73')
g.write_text(z.replace('versionCode = 10073','versionCode = 10074',1)
   .replace('versionName = "1.0.73"','versionName = "1.0.74"',1),encoding='utf-8')
r=root/'README.md'
if r.exists():
    r.write_text(r.read_text(encoding='utf-8')+'\n\n## v1.0.74 / userscript 8.8.81\n'
      '- Naprawiono „nie odnaleziono śledzonej produkcji” przy Narzędziach T3: świeży stan kolekcji może potwierdzić gotowy produkt w ekwipunku lub oddanie i pozwala usunąć przestarzały numer zlecenia.\n'
      '- Gdy serwer nie potwierdza zakończenia, nie powtarzamy produkcji i nie wyłączamy od razu automatu; ponawiany jest tylko bezpieczny odczyt.\n'
      '- Zapamiętywany jest stan wpłat przy uruchomieniu produkcji, zachowane kontrole brakujących surowców i kosztów premium.\n',encoding='utf-8')
print('PASS: v1.0.74 / 8.8.81; collection T3 orphan recovery')
