import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildHeadToHeadComparison,
  buildHeadToHeadCsv,
  DATASET_ATLAS_ENTRIES,
  DATASET_DOMAINS,
  filterDatasetAtlas,
  HUB_TOOL_CARDS,
} from './hubDirectory';
import { GcEquitySnapshot } from '../types/equity';
import { AdditionalEvidencePartition, PartitionManifest } from './partitionLoader';

const snapshotPath = path.resolve(process.cwd(), 'src/data/gcEquitySnapshot.json');
const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf8')) as GcEquitySnapshot;

const manifestPath = path.resolve(process.cwd(), 'public/data/partitions/manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as PartitionManifest;

const additionalPath = path.resolve(process.cwd(), 'public/data/partitions/additional-evidence.json');
const additional = JSON.parse(fs.readFileSync(additionalPath, 'utf8')) as AdditionalEvidencePartition;

test('Dataset Atlas transparently lists verified datasets with valid domains and bilingual copy', () => {
  assert.equal(DATASET_ATLAS_ENTRIES.length, 50);
  assert.equal(manifest.afterExpansion.totalSubstantiveDatasetsIntegrated, 64);
  assert.equal(manifest.afterExpansion.normalizedPartitions, 10);

  const validDomains = new Set(DATASET_DOMAINS.map((d) => d.id));
  const ids = new Set<string>();
  for (const entry of DATASET_ATLAS_ENTRIES) {
    assert.ok(!ids.has(entry.id), `Duplicate dataset ID: ${entry.id}`);
    ids.add(entry.id);
    assert.ok(validDomains.has(entry.domain), `Invalid domain on ${entry.id}`);
    assert.ok(entry.titleEn.length > 5 && entry.titleFr.length > 5);
    assert.ok(entry.plainSummaryEn.length > 15 && entry.plainSummaryFr.length > 15);
  }
  const newOnes = filterDatasetAtlas(DATASET_ATLAS_ENTRIES, { domain: 'new' });
  assert.equal(newOnes.length, 8, 'Exactly 8 newly added datasets should be flagged isNew');
});

test('filterDatasetAtlas filters cleanly by domain and bilingual keyword', () => {
  const youth = filterDatasetAtlas(DATASET_ATLAS_ENTRIES, { search: 'jeunesse' });
  assert.ok(youth.some((e) => e.id === 'ds-31'));

  const employers = filterDatasetAtlas(DATASET_ATLAS_ENTRIES, { domain: 'employers' });
  assert.equal(employers.length, 5);
  assert.ok(employers.some((e) => e.id === 'ds-39'));
});

test('HUB_TOOL_CARDS exposes 9 distinct plain-language bilingual tools', () => {
  assert.equal(HUB_TOOL_CARDS.length, 9);
  for (const card of HUB_TOOL_CARDS) {
    assert.ok(card.titleEn && card.titleFr);
    assert.ok(card.purposeEn && card.purposeFr);
    assert.ok(card.ctaEn && card.ctaFr);
  }
});

test('additional-evidence.json preserves verified records and suppression without zero-substitution', () => {
  assert.equal(additional.disabilityMultiMeasure.length, 15);
  assert.equal(additional.racializedOriginSubgroups.length, 36);
  const suppressedOrigin = additional.racializedOriginSubgroups.filter((r) => r.rateStatus !== 'published');
  assert.ok(suppressedOrigin.length >= 1);
  assert.equal(suppressedOrigin[0].discriminationQ65Pct, null, 'Suppressed origin rate must remain null, never 0');

  assert.equal(additional.occupationDiscrim2022.totalGroups, 113);
  assert.equal(additional.occupationDiscrim2022.suppressedCount, 29);
  const suppressedOcc = additional.occupationDiscrim2022.rows.find((r) => r.status !== 'published');
  assert.ok(suppressedOcc);
  assert.equal(suppressedOcc.discriminationPct, null, 'Suppressed occupation must remain null');

  assert.equal(additional.youthHiring2025.length, 12);
  assert.equal(additional.nrcSeparateAgency.representation.length, 16);
  assert.equal(additional.nrcSeparateAgency.staffing.length, 24);
  assert.equal(additional.ageTenureHistory.snapshots.length, 6);
  assert.equal(additional.convergingEvidence.statisticallyClearCount, 33);
});

test('buildHeadToHeadComparison compares CBSA vs Health Canada accurately and produces RFC-4180 CSV', () => {
  const cbsa = snapshot.departments.find((d) => d.id === 'canada-border-services-agency');
  const hc = snapshot.departments.find((d) => d.id === 'health-canada');
  assert.ok(cbsa && hc);

  const cmp = buildHeadToHeadComparison(cbsa, hc);
  assert.equal(cmp.rows.length, 10);

  const q81Row = cmp.rows.find((r) => r.id === 'pses_q81');
  assert.ok(q81Row && q81Row.valA !== null && q81Row.valB !== null);
  assert.equal(q81Row.valA, 43); // Verified CBSA Q81
  assert.equal(q81Row.betterSide, 'B', 'Health Canada scores higher on psychological health than CBSA');

  assert.ok(cmp.takeawaysEn.length >= 2);
  assert.ok(cmp.takeawaysFr.length >= 2);

  const csv = buildHeadToHeadCsv(cmp, 'en');
  assert.ok(csv.includes('Canada Border Services Agency'));
  assert.ok(csv.includes('Health Canada'));
  assert.ok(csv.includes('Psychologically Healthy Workplace (Q81)'));
});
