import assert from 'node:assert/strict';
import test from 'node:test';
import { findLinkedGcTables, linkedGcTableHref, linkedGcSourceCount, linkedGcTables } from './gc-equity-table-links';

test('linked-table bridge has 44 distinct canonical mounts and 69 in-scope source IDs', () => {
  assert.equal(linkedGcTables.length, 44);
  assert.equal(linkedGcSourceCount, 69);
  const targets = new Set<string>();
  for (const row of linkedGcTables) {
    assert.match(row.path, /^(?:[a-z0-9-]+\/)*(?:[a-z0-9-]+\.html)?$/);
    assert.match(row.anchor, /^[a-z0-9-]+$/);
    assert.ok(row.en && row.fr && row.ids.length > 0);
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
    assert.equal(fr.pathname + fr.hash, en.pathname + en.hash);
    targets.add(en.pathname + en.hash);
  }
  assert.equal(targets.size, 44);
});

test('search matches both languages, ignores accents, and supports exact GC register IDs', () => {
  assert.equal(findLinkedGcTables('  ').length, 44);
  const match = findLinkedGcTables('gc-0075');
  assert.equal(match.length, 1);
  assert.equal(linkedGcTableHref(match[0], 'fr'),
    'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/public-service-employee-survey/?lang=fr#gce-placed-survey-explorer-2024');
  assert.equal(findLinkedGcTables('nomination sex gc-0226').length, 1);
  assert.ok(findLinkedGcTables('répartition').length > 0);
  assert.deepEqual(findLinkedGcTables('repartition'), findLinkedGcTables('répartition'));
  assert.equal(findLinkedGcTables('not-a-linked-topic').length, 0);
});
