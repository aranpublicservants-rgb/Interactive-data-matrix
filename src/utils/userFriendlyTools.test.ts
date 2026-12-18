import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { GcEquitySnapshot } from '../types/equity';
import {
  buildBriefingCsv,
  buildBriefingPlainText,
  buildDepartmentPlainSummary,
  buildShareableUrl,
  parseUrlState,
  PinnedNoteItem,
  searchHubIndex,
} from './userFriendlyTools';

const snapshot: GcEquitySnapshot = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'src/data/gcEquitySnapshot.json'), 'utf8')
);

test('searchHubIndex returns guided questions on empty query and ranks EN/FR org acronyms first', () => {
  const defaults = searchHubIndex('', snapshot.departments, 'en');
  assert.ok(defaults.length >= 6);
  assert.equal(defaults[0].kind, 'question');

  const cbsaResults = searchHubIndex('CBSA', snapshot.departments, 'en');
  assert.ok(cbsaResults.length >= 1);
  assert.equal(cbsaResults[0].kind, 'department');
  assert.equal(cbsaResults[0].deptId, 'canada-border-services-agency');

  const asfcResults = searchHubIndex('ASFC', snapshot.departments, 'fr');
  assert.ok(asfcResults.length >= 1);
  assert.equal(asfcResults[0].deptId, 'canada-border-services-agency');

  const cutsResults = searchHubIndex('cuts', snapshot.departments, 'en');
  assert.ok(cutsResults.some((r) => r.targetEvidenceTab === 'austerity'));

  const frResults = searchHubIndex('santé psychologique', snapshot.departments, 'fr');
  assert.ok(frResults.some((r) => r.targetView === 'matrix'));
});

test('buildDepartmentPlainSummary accurately reflects real numbers without fabricating missing fields', () => {
  const csc = snapshot.departments.find((d) => d.id === 'correctional-service-canada');
  assert.ok(csc, 'Correctional Service Canada must exist in snapshot');
  const summary = buildDepartmentPlainSummary(csc, snapshot.departments);
  assert.equal(summary.standoutLevel, 'attention');
  assert.ok(summary.bulletsEn.length >= 2);
  assert.ok(summary.bulletsFr.length >= 2);
  assert.ok(summary.bulletsEn.some((b) => b.includes('%')));
});

test('buildShareableUrl and parseUrlState round-trip all active hub filters cleanly', () => {
  const href = buildShareableUrl('https://example.github.io/Interactive-data-matrix/', {
    lang: 'fr',
    view: 'datasets',
    evidenceTab: 'employers',
    filters: {
      identityGroup: 'black',
      year: 2023,
      sector: 'Justice, Security & Border',
      sizeBand: 'Large (10,000+)',
      search: 'CBSA',
    },
    deptId: 'canada-border-services-agency',
  });

  const parsed = parseUrlState(new URL(href).search);
  assert.equal(parsed.lang, 'fr');
  assert.equal(parsed.view, 'datasets');
  assert.equal(parsed.evidenceTab, 'employers');
  assert.equal(parsed.identityGroup, 'black');
  assert.equal(parsed.year, 2023);
  assert.equal(parsed.sector, 'Justice, Security & Border');
  assert.equal(parsed.sizeBand, 'Large (10,000+)');
  assert.equal(parsed.search, 'CBSA');
  assert.equal(parsed.deptId, 'canada-border-services-agency');
});

test('preserves the old accommodations link in both languages', () => {
  for (const lang of ['en', 'fr'] as const) {
    const legacy = parseUrlState(`?view=accommodation&tab=additional&lang=${lang}&q=Canada`);
    const canonical = parseUrlState(`?view=datasets&tab=justice&lang=${lang}&q=Canada`);
    assert.deepEqual(legacy, canonical);
    assert.equal(legacy.lang, lang);
    assert.equal(legacy.view, 'datasets');
    assert.equal(legacy.evidenceTab, 'justice');
    assert.equal(legacy.search, 'Canada');
    assert.equal(parseUrlState(`?view=builder&lang=${lang}`).view, 'builder');
  }
});

test('buildBriefingPlainText and buildBriefingCsv serialize pinned departments cleanly', () => {
  const pins: PinnedNoteItem[] = [
    {
      id: 'dept-canada-border-services-agency',
      kind: 'department',
      titleEn: 'Canada Border Services Agency',
      titleFr: 'Agence des services frontaliers du Canada',
      summaryEn: 'High discrimination & low complaint safety.',
      summaryFr: 'Discrimination élevée et faible sécurité des plaintes.',
      deptId: 'canada-border-services-agency',
      pinnedAt: '2026-12-15T22:00:00Z',
    },
  ];

  const text = buildBriefingPlainText(pins, snapshot.departments, 'en');
  assert.ok(text.includes('Canada Border Services Agency'));
  assert.ok(text.includes('Discrimination'));

  const csv = buildBriefingCsv(pins, snapshot.departments, 'en');
  assert.ok(csv.startsWith('Type,Title,Staff_2025,'));
  assert.ok(csv.includes('Canada Border Services Agency'));
});
