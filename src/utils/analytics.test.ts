import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildCorrelationMatrix,
  buildFilteredCsv,
  buildIdentityBarrierTable,
  buildSectorRollups,
  computePearson,
  computeZScores,
  extractDepartmentMetric,
  PSES_2024_Q45_ADDITIONS,
  filterDepartments,
  generatePlainLanguageConclusions,
  generateSmartInsights,
  getMetricCatalog,
} from './analytics';
import type { DashboardFilters, GcEquitySnapshot } from '../types/equity';

const snapshot: GcEquitySnapshot = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'src/data/gcEquitySnapshot.json'), 'utf8')
);

test('computePearson computes exact positive, negative, and insufficient correlations', () => {
  const pos = computePearson([1, 2, 3, 4, 5], [2, 4, 6, 8, 10]);
  assert.equal(pos.r, 1);
  assert.equal(pos.rSquared, 1);
  assert.equal(pos.slope, 2);
  assert.equal(pos.intercept, 0);
  assert.equal(pos.pBand, 'p < 0.001');

  const neg = computePearson([1, 2, 3, 4, 5, 6], [12, 10, 8, 6, 4, 2]);
  assert.equal(neg.r, -1);
  assert.equal(neg.slope, -2);

  const small = computePearson([1, 2, 3], [1, 2, 3]);
  assert.equal(small.r, null);
  assert.equal(small.pBand, 'insufficient');
});

test('computeZScores identifies statistical outliers accurately', () => {
  const res = computeZScores([10, 11, 10, 9, 10, 28]);
  assert.ok(res.sd > 0);
  assert.ok(res.zScores[5] > 1.9, `expected outlier z > 1.9, got ${res.zScores[5]}`);
});

test('live snapshot loads all public departments and eligible dataset domains, and builds valid cross-dataset correlation matrix', () => {
  assert.ok(snapshot.departments.length >= 70);
  assert.ok((snapshot.datasetCatalogue?.length ?? 0) >= 18, 'expected >= 18 catalogued datasets');
  assert.ok((snapshot.disabilityTypes?.length ?? 0) >= 12);
  assert.ok((snapshot.reasonsNotFiling?.length ?? 0) >= 10);
  assert.equal('recourseSummary' in snapshot, false);
  assert.equal('hazardOccurrences' in snapshot, false);

  const metrics = getMetricCatalog('all', 2025);
  assert.ok(metrics.length >= 14, 'expected expanded metric catalog with CTA, DTA, Plans, and FOL');
  const matrix = buildCorrelationMatrix(snapshot.departments, metrics, 'all', 2025);

  const discHar = matrix['pses_q65__pses_q58'];
  assert.ok(discHar && discHar.r !== null, 'expected valid r for Q65 vs Q58');
  assert.ok(discHar.r! > 0.5, `expected strong positive r > 0.5 for Q65 vs Q58, got ${discHar.r}`);
  assert.ok(discHar.n >= 50, `expected n >= 50, got ${discHar.n}`);

  const biasDisc = matrix['snps_sta14a__pses_q65'];
  assert.ok(biasDisc && biasDisc.r !== null && biasDisc.n >= 35);

  // The verified Call to Action comparison remains; the unrelated accommodation gap is held.
  const ctaChg = matrix['cta_actions__cta_rep_chg'];
  assert.ok(ctaChg && ctaChg.n >= 40, `expected >= 40 CTA paired orgs, got ${ctaChg?.n}`);
  assert.equal(matrix['dta_sat_gap__pses_q65'], undefined);
});

test('extractDepartmentMetric respects identity group, timeline year, and new dataset families', () => {
  const hc = snapshot.departments.find((d) => d.name === 'Health Canada');
  assert.ok(hc, 'Health Canada must exist in snapshot');
  assert.equal(extractDepartmentMetric(hc, 'pses_q65', 'all', 2025), 9);
  assert.equal(extractDepartmentMetric(hc, 'pses_q65', 'pwd', 2025), 20);
  assert.equal(extractDepartmentMetric(hc, 'pses_q65', 'black', 2025), 14);
  assert.equal(extractDepartmentMetric(hc, 'pses_q65', 'all', 2022), 7);
  assert.ok(extractDepartmentMetric(hc, 'cta_actions', 'all', 2025) !== null);
  assert.ok(extractDepartmentMetric(hc, 'plan_targets', 'all', 2025) !== null);
  assert.equal(extractDepartmentMetric(hc, 'dta_sat_gap', 'rac', 2025), null);
  assert.equal(extractDepartmentMetric(hc, 'dta_sat_gap', 'black', 2025), null);
});

