import {crestFor,crestElement,premieredClubs} from './club-crests.mjs';
import {parseFootballQuestion,bangkokDate} from './football-query.mjs';
import {weeklyQuestion,loadChelseaWeek,kickoff} from './chelsea-week.mjs';
import {POS_LABELS,loadSquadCatalog,searchPlayers,thaiNameFor,playerInitials} from './player-search.mjs';

const config=window.OM_CHAT_CONFIG||{};
const form=document.querySelector('#football-search');
const input=document.querySelector('#football-question');
const output=document.querySelector('#football-output');
const clubGrid=document.querySelector('#pl-club-grid');
const clubPanel=document.querySelector('#pl-club-panel');
const playerInput=document.querySelector('#pl-player-search');
const playerClear=document.querySelector('#pl-player-clear');
const playerResults=document.querySelector('#pl-player-results');
const endpoint=config.footballEndpoint||'/api/football';
const official='https://www.chelseafc.com/en/matches/mens-fixtures-and-results';
const POS_ORDER=['gk','df','mf','fw'];

let lastController=null;
let activeClubSlug=null;
const clubMatchCache=new Map();

function node(tag,className,text){
 const el=document.createElement(tag);
 if(className)el.className=className;
 if(text!==undefined)el.textContent=text;
 return el;
}
function thaiTime(value){
 return new Intl.DateTimeFormat('th-TH',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Bangkok'}).format(new Date(value));
}
function thaiDateOnly(isoDate){
 return new Intl.DateTimeFormat('th-TH',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(isoDate+'T00:00:00Z'));
}
function errorMessage(error){
 return error?.message||'ค้นหาข้อมูลฟุตบอลไม่สำเร็จ กรุณาลองใหม่ครับ';
}
function requestFor(question){
 const parsed=parseFootballQuestion(question);
 if(!parsed.sport)throw new Error('ลองใส่ชื่อทีม ชื่อนักเตะ (เช่น ไกเซโด้, Caicedo) หรือคำว่า เชลซีเตะวันไหน บอลวันนี้ และผลบอลเมื่อวานครับ');
 if(!parsed.valid)throw new Error('วันที่ไม่ถูกต้อง กรุณาใช้รูปแบบ YYYY-MM-DD ครับ');
 const p=new URLSearchParams({date:parsed.date,page:'1'});
 if(parsed.teams.length)p.set('teams',JSON.stringify(parsed.teams));
 if(parsed.live)p.set('live','1');
 if(parsed.finished)p.set('finished','1');
 if(parsed.upcoming)p.set('upcoming','1');
 if(parsed.scheduled)p.set('scheduled','1');
 return p;
}
async function fetchFootballRaw(params,signal){
 if(!endpoint)throw new Error('ยังไม่ได้ตั้งค่า Backend ฟุตบอลครับ');
 const url=new URL(endpoint,location.origin);
 params.forEach((v,k)=>url.searchParams.set(k,v));
 const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal});
 let data;
 try{data=await response.json();}catch{throw new Error('อ่านคำตอบจากระบบฟุตบอลไม่สำเร็จครับ');}
 if(!response.ok)throw new Error(data?.error?.message||'ระบบฟุตบอลขัดข้องชั่วคราวครับ');
 return data;
}
async function fetchData(params){
 lastController?.abort();
 const controller=new AbortController();
 lastController=controller;
 let timedOut=false;
 const timer=setTimeout(()=>{timedOut=true;controller.abort();},14000);
 try{
  return await fetchFootballRaw(params,controller.signal);
 }catch(error){
  if(error.name==='AbortError'){
   if(timedOut)throw new Error('ระบบใช้เวลานานเกินไป กรุณาลองใหม่ครับ');
   return null;
  }
  throw error;
 }finally{
  clearTimeout(timer);
  if(lastController===controller)lastController=null;
 }
}
function teamLabel(team){
 const club=crestFor(team),el=node('div','match-team pl-match-team');
 if(club)el.append(crestElement(club,'pl-match-crest'));
 el.append(node('span','',club?.thai||team.name));
 return el;
}
function matchCard(fixture,options={}){
 const {showLineup=true,onLineup}=options;
 const card=node('article','match-card');
 const meta=node('div','match-meta');
 meta.append(
  node('span','',`${fixture.league?.country||'England'} · ${fixture.league?.name||'Premier League'}`),
  node('span','match-status',fixture.finished?'จบแล้ว':fixture.status==='NS'?'ยังไม่เริ่ม':fixture.status)
 );
 const teams=node('div','match-teams');
 teams.append(
  teamLabel(fixture.home),
  node('strong','match-score',fixture.status==='NS'?'VS':`${fixture.goals?.home??'–'} : ${fixture.goals?.away??'–'}`),
  teamLabel(fixture.away)
 );
 card.append(meta,teams,node('div','match-time',`${thaiTime(fixture.date)} · เวลาไทย`));
 if(showLineup){
  const actions=node('div','match-actions');
  const lineup=node('button','','ดู 11 ตัวจริง (ไลน์อัป)');
  lineup.type='button';
  lineup.addEventListener('click',()=>onLineup?onLineup(fixture):loadDetail('lineup',fixture.id));
  actions.append(lineup);
  card.append(actions);
 }
 return card;
}
function renderFixtures(data){
 output.replaceChildren();
 output.append(node('p','football-page-summary',`${data.live?'กำลังแข่ง':data.finished?'คู่จบแล้ว':data.scheduled?'คู่ยังไม่เริ่ม':'โปรแกรมและผล'} · พบ ${data.total} คู่`));
 if(data.scheduleNote)output.append(node('p','football-source',data.scheduleNote));
 if(!data.fixtures.length)output.append(node('div','football-message','ไม่พบคู่ที่ตรงกับคำค้นในช่วงข้อมูลที่แพ็กเกจรองรับครับ'));
 data.fixtures.forEach(f=>output.append(matchCard(f)));
 output.append(node('p','football-source',`${data.source} · อัปเดต ${thaiTime(data.fetchedAt)} · ข้อมูลอาจล่าช้าตามผู้ให้บริการ`));
}
function buildLineupBlock(data){
 const wrap=node('div','pl-live-box');
 wrap.append(matchCard(data.fixture,{showLineup:false}));
 wrap.append(node('h2','',data.status==='ready'?'ไลน์อัปครบแล้ว':data.status==='partial'?'ไลน์อัปบางส่วน':'ยังไม่มีไลน์อัป'));
 const grid=node('div','lineup-grid');
 data.lineups.forEach(team=>{
  const section=node('section','lineup-team');
  section.append(
   node('h3','',team.team.name),
   node('p','football-source',team.available?`แผน ${team.formation||'–'} · โค้ช ${team.coach||'–'}`:'ยังไม่มีรายชื่อจากผู้ให้บริการ')
  );
  if(team.starters.length){
   const list=node('ol');
   team.starters.forEach(player=>list.append(node('li','',`${player.number!=null?player.number+' · ':''}${player.name}`)));
   section.append(list);
  }
  grid.append(section);
 });
 wrap.append(grid,node('p','football-source','รายชื่อ 11 ตัวจริงจาก API-Football อาจแสดงหลังประกาศจริง'));
 if(data.fixture.league?.name==='Premier League'&&data.fixture.status==='NS'&&Date.parse(data.fixture.date)>Date.now()){
  const when=new Date(Date.parse(data.fixture.date)-75*60000);
  wrap.append(node('p','football-source','เวลาประกาศตามกำหนดพรีเมียร์ลีก: '+thaiTime(when)+' น. เวลาไทย'));
 }
 return wrap;
}
function renderDetail(data){
 output.replaceChildren(buildLineupBlock(data));
 addOfficial();
}
function chelseaScheduleCard(fixture){
 const card=node('article','match-card');
 const meta=node('div','match-meta');
 meta.append(node('span','','England · Premier League'),node('span','match-status','โปรแกรมเชลซี'));
 const teams=node('div','match-teams');
 teams.append(teamLabel({name:fixture.home}),node('strong','match-score','VS'),teamLabel({name:fixture.away}));
 card.append(meta,teams,node('div','match-time',kickoff(fixture)+(fixture.venue?' · '+fixture.venue:'')));
 const actions=node('div','match-actions');
 const btn=node('button','','ตรวจสกอร์/ไลน์อัปคู่นี้');
 btn.type='button';
 btn.addEventListener('click',()=>{
  const date=bangkokDate(new Date(fixture.date));
  openChelseaDate(date);
 });
 actions.append(btn);
 card.append(actions);
 return card;
}
function renderChelseaWeek(data,target=output){
 target.replaceChildren();
 target.append(node('p','football-page-summary',`โปรแกรมเชลซี พรีเมียร์ลีก · ${data.from} ถึง ${data.through} (เวลาไทย)`));
 if(data.fixtures.length){
  data.fixtures.forEach(f=>target.append(chelseaScheduleCard(f)));
 }else{
  target.append(node('div','football-message','ยังไม่มีเกมพรีเมียร์ลีกของเชลซีในช่วง 7 วันข้างหน้าในตารางที่ได้รับครับ'));
  if(data.nextFixture){
   target.append(node('p','football-page-summary','นัดถัดไปนอกช่วง 7 วัน'));
   target.append(chelseaScheduleCard(data.nextFixture));
  }
 }
 target.append(node('p','football-source',`${data.delivery==='snapshot'?'ตารางสำรองที่บันทึกไว้':'ข้อมูลจาก Chelsea FC'} · ตรวจข้อมูล ${thaiTime(data.fetchedAt)}${data.stale?' · เกิน 7 วัน กรุณาตรวจยืนยันกับสโมสร':''}`));
 const link=node('a','football-source','ตรวจประกาศจาก Chelsea FC ↗');
 link.href=official;link.target='_blank';link.rel='noopener noreferrer';
 target.append(link);
}
async function openChelseaDate(day){
 output.setAttribute('aria-busy','true');
 output.replaceChildren(node('div','football-loading','กำลังตรวจข้อมูลแมตช์และรายชื่อเชลซี…'));
 try{
  const data=await fetchData(new URLSearchParams({mode:'fixtures',date:day,teams:'["Chelsea"]',page:'1'}));
  if(!data)return;
  const fixture=data.fixtures.find(f=>f.home?.id===49||f.away?.id===49);
  if(!fixture){
   output.replaceChildren(node('div','football-message',`ยังไม่มีข้อมูลสดสำหรับวันที่ ${day} ในช่วงที่แพ็กเกจ Free รองรับครับ (ดูสกอร์และไลน์อัปสดได้ช่วงเมื่อวาน–พรุ่งนี้)`));
   addOfficial();
   return;
  }
  await loadDetail('lineup',fixture.id);
 }catch(error){
  output.replaceChildren(node('div','football-message',errorMessage(error)));
  addOfficial();
 }finally{
  output.setAttribute('aria-busy','false');
 }
}
function appendClubShortcuts(target,clubs){
 if(!clubs.length)return;
 const bar=node('div','pl-panel-tabs');
 bar.style.margin='6px 0 0';
 for(const club of clubs){
  const btn=node('button','journal-secondary',`เปิดชุดนักเตะ ${club.thai} 2026/27 ↗`);
  btn.type='button';
  btn.addEventListener('click',()=>{openClubPanel(club,{scroll:true,initialTab:'squad',forceOpen:true});});
  bar.append(btn);
 }
 target.append(bar);
}
function buildPlayerCard(player,catalog){
 const card=node('article','pl-player-card');
 const head=node('div','pl-player-card-head');
 const jersey=node('div','pl-player-jersey',player.number!=null?'#'+player.number:playerInitials(player.name));
 jersey.style.setProperty('--badge-a',player.club.accentA);
 jersey.style.setProperty('--badge-b',player.club.accentB);
 const copy=node('div');
 copy.append(
  node('h3','',player.name+(player.thaiName?` (${player.thaiName})`:'')),
  node('p','',`${player.club.thai} (${player.club.name}) · โค้ช ${player.manager}`)
 );
 head.append(jersey,copy);

 const meta=node('div','pl-player-meta');
 meta.append(
  node('span','pl-player-tag',player.posLabel),
  node('span','pl-player-tag pl-player-tag-muted',player.number!=null?`เบอร์ ${player.number}`:'เบอร์รอยืนยัน'),
  node('span','pl-player-tag pl-player-tag-muted',`ฤดูกาล ${catalog.season}`)
 );

 const actions=node('div','pl-player-actions');
 const liveBtn=node('button','journal-secondary',`แมตช์ & 11 ตัวจริงของ${player.club.thai} ↗`);
 liveBtn.type='button';
 liveBtn.addEventListener('click',()=>openClubPanel(player.club,{scroll:true,initialTab:'live',forceOpen:true}));
 const squadBtn=node('button','journal-secondary',`ดูทั้งทีม${player.club.thai}`);
 squadBtn.type='button';
 squadBtn.addEventListener('click',()=>openClubPanel(player.club,{scroll:true,initialTab:'squad',forceOpen:true}));
 actions.append(liveBtn,squadBtn);
 if(player.squadPage){
  const link=node('a','football-source','หน้าชุดปัจจุบันเชลซี ↗');
  link.href=player.squadPage;
  link.style.alignSelf='center';
  actions.append(link);
 }

 card.append(head,meta,actions);
 return card;
}
function isExplicitMatchQuery(text,parsed){
 if(/\s(?:vs\.?|v\.?|พบ|เจอ|ปะทะ)\s/iu.test(text))return true;
 if(/\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\/\d{4}\b/.test(text))return true;
 if(/(ผลบอล|สกอร์|โปรแกรมบอล|ตารางบอล|บอลวันนี้|บอลพรุ่งนี้|บอลเมื่อวาน|บอลสด|คู่ไหน|ใครเตะ|ใครแข่ง|มีบอล|แข่งจบ|จบแล้ว|ยังไม่เริ่ม|กำลังแข่ง|พรุ่งนี้|เมื่อวาน|วันนี้|line[ -]?up|ไลน์อั[พป])/iu.test(text))return true;
 if(parsed.teams.some(t=>Boolean(crestFor(t))))return true;
 return false;
}
async function search(question){
 if(!question)return;
 output.setAttribute('aria-busy','true');
 output.replaceChildren(node('div','football-loading','กำลังค้นหาข้อมูลฟุตบอล…'));
 try{
  if(weeklyQuestion(question)){
   const data=await loadChelseaWeek();
   renderChelseaWeek(data,output);
   const chelsea=crestFor('Chelsea');
   if(chelsea)appendClubShortcuts(output,[chelsea]);
   return;
  }
  const parsed=parseFootballQuestion(question);
  if(!isExplicitMatchQuery(question,parsed)){
   try{
    const catalog=await loadSquadCatalog();
    const matchedPlayers=searchPlayers(catalog,question,6);
    if(matchedPlayers.length){
     output.replaceChildren();
     output.append(node('p','football-page-summary',`พบนักเตะพรีเมียร์ลีก ${matchedPlayers.length} คน จากคำค้น “${question}” (อัปเดต ณ ${thaiDateOnly(catalog.updatedAt)})`));
     const grid=node('div','pl-player-result-grid');
     matchedPlayers.forEach(p=>grid.append(buildPlayerCard(p,catalog)));
     output.append(grid);
     const primaryClub=matchedPlayers[0].club;
     const clubWrap=node('div','pl-live-box');
     clubWrap.append(node('p','football-loading',`กำลังเช็กแมตช์ล่าสุดของ${primaryClub.thai}…`));
     output.append(clubWrap);
     renderLiveTab(clubWrap,primaryClub);
     return;
    }
   }catch{}
  }
  const matchedClubs=[...new Map(parsed.teams.map(t=>crestFor(t)).filter(Boolean).map(c=>[c.slug,c])).values()];
  const data=await fetchData(requestFor(question));
  if(!data)return;
  if(!data.total&&parsed.upcoming&&parsed.teams.length===1){
   const dates=[bangkokDate(new Date(),0),bangkokDate(new Date(),-1)];
   const extra=await Promise.allSettled(dates.map(date=>fetchFootballRaw(new URLSearchParams({
    mode:'fixtures',date,teams:JSON.stringify(parsed.teams),page:'1'
   }),AbortSignal.timeout(12000))));
   const recent=[];
   const seen=new Set();
   let fetchedAt=data.fetchedAt,source=data.source;
   for(const res of extra){
    if(res.status==='fulfilled'){
     if(res.value.fetchedAt)fetchedAt=res.value.fetchedAt;
     if(res.value.source)source=res.value.source;
     for(const f of res.value.fixtures||[]){if(!seen.has(f.id)){seen.add(f.id);recent.push(f);}}
    }
   }
   let chelseaWeek=null;
   if(matchedClubs[0]?.slug==='chelsea'){
    try{chelseaWeek=await loadChelseaWeek();}catch{}
   }
   if(recent.length||chelseaWeek){
    output.replaceChildren();
    if(recent.length){
     output.append(node('p','football-page-summary',`ผลล่าสุด/แมตช์ช่วงเมื่อวาน–วันนี้ · พบ ${recent.length} คู่`));
     recent.sort((a,b)=>b.date.localeCompare(a.date)).forEach(f=>output.append(matchCard(f)));
     output.append(node('p','football-source',`${source} · อัปเดต ${thaiTime(fetchedAt)} · ข้อมูลอาจล่าช้าตามผู้ให้บริการ`));
    }
    if(chelseaWeek){
     const weekWrap=node('div','pl-live-box');
     renderChelseaWeek(chelseaWeek,weekWrap);
     output.append(weekWrap);
    }
    appendClubShortcuts(output,matchedClubs);
    return;
   }
  }
  renderFixtures(data);
  appendClubShortcuts(output,matchedClubs);
 }catch(error){
  output.replaceChildren(node('div','football-message',errorMessage(error)));
 }finally{
  output.setAttribute('aria-busy','false');
 }
}
async function loadDetail(mode,id){
 output.setAttribute('aria-busy','true');
 output.prepend(node('div','football-loading','กำลังดึงข้อมูลเพิ่มเติม…'));
 try{
  const data=await fetchData(new URLSearchParams({mode,fixture:String(id)}));
  if(!data)return;
  renderDetail(data);
 }catch(error){
  output.replaceChildren(node('div','football-message',errorMessage(error)));
  addOfficial();
 }finally{
  output.setAttribute('aria-busy','false');
 }
}
function addOfficial(){
 const link=node('a','football-source','ตรวจประกาศจาก Chelsea FC ↗');
 link.href=official;link.target='_blank';link.rel='noopener noreferrer';
 output.append(link);
}

