import test from 'node:test';
import assert from 'node:assert/strict';
import rawSnapshot from '../data/gcEquitySnapshot.json';
import { GcEquitySnapshot } from '../types/equity';
import {
  expandedData,
  getDeptClimateExtra,
  getNcrConcentration,
  getSurveyVsFormalReality,
  getTopPromotionBarriers,
  getWellbeingKeyMetrics,
  getWorkLocationAndShiftSplit,
} from './expandedAnalytics';
import { extractDepartmentMetric, getMetricCatalog } from './analytics';

const snapshot = rawSnapshot as unknown as GcEquitySnapshot;

test('expandedData contains verified Priority 1–7 datasets with zero empty tables', () => {
  assert.equal(expandedData.meta.priorityAreasCovered, 7);
  assert.ok(expandedData.workplaceWellbeingTimeline.length >= 12);
  assert.equal(expandedData.byManagementLevel.length, 9);
  assert.ok(expandedData.byAgeGroup.length === 9);
  assert.ok(expandedData.topOccupationsByDiscrimination.length >= 12);
  assert.ok(expandedData.snpsReportedGrounds.length >= 10);
  assert.ok(expandedData.snpsWhyNotApply.length >= 15);
  assert.ok(expandedData.snpsByReligion.length >= 8);
  assert.ok(expandedData.actingAppointments.length >= 4);
  assert.ok(expandedData.appointmentsByType.length >= 10);
  assert.ok(expandedData.workforceTenureHistory.length >= 15);
  assert.ok(expandedData.executivePopulationTrend.length >= 15);
  assert.ok(expandedData.languageRequirementsByRegion.length >= 10);
  assert.equal(expandedData.coverageRegister.eligibleTotal, 382);
});

test('wellbeing timeline captures official 2019–2024 psychological health & mental health trends', () => {
  const metrics = getWellbeingKeyMetrics();
  const q81 = metrics.find((m) => m.code === 'Q81');
  const q77 = metrics.find((m) => m.code === 'Q77');
  assert.ok(q81);
  assert.equal(q81.y2022, 68);
  assert.equal(q81.y2024, 59);
  assert.equal(q81.delta2224, -9);

  assert.ok(q77);
  assert.equal(q77.y2022, 39);
  assert.equal(q77.y2024, 35);
});

test('work location and shift work split separates shift workers (15%) cleanly from work location', () => {
  const { workLocation, shiftWork } = getWorkLocationAndShiftSplit();
  assert.equal(workLocation.length, 3);
  assert.equal(shiftWork.length, 2);
  const shiftYes = shiftWork.find((r) => /^shift/i.test(r.labelEn));
  assert.equal(shiftYes?.discriminationPct, 15);
});

test('promotion barriers and NCR concentration compute finite, accurate figures', () => {
  const barriersEn = getTopPromotionBarriers('en');
  const barriersFr = getTopPromotionBarriers('fr');
  assert.equal(barriersEn.length, 10);
  assert.equal(barriersFr.length, 10);
  assert.ok(barriersEn.every((b) => Number.isFinite(b.pwdPct) && Number.isFinite(b.nonPwdPct)));

  const ncr = getNcrConcentration();
  assert.ok(ncr.total > 300000);
  assert.ok(ncr.ncrPct > 40 && ncr.ncrPct < 45);
});

test('survey vs formal reality accurately reports 2024 employee survey experience and non-filing rates', () => {
  const reality = getSurveyVsFormalReality(snapshot, 'en');
  assert.ok(reality.estDiscEmployees > 25000);
  assert.equal(reality.safeComplainPct, 51);
  assert.equal(reality.noDiffPct, 62);
  assert.equal(reality.fearReprisalPct, 45);
});

test('unverified workplace well-being metrics stay out of the public catalogue', () => {
  const catalog = getMetricCatalog('all', 2025);
  const newIds = ['pses_q81', 'pses_q77', 'pses_q78', 'pses_q53', 'pses_q88', 'exec_gap_q81'];
  for (const id of newIds) {
    assert.ok(!catalog.some((m) => m.id === id), `Held metric ${id} appeared in the public catalogue`);
    for (const org of snapshot.departments) {
      const surveyQuestion = /^pses_(q\d+)$/.exec(id)?.[1]?.toUpperCase();
      const original = surveyQuestion ? org.psesAll?.[surveyQuestion] ?? null : null;
      assert.equal(extractDepartmentMetric(org, id, 'all', 2025), original,
        `Do not add an expanded-data fallback for ${id} in ${org.id}`);
    }
  }
  const esdc = snapshot.departments.find((d) => d.name.includes('Employment and Social Development'));
  assert.ok(esdc);
  const extra = getDeptClimateExtra(esdc.id);
  assert.ok(extra && typeof extra.Q81 === 'number');
});
