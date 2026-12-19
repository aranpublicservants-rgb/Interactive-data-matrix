import assert from 'node:assert/strict';
import test from 'node:test';
import { findLinkedGcTables, linkedGcTableHref, linkedGcSourceCount, linkedGcTables } from './gc-equity-table-links';

test('linked-table bridge has 55 distinct canonical mounts and 77 in-scope source IDs', () => {
  assert.equal(linkedGcTables.length, 55);
  assert.equal(linkedGcSourceCount, 77);
  const targets = new Set<string>();
  const frTargets = new Set<string>();
  for (const row of linkedGcTables) {
    assert.match(row.path, /^(?:[a-z0-9-]+\/)*(?:[a-z0-9-]+\.html)?$/);
    assert.match(row.anchor, /^[a-z0-9-]+$/);
    if (row.anchorFr) assert.match(row.anchorFr, /^[a-z0-9-]+$/);
    assert.ok(row.en && row.fr);
    if (!row.ids.length) {
      const publishers = new Map([
        ['second-language-testing', ['Public Service Commission of Canada', 'Commission de la fonction publique du Canada']],
        ['caf', ['National Defence', 'Défense nationale']],
        ['dnd-sub-14', ['National Defence', 'Défense nationale']],
        ['student-experience-survey', ['Treasury Board of Canada Secretariat', 'Secrétariat du Conseil du Trésor du Canada']],
      ]);
      assert.deepEqual([row.publisherEn, row.publisherFr], publishers.get(row.anchor));
    }
    for (const id of row.ids) {
      assert.match(id, /^GC-[0-9]{4}$/);
      assert.ok(!['GC-0096', 'GC-0421', 'GC-0462', 'GC-0515'].includes(id));
    }
    const en = new URL(linkedGcTableHref(row, 'en'));
    const fr = new URL(linkedGcTableHref(row, 'fr'));
    assert.equal(en.origin, 'https://aranpublicservants-rgb.github.io');
    assert.equal(en.pathname, '/GC-Equity-Equite-GC/' + row.path);
    assert.equal(en.search, '?lang=en');
    assert.equal(fr.search, '?lang=fr');
    assert.equal(en.hash, '#' + row.anchor);
    assert.equal(fr.pathname, en.pathname);
    assert.equal(fr.hash, '#' + (row.anchorFr ?? row.anchor));
    targets.add(en.pathname + en.hash);
    frTargets.add(fr.pathname + fr.hash);
  }
  assert.equal(targets.size, 55);
  assert.equal(frTargets.size, 55);
  assert.equal(linkedGcTables.filter(r => r.ids.length === 0).length, 4);
});

test('search matches both languages, ignores accents, and supports exact GC register IDs', () => {
  assert.equal(findLinkedGcTables('  ').length, 55);
  const match = findLinkedGcTables('gc-0075');
  assert.equal(match.length, 1);
  assert.equal(linkedGcTableHref(match[0], 'fr'),
    'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/public-service-employee-survey/?lang=fr#gce-placed-survey-explorer-2024');
  assert.equal(findLinkedGcTables('nomination sex gc-0226').length, 1);
  assert.ok(findLinkedGcTables('répartition').length > 0);
  assert.deepEqual(findLinkedGcTables('repartition'), findLinkedGcTables('répartition'));
  assert.equal(findLinkedGcTables('not-a-linked-topic').length, 0);
});