test('identity barrier table, sector rollups, smart insights, plain-language conclusions, and CSV export run cleanly', () => {
  const filters: DashboardFilters = {
    identityGroup: 'pwd',
    sector: 'All',
    sizeBand: 'All',
    year: 2025,
    search: '',
  };
  const filtered = filterDepartments(snapshot.departments, filters);
  const metrics = getMetricCatalog(filters.identityGroup, filters.year);
  const matrix = buildCorrelationMatrix(filtered, metrics, filters.identityGroup, filters.year);
  const insights = generateSmartInsights(snapshot, filtered, filters, matrix, metrics);
  const conclusions = generatePlainLanguageConclusions(snapshot, filtered, filters, matrix);

  assert.ok(insights.length >= 4, `expected at least 4 smart insights, got ${insights.length}`);
  assert.ok(insights.some((i) => i.category === 'correlation'));
  assert.ok(
    !insights.some((i) => i.id === 'corr-rep-wfa_gap' || i.id === 'corr-wfa_gap-rep'),
    'Smart Insights must not emit tautological rep vs wfa_gap correlation'
  );
  assert.ok(insights.some((i) => i.category === 'anomaly'));
  assert.ok(insights.some((i) => i.category === 'branch'));

  assert.equal(conclusions.length, 12, 'expected 12 numbered plain-language conclusions');
  for (let i = 0; i < conclusions.length; i++) {
    assert.equal(conclusions[i].number, i + 1);
    assert.ok(conclusions[i].title.length > 15);
    assert.ok(conclusions[i].whatItShows.length > 30);
    assert.ok(conclusions[i].whyItMatters.length > 20);
    if (conclusions[i].id === 'conc-4-accommodations') continue;
    assert.ok((conclusions[i].rootCause?.length ?? 0) > 20);
    assert.ok((conclusions[i].forecast2030?.length ?? 0) > 20);
    assert.ok((conclusions[i].whatWorks?.length ?? 0) > 20);
  }

  const table = buildIdentityBarrierTable(filtered, 'pses_q65', 2025);
  assert.equal(table.length, filtered.length);
  assert.ok(table.some((r) => r.gaps.pwd !== null && r.gaps.pwd > 5));

  const rollups = buildSectorRollups(filtered, 'pwd', 2025);
  assert.ok(rollups.length >= 6);

  const csv = buildFilteredCsv(filtered.slice(0, 5), 'pwd', 2025);
  const allLines = csv.split('\n');
  const metaLines = allLines.filter((l) => l.startsWith('# '));
  const dataLines = allLines.filter((l) => !l.startsWith('# '));
  assert.ok(metaLines.length >= 5, `expected >= 5 provenance lines, got ${metaLines.length}`);
  assert.ok(csv.includes('# Verified_SHA256:'));
  assert.equal(dataLines.length, 6);
  assert.ok(csv.includes('CTA_Actions_Count'));
});

test('Q45 adds only the two named 2024 organization results and uses a corrected scoped export', () => {
  const records = Object.entries(PSES_2024_Q45_ADDITIONS);
  assert.deepEqual(records.map(([, r]) => [r.sourceId, r.positive, r.responses]), [[16, 54, 4455], [44, 48, 140]]);
  for (const [id, row] of records) {
    const d = snapshot.departments.find((d) => d.id === id);
    assert.ok(d);
    assert.equal(extractDepartmentMetric(d, 'pses_q45', 'all', 2025), row.positive);
    assert.equal(extractDepartmentMetric(d, 'pses_q45', 'all', 2022), null);
    assert.equal(extractDepartmentMetric(d, 'pses_q45', 'black', 2025), null);
    const [header, data] = buildFilteredCsv([d], 'all', 2025)
      .split('\n')
      .filter((line) => !line.startsWith('# '));
    assert.match(header, /Representation_racialized_2025_pct/);
    assert.match(header, /Mean_Available_WFA_Gaps_Indigenous_Disability_Racialized_2025_pp/);
    assert.match(header, /DTA_Satisfaction_Gap_Under_Review/);
    assert.match(data, new RegExp(',,' + row.positive + ','));
  }
});