/* --- Bottom Player & Club Explorer (Copyright-Free OHM Edition) --- */
async function runInlinePlayerSearch(rawQuery){
 if(!playerResults)return;
 const q=String(rawQuery||'').trim();
 if(playerClear)playerClear.hidden=!q;
 if(!q){
  playerResults.hidden=true;
  playerResults.replaceChildren();
  return;
 }
 playerResults.hidden=false;
 try{
  const catalog=await loadSquadCatalog();
  const hits=searchPlayers(catalog,q,9);
  playerResults.replaceChildren();
  if(!hits.length){
   playerResults.append(node('p','pl-live-note',`ยังไม่พบนักเตะพรีเมียร์ลีกที่ตรงกับ “${q}” ลองพิมพ์นามสกุลภาษาอังกฤษ (เช่น Caicedo, Palmer, Saka) หรือชื่อภาษาไทย (เช่น ไกเซโด้, พาลเมอร์, ฮาลันด์) ครับ`));
   return;
  }
  playerResults.append(node('p','football-page-summary',`พบ ${hits.length} คนในพรีเมียร์ลีก ฤดูกาล ${catalog.season} (ข้อมูล ณ ${thaiDateOnly(catalog.updatedAt)})`));
  const grid=node('div','pl-player-result-grid');
  hits.forEach(p=>grid.append(buildPlayerCard(p,catalog)));
  playerResults.append(grid);
 }catch(error){
  playerResults.replaceChildren(node('p','pl-live-note',errorMessage(error)));
 }
}

