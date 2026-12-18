import assert from 'node:assert/strict';
import test from 'node:test';
import { findLinkedGcTables, linkedGcTableHref, linkedGcSourceCount, linkedGcTables } from './gc-equity-table-links';

test('linked-table bridge has 48 distinct canonical mounts and 73 in-scope source IDs', () => {
  assert.equal(linkedGcTables.length, 48);
  assert.equal(linkedGcSourceCount, 73);
  const targets = new Set<string>();
  const frTargets = new Set<string>();
  for (const row of linkedGcTables) {
    assert.match(row.path, /^(?:[a-z0-9-]+\/)*(?:[a-z0-9-]+\.html)?$/);
    assert.match(row.anchor, /^[a-z0-9-]+$/);
    if (row.anchorFr) assert.match(row.anchorFr, /^[a-z0-9-]+$/);
    assert.ok(row.en && row.fr);
    if (!row.ids.length) {
      assert.equal(row.anchor, 'second-language-testing');
      assert.equal(row.publisherEn, 'Public Service Commission of Canada');
      assert.equal(row.publisherFr, 'Commission de la fonction publique du Canada');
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
  assert.equal(targets.size, 48);
  assert.equal(frTargets.size, 48);
  assert.equal(linkedGcTables.filter(r => r.ids.length === 0).length, 1);
});

test('search matches both languages, ignores accents, and supports exact GC register IDs', () => {
  assert.equal(findLinkedGcTables('  ').length, 48);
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
