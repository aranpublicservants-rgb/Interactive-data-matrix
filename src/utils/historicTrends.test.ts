import test from 'node:test';
import assert from 'node:assert/strict';
import rawSnapshot from '../data/gcEquitySnapshot.json';
import rawHistoricBundle from '../data/partitions/historic-pses-bundle.json';
import { GcEquitySnapshot } from '../types/equity';
import { HistoricPsesBundlePartition } from './partitionLoader';
import {
  buildHistoricOrgTrendsCsv,
  buildSynchronizedTimeline,
  computeEquityGroupGap,
  computeOrgShiftRanking,
  summarizeMetricArc,
} from './historicTrends';

const snapshot = rawSnapshot as unknown as GcEquitySnapshot;
const bundle = rawHistoricBundle as unknown as HistoricPsesBundlePartition;

test('historic bundle loads verified multi-year federal metrics, equity topics, and 70 organizations', () => {
  assert.equal(bundle.orgCount, 70);
  assert.ok(bundle.federalLongSpan.length >= 12);
  assert.equal(bundle.equityGroupHistory.length, 5);
  assert.ok(bundle.leadershipPerceptionGap.length >= 5);
  assert.ok(bundle.frontlineOccupations.length >= 8);
  assert.equal(bundle.earlierAnchors.length, 4);
});

test('summarizeMetricArc identifies 2020–2022 peak and 2024 pullback accurately', () => {
  const psych = bundle.federalLongSpan.find((m) => m.id === 'psychHealthy');
  assert.ok(psych, 'psychHealthy metric should exist');
  const arc = summarizeMetricArc(psych);
  assert.equal(arc.firstYear, 2019);
  assert.equal(arc.firstValue, 61);
  assert.equal(arc.peakValue, 68);
  assert.equal(arc.latestYear, 2024);
  assert.equal(arc.latestValue, 59);
  assert.equal(arc.deltaFromPeak, -9);
  assert.equal(arc.trendStatus, 'worsened');

  // Lower-is-better metric (discrimination)
  const disc = bundle.federalLongSpan.find((m) => m.id === 'discrimination');
  assert.ok(disc);
  const discArc = summarizeMetricArc(disc);
  assert.equal(discArc.peakYear, 2020);
  assert.equal(discArc.peakValue, 6.9);
  assert.equal(discArc.latestValue, 9);
});

test('computeOrgShiftRanking respects lower_better vs higher_better directionality', () => {
  const discRank = computeOrgShiftRanking(bundle.orgTrends2019to2024, 'discrimination', 'lower_better', 5);
  assert.ok(discRank.totalComparable >= 50, 'should compare at least 50 federal organizations');
  for (const row of discRank.improvedMost) {
    assert.ok(row.improvementPts > 0, 'improvedMost must have positive improvementPts');
    assert.ok(row.endVal < row.startVal, 'lower_better improvement means 2024 < start year');
  }
  for (const row of discRank.worsenedMost) {
    assert.ok(row.improvementPts < 0, 'worsenedMost must have negative improvementPts');
    assert.ok(row.endVal > row.startVal, 'lower_better deterioration means 2024 > start year');
  }

  const promoRank = computeOrgShiftRanking(bundle.orgTrends2019to2024, 'fairPromotion', 'higher_better', 5);
  assert.ok(promoRank.totalComparable >= 50);
  for (const row of promoRank.worsenedMost) {
    assert.ok(row.endVal < row.startVal, 'higher_better deterioration means 2024 < start year');
  }
});

test('computeEquityGroupGap preserves null for unpublished years and calculates exact 2024 gaps', () => {
  const discTopic = bundle.equityGroupHistory.find((t) => t.id === 'discrimination');
  assert.ok(discTopic);
  // 2024: Persons with disabilities (21%) vs All (9%) = +12.0 pts
  assert.equal(computeEquityGroupGap(discTopic, 'pwd', 2024), 12);
  // 2022: Persons with disabilities aggregate was not separately published in 2022-23 CSV -> MUST be null, never 0
  assert.equal(computeEquityGroupGap(discTopic, 'pwd', 2022), null);
  // 2024: Black employees (15%) vs All (9%) = +6.0 pts
  assert.equal(computeEquityGroupGap(discTopic, 'black', 2024), 6);
});

test('buildSynchronizedTimeline aligns 2017–2025 headcount, representation, pay gap, and survey waves', () => {
  const timeline = buildSynchronizedTimeline(snapshot, bundle);
  assert.equal(timeline.length, 9);
  assert.equal(timeline[0].year, 2017);
  assert.equal(timeline[8].year, 2025);

  const y2022 = timeline.find((p) => p.year === 2022)!;
  const y2024 = timeline.find((p) => p.year === 2024)!;
  const y2025 = timeline.find((p) => p.year === 2025)!;

  assert.equal(y2022.psychHealthyPct, 68);
  assert.equal(y2024.psychHealthyPct, 59);
  assert.equal(y2025.psychHealthyPct, null, '2025 had no PSES cycle so survey point must stay null');
  assert.ok((y2025.racializedRepPct ?? 0) > (timeline[0].racializedRepPct ?? 0));
  assert.ok((y2024.blackSalaryGapDollars ?? 0) > 0);
  assert.ok((y2024.headcount ?? 0) > 250000);
});

test('plain-language labels contain zero raw question codes or technical jargon', () => {
  const jargonRe = /\b(Q\d{2}|STA_14A|R113|GC-\d{4}|FDR|SNPS|WFA)\b/;
  for (const m of bundle.federalLongSpan) {
    assert.ok(!jargonRe.test(m.labelEn), `Jargon found in EN label: ${m.labelEn}`);
    assert.ok(!jargonRe.test(m.labelFr), `Jargon found in FR label: ${m.labelFr}`);
  }
  for (const occ of bundle.frontlineOccupations) {
    assert.ok(occ.labelEn.length > 3, `Frontline occupation should use plain title, got ${occ.labelEn}`);
    assert.ok(occ.labelFr.length > 3, `Frontline occupation FR should use plain title, got ${occ.labelFr}`);
  }
});

test('buildHistoricOrgTrendsCsv exports clean RFC-4180 CSV with headers and rows', () => {
  const csv = buildHistoricOrgTrendsCsv(bundle.orgTrends2019to2024, 'discrimination', 'Discrimination', 'en');
  const lines = csv.split('\n');
  assert.ok(lines.length > 50);
  assert.ok(lines[0].startsWith('Organization,Measure,2019 (%)'));
});