function syncClubButtons(){
 if(!clubGrid)return;
 clubGrid.querySelectorAll('.pl-club-btn').forEach(btn=>{
  btn.setAttribute('aria-pressed',String(btn.dataset.club===activeClubSlug));
 });
}
function closeClubPanel(){
 activeClubSlug=null;
 syncClubButtons();
 if(clubPanel){clubPanel.hidden=true;clubPanel.replaceChildren();}
}
function renderSquadTab(container,club,clubData,catalog){
 let activePos='all';
 const highlightSlot=node('div');
 const posBar=node('div','pl-pos-bar');
 posBar.setAttribute('role','group');
 posBar.setAttribute('aria-label','กรองตำแหน่งนักเตะ');
 const groupsWrap=node('div','pl-squad-groups');

 function showPlayerHighlight(player){
  const enriched={
   ...player,
   thaiName:thaiNameFor(player.name),
   posLabel:POS_LABELS[player.pos]||player.pos,
   club,
   manager:clubData.manager,
   squadPage:clubData.squadPage||null,
   officialUrl:clubData.officialUrl||null
  };
  const card=buildPlayerCard(enriched,catalog);
  card.style.marginBottom='14px';
  highlightSlot.replaceChildren(card);
  highlightSlot.scrollIntoView({behavior:'smooth',block:'nearest'});
 }

 function drawGroups(){
  groupsWrap.replaceChildren();
  const positions=activePos==='all'?POS_ORDER:[activePos];
  for(const pos of positions){
   const list=clubData.players.filter(p=>p.pos===pos);
   if(!list.length)continue;
   const group=node('section','pl-squad-group');
   const head=node('h4');
   head.append(node('span','',POS_LABELS[pos]),node('span','',`${list.length} คน`));
   const ul=node('ul','pl-player-list');
   for(const player of list){
    const li=node('li','pl-player-item');
    const btn=node('button','pl-player-btn');
    btn.type='button';
    const th=thaiNameFor(player.name);
    const nameWrap=node('span','pl-player-name',player.name);
    if(th)nameWrap.append(node('span','pl-player-sub',th));
    btn.append(node('span','pl-player-num',player.number!=null?String(player.number):'–'),nameWrap);
    btn.addEventListener('click',()=>showPlayerHighlight(player));
    li.append(btn);
    ul.append(li);
   }
   group.append(head,ul);
   groupsWrap.append(group);
  }
 }

 const filters=[['all',`ทั้งหมด (${clubData.players.length})`],...POS_ORDER.map(p=>[p,`${POS_LABELS[p]} (${clubData.players.filter(x=>x.pos===p).length})`])];
 for(const [key,label] of filters){
  const btn=node('button','pl-pos-btn',label);
  btn.type='button';
  btn.setAttribute('aria-pressed',String(key===activePos));
  btn.addEventListener('click',()=>{
   activePos=key;
   posBar.querySelectorAll('.pl-pos-btn').forEach((b,idx)=>b.setAttribute('aria-pressed',String(filters[idx][0]===activePos)));
   drawGroups();
  });
  posBar.append(btn);
 }
 drawGroups();

 const footer=node('div','pl-panel-footer');
 footer.append(node('span','',`อัปเดต ณ ${thaiDateOnly(catalog.updatedAt)} · ${catalog.updateSchedule}`));
 const links=node('div','pl-panel-tabs');
 links.style.margin='0';
 if(clubData.squadPage){
  const squadLink=node('a','',`ดูหน้าชุดปัจจุบัน${club.thai} ↗`);
  squadLink.href=clubData.squadPage;
  links.append(squadLink);
 }
 footer.append(links);
 container.replaceChildren(highlightSlot,posBar,groupsWrap,footer);
}

