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
  filterDepartments,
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

test('live snapshot loads all 75 departments and builds valid cross-dataset correlation matrix', () => {
  assert.ok(snapshot.departments.length >= 70);
  const metrics = getMetricCatalog('all', 2025);
  const matrix = buildCorrelationMatrix(snapshot.departments, metrics, 'all', 2025);

  // Discrimination Q65 vs Harassment Q58 should have strong positive correlation across federal departments
  const discHar = matrix['pses_q65__pses_q58'];
  assert.ok(discHar && discHar.r !== null, 'expected valid r for Q65 vs Q58');
  assert.ok(discHar.r! > 0.5, `expected strong positive r > 0.5 for Q65 vs Q58, got ${discHar.r}`);
  assert.ok(discHar.n >= 50, `expected n >= 50, got ${discHar.n}`);

  // Staffing Bias STA_14A vs Discrimination Q65 should have valid cross-dataset pairing
  const biasDisc = matrix['snps_sta14a__pses_q65'];
  assert.ok(biasDisc && biasDisc.r !== null && biasDisc.n >= 35);
});

test('extractDepartmentMetric respects identity group and timeline year', () => {
  const hc = snapshot.departments.find((d) => d.name === 'Health Canada');
  assert.ok(hc, 'Health Canada must exist in snapshot');
  assert.equal(extractDepartmentMetric(hc, 'pses_q65', 'all', 2025), 9);
  assert.equal(extractDepartmentMetric(hc, 'pses_q65', 'pwd', 2025), 20);
  assert.equal(extractDepartmentMetric(hc, 'pses_q65', 'black', 2025), 14);
  assert.equal(extractDepartmentMetric(hc, 'pses_q65', 'all', 2022), 7);
});

test('identity barrier table, sector rollups, smart insights, and CSV export run cleanly', () => {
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

  assert.ok(insights.length >= 4, `expected at least 4 smart insights, got ${insights.length}`);
  assert.ok(insights.some((i) => i.category === 'correlation'));
  assert.ok(
    !insights.some((i) => i.id === 'corr-rep-wfa_gap' || i.id === 'corr-wfa_gap-rep'),
    'Smart Insights must not emit tautological rep vs wfa_gap correlation'
  );
  assert.ok(insights.some((i) => i.category === 'anomaly'));
  assert.ok(insights.some((i) => i.category === 'branch'));

  const table = buildIdentityBarrierTable(filtered, 'pses_q65', 2025);
  assert.equal(table.length, filtered.length);
  assert.ok(table.some((r) => r.gaps.pwd !== null && r.gaps.pwd > 5));

  const rollups = buildSectorRollups(filtered, 'pwd', 2025);
  assert.ok(rollups.length >= 6);

  const csv = buildFilteredCsv(filtered.slice(0, 5), 'pwd', 2025);
  assert.equal(csv.split('\n').length, 6);
});
