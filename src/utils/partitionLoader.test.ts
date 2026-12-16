import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildCsvFromRows,
  CoverageRegisterPartition,
  filterEligibleSources,
  filterEmployerRegime,
  filterRequirements,
  formatCellValue,
  PartitionManifest,
  SpecializedEmployersPartition,
  summarizePboContraction,
  AusterityFtePartition,
} from './partitionLoader';

const PART_DIR = path.resolve('public/data/partitions');

test('all 10 normalized partitions + manifest exist and reconcile cleanly', () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(PART_DIR, 'manifest.json'), 'utf8')
  ) as PartitionManifest;

  assert.equal(manifest.partitions.length, 10);
  assert.equal(manifest.afterExpansion.totalSubstantiveDatasetsIntegrated, 64);
  assert.equal(manifest.afterExpansion.eligibleRegisterEntriesTracked, 382);
  assert.equal(manifest.afterExpansion.requirementsTracked, 178);
  assert.ok(manifest.afterExpansion.totalNormalizedRecords > 5000);

  const complete = JSON.parse(
    fs.readFileSync(path.join(PART_DIR, 'gc-equity-complete.json'), 'utf8')
  );
  assert.ok(complete.executiveLevels2025?.levels?.length >= 5);
  assert.ok(complete.careerJourney2025?.length >= 5);
  assert.ok(complete.staffingBarrierStages2025?.stages?.length >= 9);
  assert.ok(complete.staffingGrounds2025?.nationalSummary?.length >= 10);
  assert.ok(complete.callToActionComparisons?.comparisons?.length >= 10);

  for (const p of manifest.partitions) {
    assert.ok(fs.existsSync(path.join(PART_DIR, p.file)), `Missing partition ${p.file}`);
    assert.ok(p.bytes > 1000, `Partition ${p.file} unexpectedly small`);
    assert.equal(p.sha256.length, 64);
  }
  for (const rec of manifest.reconciliations) {
    assert.equal(rec.status, 'verified', `Reconciliation failed: ${rec.check}`);
  }
});

test('formatCellValue never converts suppressed/null cells into 0', () => {
  assert.equal(formatCellValue(null, '%', 'en'), 'Suppressed / Not published');
  assert.equal(formatCellValue(undefined, 'count', 'fr'), 'Supprimé / Non publié');
  assert.equal(formatCellValue(0, '%', 'en'), '0.0%');
  assert.equal(formatCellValue(-2.4, 'pp', 'en'), '-2.4 pts');
  assert.equal(formatCellValue(3.5, 'pp', 'en'), '+3.5 pts');
});

test('filterEmployerRegime strictly separates CAF military from DND civilian and separate agencies', () => {
  const spec = JSON.parse(
    fs.readFileSync(path.join(PART_DIR, 'specialized-employers.json'), 'utf8')
  ) as SpecializedEmployersPartition;

  // Held GC-0391 must never be present in numeric rows
  assert.equal(spec.records.filter((r) => r.sourceId === 'GC-0391').length, 0);

  const caf = filterEmployerRegime(spec.records, 'caf_military');
  const dndCiv = filterEmployerRegime(spec.records, 'dnd_civilian');
  const sep = filterEmployerRegime(spec.records, 'separate_agencies');
  const cpa = filterEmployerRegime(spec.records, 'cpa_departmental');

  assert.ok(caf.length > 0, 'Expected CAF military records');
  assert.ok(dndCiv.length > 0, 'Expected DND civilian records');
  assert.ok(sep.length > 0, 'Expected Separate Agency records');
  assert.ok(cpa.length > 0, 'Expected CPA departmental records');

  // Verify zero cross-contamination between CAF military and DND civilian
  for (const r of caf) {
    assert.ok(
      r.employerRegimeEn.toLowerCase().includes('military') ||
        r.organizationEn.toLowerCase().includes('armed forces')
    );
  }
  for (const r of dndCiv) {
    assert.ok(!r.employerRegimeEn.toLowerCase().includes('military'));
  }
});

test('summarizePboContraction detects peak and post-peak contraction without spending columns', () => {
  const austerity = JSON.parse(
    fs.readFileSync(path.join(PART_DIR, 'austerity-fte.json'), 'utf8')
  ) as AusterityFtePartition;

  assert.ok(austerity.pboNationalTimeline.length >= 40);
  const summary = summarizePboContraction(austerity.pboNationalTimeline);
  assert.ok(summary !== null);
  assert.ok(summary.peakHeadcount >= summary.latestHeadcount);
  assert.ok(summary.deltaFromPeak <= 0);
  assert.ok(austerity.infobaseOrgForecasts.length >= 20);
});

test('coverage-register tracks all 382 eligible sources and all 178 MX requirements with honest statuses', () => {
  const cov = JSON.parse(
    fs.readFileSync(path.join(PART_DIR, 'coverage-register.json'), 'utf8')
  ) as CoverageRegisterPartition;

  assert.equal(cov.eligibleSources.length, 382);
  assert.equal(cov.requirements178.length, 178);

  const topPriority = filterRequirements(cov.requirements178, { topPriorityOnly: true });
  assert.equal(topPriority.length, 20, 'Brief flags exactly 20 TOP PRIORITY requirements');

  const heldReqs = filterRequirements(cov.requirements178, { status: 'held' });
  assert.ok(heldReqs.length >= 3);

  const heldSources = filterEligibleSources(cov.eligibleSources, { status: 'held' });
  assert.ok(heldSources.length >= 15);
});

test('buildCsvFromRows safely quotes commas, quotes, and empty cells', () => {
  const csv = buildCsvFromRows(
    ['Org', 'Note', 'Value'],
    [['Dept "A", Canada', 'Line 1', null], ['Dept B', 'Normal', 42.5]]
  );
  assert.equal(
    csv,
    'Org,Note,Value\n"Dept ""A"", Canada",Line 1,\nDept B,Normal,42.5'
  );
});