async function fetchClubRecentMatches(club){
 const cached=clubMatchCache.get(club.slug);
 if(cached&&Date.now()-cached.at<90000)return cached.value;
 const dates=[bangkokDate(new Date(),0),bangkokDate(new Date(),-1),bangkokDate(new Date(),1)];
 const requests=dates.map(date=>fetchFootballRaw(new URLSearchParams({
  mode:'fixtures',date,teams:JSON.stringify([club.name]),page:'1'
 }),AbortSignal.timeout(12000)));
 const results=await Promise.allSettled(requests);
 const byId=new Map();
 let anySuccess=false,fetchedAt=null,source='API-Football / API-Sports';
 for(const res of results){
  if(res.status==='fulfilled'){
   anySuccess=true;
   if(res.value.fetchedAt)fetchedAt=res.value.fetchedAt;
   if(res.value.source)source=res.value.source;
   for(const f of res.value.fixtures||[])byId.set(f.id,f);
  }
 }
 let chelseaWeek=null;
 if(club.slug==='chelsea'){
  try{chelseaWeek=await loadChelseaWeek();}catch{}
 }
 const fixtures=[...byId.values()].sort((a,b)=>{
  const rank=f=>!f.finished&&f.status!=='NS'?0:f.status==='NS'?1:2;
  return rank(a)-rank(b)||b.date.localeCompare(a.date);
 });
 const value={anySuccess,fixtures,fetchedAt,source,chelseaWeek};
 clubMatchCache.set(club.slug,{at:Date.now(),value});
 return value;
}

