import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crestFor,premieredClubs} from '../dist/assets/js/club-crests.mjs';

test('all 20 distinct 2026/27 Premier League clubs use editorial kit-color badges without third-party logo files',()=>{
 assert.equal(premieredClubs.length,20);
 assert.equal(new Set(premieredClubs.map(c=>c.slug)).size,20);
 assert.equal(new Set(premieredClubs.map(c=>c.code)).size,20);
 for(const c of premieredClubs){
  assert.ok(c.thai.length > 0);
  assert.match(c.code,/^[A-Z]{3}$/);
  assert.equal('url' in c,false);
  assert.ok(c.kit, `Missing kit palette for ${c.slug}`);
  for(const key of ['primary','secondary','ink','border']){
   assert.match(c.kit[key],/^#[0-9a-f]{6}$/i, `Invalid hex ${key} for ${c.slug}`);
  }
 }
});

test('API and schedule variants resolve to the correct club entry',()=>{
 for(const alias of ['Manchester City','Man City','Man. City'])assert.equal(crestFor(alias)?.slug,'man-city');
 for(const alias of ['Coventry','Hull','Ipswich'])assert.equal(crestFor(alias)?.slug,alias.toLowerCase());
 assert.equal(crestFor({id:49})?.slug,'chelsea');
 assert.equal(crestFor("Nott'm Forest")?.slug,'nottingham-forest');
 assert.equal(crestFor('เชลซี')?.slug,'chelsea');
 assert.equal(crestFor('ไกเซโด้'),null);
 assert.equal(crestFor(''),null);
 assert.equal(crestFor('unknown'),null);
});
