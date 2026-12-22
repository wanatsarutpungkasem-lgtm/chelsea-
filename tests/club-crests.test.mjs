import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {crestFor,premieredClubs} from '../dist/assets/js/club-crests.mjs';
test('all 20 distinct 2026/27 Premier League crests are valid local PNG assets',async()=>{
 assert.equal(premieredClubs.length,20);
 assert.equal(new Set(premieredClubs.map(c=>c.slug)).size,20);
 const hashes=await Promise.all(premieredClubs.map(async c=>{
  assert.ok(c.thai.length);
  const b=await readFile(new URL('../dist'+c.url,import.meta.url));
  assert.deepEqual([...b.subarray(0,8)],[137,80,78,71,13,10,26,10]);
  return createHash('sha256').update(b).digest('hex');
 }));
 assert.equal(new Set(hashes).size,20);
});
test('API and schedule variants resolve to the correct same logo',()=>{
 for(const alias of ['Manchester City','Man City','Man. City'])assert.equal(crestFor(alias)?.slug,'man-city');
 for(const alias of ['Coventry','Hull','Ipswich'])assert.equal(crestFor(alias)?.slug,alias.toLowerCase());
 assert.equal(crestFor({id:49})?.slug,'chelsea');
 assert.equal(crestFor("Nott'm Forest")?.slug,'nottingham-forest');
 assert.equal(crestFor('unknown'),null);
});