async function renderLiveTab(container,club){
 container.replaceChildren(node('div','football-loading',`กำลังตรวจแมตช์และไลน์อัปของ${club.thai}…`));
 try{
  const result=await fetchClubRecentMatches(club);
  const box=node('div','pl-live-box');
  if(result.fixtures.length){
   box.append(node('p','football-page-summary',`พบ ${result.fixtures.length} แมตช์ของ${club.thai} ในช่วงเมื่อวาน–พรุ่งนี้ (กดปุ่มเพื่อดู 11 ตัวจริง)`));
   const detailArea=node('div','pl-live-box');
   const loadClubLineup=async fixture=>{
    detailArea.replaceChildren(node('div','football-loading','กำลังดึงรายชื่อ 11 ตัวจริง…'));
    try{
     const data=await fetchFootballRaw(new URLSearchParams({mode:'lineup',fixture:String(fixture.id)}),AbortSignal.timeout(14000));
     detailArea.replaceChildren(buildLineupBlock(data));
     detailArea.scrollIntoView({behavior:'smooth',block:'nearest'});
    }catch(err){
     detailArea.replaceChildren(node('div','football-message',errorMessage(err)));
    }
   };
   result.fixtures.forEach(f=>box.append(matchCard(f,{showLineup:true,onLineup:loadClubLineup})));
   box.append(detailArea);
   if(result.fetchedAt)box.append(node('p','football-source',`${result.source} · อัปเดต ${thaiTime(result.fetchedAt)} · ข้อมูลอาจล่าช้าตามผู้ให้บริการ`));
  }
  if(result.chelseaWeek){
   const weekBox=node('div','pl-live-box');
   renderChelseaWeek(result.chelseaWeek,weekBox);
   box.append(weekBox);
  }else if(!result.fixtures.length&&result.anySuccess){
   box.append(node('p','pl-live-note',`ยังไม่พบแมตช์พรีเมียร์ลีกของ${club.thai} ในช่วงเมื่อวาน–พรุ่งนี้ (ข้อจำกัดแพ็กเกจ Free ดึงข้อมูลสดได้เฉพาะช่วงเมื่อวาน วันนี้ และพรุ่งนี้) — สามารถดูชุดนักเตะทั้งทีมได้ที่แท็บ “ชุดนักเตะ 2026/27” ครับ`));
  }else if(!result.fixtures.length){
   box.append(node('p','pl-live-note',`ตอนนี้ยังเชื่อมต่อข้อมูลแมตช์สดของ${club.thai} ไม่สำเร็จ — ดูรายชื่อนักเตะทั้งทีมได้ที่แท็บ “ชุดนักเตะ 2026/27” หรือกดลองใหม่อีกครั้งครับ`));
   const retry=node('button','journal-secondary','ลองตรวจแมตช์อีกครั้ง');
   retry.type='button';
   retry.addEventListener('click',()=>{clubMatchCache.delete(club.slug);renderLiveTab(container,club);});
   box.append(retry);
  }
  container.replaceChildren(box);
 }catch(error){
  container.replaceChildren(node('p','pl-live-note',errorMessage(error)));
 }
}

