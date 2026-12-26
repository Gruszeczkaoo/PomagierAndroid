const fs=require('fs');const vm=require('vm');const assert=require('assert');
const src=fs.readFileSync(process.argv[2]||'app/src/main/assets/pomagier.user.js','utf8');
assert(src.includes('  // v1.0.76: Odczyt PASYWNY Blackjack'), 'diagnostic implementation missing');
const start=src.indexOf('  // v1.0.76: Odczyt PASYWNY Blackjack');
const end=src.indexOf('  function collectionTargetHTML(){',start);
assert(start>=0&&end>start,'missing diagnostic module');
const script=src.slice(start,end);
const storage={};let fetchCount=0;let renderCount=0;
const manualResponse={success:true,inProgress:true,playerHand:[{rank:'A',suit:'S'},{rank:'8',suit:'H'}],dealerUpCard:{rank:6,suit:'D'},dealerHiddenCount:1,
    _futureDeck:[{rank:'2',suit:'S'}],authToken:'SENSITIVE_TOKEN',nested:{secret:'NO',email:'real@example.com',nextCard:{rank:'K',suit:'C'}},
    balance:1234};
const fakeFetch=async ()=>{fetchCount++;return {status:200,clone(){return {json:async()=>manualResponse}}}};
const context={
  settings:{characterId:462},loadJSON:(key,def)=>storage[key]||def,
  saveJSON:(k,v)=>{storage[k]=JSON.parse(JSON.stringify(v))},
  window:{fetch:fakeFetch},location:{href:'https://menelgame.online/blackjack',origin:'https://menelgame.online'},
  state:{activeTab:'other'},render:()=>{renderCount++},
  esc:x=>String(x),confirm:()=>true,
  pomagierSaveJsonNative:async()=>true,pomagierBrowserDownload:()=>{throw new Error('not expected')},
  VERSION:'8.8.83',ANDROID_VERSION:'1.0.76',Date,Number,Object,JSON,Array,URL,console
};vm.createContext(context);
vm.runInContext(script+'\n;globalThis.testHooks={blackjackDiag,blackjackDiagToggle,blackjackDiagEndpoint,blackjackDiagObserve,blackjackDiagClean,blackjackDiagClear};',context);
const T=context.testHooks;
assert(!T.blackjackDiag.active);
assert(!T.blackjackDiagEndpoint('https://evil.example/api/hazard/blackjack/status/462'));
assert(!T.blackjackDiagEndpoint('/api/hazard/blackjack/status/463'));
assert.equal(T.blackjackDiagEndpoint('/api/hazard/blackjack/start/462'),'start');
(async()=>{
  await context.window.fetch('/api/hazard/blackjack/status/462');
  await new Promise(r=>setImmediate(r));
  assert.equal(fetchCount,1,'no extra fetches');
  assert.equal(T.blackjackDiag.events.length,0,'must opt in');
  T.blackjackDiagToggle();assert.equal(T.blackjackDiag.active,true);
  await context.window.fetch('/api/hazard/blackjack/status/462');
  await new Promise(r=>setImmediate(r));
  assert.equal(fetchCount,2);
  assert.equal(T.blackjackDiag.events.length,1);
  const entry=T.blackjackDiag.events[0];
  assert.equal(entry.operation,'status');
  assert.equal(entry.response.playerHand[0].rank,'A');
  assert.equal(entry.response._futureDeck[0].rank,'2');
  assert.equal(entry.response.authToken,'[REDACTED]');
  assert.equal(entry.response.nested.secret,'[REDACTED]');
  assert.equal(entry.response.nested.email,'[REDACTED]');
  assert.equal(entry.response.nested.nextCard.rank,'K');
  assert(!entry.fields.some(v=>/token|secret|email/i.test(v.field)));
  await context.window.fetch('/api/hazard/roulette/spin/462');
  await new Promise(r=>setImmediate(r));
  assert.equal(T.blackjackDiag.events.length,1);
  T.blackjackDiagToggle();
  await context.window.fetch('/api/hazard/blackjack/hit/462');
  await new Promise(r=>setImmediate(r));
  assert.equal(T.blackjackDiag.events.length,1,'disable means no capture');
  assert.equal(T.blackjackDiagObserve('/api/hazard/blackjack/stand/462',{success:true},'POST'),false);
  T.blackjackDiagToggle();
  T.blackjackDiagObserve('/api/hazard/blackjack/start/462',{success:true,secretKey:'s',dealerHand:[10,8]},'POST',200,'manual');
  assert.equal(T.blackjackDiag.events.length,2);
  assert.equal(T.blackjackDiag.events[1].response.secretKey,'[REDACTED]');
  // Without carrying old-account records into new account.
  context.settings.characterId=999;
  T.blackjackDiagObserve('/api/hazard/blackjack/stand/462',{success:true},'POST');
  assert.equal(T.blackjackDiag.events.length,0);
  assert.equal(T.blackjackDiag.active,false);
  assert.equal(storage.pomagier_blackjack_diag_v1.characterId,999);
  assert.equal(fetchCount,4,'diagnostic did not originate any bets or calls');
  console.log('PASS v1.0.76: opt-in, passive GET/POST responses, origin/account isolation, redact secrets, cap, no new calls');
})().catch(err=>{console.error(err);process.exit(1)});