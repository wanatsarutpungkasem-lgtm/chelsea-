import {test} from 'node:test';
import assert from 'node:assert/strict';
import {selectMatch,dateWindow,visibleScore,isRecentUpdate} from '../dist/assets/js/match-centre-model.mjs';
const date='2026-12-12T17:30:00.000Z',k=Date.parse(date),min=60000;
const next={date:'2026-12-19T17:30:00.000Z',home:'Chelsea',away:'Arsenal',timeConfirmed:true};
const fixture=(status,more={})=>({date,status,home:{id:50,name:'Manchester City'},away:{id:49,name:'Chelsea'},id:1557515,...more});
const get=(now,f,available=true)=>selectMatch({now,packets:[{fixtures:f?[f]:[],fetchedAt:new Date(now).toISOString()}],schedule:{fixture:next},available});
test('Thailand midnight, provider kickoff and no result invention',()=>{
 assert.deepEqual(dateWindow(k-20*min),['2026-12-13','2026-12-12']);
 assert.equal(get(k-20*min,fixture('NS')).phase,'next');
 assert.equal(get(k+1*min,fixture('NS')).phase,'waiting');
 assert.equal(visibleScore(fixture('NS')),'–');
});
test('live and full-time replace the same match; later goes to next fixture',()=>{
 assert.equal(get(k+45*min,fixture('HT')).phase,'live');
 const full=fixture('FT',{finished:true,goals:{home:0,away:2}});
 assert.equal(get(k+115*min,full).phase,'final');
 assert.equal(visibleScore(full),'0–2');
 assert.equal(get(k+25*60*min,full).phase,'next');
});
test('paused, stale source and planned fallback states remain distinct',()=>{
 assert.equal(get(k+50*min,fixture('SUSP')).phase,'hold');
 assert.equal(get(k+50*min,fixture('2H'),false).available,false);
 assert.equal(isRecentUpdate(k+12*min,date),false);
 assert.equal(get(k-900*min,null).fixture.home.name,'Chelsea');
 assert.equal(selectMatch({now:k,packets:[],schedule:{stale:true,fixture:next},available:false}).phase,'empty');
});
