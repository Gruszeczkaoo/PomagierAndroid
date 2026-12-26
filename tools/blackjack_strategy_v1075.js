  // Blackjack: jedna talia, krupier stoi na 17, jedyne ruchy to DOBIERZ/PAS.
  // EV = oczekiwany zysk netto w jednostkach stawki, bez zgadywania zakrytej karty.
  // Ranki API: 2..10, J=11, Q=12, K=13, As=14. Nie liczymy kart z innych rund,
  // dopóki nie będzie potwierdzone, że talia jest zachowywana między rozdaniami.
  function blackjackOptimalDecision(playerHand,dealerUpCard){
    const v=c=>{
      const x=Number(c?.r??c?.rank??c?.value??c);
      if(x===1||x===14)return 1;
      if(x>=10&&x<=13)return 10;
      return Number.isInteger(x)&&x>=2&&x<=9?x:0;
    };
    if(!Array.isArray(playerHand)||playerHand.length<2||playerHand.length>11)return null;
    const counts=[0,4,4,4,4,4,4,4,4,4,16];
    let low=0,aces=0,up=v(dealerUpCard);
    if(!up)return null;
    for(const card of playerHand){const value=v(card);if(!value||counts[value]--<=0)return null;
      low+=value;if(value===1)aces++;}
    if(counts[up]--<=0)return null;
    const total=(a,hasAce)=>a+(hasAce>0&&a<=11?10:0);
    const playerTotal=total(low,aces);
    if(playerTotal>21)return null; // niespójny stan: ręka powinna już być zakończona
    const players=new Map(),dealers=new Map();
    const size=cs=>cs[1]+cs[2]+cs[3]+cs[4]+cs[5]+cs[6]+cs[7]+cs[8]+cs[9]+cs[10];
    const key=(a,b,cs)=>a+'|'+b+'|'+cs.join(',');
    function dealerDist(raw,ace,cs){
      const sum=total(raw,ace);
      if(sum>21)return [0,0,0,0,0,1];
      if(sum>=17){const out=[0,0,0,0,0,0];out[sum-17]=1;return out;}
      const k=key(raw,ace,cs),cached=dealers.get(k);if(cached)return cached;
      const n=size(cs),out=[0,0,0,0,0,0];
      if(n===0){out[5]=1;return out;}
      for(let r=1;r<=10;r++)if(cs[r]){
        const p=cs[r]/n;cs[r]--;
        const next=dealerDist(raw+r,ace+(r===1?1:0),cs);
        cs[r]++;
        for(let z=0;z<6;z++)out[z]+=p*next[z];
      }
      dealers.set(k,out);return out;
    }
    function standEV(pt,cs){
      const n=size(cs); if(!n)return 0;
      let ev=0;
      for(let hole=1;hole<=10;hole++)if(cs[hole]){
        const p=cs[hole]/n;
        cs[hole]--;
        // Naturalny blackjack krupiera wygrywa z 21 złożonym z 3+ kart.
        if((up===1&&hole===10)||(up===10&&hole===1))ev-=p;
        else{
          const dist=dealerDist(up+hole,(up===1?1:0)+(hole===1?1:0),cs);
          let e=dist[5];
          for(let t=17;t<=21;t++)e+=dist[t-17]*(pt>t?1:pt<t?-1:0);
          ev+=p*e;
        }
        cs[hole]++;
      }
      return ev;
    }
    function bestEV(raw,ace,cs){
      const pt=total(raw,ace);
      if(pt>21)return -1;
      if(pt===21)return standEV(pt,cs);
      const k=key(raw,ace,cs),cached=players.get(k);
      if(cached!==undefined)return cached;
      const n=size(cs),stand=standEV(pt,cs);
      if(n===0)return stand;
      let hit=0;
      for(let r=1;r<=10;r++)if(cs[r]){
        const p=cs[r]/n;cs[r]--;
        hit+=p*bestEV(raw+r,ace+(r===1?1:0),cs);
        cs[r]++;
      }
      const best=Math.max(stand,hit);
      players.set(k,best);return best;
    }
    const stand=standEV(playerTotal,counts),n=size(counts);
    let hit=0,bust=0;
    if(playerTotal>=21)return {move:'pas',total:playerTotal,standEV:stand,hitEV:-1,bustRisk:1};
    for(let r=1;r<=10;r++)if(counts[r]){
      const p=counts[r]/n;counts[r]--;
      const newLow=low+r, newAce=aces+(r===1?1:0);
      if(total(newLow,newAce)>21){bust+=p;hit-=p;}
      else hit+=p*bestEV(newLow,newAce,counts);
      counts[r]++;
    }
    return {move:hit>stand+1e-10?'dobierz':'pas',total:playerTotal,
      standEV:Math.round(stand*1000)/1000,hitEV:Math.round(hit*1000)/1000,
      bustRisk:Math.round(bust*1000)/1000};
  }
