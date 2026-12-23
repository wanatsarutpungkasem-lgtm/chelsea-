import {test} from 'node:test';
import assert from 'node:assert/strict';
import {access,readFile} from 'node:fs/promises';
import {premieredClubs} from '../dist/assets/js/club-crests.mjs';
import {searchPlayers} from '../dist/assets/js/player-search.mjs';

test('all 20 Premier League clubs have valid 2026/27 squad entries without cross-club duplicates', async () => {
  const raw = await readFile(new URL('../dist/data/pl-squads.json', import.meta.url), 'utf8');
  const catalog = JSON.parse(raw);

  assert.equal(catalog.season, '2026/27');
  assert.match(catalog.updatedAt, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(Object.keys(catalog.clubs).length, 20);

  const validPos = new Set(['gk', 'df', 'mf', 'fw']);
  const seenAcrossClubs = new Map();

  for (const club of premieredClubs) {
    const entry = catalog.clubs[club.slug];
    assert.ok(entry, `Missing club squad entry for ${club.slug}`);
    assert.ok(typeof entry.manager === 'string' && entry.manager.trim().length > 0, `Missing manager for ${club.slug}`);
    assert.ok(Array.isArray(entry.players) && entry.players.length >= 20, `Too few players for ${club.slug}`);

    const seenInClub = new Set();
    for (const player of entry.players) {
      assert.ok(typeof player.name === 'string' && player.name.trim().length > 0, `Invalid player name in ${club.slug}`);
      assert.ok(validPos.has(player.pos), `Invalid position ${player.pos} in ${club.slug}`);
      assert.ok(player.number === null || (Number.isInteger(player.number) && player.number >= 1 && player.number <= 99), `Invalid shirt number ${player.number} in ${club.slug}`);

      const norm = player.name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim();
      assert.ok(!seenInClub.has(norm), `Duplicate player ${player.name} within ${club.slug}`);
      seenInClub.add(norm);

      assert.ok(!seenAcrossClubs.has(norm), `Player ${player.name} appears in both ${seenAcrossClubs.get(norm)} and ${club.slug}`);
      seenAcrossClubs.set(norm, club.slug);
    }
  }
});

test('Thai and English player search resolves Premier League players accurately', async () => {
  const catalog = JSON.parse(await readFile(new URL('../dist/data/pl-squads.json', import.meta.url), 'utf8'));

  for (const query of ['ไกเซโด้', 'caicedo', 'ไกเซโด้อยู่ทีมไหน', 'มอยเซส ไกเซโด้']) {
    const hits = searchPlayers(catalog, query);
    assert.equal(hits[0]?.name, 'Moises Caicedo', `Failed query: ${query}`);
    assert.equal(hits[0]?.club.slug, 'chelsea');
    assert.equal(hits[0]?.number, 25);
  }

  assert.equal(searchPlayers(catalog, 'พาลเมอร์')[0]?.name, 'Cole Palmer');
  assert.equal(searchPlayers(catalog, 'ซาก้า')[0]?.club.slug, 'arsenal');
  assert.equal(searchPlayers(catalog, 'ฮาลันด์')[0]?.club.slug, 'man-city');
  assert.equal(searchPlayers(catalog, 'odegaard')[0]?.club.slug, 'arsenal');
  assert.equal(searchPlayers(catalog, 'ไม่พบชื่อนี้แน่นอน').length, 0);
});

test('all HTML pages use editorial theme, header crest + IG link, zero third-party PL crests/portraits, and preserve user gallery photos', async () => {
  const pages = ['index.html', 'football.html', 'dashboard.html', 'journal-local.html', 'about.html', 'favorites.html', 'coaches.html', 'squad.html', 'gallery.html', 'dream.html'];
  for (const page of pages) {
    const html = await readFile(new URL(`../dist/${page}`, import.meta.url), 'utf8');
    assert.match(html, /property="og:title"/, `${page} missing og:title`);
    assert.match(html, /property="og:description"/, `${page} missing og:description`);
    assert.match(html, /property="og:image"/, `${page} missing og:image`);
    assert.match(html, /property="og:url"/, `${page} missing og:url`);
    assert.match(html, /name="twitter:card"/, `${page} missing twitter:card`);
    assert.match(html, /bot-chelsea\.css/, `${page} missing bot-chelsea.css`);
    assert.match(html, /editorial-theme\.css/, `${page} missing editorial-theme.css`);
    assert.match(html, /assets\/images\/chelsea-crest\.png/, `${page} missing Chelsea header logo`);
    assert.match(html, /https:\/\/www\.instagram\.com\/ohmwantr\//, `${page} missing Instagram @ohmwantr link`);
    assert.match(html, /assets\/images\/ohm-mark\.svg/, `${page} missing OHM favicon`);
    assert.doesNotMatch(html, /assets\/images\/people\/|assets\/images\/club-crests\//, `${page} still references removed third-party image`);
    assert.doesNotMatch(html, /<\/option\s+value=/, `${page} contains malformed closing option tag`);
  }

  for (const removed of ['../dist/assets/images/club-crests', '../dist/assets/images/people']) {
    await assert.rejects(() => access(new URL(removed, import.meta.url)), `Expected ${removed} to be removed`);
  }
  for (const kept of ['om-chelsea.jpg', 'blue-on-the-road.jpg', 'chelsea-celebration.jpg', 'trophy-moment.jpg', 'blue-pride.jpg', 'chelsea-collage.jpg']) {
    await access(new URL(`../dist/assets/images/${kept}`, import.meta.url));
  }
});
