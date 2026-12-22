const MINUTE = 60000;
const ACTIVE = new Set(['1H','HT','2H','ET','BT','P','LIVE']);
const HOLD = new Set(['INT','SUSP','PST','CANC','ABD','AWD','WO']);
const DAY = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'});
export const matchDate = ms => DAY.format(ms);
export function dateWindow(now) {
  return [...new Set([matchDate(now), matchDate(now - 86400000)])];
}
const start = f => Date.parse(f?.date);
const isChelsea = f => f?.home?.id === 49 || f?.away?.id === 49;
export function selectMatch({now, packets, schedule, available}) {
  const items = packets.flatMap(p => (Array.isArray(p?.fixtures) ? p.fixtures : []).filter(f => isChelsea(f) && Number.isFinite(start(f)))
    .map(f => ({...f, stamp:p.fetchedAt, origin:'API-Football'})));
  const active = items.filter(f => (ACTIVE.has(f.status) || ['SUSP','INT'].includes(f.status)) && Math.abs(now-start(f)) <= 6*60*MINUTE).sort((a,b)=>start(b)-start(a))[0];
  if (active) return {phase:ACTIVE.has(active.status)?'live':'hold', fixture:active, available};
  const ready = items.filter(f => ['NS','TBD'].includes(f.status) && start(f) > now).sort((a,b)=>start(a)-start(b));
  const club = !schedule?.stale ? schedule?.fixture : null;
  const scheduled = club && start(club) > now && !items.some(f=>Math.abs(start(f)-start(club))<=30*MINUTE && (f.finished||HOLD.has(f.status))) ? {
    ...club, home:{name:club.home,id:club.home==='Chelsea'?49:null}, away:{name:club.away,id:club.away==='Chelsea'?49:null},
    id:null, stamp:schedule.fetchedAt, origin:schedule.delivery==='snapshot'?'ตารางสำรองจาก Chelsea FC':'Chelsea FC'
  } : null;
  const near = items.find(f=>f.status==='NS' && now>=start(f) && now-start(f)<165*MINUTE);
  if (near) return {phase:'waiting',fixture:near,available};
  const next = [...ready,...(scheduled?[scheduled]:[])].sort((a,b)=>start(a)-start(b))[0];
  const recent = items.filter(f=>f.finished&& now >= start(f)).sort((a,b)=>start(b)-start(a))[0];
  if (next && start(next)-now <= 150*MINUTE) return {phase:'next',fixture:next,available};
  if (recent && (now-start(recent)<24*60*MINUTE || !next)) return {phase:'final',fixture:recent,available};
  if (next) return {phase:'next',fixture:next,available};
  return {phase:'empty',fixture:null,available};
}
export function visibleScore(f) {
  return Number.isInteger(f?.goals?.home)&&Number.isInteger(f?.goals?.away) ? f.goals.home+'–'+f.goals.away : '–';
}
export function isRecentUpdate(ms, stamp) {
  const t=Date.parse(stamp);
  return Number.isFinite(t) && ms-t <= 10*MINUTE && t-ms < MINUTE;
}
