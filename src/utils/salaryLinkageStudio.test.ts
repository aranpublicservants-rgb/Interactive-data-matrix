import assert from 'node:assert/strict';
import test from 'node:test';
import snapshotData from '../data/gcEquitySnapshot.json';
import { GcEquitySnapshot } from '../types/equity';
import {
  allocateToHundred,
  buildCommunityMultiDatasetLinks,
  buildCpaEightDatasetProfiles,
  buildHundredPersonRoom,
  buildMultiYearHiringToPaySeries,
  formatPlainMultiplier,
} from './salaryLinkageStudio';

const snapshot = snapshotData as unknown as GcEquitySnapshot;

test('allocateToHundred always returns exact integer sum of 100', () => {
  const sampleA = allocateToHundred([29.28, 21.82, 20.41, 13.52, 14.98]);
  assert.equal(sampleA.reduce((a, b) => a + b, 0), 100);
  assert.equal(sampleA[0], 29);
  assert.equal(sampleA[4], 15);

  const sampleB = allocateToHundred([33.33, 33.33, 33.33]);
  assert.equal(sampleB.reduce((a, b) => a + b, 0), 100);
});

test('buildHundredPersonRoom translates 2025 Black salary DI into plain 100-employee room', () => {
  const room = buildHundredPersonRoom(snapshot, 2025, 'black');
  assert.equal(room.groupTiles.length, 100);
  assert.equal(room.fairTiles.length, 100);
  assert.equal(room.tiers.length, 5);
  assert.equal(room.lowestBand.groupCount, 29);
  assert.equal(room.highestBand.groupCount, 15);
  assert.equal(room.groupMedian, 79400);
  assert.equal(room.allMedian, 89850);
  assert.equal(room.medianDiff, -10450);
  assert.match(room.lowestBand.multiplierEn, /1\.5× as likely/);
  assert.match(room.highestBand.multiplierEn, /37% fewer/);
});

test('formatPlainMultiplier avoids raw statistical jargon', () => {
  assert.equal(formatPlainMultiplier(1.02, 'en'), 'Right at fair share');
  assert.equal(formatPlainMultiplier(1.46, 'en'), '1.5× as likely');
  assert.equal(formatPlainMultiplier(0.63, 'en'), '37% fewer than expected');
  assert.equal(formatPlainMultiplier(0.63, 'fr'), '37 % de moins que prévu');
});

test('buildCpaEightDatasetProfiles connects all 8 CPA-wide axes and 5 equity groups without nulls', () => {
  const model = buildCpaEightDatasetProfiles(snapshot);
  assert.equal(model.axes.length, 8);
  assert.equal(model.profiles.length, 5);
  assert.equal(model.supportingContextCards.length, 4);

  const black = model.profiles.find((p) => p.key === 'black');
  assert.ok(black);
  assert.equal(black.values.low_pay.raw, 29.3);
  assert.equal(black.values.discrimination.raw, 15);
  assert.equal(black.values.racism_unsafe.raw, 49);
  assert.ok(black.averageBarrierScore > 60);

  const pwd = model.profiles.find((p) => p.key === 'pwd');
  assert.ok(pwd);
  assert.equal(pwd.values.discrimination.raw, 21);
  assert.equal(pwd.values.harassment.raw, 22);
});

test('buildCommunityMultiDatasetLinks links 11 racialized communities across 4 independent federal datasets', () => {
  const studio = buildCommunityMultiDatasetLinks(snapshot);
  assert.equal(studio.communities.length, 11);
  assert.equal(studio.allCpaOver100kPct, 41.5);

  const filipino = studio.communities.find((c) => c.labelEn === 'Filipino');
  assert.ok(filipino);
  assert.equal(filipino.over100kPct, 21.4);
  assert.equal(filipino.execRatio, 0.33);
  assert.equal(filipino.promoGapEarly, -7.5);

  const black = studio.communities.find((c) => c.labelEn === 'Black');
  assert.ok(black);
  assert.equal(black.over100kPct, 28.5);
  assert.equal(black.execRatio, 0.63);
  assert.equal(black.psesDiscrimination, 15);
  assert.equal(black.psesRacismSafe, 51);

  assert.equal(studio.lenses.exec.points.length, 11);
  assert.equal(studio.lenses.promotions.points.length, 11);
  assert.ok(studio.lenses.discrimination.points.length >= 10);
  // Ensure plain-English tags never expose Spearman or Pearson jargon
  for (const lens of Object.values(studio.lenses)) {
    assert.doesNotMatch(lens.strengthTagEn, /pearson|spearman|p-value/i);
    assert.doesNotMatch(lens.plainBlurbEn, /pearson|spearman|p-value/i);
  }
});

test('buildMultiYearHiringToPaySeries aligns 2017–2025 workforce, PSC hiring, top-pay DI, and median gap', () => {
  const vm = buildMultiYearHiringToPaySeries(snapshot, 'vm');
  assert.equal(vm.points.length, 9);
  assert.equal(vm.points[0].year, 2017);
  assert.equal(vm.points[8].year, 2025);
  assert.equal(vm.points[0].workforceSharePct, 15.1);
  assert.equal(vm.points[8].workforceSharePct, 23.9);
  assert.equal(vm.hasPscSeries, true);
  assert.equal(vm.hasWorkforceSeries, true);

  const black = buildMultiYearHiringToPaySeries(snapshot, 'black');
  assert.equal(black.points.length, 9);
  assert.equal(black.points[8].medianDollarGap, -10450);
  assert.equal(black.hasPscSeries, false);
});
