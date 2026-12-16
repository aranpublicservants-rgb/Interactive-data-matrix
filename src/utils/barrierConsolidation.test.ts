import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { GcEquitySnapshot } from '../types/equity';
import { GcEquityCompletePartition } from './partitionLoader';
import {
  BARRIER_SIGNALS,
  buildCitedEvidenceBrief,
  buildOrgBarrierProfiles,
  findOrgStaffingGrounds,
  summarizeExecutiveLadder,
} from './barrierConsolidation';

const snapshot = JSON.parse(
  fs.readFileSync(path.resolve('src/data/gcEquitySnapshot.json'), 'utf8')
) as GcEquitySnapshot;

const complete = JSON.parse(
  fs.readFileSync(path.resolve('public/data/partitions/gc-equity-complete.json'), 'utf8')
) as GcEquityCompletePartition;

test('buildOrgBarrierProfiles computes real 6-signal profiles without fabricating suppressed values', () => {
  const { profiles, federalAverages } = buildOrgBarrierProfiles(snapshot.departments, 'all', 2024);

  assert.equal(profiles.length, snapshot.departments.length);
  assert.ok(federalAverages.discrimination !== null && federalAverages.discrimination > 0);
  assert.ok(federalAverages.harassment !== null && federalAverages.harassment > 0);
  assert.ok(federalAverages.hiringBias !== null && federalAverages.hiringBias > 0);

  // Profiles must be sorted by elevatedCount descending
  for (let i = 1; i < profiles.length; i++) {
    assert.ok(profiles[i - 1].elevatedCount >= profiles[i].elevatedCount);
  }

  // Every signal count must respect publishedCount <= BARRIER_SIGNALS.length
  for (const p of profiles) {
    assert.ok(p.publishedCount <= BARRIER_SIGNALS.length);
    assert.ok(p.elevatedCount <= p.publishedCount);
    assert.ok(p.pressureIndex >= 0 && p.pressureIndex <= 100);
  }
});

test('findOrgStaffingGrounds matches published departments and buildCitedEvidenceBrief cites real figures', () => {
  const { profiles } = buildOrgBarrierProfiles(snapshot.departments, 'rac', 2024);
  const hc = profiles.find((p) => p.nameEn.includes('Health Canada'));
  assert.ok(hc, 'Expected Health Canada in snapshot');

  const grounds = findOrgStaffingGrounds(complete, hc.nameEn);
  assert.ok(grounds, 'Expected Health Canada in 2025 staffing grounds dataset');
  assert.ok(grounds.grounds.length >= 3);

  const briefEn = buildCitedEvidenceBrief(hc, 'Racialized employees', grounds, 'en');
  assert.ok(briefEn.includes('Health Canada'));
  assert.ok(briefEn.includes('federal average'));
  assert.ok(briefEn.includes('Most reported grounds of hiring bias'));
  // Never leak raw technical codes
  assert.ok(!/\b(Q65|Q58|Q42|Q88|STA_14A|STA_14B|R113)\b/.test(briefEn));

  const briefFr = buildCitedEvidenceBrief(hc, 'Employés racisés', grounds, 'fr');
  assert.ok(briefFr.includes('moyenne fédérale'));
});

test('summarizeExecutiveLadder computes EX-01 to EX-05 shifts from real 2025 national data', () => {
  const ladder = summarizeExecutiveLadder(complete.executiveLevels2025);
  assert.ok(ladder !== null);
  assert.equal(ladder.levels.length, 5);
  assert.equal(ladder.levels[0].level, 'EX-01');
  assert.equal(ladder.levels[4].level, 'EX-05');
  assert.equal(ladder.levels[0].racializedPct, 18.1);
  assert.equal(ladder.levels[4].racializedPct, 16.2);
  assert.equal(ladder.ex01ToEx05Shift.racialized, -1.9);
  assert.equal(ladder.availability.racialized, 15.6);
});
