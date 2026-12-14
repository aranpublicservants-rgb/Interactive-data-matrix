import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { GcEquitySnapshot } from '../types/equity';
import {
  buildHiddenBiasDataset,
  computeCohortCorrelation,
  computeDenominatorShift,
  exportEnrichedHiddenBiasCsv,
  filterHiddenBiasCohort,
  parseCustomHiddenBiasCsv,
  runMultivariableDriverModel,
} from './hiddenBias';

const snapshotPath = path.resolve(process.cwd(), 'src/data/gcEquitySnapshot.json');
const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf8')) as GcEquitySnapshot;

test('buildHiddenBiasDataset computes exact 8 hidden-bias diagnostic indexes on real federal snapshot', () => {
  const rows = buildHiddenBiasDataset(snapshot.departments, 'all', 2025);
  assert.equal(rows.length, snapshot.departments.length);

  const coreRows = filterHiddenBiasCohort(rows, 'ge250', 'ALL');
  assert.ok(coreRows.length >= 45, `Expected ~48 core orgs >=250 staff, got ${coreRows.length}`);

  const csc = rows.find((r) => r.acronym === 'CSC');
  assert.ok(csc, 'CSC should exist in dataset');
  assert.equal(csc.discriminationPct, 21);
  assert.equal(csc.recourseSafetyPct, 37);
  assert.equal(csc.silencingIndex, 0.568);
  assert.equal(csc.unreportedHarmBurdenPct, 13.23);
  assert.equal(csc.estAffectedEmployees, 3919);
  assert.equal(csc.pocketDisparityRatio, 1.14);
  assert.equal(csc.staffingTrustDeficit, -38);
  assert.equal(csc.biasTypology, 'Representation Illusion');
  assert.equal(csc.interventionTier, 'tier1');
  assert.ok(
    csc.sizeAdjustedDiscResidual !== null && csc.sizeAdjustedDiscResidual > 8,
    `CSC size-adjusted residual should be strongly positive, got ${csc.sizeAdjustedDiscResidual}`
  );
  assert.ok(
    csc.sectorAdjustedDiscResidual !== null && csc.sectorAdjustedDiscResidual > 8,
    `CSC sector-adjusted residual should be strongly positive, got ${csc.sectorAdjustedDiscResidual}`
  );

  const ssc = rows.find((r) => r.acronym === 'SSC');
  assert.ok(ssc, 'SSC should exist in dataset');
  assert.equal(ssc.pocketDisparityRatio, 6);
  assert.equal(ssc.interventionTier, 'tier2');

  const esdc = rows.find((r) => r.acronym === 'ESDC');
  assert.ok(esdc, 'ESDC should exist in dataset');
  assert.equal(esdc.biasTypology, 'Aligned Baseline');
  assert.equal(esdc.interventionTier, 'tier4');
});

test('computeCohortCorrelation supports Pearson, Workforce-Weighted, and Spearman Rank engines', () => {
  const rows = buildHiddenBiasDataset(snapshot.departments, 'all', 2025);
  const core = filterHiddenBiasCohort(rows, 'ge250', 'ALL');

  const pearson = computeCohortCorrelation(core, 'recourseSafetyPct', 'discriminationPct', 'pearson');
  const weighted = computeCohortCorrelation(core, 'recourseSafetyPct', 'discriminationPct', 'weighted');
  const spearman = computeCohortCorrelation(core, 'recourseSafetyPct', 'discriminationPct', 'spearman');

  assert.ok(pearson.r !== null && pearson.r < -0.65, `Expected strong negative Pearson r, got ${pearson.r}`);
  assert.ok(weighted.r !== null && weighted.r < -0.65, `Expected strong negative Weighted r, got ${weighted.r}`);
  assert.ok(spearman.r !== null && spearman.r < -0.6, `Expected strong negative Spearman rho, got ${spearman.r}`);
  assert.equal(pearson.n, weighted.n);
  assert.equal(pearson.n, spearman.n);
});

test('computeDenominatorShift compares All orgs vs Core >=250 cohort accurately', () => {
  const rows = buildHiddenBiasDataset(snapshot.departments, 'all', 2025);
  const shift = computeDenominatorShift(rows, 'recourseSafetyPct', 'discriminationPct');

  assert.ok(shift.allOrgs.n > shift.coreCohort.n);
  assert.ok(shift.allOrgs.r !== null && shift.coreCohort.r !== null);
  assert.ok(shift.shiftDelta !== null);
  assert.equal(
    shift.shiftDelta,
    Number((shift.coreCohort.r - shift.allOrgs.r).toFixed(3))
  );
});

test('runMultivariableDriverModel isolates strong negative partial effect of safe complaints on discrimination', () => {
  const rows = buildHiddenBiasDataset(snapshot.departments, 'all', 2025);
  const core = filterHiddenBiasCohort(rows, 'ge250', 'ALL');
  const result = runMultivariableDriverModel(core, 'discriminationPct', [
    'logEmployees',
    'representationPct',
    'recourseSafetyPct',
    'hiringBiasPct',
    'biasReductionTrustPct',
  ]);

  assert.equal(result.sufficient, true);
  assert.ok(result.n >= 25);
  assert.ok(
    result.rSquared !== null && result.rSquared > 0.5,
    `Expected R² > 0.50 explaining discrimination, got ${result.rSquared}`
  );
  const recourseCoeff = result.coefficients.find((c) => c.key === 'recourseSafetyPct');
  assert.ok(
    recourseCoeff && recourseCoeff.beta < -0.35,
    `Expected strong negative partial effect for safe complaints, got ${recourseCoeff?.beta}`
  );
});

test('exportEnrichedHiddenBiasCsv and parseCustomHiddenBiasCsv round-trip safely including quoted commas', () => {
  const rows = buildHiddenBiasDataset(snapshot.departments, 'all', 2025);
  const csv = exportEnrichedHiddenBiasCsv(rows);
  const parsed = parseCustomHiddenBiasCsv(csv);

  assert.equal(parsed.length, rows.length);
  const parsedIrcc = parsed.find((r) => r.acronym === 'IRCC');
  const origIrcc = rows.find((r) => r.acronym === 'IRCC');
  assert.ok(parsedIrcc && origIrcc);
  assert.equal(parsedIrcc.name, origIrcc.name); // contains commas ("Immigration, Refugees and Citizenship Canada")
  assert.equal(parsedIrcc.employees, origIrcc.employees);
  assert.equal(parsedIrcc.silencingIndex, origIrcc.silencingIndex);
  assert.equal(parsedIrcc.biasTypology, origIrcc.biasTypology);
});
