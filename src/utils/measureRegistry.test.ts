import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { GcEquitySnapshot } from '../types/equity';
import { buildCorrelationMatrix, buildFilteredCsv, extractDepartmentMetric, getMetricCatalog } from './analytics';
import {
  classifyZeroOrSuppressed,
  computeBranchProportionInterval,
  computePairDiagnostics,
  MEASURE_REGISTRY,
  summarizeOrganizationDistribution,
} from './measureRegistry';
import { formatCorr, formatInt, formatPct, getDeptAcronym } from './i18n';

const snapshot: GcEquitySnapshot = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'src/data/gcEquitySnapshot.json'), 'utf8')
);

test('Measure Registry carries real 64-char SHA-256 hashes and explicitly labels PSES as 2024', () => {
  assert.equal(MEASURE_REGISTRY.pses_q65.dataYear, '2024 (PSES 2024)');
  assert.equal(MEASURE_REGISTRY.snps_sta14a.dataYear, '2025 (PSC SNPS 2025)');
  assert.match(MEASURE_REGISTRY.pses_q65.sourceSha256, /^[a-f0-9]{64}$/);
  assert.match(MEASURE_REGISTRY.snps_sta14a.sourceSha256, /^[a-f0-9]{64}$/);
  assert.match(MEASURE_REGISTRY.rep.sourceSha256, /^[a-f0-9]{64}$/);
});

test('summarizeOrganizationDistribution separates employee-weighted mean from unweighted mean and flags small-org zeros', () => {
  const summary = summarizeOrganizationDistribution(snapshot.departments, (d) =>
    extractDepartmentMetric(d, 'pses_q65', 'all', 2025)
  );
  assert.ok(summary.orgCount >= 60);
  assert.ok(summary.weightedMean !== null && summary.unweightedMean !== null);
  assert.ok(
    summary.weightedMean! > summary.unweightedMean!,
    `Expected weighted mean (${summary.weightedMean}) > unweighted mean (${summary.unweightedMean}) due to micro-agency zeros`
  );
  assert.ok(summary.smallOrgZeroCount >= 4, `Expected >=4 small-org rounded 0% rows, got ${summary.smallOrgZeroCount}`);
  assert.equal(classifyZeroOrSuppressed(null, 5000), 'suppressed');
  assert.equal(classifyZeroOrSuppressed(0, 28), 'small_org_rounded_zero');
  assert.equal(classifyZeroOrSuppressed(0, 500), 'true_zero');
});

test('computeBranchProportionInterval returns wide Wilson CI and caution flag for small n=10 cells', () => {
  const small = computeBranchProportionInterval(50, 10);
  assert.equal(small.reliabilityTier, 'caution_small');
  assert.ok(small.moePP > 20, `Expected wide MOE > 20 pp for n=10, got ${small.moePP}`);
  const stable = computeBranchProportionInterval(20, 120);
  assert.equal(stable.reliabilityTier, 'stable');
  assert.ok(stable.moePP < 10);
});

test('computePairDiagnostics computes Benjamini-Hochberg FDR q, weighted r, and outlier-free r', () => {
  const metrics = getMetricCatalog('all', 2025);
  const matrix = buildCorrelationMatrix(snapshot.departments, metrics, 'all', 2025);
  const cell = matrix['pses_q65__pses_q58'];
  const diag = computePairDiagnostics(cell, matrix, metrics);
  assert.ok(diag.totalTestedPairs >= 50);
  assert.equal(diag.passesFdr05, true);
  assert.ok(diag.weightedR !== null && diag.weightedR > 0.5);
  assert.ok(diag.outlierFreeR !== null);
});

test('fr-CA number formatting and bilingual acronyms produce exact Canadian French output', () => {
  assert.equal(formatInt(266935, 'en'), '266,935');
  assert.equal(formatInt(266935, 'fr').replace(/\s/g, ' '), '266 935');
  assert.equal(formatPct(52.1, 'fr').replace(/\u00A0/g, ' '), '52,1 %');
  assert.equal(formatCorr(0.59, 'fr'), '+0,59');
  assert.equal(getDeptAcronym('ESDC', 'fr'), 'EDSC');
  assert.equal(getDeptAcronym('CBSA', 'fr'), 'ASFC');
  assert.equal(getDeptAcronym('PSC', 'fr'), 'CFP');
  assert.equal(getDeptAcronym('TBS', 'fr'), 'SCT');
});

test('buildFilteredCsv includes source, year, denominator, suppression encoding, and SHA-256 metadata', () => {
  const csv = buildFilteredCsv(snapshot.departments.slice(0, 6), 'all', 2025);
  assert.ok(csv.includes('# Source:'));
  assert.ok(csv.includes('PSES_2024'));
  assert.ok(csv.includes('SNPS_2025'));
  assert.ok(csv.includes('# Suppression_Encoding:'));
  assert.ok(csv.includes('# Verified_SHA256:'));
});
