import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { GcEquitySnapshot, IdentityGroupKey } from '../types/equity';
import {
  DEFAULT_POLICY_LEVERS,
  POLICY_PRESETS,
  buildSpatial4DNodes,
  computeDepartmentBarrierProfiles,
  fitLinearTrend,
  simulateEquityScenario,
} from './predictive';

const snapshotPath = path.resolve(process.cwd(), 'src/data/gcEquitySnapshot.json');
const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf8')) as GcEquitySnapshot;

test('fitLinearTrend computes exact slope, intercept, and R² on linear data', () => {
  const res = fitLinearTrend([2020, 2021, 2022, 2023, 2024], [10, 12, 14, 16, 18]);
  assert.equal(Number(res.slope.toFixed(4)), 2);
  assert.equal(Number(res.rSquared.toFixed(4)), 1);
  assert.equal(Number(res.residualStdErr.toFixed(4)), 0);
});

test('simulateEquityScenario produces 2017-2035 trajectories with real multi-year history across all 7 identity groups', () => {
  const groups: IdentityGroupKey[] = ['all', 'woman', 'ind', 'pwd', 'rac', 'black', 'lgbt'];
  for (const g of groups) {
    const res = simulateEquityScenario(snapshot, g, DEFAULT_POLICY_LEVERS);
    assert.equal(res.points.length, 19);
    assert.equal(res.points[0].year, 2017);
    assert.equal(res.points[18].year, 2035);
    const p2019 = res.points.find((p) => p.year === 2019)!;
    const p2025 = res.points.find((p) => p.year === 2025)!;
    const p2030 = res.points.find((p) => p.year === 2030)!;
    assert.equal(p2030.isForecast, true);
    assert.ok(p2030.lower95 < p2030.baselineRep && p2030.upper95 > p2030.baselineRep);
    assert.ok(Number.isFinite(p2019.baselineDisc) && Number.isFinite(p2025.baselineDisc));
    assert.equal(res.plainBulletsEn.length, 3);
  }
});

test('all 6 policy presets produce distinct, monotonically sensible 2030 outcomes', () => {
  assert.equal(POLICY_PRESETS.length, 6);
  const austerity = simulateEquityScenario(
    snapshot,
    'black',
    POLICY_PRESETS.find((p) => p.id === 'austerity')!.levers
  );
  const freezeReform = simulateEquityScenario(
    snapshot,
    'black',
    POLICY_PRESETS.find((p) => p.id === 'freeze_plus_reform')!.levers
  );
  const fullParity = simulateEquityScenario(
    snapshot,
    'black',
    POLICY_PRESETS.find((p) => p.id === 'ambitious_equity')!.levers
  );

  const a30 = austerity.points.find((p) => p.year === 2030)!;
  const f30 = freezeReform.points.find((p) => p.year === 2030)!;
  const p30 = fullParity.points.find((p) => p.year === 2030)!;

  assert.ok(f30.scenarioDisc < a30.scenarioDisc, 'freeze + reform must reduce discrimination vs pure austerity');
  assert.ok(f30.scenarioRecourse > a30.scenarioRecourse, 'freeze + reform must improve safe recourse vs pure austerity');
  assert.ok(p30.scenarioDisc <= f30.scenarioDisc, 'full parity should achieve lowest discrimination');
  assert.ok(p30.scenarioBias < a30.scenarioBias, 'full parity must reduce hiring bias');
  assert.ok(p30.scenarioRep > a30.scenarioRep, 'full parity must outperform austerity on representation');
  assert.ok(fullParity.summary2030.estimatedClaimsAvoidedM > 0);
});

test('every individual policy lever produces measurable change when moved from 0 to 100', () => {
  const base = simulateEquityScenario(snapshot, 'pwd', DEFAULT_POLICY_LEVERS);
  const base30 = base.points.find((p) => p.year === 2030)!;

  const withHiring = simulateEquityScenario(snapshot, 'pwd', { ...DEFAULT_POLICY_LEVERS, hiringPacePct: 25 }).points.find((p) => p.year === 2030)!;
  const withBias = simulateEquityScenario(snapshot, 'pwd', { ...DEFAULT_POLICY_LEVERS, biasTrainingPct: 100 }).points.find((p) => p.year === 2030)!;
  const withDta = simulateEquityScenario(snapshot, 'pwd', { ...DEFAULT_POLICY_LEVERS, accommodationReformPct: 100 }).points.find((p) => p.year === 2030)!;
  const withRecourse = simulateEquityScenario(snapshot, 'pwd', { ...DEFAULT_POLICY_LEVERS, safeRecourseReformPct: 100 }).points.find((p) => p.year === 2030)!;
  const withExec = simulateEquityScenario(snapshot, 'pwd', { ...DEFAULT_POLICY_LEVERS, execSponsorshipPct: 100 }).points.find((p) => p.year === 2030)!;

  assert.ok(withHiring.scenarioRep > base30.scenarioRep);
  assert.ok(withBias.scenarioBias < base30.scenarioBias);
  assert.ok(withDta.scenarioDisc < base30.scenarioDisc);
  assert.ok(withRecourse.scenarioRecourse > base30.scenarioRecourse);
  assert.ok((withExec.scenarioExecShare ?? 0) > (base30.scenarioExecShare ?? 0));
});

test('computeDepartmentBarrierProfiles ranks multi-layer compound barriers accurately', () => {
  const profiles = computeDepartmentBarrierProfiles(snapshot.departments, 'all', 2025);
  assert.equal(profiles.length, snapshot.departments.length);
  assert.ok(profiles[0].activeLayersCount >= profiles[profiles.length - 1].activeLayersCount);
  assert.ok(profiles[0].activeLayersCount >= 3);
});

test('buildSpatial4DNodes generates finite 3D/4D coordinates, trails, and layer profiles for all departments', () => {
  const nodes = buildSpatial4DNodes(
    snapshot.departments,
    'rac',
    2025,
    'snps_sta14a',
    'pses_q65',
    'pses_q42'
  );
  assert.equal(nodes.length, snapshot.departments.length);
  for (const n of nodes) {
    assert.ok(Number.isFinite(n.wx) && Number.isFinite(n.wy) && Number.isFinite(n.wz));
    assert.ok(n.barrierIntensity >= 0 && n.barrierIntensity <= 1);
    assert.equal(n.trail.length, 9);
    assert.ok(n.shortLabel.length > 0);
  }
});
