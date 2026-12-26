const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(process.argv[2]||'app/src/main/assets/pomagier.user.js','utf8');
const p=src.indexOf('  function blackjackOptimalDecision('),q=src.indexOf('  // Blackjack AUTO:',p);
assert(p>=0&&q>p,'strategy code not found');
const ctx={};vm.createContext(ctx);vm.runInContext(src.slice(p,q),ctx);
const pick=ctx.blackjackOptimalDecision;
const card=(r,s='S')=>({r,s});
const examples=[
 {name:'2+3 vs A',hand:[card('2'),card('3')],up:card('A','C'),value:5},
 {name:'2+3+K vs A',hand:[card('2'),card('3'),card('K','D')],up:card('A','C'),value:15},
 {name:'6+3+2+2+7 vs 4',hand:[card('6'),card('3'),card('2','C'),card('2','D'),card('7','D')],up:card('4','D'),value:20},
 {name:'Q+6 vs K',hand:[card('Q'),card('6')],up:card('K'),value:16},
 {name:'J+Q vs A',hand:[card('J'),card('Q')],up:card('A'),value:20},
 {name:'A+5 vs 6',hand:[card('A'),card('5')],up:card('6'),value:16},
 {name:'A+K vs 9',hand:[card('A'),card('K')],up:card('9'),value:21}
];
for(const c of examples){
 const d=pick(c.hand,c.up);
 assert(d,c.name+': should not stop');
 assert.strictEqual(d.total,c.value,c.name+': correct ace/face sum');
 assert(['pas','dobierz'].includes(d.move));
 assert(Number.isFinite(d.hitEV)&&Number.isFinite(d.standEV));
}
assert.equal(pick([card('17'),card('6')],card('4')),null,'reject unknown card');
assert.equal(pick([card('Q'),card('Q'),card('Q'),card('Q'),card('Q')],card('4')),null,'reject five queens in single deck');
assert.equal(pick([card(11),card(9)],card(8)).total,19);
assert.equal(pick([card(14),card(5)],card(6)).total,16);
assert(src.includes('  function blackjackOptimalDecision('),'Blackjack strategy must remain present in newer versions');
assert(src.includes("blackjackAuto.lastDecision=null;throw new Error('nierozpoznane karty"));
console.log('PASS v1.0.77: real API face cards, numerics, finite deck, stale suggestion guard, still no unknown card bets');