async function openClubPanel(club,options={}){
 const {scroll=true,initialTab='squad',forceOpen=false}=typeof options==='boolean'?{scroll:options}:options;
 if(!clubPanel)return;
 if(activeClubSlug===club.slug&&!forceOpen){closeClubPanel();return;}
 activeClubSlug=club.slug;
 syncClubButtons();
 clubPanel.hidden=false;
 clubPanel.replaceChildren(node('div','football-loading',`กำลังเปิดข้อมูลชุดนักเตะของ${club.thai}…`));
 if(scroll)clubPanel.scrollIntoView({behavior:'smooth',block:'nearest'});
 try{
  const catalog=await loadSquadCatalog();
  if(activeClubSlug!==club.slug)return;
  const clubData=catalog.clubs?.[club.slug];
  if(!clubData)throw new Error(`ยังไม่มีข้อมูลชุดนักเตะของ${club.thai}ครับ`);

  const head=node('div','pl-panel-head');
  const identity=node('div','pl-panel-identity');
  const badge=crestElement(club,'pl-panel-crest');
  const titleWrap=node('div');
  titleWrap.append(
   node('h3','',`${club.thai} (${club.name})`),
   node('p','',`ผู้จัดการทีม: ${clubData.manager} · ฤดูกาล ${catalog.season} · ชุดใหญ่ ${clubData.players.length} คน`)
  );
  identity.append(badge,titleWrap);
  const closeBtn=node('button','pl-panel-close','ปิด ×');
  closeBtn.type='button';
  closeBtn.addEventListener('click',closeClubPanel);
  head.append(identity,closeBtn);

  const tabs=node('div','pl-panel-tabs');
  tabs.setAttribute('role','tablist');
  const tabSquad=node('button','pl-tab-btn',`ชุดนักเตะ ${catalog.season} (${clubData.players.length})`);
  tabSquad.type='button';tabSquad.setAttribute('role','tab');tabSquad.setAttribute('aria-selected',String(initialTab==='squad'));
  const tabLive=node('button','pl-tab-btn','แมตช์ & 11 ตัวจริง (สด)');
  tabLive.type='button';tabLive.setAttribute('role','tab');tabLive.setAttribute('aria-selected',String(initialTab==='live'));
  tabs.append(tabSquad,tabLive);

  const body=node('div');
  tabSquad.addEventListener('click',()=>{
   tabSquad.setAttribute('aria-selected','true');
   tabLive.setAttribute('aria-selected','false');
   renderSquadTab(body,club,clubData,catalog);
  });
  tabLive.addEventListener('click',()=>{
   tabSquad.setAttribute('aria-selected','false');
   tabLive.setAttribute('aria-selected','true');
   renderLiveTab(body,club);
  });

  if(initialTab==='live')renderLiveTab(body,club);
  else renderSquadTab(body,club,clubData,catalog);
  clubPanel.replaceChildren(head,tabs,body);
 }catch(error){
  if(activeClubSlug===club.slug)clubPanel.replaceChildren(node('div','football-message',errorMessage(error)));
 }
}

