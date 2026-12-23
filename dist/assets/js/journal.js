import {JOURNAL_KEY,validateEntry,parseBackup} from './journal-model.mjs';
import {pendingImports} from './journal-cloud.mjs';
const $=selector=>document.querySelector(selector);
const form=$('#journal-form'),status=$('#journal-status'),list=$('#journal-entries'),save=$('#save-journal'),refreshButton=$('#refresh-journal');
const tell=text=>{if(status)status.textContent=text;};
const node=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
const mode=document.body.dataset.journalMode==='local'?'local':'public';
let local=[],entries=[],healthy=true,request=0,loading=false,loadFailed=false,busy=false;
try{const raw=localStorage.getItem(JOURNAL_KEY);if(raw)local=parseBackup(raw);}catch{healthy=false;}
function reset(){form.reset();form.elements.id.value='';$('#editor-title').textContent='เขียนบันทึกใหม่';}
function saveLocal(next){
 if(!healthy)throw Error('อ่านบันทึกเดิมในเครื่องไม่ได้ จึงหยุดการเขียนทับไว้');
 if(next.length>500)throw Error('เก็บบันทึกในเครื่องได้สูงสุด 500 เรื่อง');
 localStorage.setItem(JOURNAL_KEY,JSON.stringify({version:1,entries:next}));
 local=next;entries=local;
}
function controls(){
 if(refreshButton){
  refreshButton.disabled=busy||loading;
  refreshButton.setAttribute('aria-busy',String(loading));
  refreshButton.textContent=loading?'กำลังโหลด…':'โหลดข้อมูลใหม่';
 }
 if(mode==='local'){
  save.disabled=busy||!healthy;
  $('#import-journal').disabled=busy||!healthy;
  $('#entries-title').textContent='เรื่องราวที่บันทึกไว้ในเครื่อง';
 }else $('#entries-title').textContent='เรื่องราวที่โอห์มแบ่งปัน';
}
function edit(entry){
 for(const key of ['id','title','matchDate','opponent','score','mood','motm','body','moment','image'])form.elements[key].value=entry[key];
 $('#editor-title').textContent='แก้ไขบันทึก';form.elements.title.focus();tell('กำลังแก้ไขบันทึกในเครื่อง ยังไม่ได้เผยแพร่');
}
function render(){
 controls();
 $('#entry-count').textContent=entries.length;$('#moment-count').textContent=entries.filter(e=>e.moment).length;
 const search=$('#journal-search').value.trim().toLocaleLowerCase(),mood=$('#mood-filter').value;
 const filtered=entries.filter(e=>(mood==='all'||e.mood===mood)&&[e.title,e.opponent,e.body,e.moment,e.motm].join(' ').toLocaleLowerCase().includes(search))
  .sort((a,b)=>b.matchDate.localeCompare(a.matchDate)||b.createdAt.localeCompare(a.createdAt));
 list.replaceChildren();
 if(!filtered.length){
  if(mode==='public'&&!loading&&!entries.length){
   const card=node('div',undefined,'journal-empty-card');
   const title=loadFailed?'สมุดบันทึกสาธารณะยังไม่พร้อมเชื่อมต่อตอนนี้':'ยังไม่มีบันทึกสาธารณะที่เผยแพร่';
   const copy=loadFailed
    ?'ตอนนี้ยังดึงโพสต์จากระบบคลาวด์ไม่สำเร็จ แต่พี่โอห์มยังเขียนและอ่านความทรงจำหลังเกมในสมุดส่วนตัวบนเครื่องนี้ได้ตามปกติครับ'
    :'พื้นที่นี้รอเรื่องเล่าหลังเกมฉบับแรกจากพี่โอห์ม หากอยากจดความรู้สึกเก็บไว้ก่อน สามารถเริ่มเขียนในสมุดบนเครื่องนี้ได้เลยครับ';
   card.append(node('strong',title),node('p',copy));
   if(healthy&&local.length)card.append(node('p',`ในเบราว์เซอร์นี้มีบันทึกส่วนตัวเก็บอยู่แล้ว ${local.length} เรื่อง`));
   const actions=node('div',undefined,'journal-empty-actions');
   const openLocal=node('a','เปิดสมุดในเครื่อง ↗','button');openLocal.href='journal-local.html';
   actions.append(openLocal);
   if(loadFailed){
    const retry=node('button','ลองโหลดอีกครั้ง','journal-secondary');retry.type='button';
    retry.addEventListener('click',()=>loadEntries());
    actions.append(retry);
   }
   card.append(actions);
   list.append(card);return;
  }
  const empty=loading?'กำลังโหลดโพสต์สาธารณะ…':entries.length?'ไม่พบบันทึกตามตัวกรอง':'ยังไม่มีบันทึกในเครื่องนี้ เริ่มเขียนจากแมตช์ที่ประทับใจได้เลยครับ';
  list.append(node('p',empty,'journal-empty'));return;
 }
 for(const e of filtered){
  const card=node('article',undefined,'journal-entry');
  const date=new Intl.DateTimeFormat('th-TH',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(e.matchDate+'T00:00:00Z'));
  card.append(node('small',date+' · เชลซี พบ '+e.opponent),node('h3',e.title));
  if(e.mood)card.append(node('span',e.mood,'entry-tag'));
  if(e.score)card.append(node('p','สกอร์ที่บันทึก: '+e.score));
  if(e.image){const img=node('img');img.src='assets/images/'+e.image;img.alt='ภาพจากคอลเลกชันประกอบบันทึก';img.loading='lazy';card.append(img);}
  card.append(node('p',e.body));
  if(e.motm)card.append(node('p','นักเตะที่ประทับใจ: '+e.motm));
  if(e.moment)card.append(node('blockquote',e.moment));
  if(mode==='local'){const button=node('button','แก้ไขบันทึก','journal-secondary');button.type='button';button.disabled=busy;button.addEventListener('click',()=>edit(e));card.append(button);}
  list.append(card);
 }
}
async function loadEntries(){
 const next=mode;
 const run=++request;loading=next==='public';loadFailed=false;entries=next==='local'?local:[];
 tell(next==='local'&&!healthy?'อ่านสมุดเดิมไม่ได้ ระบบจะไม่เขียนทับข้อมูลในเครื่อง':'');render();
 if(next==='local')return;
 try{
  const config=window.OM_CHAT_CONFIG;
  if(!config?.supabaseUrl||!config?.publishableKey)throw Error('ยังไม่ได้ตั้งค่าระบบบันทึกสาธารณะ');
  const url=new URL('/rest/v1/journal_publications',config.supabaseUrl);
  url.search=new URLSearchParams({select:'content',order:'published_at.desc',limit:'500'});
  const response=await fetch(url,{method:'GET',headers:{apikey:config.publishableKey},credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6500)});
  if(!response.ok)throw Error('ไม่สามารถโหลดโพสต์สาธารณะได้');
  const rows=await response.json();
  if(run===request)entries=rows.flatMap(row=>{try{return [validateEntry(row.content)];}catch{return [];}});
 }catch{if(run===request)loadFailed=true;}
 finally{if(run===request){loading=false;render();}}
}
function discardOK(){
 return ![...form.querySelectorAll('input:not([type=hidden]),textarea')].some(e=>e.value)||confirm('ล้างข้อความในแบบฟอร์มที่ยังไม่บันทึกหรือไม่?');
}
$('#refresh-journal').addEventListener('click',()=>{if(!busy&&(mode==='public'||discardOK())){if(form)reset();loadEntries();}});
$('#journal-search').addEventListener('input',render);
$('#mood-filter').addEventListener('change',render);
if(mode==='local'){
$('#cancel-edit').addEventListener('click',()=>{reset();tell('ล้างเฉพาะแบบฟอร์มแล้ว บันทึกเดิมยังอยู่');});
function fillWorldCup(){
 reset();form.elements.title.value='วันที่เชลซีเป็นแชมป์โลก';form.elements.matchDate.value='2025-07-13';form.elements.opponent.value='Paris Saint-Germain';form.elements.score.value='เชลซี 3–0 PSG';
}
$('#start-memory').addEventListener('click',()=>{if(discardOK())fillWorldCup();});
if(new URLSearchParams(location.search).get('template')==='world-cup')fillWorldCup();
form.addEventListener('submit',event=>{
 event.preventDefault();if(mode!=='local'||busy||!healthy)return;
 try{
  const values=Object.fromEntries(new FormData(form)),previous=local.find(e=>e.id===values.id),now=new Date().toISOString();
  const entry=validateEntry({...values,id:previous?.id||crypto.randomUUID(),createdAt:previous?.createdAt||now,updatedAt:now});
  saveLocal(previous?local.map(e=>e.id===entry.id?entry:e):[...local,entry]);reset();tell('บันทึกในเบราว์เซอร์นี้แล้ว ไม่ได้เผยแพร่');render();
 }catch(e){tell(e.message||'บันทึกในเครื่องไม่สำเร็จ');}
});
$('#export-journal').addEventListener('click',()=>{
 if(mode!=='local'||!healthy)return;
 const blob=new Blob([JSON.stringify({version:1,entries:local.map(validateEntry)},null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=node('a');a.href=url;a.download='ohm-blue-journal-'+new Date().toISOString().slice(0,10)+'.json';a.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);tell('สร้างไฟล์สำรองจากบันทึกในเครื่องแล้ว');
});
$('#import-journal').addEventListener('change',async event=>{
 const file=event.target.files[0];if(!file||mode!=='local'||!healthy||busy)return;
 busy=true;controls();
 try{
  if(file.size>2_000_000)throw Error('ไฟล์ใหญ่เกิน 2 MB');
  const added=pendingImports(parseBackup(await file.text()),local);
  saveLocal([...local,...added]);tell('นำเข้า '+added.length+' เรื่องในเครื่องนี้ ไม่ได้เผยแพร่');
 }catch(e){tell(e.message||'อ่านไฟล์สำรองไม่สำเร็จ');}
 finally{event.target.value='';busy=false;render();}
});
}
loadEntries();
