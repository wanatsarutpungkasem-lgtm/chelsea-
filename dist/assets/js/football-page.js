import {crestFor,crestElement,initials,premieredClubs} from './club-crests.mjs';
import { parseFootballQuestion } from './football-query.mjs';

const config=window.OM_CHAT_CONFIG||{};
const form=document.querySelector('#football-search');
const input=document.querySelector('#football-question');
const output=document.querySelector('#football-output');
const endpoint=config.footballEndpoint;
const official='https://www.chelseafc.com/en/matches/mens-fixtures-and-results';
let lastController=null;

function node(tag,className,text){const el=document.createElement(tag);if(className)el.className=className;if(text!==undefined)el.textContent=text;return el;}
function thaiTime(value){return new Intl.DateTimeFormat('th-TH',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Bangkok'}).format(new Date(value));}
function errorMessage(error){return error?.message||'ค้นหาข้อมูลฟุตบอลไม่สำเร็จ กรุณาลองใหม่ครับ';}
function requestFor(question){const parsed=parseFootballQuestion(question);if(!parsed.sport)throw new Error('ลองใส่ชื่อทีม หรือคำว่า บอลวันนี้ ผลบอลเมื่อวาน และคู่ยังไม่เริ่มครับ');if(!parsed.valid)throw new Error('วันที่ไม่ถูกต้อง กรุณาใช้รูปแบบ YYYY-MM-DD ครับ');const p=new URLSearchParams({date:parsed.date,page:'1'});if(parsed.teams.length)p.set('teams',JSON.stringify(parsed.teams));if(parsed.live)p.set('live','1');if(parsed.finished)p.set('finished','1');if(parsed.upcoming)p.set('upcoming','1');if(parsed.scheduled)p.set('scheduled','1');return p;}
async function fetchData(params){if(!endpoint)throw new Error('ยังไม่ได้ตั้งค่า Backend ฟุตบอลครับ');lastController?.abort();const controller=new AbortController();lastController=controller;const timer=setTimeout(()=>controller.abort(),14000);try{const url=new URL(endpoint,location.origin);params.forEach((v,k)=>url.searchParams.set(k,v));const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});let data;try{data=await response.json();}catch{throw new Error('อ่านคำตอบจากระบบฟุตบอลไม่สำเร็จครับ');}if(!response.ok)throw new Error(data?.error?.message||'ระบบฟุตบอลขัดข้องชั่วคราวครับ');return data;}catch(error){if(error.name==='AbortError')throw new Error('ระบบใช้เวลานานเกินไป กรุณาลองใหม่ครับ');throw error;}finally{clearTimeout(timer);if(lastController===controller)lastController=null;}}
function teamLabel(team){
 const club=crestFor(team),el=node('div','match-team pl-match-team');
 if(club){const img=crestElement(club,'pl-match-crest',()=>img.remove());el.append(img);}
 el.append(node('span','',team.name));return el;
}
function showClubGuide(){
 const host=document.querySelector('#pl-club-grid');
 if(!host)return;
 for(const club of premieredClubs){
  const row=node('li','pl-club');
  const img=crestElement(club,'pl-guide-crest',()=>img.replaceWith(node('span','pl-guide-fallback',initials(club.name))));img.loading='lazy';
  row.append(img,node('span','',club.thai));host.append(row);
 }
}
showClubGuide();
function matchCard(fixture,showLineup=true){const card=node('article','match-card');const meta=node('div','match-meta');meta.append(node('span','',`${fixture.league.country} · ${fixture.league.name}`),node('span','match-status',fixture.finished?'จบแล้ว':fixture.status==='NS'?'ยังไม่เริ่ม':fixture.status));const teams=node('div','match-teams');teams.append(teamLabel(fixture.home),node('strong','match-score',fixture.status==='NS'?'VS':`${fixture.goals.home??'–'} : ${fixture.goals.away??'–'}`),teamLabel(fixture.away));card.append(meta,teams,node('div','match-time',`${thaiTime(fixture.date)} · เวลาไทย`));if(showLineup){const actions=node('div','match-actions');const lineup=node('button','','ดูไลน์อัป');lineup.type='button';lineup.addEventListener('click',()=>loadDetail('lineup',fixture.id));actions.append(lineup);card.append(actions);}return card;}
function renderFixtures(data){output.replaceChildren();output.append(node('p','football-page-summary',`${data.live?'กำลังแข่ง':data.finished?'คู่จบแล้ว':data.scheduled?'คู่ยังไม่เริ่ม':'โปรแกรมและผล'} · พบ ${data.total} คู่`));if(data.scheduleNote)output.append(node('p','football-source',data.scheduleNote));if(!data.fixtures.length)output.append(node('div','football-message','ไม่พบคู่ที่ตรงกับคำค้นในช่วงข้อมูลที่แพ็กเกจรองรับครับ'));data.fixtures.forEach(f=>output.append(matchCard(f)));output.append(node('p','football-source',`${data.source} · อัปเดต ${thaiTime(data.fetchedAt)} · ข้อมูลอาจล่าช้าตามผู้ให้บริการ`));}
function renderDetail(data){output.replaceChildren();output.append(matchCard(data.fixture,false));const title=node('h2','',data.status==='ready'?'ไลน์อัปครบแล้ว':data.status==='partial'?'ไลน์อัปบางส่วน':'ยังไม่มีไลน์อัป');output.append(title);const grid=node('div','lineup-grid');data.lineups.forEach(team=>{const section=node('section','lineup-team');section.append(node('h3','',team.team.name),node('p','football-source',team.available?`แผน ${team.formation||'–'} · โค้ช ${team.coach||'–'}`:'ยังไม่มีรายชื่อจากผู้ให้บริการ'));if(team.starters.length){const list=node('ol');team.starters.forEach(player=>list.append(node('li','',player.name)));section.append(list);}grid.append(section);});output.append(grid,node('p','football-source','รายชื่อจาก API-Football อาจแสดงหลังประกาศจริง'));if(data.fixture.league?.name==='Premier League'&&data.fixture.status==='NS'&&Date.parse(data.fixture.date)>Date.now()){const when=new Date(Date.parse(data.fixture.date)-75*60000);output.append(node('p','football-source','เวลาประกาศตามกำหนดพรีเมียร์ลีก: '+thaiTime(when)+' น. เวลาไทย'));}addOfficial();}
async function search(question){output.setAttribute('aria-busy','true');output.replaceChildren(node('div','football-loading','กำลังค้นหาข้อมูลฟุตบอล…'));try{const data=await fetchData(requestFor(question));renderFixtures(data);}catch(error){output.replaceChildren(node('div','football-message',errorMessage(error)));}finally{output.setAttribute('aria-busy','false');}}
async function loadDetail(mode,id){output.setAttribute('aria-busy','true');output.prepend(node('div','football-loading','กำลังดึงข้อมูลเพิ่มเติม…'));try{const data=await fetchData(new URLSearchParams({mode,fixture:String(id)}));renderDetail(data);}catch(error){output.replaceChildren(node('div','football-message',errorMessage(error)));addOfficial();}finally{output.setAttribute('aria-busy','false');}}
form?.addEventListener('submit',event=>{event.preventDefault();search(input.value.trim());});
document.querySelectorAll('[data-query]').forEach(button=>button.addEventListener('click',()=>{input.value=button.dataset.query;search(input.value);}));

function addOfficial(){const link=node('a','football-source','ตรวจประกาศจาก Chelsea FC');link.href=official;link.target='_blank';link.rel='noopener noreferrer';output.append(link);}
async function openFromCentre(){
 const query=new URLSearchParams(location.search), fixture=query.get('fixture'), day=query.get('chelseaDate');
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
   id=data.fixtures.find(f=>f.home?.id===49||f.away?.id===49)?.id;
  }
  if(!id)throw Error('ยังไม่มีข้อมูลสำหรับคู่นี้ในระบบฟุตบอล');
  await loadDetail('lineup',id);
 }catch(error){output.replaceChildren(node('div','football-message',errorMessage(error)));addOfficial();}
 finally{output.setAttribute('aria-busy','false');}
}
openFromCentre();
