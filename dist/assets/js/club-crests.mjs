const clubRows = [
 ['bournemouth','บอร์นมัธ','AFC Bournemouth','Bournemouth'],
 ['arsenal','อาร์เซนอล','Arsenal'],
 ['aston-villa','แอสตัน วิลลา','Aston Villa'],
 ['brentford','เบรนท์ฟอร์ด','Brentford'],
 ['brighton','ไบรท์ตัน','Brighton & Hove Albion','Brighton and Hove Albion','Brighton','Brighton Hove Albion'],
 ['chelsea','เชลซี','Chelsea','Chelsea FC'],
 ['coventry','โคเวนทรี ซิตี้','Coventry City','Coventry'],
 ['crystal-palace','คริสตัล พาเลซ','Crystal Palace','C Palace'],
 ['everton','เอฟเวอร์ตัน','Everton'],
 ['fulham','ฟูแล่ม','Fulham'],
 ['hull','ฮัลล์ ซิตี้','Hull City','Hull'],
 ['ipswich','อิปสวิช ทาวน์','Ipswich Town','Ipswich'],
 ['leeds','ลีดส์ ยูไนเต็ด','Leeds United','Leeds'],
 ['liverpool','ลิเวอร์พูล','Liverpool','Liverpool FC'],
 ['man-city','แมนฯ ซิตี้','Manchester City','Man City','Manchester C','Man. City'],
 ['man-united','แมนฯ ยูไนเต็ด','Manchester United','Man United','Man Utd','Manchester Utd','Man. United'],
 ['newcastle','นิวคาสเซิล','Newcastle United','Newcastle'],
 ['nottingham-forest','น็อตติงแฮม ฟอเรสต์','Nottingham Forest','Nott\'m Forest','Nottm Forest','Nottingham'],
 ['sunderland','ซันเดอร์แลนด์','Sunderland'],
 ['tottenham','ท็อตแนม ฮอตสเปอร์','Tottenham Hotspur','Tottenham','Spurs']
];
function norm(s) {return String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g,'').replace(/fc$/,'');}
const clubs = new Map();
export const premieredClubs=Object.freeze(clubRows.map(([slug,thai,name,...variants])=>{
 const value=Object.freeze({slug,thai,name,url:'/assets/images/club-crests/'+slug+'.png'});
 for(const variant of [name,...variants])clubs.set(norm(variant),value);
 return value;
}));
export function crestFor(team) {
 if(team?.id===49)return clubs.get('chelsea');
 return clubs.get(norm(team?.name??team))??null;
}
export function initials(team) {
 const label=String(team?.name??team??'').trim();
 return label.split(/\s+/).map(w=>w[0]).filter(Boolean).slice(0,3).join('').toUpperCase()||'–';
}
export function crestElement(club, cssClass, onError) {
 const img=document.createElement('img');
 img.alt='';img.className=cssClass;img.width=70;img.height=70;img.decoding='async';
 if(onError)img.addEventListener('error',onError,{once:true});
 img.src=club.url;
 return img;
}
