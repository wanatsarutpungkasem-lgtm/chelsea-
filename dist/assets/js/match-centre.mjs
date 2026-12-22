import {selectMatch,dateWindow,matchDate,visibleScore,isRecentUpdate} from './match-centre-model.mjs';
import {crestFor,crestElement,initials} from './club-crests.mjs';
const id=x=>document.getElementById('mc-'+x);
const time = new Intl.DateTimeFormat('th-TH',{timeZone:'Asia/Bangkok',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const day = new Intl.DateTimeFormat('th-TH',{timeZone:'Asia/Bangkok',weekday:'short',day:'numeric',month:'short'});
const statusText={HT:'พักครึ่ง',BT:'พักก่อนต่อเวลา',ET:'ต่อเวลาพิเศษ',P:'ดวลจุดโทษ',INT:'เกมหยุดชั่วคราว',SUSP:'เกมถูกระงับ',AET:'จบหลังต่อเวลา',PEN:'จบหลังดวลจุดโทษ'};
const put=(name,value)=>{const el=id(name);if(el.textContent!==value)el.textContent=value;};
function setTeam(side,team){
 const label=team?.name ?? '';
 const club=crestFor(team);
 put(side,club?.thai||label||'รอข้อมูล');
 const mark=id(side+'-mark');
 const key=club?.slug??label;
 if(mark.dataset.club===key)return;
 mark.dataset.club=key;
 mark.classList.toggle('has-crest',!!club);
 if(!club){mark.textContent=initials(team);return;}
 const img=crestElement(club,'mc-team-crest',()=>{
   if(mark.dataset.club===key){mark.classList.remove('has-crest');mark.textContent=initials(team);}
 });
 mark.replaceChildren(img);
}
function render(result,now){
 const {phase,fixture:f,available}=result;
 const start=Date.parse(f?.date);
 const staleLive=phase==='live'&&(!available||!isRecentUpdate(now,f?.stamp));
 const stadium=id('card');
 const visualPhase=staleLive?'hold':phase;
 if(stadium.dataset.phase!==visualPhase)stadium.dataset.phase=visualPhase;
 put('badge',staleLive?'รออัปเดตสกอร์':{next:'นัดถัดไป',live:'กำลังแข่ง',hold:'เกมหยุดชั่วคราว',waiting:'รอยืนยันเริ่มเกม',final:'ผลล่าสุด',empty:'พรีเมียร์ลีก'}[phase]);
 put('league',f?.league?.name||f?.competition||'พรีเมียร์ลีก · ทีมชาย');
 id('match').hidden=!f;
 id('empty').hidden=!!f;
 if(f){
  setTeam('home',f.home);setTeam('away',f.away);
  const before=phase==='next'||phase==='waiting';
  put('score',before?(f.timeConfirmed===false||f.status==='TBD'?'รอยืนยัน':time.format(start)):visibleScore(f));
  const elapsed=Number.isInteger(f.elapsed)? 'นาที '+f.elapsed+'′':'';
  const penalties=f.status==='PEN'&&Number.isInteger(f.penalties?.home)&&Number.isInteger(f.penalties?.away)?' · จุดโทษ '+f.penalties.home+'–'+f.penalties.away:'';
  put('meta',before?day.format(start)+' · เวลาไทย':(statusText[f.status] || (phase==='final'?'เต็มเวลา':phase==='live'?elapsed||'กำลังแข่ง':'รอข้อมูล'))+penalties);
 }
 if(f?.id)id('detail').href='football.html?fixture='+f.id;
 else if(f&&Number.isFinite(start))id('detail').href='football.html?chelseaDate='+matchDate(start);
 else id('detail').href='football.html';
 put('detail',f?'ดูรายละเอียดเกม':'ไปศูนย์ฟุตบอล');
 const stamp=Number.isFinite(Date.parse(f?.stamp))? ' · ข้อมูล ณ '+day.format(Date.parse(f.stamp))+' '+time.format(Date.parse(f.stamp))+' น.':'';
 put('source',f?(f.origin+stamp+(phase==='live'?(staleLive?' · ยังไม่ได้ข้อมูลใหม่':' · ข้อมูลอาจล่าช้า'):'')+(phase==='waiting'?' · ยังไม่ยืนยันว่าเริ่มเกมแล้ว':'')):'ยังโหลดข้อมูลแมตช์ไม่ได้ในตอนนี้');
}
let timer,generation=0, packets=new Map(),cachedSchedule=null,lastSchedule=0,yesterday=null;
async function json(url){
 const r=await fetch(url,{credentials:'omit',signal:AbortSignal.timeout(12500)});
 if(!r.ok)throw Error('feed error');
 return r.json();
}
async function refresh(){
 clearTimeout(timer);
 if(document.hidden)return;
 const run=++generation, now=Date.now(), [today,prev]=dateWindow(now);
 const wanted=[today];
 const previous=packets.get(prev);
 const previousActive=previous?.data.fixtures?.some(f=>['NS','1H','HT','2H','ET','BT','P','INT','SUSP','LIVE'].includes(f.status) && Math.abs(now-Date.parse(f.date))<=6*3600000);
 if(prev && (yesterday!==prev || previousActive || (!previous&&now%3600000<120000)))wanted.push(prev);
 const queries=wanted.map(async date=>{
  const params=new URLSearchParams({mode:'fixtures',date,teams:'["Chelsea"]',page:'1'});
  try{const data=await json('/api/football?'+params);if(run!==generation||!Array.isArray(data.fixtures))return;packets.set(date,{data,ok:true});if(date===prev)yesterday=prev;}catch{if(run===generation&&packets.has(date))packets.get(date).ok=false;}
 });
 if(!cachedSchedule||now-lastSchedule>300000)queries.push(json('/api/chelsea-next').then(data=>{if(run===generation){cachedSchedule=data;lastSchedule=now;}}).catch(()=>{}));
 await Promise.allSettled(queries);
 if(run!==generation||document.hidden)return;
 for(const key of packets.keys())if(key!==today&&key!==prev)packets.delete(key);
 const last=packets.get(today);
 const result=selectMatch({now:Date.now(),packets:[...packets.values()].map(x=>x.data),schedule:cachedSchedule,available:last?.ok===true});
 render(result,Date.now());
 const msToStart=Date.parse(result.fixture?.date)-Date.now();
 const interval=['live','hold','waiting'].includes(result.phase)?120000:result.phase==='next'&&msToStart<75*60000?Math.max(5000,Math.min(120000,msToStart+3000)):300000;
 timer=setTimeout(refresh,interval);
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){generation++;clearTimeout(timer);}
 else refresh();
});
refresh();
