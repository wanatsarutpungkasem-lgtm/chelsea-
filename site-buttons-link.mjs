import { copyFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
const path='dist/favorites.html', base=readFileSync(path,'utf8');
function section(id){
 const start=base.indexOf('<section id="'+id+'"');
 if(start<0)throw Error('Missing section '+id);
 const re=/<\/?section\b[^>]*>/g;
 re.lastIndex=start;let depth=0;
 for(let hit;(hit=re.exec(base));){
  depth+=hit[0].startsWith('</')?-1:1;
  if(depth===0)return base.slice(start,re.lastIndex);
 }
 throw Error('Unbalanced section '+id);
}
const coaches=section('coaches'), squad=section('squad'), favorites=section('favorites');
const playerSection=favorites.replace(coaches,'');
const categories=[
 {href:'favorites.html',label:'นักเตะในดวงใจ',intro:'นักเตะสามคนที่เป็นแรงบันดาลใจของโอห์ม',content:playerSection},
 {href:'coaches.html',label:'โค้ชที่ชอบ',intro:'สองโค้ชที่โอห์มชื่นชอบและติดตาม',content:coaches},
 {href:'squad.html',label:'นักเตะชุดปัจจุบัน',intro:'รายชื่อทีมชุดใหญ่ตามวันที่ตรวจข้อมูลจากสโมสร',content:squad}
];
const start=base.indexOf('<main id="main">'), end=base.indexOf('</main>',start);
if(start<0||end<0)throw Error('Missing favorites main');
for(const page of categories){
 const nav=categories.map(t=>'<a class="category-tab" href="'+t.href+'"'+(t===page?' aria-current="page"':'')+'>'+t.label+'</a>').join('');
 const intro='<main id="main"><div class="wrap page-intro"><nav class="breadcrumb" aria-label="เส้นทางนำทาง"><a href="index.html">หน้าแรก</a><span aria-hidden="true">/</span><span aria-current="page">'+page.label+'</span></nav><div class="eyebrow">MY FOOTBALL FAVORITES</div><h1>'+page.label+'<span>.</span></h1><p>'+page.intro+'</p></div><nav class="wrap page-tabs category-nav" aria-label="หมวดนักเตะและโค้ช">'+nav+'</nav>';
 const content=page.href==='coaches.html'?'<div class="wrap">'+page.content+'</div>':page.content;
 const html=base.slice(0,start).replace(/<title>[^<]+<\/title>/,'<title>'+page.label+' | อ้ายโอห์ม แฟนเชลซี</title>')+intro+content+base.slice(end);
 writeFileSync('dist/'+page.href,html);
}
const pages=readdirSync('dist').filter(file=>file.endsWith('.html'));
if(pages.length!==10)throw Error('Unexpected HTML inventory: '+pages.length);
copyFileSync('dist/assets/images/chelsea-crest.png','dist/apple-touch-icon.png');
for(const page of pages){
 const file='dist/'+page, html=readFileSync(file,'utf8');
 if(!html.includes('</head>')||html.includes('site-buttons.css'))throw Error('Unexpected head: '+file);
 writeFileSync(file,html.replace(/<link\b[^>]*\brel\s*=\s*(?:"(?:apple-touch-icon(?:-precomposed)?|(?:shortcut )?icon)"|'(?:apple-touch-icon(?:-precomposed)?|(?:shortcut )?icon)')[^>]*>\s*/gi,'').replace('</head>', [
  '<link rel="stylesheet" href="assets/css/site-buttons.css">',
  '<link rel="icon" type="image/webp" href="assets/images/people/chelsea-crest.webp">',
  '<link rel="apple-touch-icon" href="apple-touch-icon.png">',
  '</head>'
 ].join('\n')));
}
