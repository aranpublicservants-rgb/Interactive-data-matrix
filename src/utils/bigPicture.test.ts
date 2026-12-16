import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { GcEquitySnapshot } from '../types/equity';
import { getMetricCatalog } from './analytics';
import {
  buildCareerJourney,
  buildDepartmentReportCard,
  buildGroupScorecard,
  buildHiringFunnel,
  buildSilenceAndHarm,
} from './bigPicture';

const snapshotPath = path.resolve(process.cwd(), 'src/data/gcEquitySnapshot.json');
const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf-8')) as GcEquitySnapshot;

test('buildCareerJourney accurately reflects published TBS, PSC, Pay, PSES, and DTA figures for all 5 groups', () => {
  const rac = buildCareerJourney(snapshot, 'rac', 'en');
  assert.equal(rac.stages.length, 7);
  assert.equal(rac.stages.find((s) => s.id === 'wfa')?.value, 22.7);
  assert.equal(rac.stages.find((s) => s.id === 'staff')?.value, 23.9);
  assert.equal(rac.stages.find((s) => s.id === 'exec')?.value, 17.3);
  assert.equal(rac.medianSalary2025, 87650);
  assert.equal(rac.salaryGapCad, 87650 - 91500);
  assert.equal(rac.accomSatisfiedPct, 51);
  assert.equal(rac.accomPeerSatisfiedPct, 65);
  assert.ok(rac.plainSummary.includes('17.3%'));

  const black = buildCareerJourney(snapshot, 'black', 'en');
  assert.equal(black.stages.find((s) => s.id === 'wfa')?.value, null);
  assert.equal(black.stages.find((s) => s.id === 'staff')?.value, 5.1);
  assert.equal(black.stages.find((s) => s.id === 'exec')?.value, 3.2);
  assert.equal(black.medianSalary2025, 79400);
  assert.equal(black.salaryGapCad, -12100);
  assert.equal(black.discriminationPct, 15);
  assert.equal(black.accomSatisfiedPct, 46);

  const pwd = buildCareerJourney(snapshot, 'pwd', 'fr');
  assert.equal(pwd.discriminationPct, 21);
  assert.equal(pwd.peerDiscriminationPct, 7);
  assert.ok(pwd.plainSummary.includes('21'));
});

test('buildGroupScorecard unifies all 7 identity groups with accurate PSES benchmarks and SNPS org counts', () => {
  const rows = buildGroupScorecard(snapshot, snapshot.departments, 'en');
  assert.equal(rows.length, 7);
  const allRow = rows.find((r) => r.group === 'all')!;
  assert.equal(allRow.discriminationPct, 9);
  assert.equal(allRow.harassmentPct, 12);
  assert.equal(allRow.safeComplainPct, 51);
  assert.ok(allRow.hiringBiasOrgCount >= 40);

  const pwdRow = rows.find((r) => r.group === 'pwd')!;
  assert.equal(pwdRow.discriminationPct, 21);
  assert.equal(pwdRow.safeComplainPct, 41);

  const lgbtRow = rows.find((r) => r.group === 'lgbt')!;
  assert.equal(lgbtRow.discriminationPct, 14);
  assert.equal(lgbtRow.harassmentPct, 17);
});

test('buildHiringFunnel computes exact 9-stage gaps from published SNPS 2025 stage data', () => {
  const pwdFunnel = buildHiringFunnel(snapshot, 'pwd', 'en');
  assert.equal(pwdFunnel.stages.length, 9);
  const exam = pwdFunnel.stages.find((s) => s.stageKey === 'writtenExam')!;
  assert.equal(exam.groupPct, 19);
  assert.equal(exam.peerPct, 12);
  assert.equal(exam.gapPP, 7);
  assert.ok(pwdFunnel.plainSummary.length > 20);

  const indFr = buildHiringFunnel(snapshot, 'ind', 'fr');
  assert.equal(indFr.stages.length, 9);
  assert.ok(indFr.plainSummary.includes('pts'));
});

test('buildSilenceAndHarm matches exact 2024 PSES non-filing reasons and group complaint safety benchmarks', () => {
  const res = buildSilenceAndHarm(snapshot, 'trans', 'en');
  assert.equal(res.topReasons.length, 6);
  assert.equal(res.topReasons[0].code, 'Q69n');
  assert.equal(res.topReasons[0].pct, 75);
  assert.equal(res.overallSafeComplainPct, 51);
  const { Q42: _q42, ...withoutQ42 } = snapshot.publicServiceBenchmark.psesAll ?? {};
  const missing = buildSilenceAndHarm({
    ...snapshot,
    publicServiceBenchmark: { ...snapshot.publicServiceBenchmark, psesAll: withoutQ42 },
  }, 'trans', 'en');
  assert.equal(missing.overallSafeComplainPct, null);
  assert.equal(res.complaintSafetyByGroup.length, 6);
  assert.equal(res.complaintSafetyByGroup[0].id, 'pwd');
  assert.equal(res.complaintSafetyByGroup[0].safeComplainPct, 41);
  assert.ok(res.plainSummary.includes('75%'));
});

test('buildDepartmentReportCard evaluates department vs federal average with proper barrier directionality', () => {
  const metrics = getMetricCatalog('all', 2025);
  const csc = snapshot.departments.find((d) => d.name.includes('Correctional Service'))!;
  const tbs = snapshot.departments.find((d) => d.name.includes('Treasury Board'))!;
  const card = buildDepartmentReportCard(
    snapshot.departments,
    metrics,
    csc.id,
    tbs.id,
    'all',
    2025,
    'en'
  );
  assert.ok(card);
  assert.equal(card.rows.length, 7);
  assert.ok(!card.rows.some((row) => row.metricId === 'dta_sat_gap'));
  const discRow = card.rows.find((r) => r.metricId === 'pses_q65')!;
  assert.equal(discRow.deptValue, 21);
  assert.equal(discRow.status, 'worse');
  assert.ok(card.compareDeptName && card.compareDeptName.includes('Treasury Board'));
  assert.ok(card.worseCount >= 3);
});
