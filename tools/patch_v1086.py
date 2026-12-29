"""1.0.86: show only the official current league roster, with existing opponent history."""
from pathlib import Path
import sys
root=Path(sys.argv[1])
p=root/'app/src/main/assets/pomagier.user.js'
s=p.read_text('utf8')
def one(a,b):
 global s
 if s.count(a)!=1: raise RuntimeError(f'anchor expected once ({s.count(a)}): {a[:110]}')
 s=s.replace(a,b,1)
one('// @version      8.8.92','// @version      8.8.93')
one("const VERSION = '8.8.92';","const VERSION = '8.8.93';")
one("const ANDROID_VERSION = '1.0.85';","const ANDROID_VERSION = '1.0.86';")
one("  function leagueLabV2IngestIndividual(payload,path=''){",r"""  // The actual overview contains day, myGang, match and opponents.
  // Store the compact current roster before endpoint samples are truncated.
  // Never infer gang membership from historical attacks or today's other matches.
  function leagueLabOverviewPath(){
    const id=Number(pvpLabOwnId()||0);
    return Number.isSafeInteger(id)&&id>0?'/api/rivals/'+id+'/overview':'';
  }
  function leagueLabV2IngestCurrent(payload,path=''){
    const expected=leagueLabOverviewPath();
    if(!expected||path.split('?')[0]!==expected||!payload||payload.success===false)return false;
    const d=payload;
    if(!Object.prototype.hasOwnProperty.call(d,'match')&&!Object.prototype.hasOwnProperty.call(d,'opponents'))return false;
    const own=Number(pvpLabOwnId()||0),match=d.match,day=d.day||{};
    const matchId=Number(match?.id||0),gangId=Number(match?.opponentGangId||0);
    const gangName=String(match?.opponentName||'').trim().slice(0,100);
    const dayKey=String(day.day_key||'').slice(0,10),closesAt=Number(day.closes_at||0);
    const current={characterId:own,observedAt:Date.now(),dayKey,closesAt:Number.isFinite(closesAt)&&closesAt>0?closesAt:0,
      matchId:0,gangId:0,gangName:'',members:[],rosterKnown:false,unparsed:0,opponentKeys:[]};
    // An explicit no-match/disabled overview supersedes yesterday's snapshot.
    if(d.enabled===false||!Number.isSafeInteger(matchId)||matchId<=0||
       !Number.isSafeInteger(gangId)||gangId<=0||!gangName||gangId===Number(d.myGang?.id||0)){
      leagueLab.currentMatch=current;return true;
    }
    Object.assign(current,{matchId,gangId,gangName,rosterKnown:Array.isArray(d.opponents)});
    const members=new Map();
    for(const raw of (Array.isArray(d.opponents)?d.opponents:[]).slice(0,500)){
      if(!raw||typeof raw!=='object'){current.unparsed++;continue;}
      for(const k of Object.keys(raw).slice(0,40)){if(current.opponentKeys.length<40&&!current.opponentKeys.includes(k)&&!/token|auth|cookie|secret|password/i.test(k))current.opponentKeys.push(k);}
      const ch=raw.character||raw.player||raw.opponent||raw.target||{};
      const id=Number(raw.character_id??raw.characterId??ch.character_id??ch.characterId??ch.id??
        raw.opponent_id??raw.opponentId??raw.target_id??raw.targetId??raw.player_id??raw.playerId??raw.id??0);
      const name=String(raw.nickname??raw.nick??raw.character_nickname??raw.characterNickname??raw.character_name??raw.characterName??ch.nickname??ch.nick??ch.name??
        raw.player_name??raw.playerName??raw.opponent_name??raw.opponentName??raw.target_name??raw.targetName??raw.name??'').trim().slice(0,100);
      const gid=Number(raw.gang_id??raw.gangId??ch.gang_id??ch.gangId??raw.gang?.id??0);
      if(gid>0&&gid!==gangId)continue;
      if(id===own)continue;
      const validId=Number.isSafeInteger(id)&&id>0?id:null;
      if(!validId&&!name){current.unparsed++;continue;}
      const key=validId?'id:'+validId:'name:'+name.toLowerCase();
      if(!members.has(key)||name)members.set(key,{id:validId,name});
    }
    current.members=[...members.values()];
    leagueLab.currentMatch=current;
    return true;
  }
  function leagueLabCurrentMatch(now=Date.now()){
    const m=leagueLab.currentMatch;
    if(!m||m.characterId!==Number(pvpLabOwnId()||0)||!Number.isFinite(m.observedAt)||
      now-m.observedAt>45*60000||m.observedAt>now+60000)return null;
    // The game day can last past midnight; use the server's actual cutoff if present.
    if(m.closesAt>0&&now>=m.closesAt)return null;
    if(!m.closesAt&&m.dayKey){
      const today=new Date(now).toLocaleDateString('sv-SE',{timeZone:'Europe/Warsaw'});
      if(m.dayKey!==today)return null;
    }
    return m;
  }
  function leagueLabCurrentOpponents(){
    const m=leagueLabCurrentMatch();
    if(!m?.matchId||!Array.isArray(m.members))return [];
    const historical=leagueLabRankOpponents();
    const ranks=new Map(historical.map((r,i)=>[r.id,{...r,order:i}]));
    return m.members.map(member=>{
      const r=member.id?ranks.get(member.id):null;
      if(r)return {...r,name:member.name||r.name};
      return {id:member.id,name:member.name||'ID '+member.id,attackWins:0,attackLosses:0,
        defenseWins:0,defenseLosses:0,recent:[],xpPerWin:null,rate:null,label:'Brak historii',n:0,order:Infinity};
    }).sort((a,b)=>a.order-b.order||a.name.localeCompare(b.name,'pl'));
  }
  function leagueLabV2IngestIndividual(payload,path=''){""")
