import assert from 'node:assert/strict';
import test from 'node:test';
import rawSnapshot from '../data/gcEquitySnapshot.json';
import { GcEquitySnapshot } from '../types/equity';
import {
  auditSalaryBandBoundaries,
  buildCareerLifecycleStages,
  buildCrossDatasetComparison,
  buildDiDataCsv,
  buildDiHeatmap,
  buildEvidenceGapReportCsv,
  buildHistoricalSalaryTrends,
  buildSalaryDistributionSeries,
  buildSubgroupSalaryBands,
  checkDatasetCompatibility,
  classifyDiCell,
} from './disproportionalityIndex';

const snapshot = rawSnapshot as unknown as GcEquitySnapshot;

test('reproduces exact published 2025 CPA Disproportionality Index values for Black employees', () => {
  const dist2025 = buildSalaryDistributionSeries(snapshot, 2025);
  assert.equal(dist2025.length, 5, '2025 CPA distribution should contain 5 quintile bands');
  assert.equal(dist2025[0].values.black.di, 1.46, 'Black Bottom-20th (<$70K) DI should be 1.46');
  assert.equal(dist2025[4].values.black.di, 0.63, 'Black Top-20th (>$115K) DI should be 0.63');
  assert.ok(
    dist2025[0].values.black.estimatedCount !== null && dist2025[0].values.black.estimatedCount > 0,
    '2025 estimated count should be derived from CPA benchmark denominator'
  );
});

test('audits salary-band boundary shifts and verbatim 2024 lowercase label flag', () => {
  const audits = auditSalaryBandBoundaries(snapshot);
  assert.equal(audits.length, 9, 'Should audit all 9 years (2017–2025)');
  const audit2024 = audits.find((a) => a.year === 2024);
  assert.ok(audit2024, '2024 audit entry must exist');
  assert.ok(
    audit2024.labelFlagsEn.some((f) => f.includes('70.0-79.9k')),
    '2024 audit must transparently flag verbatim lowercase "70.0-79.9k" source label'
  );
  const audit2025 = audits.find((a) => a.year === 2025);
  assert.ok(audit2025?.labelFlagsEn.some((f) => f.includes('$115,000')));
});

test('preserves official TBS null suppression in 18-subgroup 2025 salary bands without converting to zero', () => {
  const bands = buildSubgroupSalaryBands(snapshot);
  assert.ok(bands.length >= 15, 'Should include extended disaggregated subgroups');
  const suppressedRows = bands.filter((b) => b.hasSuppression);
  assert.ok(suppressedRows.length >= 1, 'Dataset should contain officially suppressed cells');
  for (const row of suppressedRows) {
    const hasNull =
      row.under50k === null ||
      row.b50to75k === null ||
      row.b75to100k === null ||
      row.over100k === null;
    assert.equal(hasNull, true, `${row.group} suppression must remain null, never 0`);
  }
});

test('classifyDiCell distinguishes lower-tier overrepresentation from upper-tier representation', () => {
  const lowerHigh = classifyDiCell(1.46, 'lower');
  assert.equal(lowerHigh.tone, 'high_concentration_lower');
  assert.equal(lowerHigh.symbol, '▲▲');

  const upperHigh = classifyDiCell(1.22, 'upper');
  assert.equal(upperHigh.tone, 'high_concentration_upper');

  const upperLow = classifyDiCell(0.63, 'upper');
  assert.equal(upperLow.tone, 'low_concentration_upper');
  assert.equal(upperLow.symbol, '▼▼');

  const proportional = classifyDiCell(1.01, 'middle');
  assert.equal(proportional.tone, 'proportional');
  assert.equal(proportional.symbol, '●');
});

test('buildDiHeatmap supports both groups_by_band and years_by_band modes cleanly', () => {
  const gGrid = buildDiHeatmap(snapshot, 'groups_by_band', 2025, 'black');
  assert.equal(gGrid.columns.length, 5);
  assert.equal(gGrid.rows.length, 5);

  const yGrid = buildDiHeatmap(snapshot, 'years_by_band', 2025, 'black');
  assert.equal(yGrid.columns.length, 5);
  assert.equal(yGrid.rows.length, 9);
});

test('buildHistoricalSalaryTrends adjusts 2017 constant-2025 CAD via StatCan CPI while keeping 2025 identical', () => {
  const nominal = buildHistoricalSalaryTrends(snapshot, 'black', false);
  const real2025 = buildHistoricalSalaryTrends(snapshot, 'black', true);
  assert.equal(nominal.length, 9);
  assert.equal(real2025.length, 9);
  assert.ok(
    real2025[0].allMedian > nominal[0].allMedian,
    '2017 constant-2025 CAD median should exceed 2017 nominal CAD'
  );
  assert.equal(
    real2025[8].allMedian,
    nominal[8].allMedian,
    '2025 constant-2025 CAD median should equal 2025 nominal CAD'
  );
});

test('Dataset Compatibility Checker blocks CPA-vs-departmental correlations, limits overlapping groups to descriptive, and runs valid subgroup correlations', () => {
  // 1. Incompatible: CPA salary DI vs Departmental PSES
  const incompat = checkDatasetCompatibility('di_over100k_subgroup', 'dept_pses_discrimination');
  assert.equal(incompat.status, 'incompatible');
  const incompatRes = buildCrossDatasetComparison(
    snapshot,
    'di_over100k_subgroup',
    'dept_pses_discrimination',
    'black'
  );
  assert.equal(incompatRes.pearsonR, null);
  assert.equal(incompatRes.spearmanRho, null);

  // 2. Descriptive only: 2024 PSES overlapping groups vs 2025 Top-20th DI
  const desc = buildCrossDatasetComparison(
    snapshot,
    'pses_group_discrimination_2024',
    'di_top20_time',
    'black'
  );
  assert.equal(desc.compatibility.status, 'descriptive');
  assert.equal(desc.pearsonR, null, 'Must never compute correlation for descriptive-only overlapping groups');
  assert.equal(desc.observations.length, 5);

  // 3. Statistical: 2025 Racialized subgroup EX ratio vs $100K+ DI
  const stat = buildCrossDatasetComparison(
    snapshot,
    'exec_to_workforce_ratio_subgroup',
    'di_over100k_subgroup',
    'vm'
  );
  assert.equal(stat.compatibility.status, 'statistical');
  assert.ok(stat.matchedCount >= 10, 'Should match at least 10 racialized subgroups');
  assert.equal(typeof stat.pearsonR, 'number');
  assert.equal(typeof stat.spearmanRho, 'number');
});

test('9-stage career lifecycle and CSV exports preserve attribution and CPA scope safeguards', () => {
  const stages = buildCareerLifecycleStages(snapshot, 'black');
  assert.equal(stages.length, 9);
  assert.equal(stages[0].id, 'recruitment');
  assert.equal(stages[7].id, 'salary');
  assert.equal(stages[8].id, 'retention');

  const diCsv = buildDiDataCsv(snapshot, 2025, 'en');
  assert.ok(diCsv.includes('Dr. Martin Nicholas'));
  assert.ok(diCsv.includes('Catalina Albury'));
  assert.ok(diCsv.includes('Open Government Licence'));
  assert.ok(diCsv.includes('never attribute to individual departments'));

  const gapCsv = buildEvidenceGapReportCsv('fr');
  assert.ok(gapCsv.includes('Dr. Martin Nicholas'));
  assert.ok(gapCsv.includes('Lacune de données'));
});