test('new targets retain distinct scopes, official publisher, and locale-specific survey anchors', () => {
  assert.deepEqual(findLinkedGcTables('gc-0277').map(r => r.anchor), ['march-average-age-by-organization']);
  assert.deepEqual(findLinkedGcTables('gc-0167').map(r => r.anchor), ['wave8-pses-data', 'staffing-disability-types-2025']);
  const sle = findLinkedGcTables('public service commission of canada')[0];
  assert.equal(sle.anchor, 'second-language-testing');
  assert.deepEqual(sle.ids, []);
  const sogi = findLinkedGcTables('gc-0161')[0];
  assert.equal(linkedGcTableHref(sogi, 'en'), 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/isc/?lang=en#isc-staffing-sogi-2025-en');
  assert.equal(linkedGcTableHref(sogi, 'fr'), 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/isc/?lang=fr#isc-staffing-sogi-2025-fr');
});

test('DND links preserve military and civilian scopes without pointing to invalid files', () => {
  const rows = linkedGcTables.filter(row => row.path === 'dnd/');
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.map(row => row.anchor), [
    'caf', 'dnd-sub-14', 'dnd-civilian-results-2019-2022-en',
  ]);
  assert.deepEqual(rows.map(row => row.anchorFr), [
    'fac', 'dnd-sub-39', 'dnd-civilian-results-2019-2022-fr',
  ]);
  assert.deepEqual(rows.map(row => row.ids), [[], [], ['GC-0409']]);
  assert.deepEqual(findLinkedGcTables('gc-0409'), [rows[2]]);
  for (const row of rows) {
    for (const lang of ['en', 'fr'] as const) {
      const linked = new URL(linkedGcTableHref(row, lang));
      assert.equal(linked.pathname, '/GC-Equity-Equite-GC/dnd/');
      assert.equal(linked.searchParams.get('lang'), lang);
      assert.equal(linked.hash, '#' + (lang === 'fr' ? row.anchorFr : row.anchor));
      assert.ok(!['#caf-files', '#caf-fr'].includes(linked.hash));
    }
  }
});

test('departmental survey links point to distinct ESDC and NRCan readers', () => {
  const rows = findLinkedGcTables('GC-0066');
  assert.deepEqual(rows.map(row => row.path), ['esdc/', 'natural-resources-canada/']);
  assert.deepEqual(rows.map(row => row.ids), [['GC-0066'], ['GC-0066', 'GC-0077']]);
  assert.deepEqual(findLinkedGcTables('GC-0077'), [rows[1]]);
  assert.equal(linkedGcTableHref(rows[0], 'en'), 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/esdc/?lang=en#harassment');
  assert.equal(linkedGcTableHref(rows[0], 'fr'), 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/esdc/?lang=fr#harcelement');
  assert.equal(linkedGcTableHref(rows[1], 'en'), 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/natural-resources-canada/?lang=en#experience');
  assert.equal(linkedGcTableHref(rows[1], 'fr'), 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/natural-resources-canada/?lang=fr#experience-fr');
});

test('PSC Q2 moves and departures stay separate from annual staffing activities', () => {
  const [q2, ...duplicates] = findLinkedGcTables('GC-0236');
  assert.equal(duplicates.length, 0);
  assert.deepEqual(q2.ids, ['GC-0236']);
  assert.equal(q2.path, 'staffing.html');
  assert.equal(q2.anchor, 'psc-outflow-quarter');
  assert.match(q2.en, /Q2 of 2025–26 and 2026–27/);
  assert.match(q2.fr, /T2 de 2025-2026 et de 2026-2027/);
  assert.equal(findLinkedGcTables('GC-0215').some(r => r.anchor === 'wave3-psc'), true);
});

test('Student Experience Survey links to the existing bilingual TBS source without an invented ID', () => {
  const [en, ...extraEn] = findLinkedGcTables('Student employees’ experience survey');
  const [fr, ...extraFr] = findLinkedGcTables('expérience des étudiantes et étudiants');
  assert.equal(extraEn.length, 0);
  assert.equal(extraFr.length, 0);
  assert.equal(en, fr);
  assert.deepEqual(en.ids, []);
  assert.equal(en.path, 'youth-and-students/');
  for (const lang of ['en', 'fr'] as const) {
    assert.equal(linkedGcTableHref(en, lang), 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/youth-and-students/?lang='+lang+'#student-experience-survey');
  }
});