one("  function leagueLabV2OpponentSummary(){\n    return leagueLabRankOpponents().map", "  function leagueLabV2OpponentSummary(rows=leagueLabCurrentOpponents()){\n    return rows.map")
one("    leagueLabV2IngestIndividual(data,path);","    if(method==='GET')leagueLabV2IngestCurrent(data,path);\n    leagueLabV2IngestIndividual(data,path);")
one("  async function leagueLabSync({silent=false}={}){",r"""  function leagueLabOverviewDue(){
    const path=leagueLabOverviewPath();
    if(!path||leagueLab.syncing)return false;
    return Date.now()-Math.max(Number(leagueLab.overviewAttemptAt||0),Number(leagueLab.currentMatch?.observedAt||0))>=5*60000;
  }
  async function leagueLabRefreshOverview(){
    if(!leagueLabOverviewDue())return;
    leagueLabAccountGuard();
    if(!__mgSessionTemplate)return;
    const path=leagueLabOverviewPath();
    if(!path)return;
    leagueLab.overviewAttemptAt=Date.now();leagueLab.syncing=true;
    try{
      const data=await apiActive(path);
      leagueLabCapture(path,data,{method:'GET',source:'league-current-overview'});
    }catch(e){leagueLab.errors.push({at:Date.now(),path,error:String(e?.message||e).slice(0,180)});}
    finally{leagueLab.syncing=false;leagueLabSave();try{render();}catch{}}
  }
  async function leagueLabSync({silent=false}={}){""")
one("    const hist='/api/rivals/'+Number(pvpLabOwnId()||0)+'/history';","""    const overview=leagueLabOverviewPath();
    if(overview){const ix=paths.indexOf(overview);if(ix>=0)paths.splice(ix,1);paths.unshift(overview);leagueLab.overviewAttemptAt=Date.now();}
    const hist='/api/rivals/'+Number(pvpLabOwnId()||0)+'/history';""")
a=s.index("    const last=(leagueLab.matches||[]).slice().sort(")
b=s.index('    return `<div class="helper-hero">',a)
s=s[:a]+s[b:]
one('      <div class="section table-wrap"><b>Ostatnie mecze</b><table><thead><tr><th>Data</th><th>Gangi</th><th>Wynik</th></tr></thead><tbody>${last||\'<tr><td colspan="3">Brak historii.</td></tr>\'}</tbody></table></div>\n','')
one('    const summary=leagueLabV2OpponentSummary();', '''    const match=leagueLabCurrentMatch(),opponents=leagueLabCurrentOpponents();
    const summary=leagueLabV2OpponentSummary(opponents);
    const empty=!match?'Czekam na aktualne dane z serwera. Kliknij Aktualizuj Ligę.':
      !match.matchId?'Brak aktualnego meczu gangu.':
      match.unparsed?'Nie rozpoznano części listy rywali. Eksportuj JSON do diagnostyki.':
      'Serwer nie udostępnia obecnie listy przeciwników tego gangu.';''')
one('<div class="section-title" style="margin-top:14px">Bilans z rywalami Ligi Meneli</div>', '''<div class="section-title" style="margin-top:14px">Bilans z rywalami Ligi Meneli</div>
      <div class="sub"><b>Aktualny gang: ${esc(match?.gangName||'—')}</b> • ${opponents.length} graczy${match?.dayKey?' • '+esc(match.dayKey):''}${match?.unparsed?' • nierozpoznane wpisy: '+match.unparsed:''}</div>''')
one('Ranking historyczny, nie lista obecnych rywali. W/P = wygrane/przegrane. Ostatnie 5 ataków (od najnowszego) ma podwójną wagę; mniej niż 3 ataki to za mało danych. Wynik nie gwarantuje wygranej. XP / wygraną = nagroda z ostatniego wygranego ataku z odnotowanym XP (nie suma; — = brak danych). Historia Ligi pozostaje niezależna od prestiżu.','Tylko aktualni rywale zwróceni przez ligę. W/P = wygrane/przegrane; XP / wygraną = ostatni wygrany atak. Ocena na podstawie historii (min. 3 ataki), nie gwarantuje wygranej.')
one("${summary||'<tr><td colspan=\"7\">Za mało danych.</td></tr>'}","${summary||'<tr><td colspan=\"7\">'+esc(empty)+'</td></tr>'}")
one('    // Alkohol działa jako osobny tor zapisujący.', '''    // Lightweight known GET: refresh today's roster without reloading archives.
    if(__mgSessionTemplate && !state.localAI.busy && !state.auto.inCycle &&
      !state.manual.semi.inCycle && !alcoholAuto.runtimeBusy &&
      (state.activeTab==='leagueLab'||leagueLab.currentMatch||leagueLab.endpoints?.['GET '+leagueLabOverviewPath()]) &&
      leagueLabOverviewDue()){
      leagueLabRefreshOverview();return;
    }

    // Alkohol działa jako osobny tor zapisujący.''')
p.write_text(s,'utf8')
g=root/'app/build.gradle.kts'
z=g.read_text('utf8')
assert z.count('versionCode = 10085')==1 and z.count('versionName = "1.0.85"')==1
g.write_text(z.replace('versionCode = 10085','versionCode = 10086').replace('versionName = "1.0.85"','versionName = "1.0.86"'),'utf8')
print('PASS: patch 1.0.86')