function showClubGuide(){
 if(!clubGrid)return;
 clubGrid.replaceChildren();
 for(const club of premieredClubs){
  const li=node('li','pl-club');
  const btn=node('button','pl-club-btn');
  btn.type='button';
  btn.dataset.club=club.slug;
  btn.setAttribute('aria-pressed','false');
  btn.setAttribute('aria-label',`ดูชุดนักเตะและไลน์อัปของ${club.thai}`);
  const stripe=node('span','pl-club-stripe');
  stripe.setAttribute('aria-hidden','true');
  stripe.style.setProperty('--kit-a',club.kit.primary);
  stripe.style.setProperty('--kit-b',club.kit.secondary);
  const copy=node('span','pl-club-copy');
  copy.append(node('strong','',club.thai),node('small','',club.name));
  const codeTag=node('span','pl-club-code',club.code);
  codeTag.setAttribute('aria-hidden','true');
  btn.append(stripe,copy,codeTag);
  btn.addEventListener('click',()=>openClubPanel(club,{scroll:true}));
  li.append(btn);
  clubGrid.append(li);
 }
 const params=new URLSearchParams(location.search);
 const requestedClub=params.get('club');
 if(requestedClub){
  const match=premieredClubs.find(c=>c.slug===requestedClub);
  if(match)openClubPanel(match,{scroll:true});
 }
 const requestedPlayer=params.get('player');
 if(requestedPlayer&&playerInput){
  playerInput.value=requestedPlayer;
  runInlinePlayerSearch(requestedPlayer);
 }
}
showClubGuide();

