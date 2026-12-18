import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { GcEquitySnapshot } from '../types/equity';
import { getMetricCatalog } from './analytics';
import {
  buildCorrelationMatrixCsv,
  buildCustomCorrelationMatrix,
  buildDepartmentProfileMatrix,
  buildIdentityGroupCorrelationMatrix,
  computeSpearman,
  orderMetrics,
  passesThresholdMask,
  rankWithTies,
} from './d3Correlation';

const snapshot: GcEquitySnapshot = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'src/data/gcEquitySnapshot.json'), 'utf8')
);

test('rankWithTies and computeSpearman handle monotonic nonlinear curves and ties accurately', () => {
  assert.deepEqual(rankWithTies([10, 20, 20, 40]), [1, 2.5, 2.5, 4]);

  // Strictly monotonic exponential relationship: Spearman rho = 1.0 exactly
  const xs = [1, 2, 3, 4, 5, 6];
  const ys = [2, 4, 8, 16, 32, 64];
  const sp = computeSpearman(xs, ys);
  assert.equal(sp.r, 1);
  assert.equal(sp.n, 6);
  assert.equal(sp.pBand, 'p < 0.001');

  // Negative monotonic relationship
  const neg = computeSpearman([1, 2, 3, 4, 5], [100, 50, 20, 5, 1]);
  assert.equal(neg.r, -1);

  // Insufficient sample (< 4)
  const small = computeSpearman([1, 2, 3], [4, 5, 6]);
  assert.equal(small.r, null);
  assert.equal(small.pBand, 'insufficient');
});

test('buildCustomCorrelationMatrix supports dataset family subsets and both Pearson and Spearman', () => {
  const allMetrics = getMetricCatalog('all', 2025);
  const selected = allMetrics.filter((m) => m.family === 'pses' || m.family === 'snps');
  assert.ok(selected.length >= 6);

  const pearsonMat = buildCustomCorrelationMatrix(snapshot.departments, selected, 'all', 2025, 'pearson');
  const spearmanMat = buildCustomCorrelationMatrix(snapshot.departments, selected, 'all', 2025, 'spearman');

  const pCell = pearsonMat['snps_sta14a__pses_q65'];
  const sCell = spearmanMat['snps_sta14a__pses_q65'];
  assert.ok(pCell && pCell.r !== null && pCell.n >= 35);
  assert.ok(sCell && sCell.r !== null && sCell.n === pCell.n);
  // Both methods should agree on positive direction for Hiring Bias x Discrimination
  assert.ok(pCell.r! > 0.3, `expected positive Pearson r, got ${pCell.r}`);
  assert.ok(sCell.r! > 0.3, `expected positive Spearman rho, got ${sCell.r}`);
});

test('orderMetrics preserves all metrics and orders correctly by strength and cluster seriation', () => {
  const metrics = getMetricCatalog('all', 2025);
  const matrix = buildCustomCorrelationMatrix(snapshot.departments, metrics, 'all', 2025, 'pearson');

  const byFamily = orderMetrics(metrics, matrix, 'family');
  const byStrength = orderMetrics(metrics, matrix, 'strength');
  const byCluster = orderMetrics(metrics, matrix, 'cluster');

  assert.equal(byFamily.length, metrics.length);
  assert.equal(byStrength.length, metrics.length);
  assert.equal(byCluster.length, metrics.length);
  assert.deepEqual(
    [...byCluster.map((m) => m.id)].sort(),
    [...metrics.map((m) => m.id)].sort()
  );

  // In strength mode, first metric must have >= mean |r| of last metric
  const avgAbs = (id: string) => {
    const vals = metrics
      .filter((m) => m.id !== id)
      .map((m) => matrix[`${id}__${m.id}`]?.r)
      .filter((v): v is number => v !== null && v !== undefined)
      .map(Math.abs);
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  };
  assert.ok(avgAbs(byStrength[0].id) >= avgAbs(byStrength[byStrength.length - 1].id));
});

test('buildIdentityGroupCorrelationMatrix computes cross-group correlations across federal departments', () => {
  const res = buildIdentityGroupCorrelationMatrix(snapshot.departments, 'pses_q65', 2025, 'pearson');
  assert.equal(res.groups.length, 7);
  assert.ok(res.groupsWithDataCount >= 6, `expected >= 6 identity groups with Q65 data, got ${res.groupsWithDataCount}`);

  const racBlack = res.cells['rac__black'];
  assert.ok(racBlack && racBlack.r !== null && racBlack.n >= 25);
  assert.ok(racBlack.r! > 0.4, `expected strong positive cross-group link rac__black, got ${racBlack.r}`);
  assert.ok(racBlack.meanX !== null && racBlack.meanY !== null && racBlack.meanDiffYMinusX !== null);

  const indPwd = res.cells['ind__pwd'];
  assert.ok(indPwd && indPwd.r !== null && indPwd.n >= 25);
});

test('buildDepartmentProfileMatrix standardizes barrier-oriented Z-scores and sorts cleanly', () => {
  const metrics = getMetricCatalog('all', 2025).filter((m) =>
    ['pses_q65', 'pses_q42', 'snps_sta14a'].includes(m.id)
  );
  const worstFirst = buildDepartmentProfileMatrix(snapshot.departments, metrics, 'all', 2025, 'barrier', 20);
  const bestFirst = buildDepartmentProfileMatrix(snapshot.departments, metrics, 'all', 2025, 'best', 20);

  assert.equal(worstFirst.length, 20);
  assert.ok((worstFirst[0].compositeBarrierZ ?? 0) > (worstFirst[worstFirst.length - 1].compositeBarrierZ ?? 0));
  assert.ok((bestFirst[0].compositeBarrierZ ?? 0) < (bestFirst[bestFirst.length - 1].compositeBarrierZ ?? 0));
});

test('passesThresholdMask and buildCorrelationMatrixCsv behave deterministically', () => {
  assert.equal(passesThresholdMask({ r: 0.42, pBand: 'p < 0.01' }, false, 'moderate'), true);
  assert.equal(passesThresholdMask({ r: 0.21, pBand: 'n.s.' }, false, 'moderate'), false);
  assert.equal(passesThresholdMask({ r: 0.28, pBand: 'p < 0.05' }, false, 'significant'), true);
  assert.equal(passesThresholdMask({ r: 0.28, pBand: 'n.s.' }, false, 'significant'), false);

  const csv = buildCorrelationMatrixCsv(['A', 'B'], ['A', 'B'], (r, c) => (r === c ? 1 : -0.45));
  const lines = csv.split('\n');
  assert.equal(lines.length, 3);
  assert.ok(lines[1].includes('-0.450'));
});