playerInput?.addEventListener('input',()=>runInlinePlayerSearch(playerInput.value));
playerClear?.addEventListener('click',()=>{if(playerInput)playerInput.value='';runInlinePlayerSearch('');playerInput?.focus();});
document.querySelectorAll('[data-player-sample]').forEach(btn=>btn.addEventListener('click',()=>{
 if(playerInput)playerInput.value=btn.dataset.playerSample;
 runInlinePlayerSearch(btn.dataset.playerSample);
}));

form?.addEventListener('submit',event=>{event.preventDefault();search(input.value.trim());});
document.querySelectorAll('[data-query]').forEach(button=>button.addEventListener('click',()=>{input.value=button.dataset.query;search(input.value);}));

async function openFromCentre(){
 const query=new URLSearchParams(location.search),fixture=query.get('fixture'),day=query.get('chelseaDate');
 if(!/^[1-9][0-9]{0,11}$/.test(fixture||'')&&!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(day||''))return;
 const heading=document.querySelector('.football-hero h1');
 if(heading)heading.textContent='รายละเอียดเกม';
 const hero=document.querySelector('.football-hero'),panel=document.querySelector('.football-search-panel');
 if(hero&&panel)panel.before(output);
 const intro=hero?.querySelector('p');
 if(intro)intro.textContent='สกอร์และรายชื่อจริงตามข้อมูลที่ได้รับ · เวลาไทย';
 output.setAttribute('aria-busy','true');
 output.replaceChildren(node('p','football-loading','กำลังตรวจข้อมูลแมตช์และรายชื่อ…'));
 try{
  let id=fixture;
  if(!/^[1-9][0-9]{0,11}$/.test(id||'')){
   const data=await fetchData(new URLSearchParams({mode:'fixtures',date:day,teams:'["Chelsea"]',page:'1'}));
   if(!data)return;
   id=data.fixtures.find(f=>f.home?.id===49||f.away?.id===49)?.id;
  }
  if(!id)throw Error('ยังไม่มีข้อมูลสำหรับคู่นี้ในระบบฟุตบอล');
  await loadDetail('lineup',id);
 }catch(error){output.replaceChildren(node('div','football-message',errorMessage(error)));addOfficial();}
 finally{output.setAttribute('aria-busy','false');}
}
openFromCentre();
