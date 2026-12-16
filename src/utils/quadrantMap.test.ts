import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { GcEquitySnapshot } from '../types/equity';
import {
  buildBranchQuadrantData,
  buildOrganizationQuadrantData,
  formatBranchGroupName,
  getDepartmentsWithBranches,
  ORG_QUADRANT_LENSES,
} from './quadrantMap';

const snapshotPath = path.resolve(process.cwd(), 'src/data/gcEquitySnapshot.json');
const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf-8')) as GcEquitySnapshot;

test('buildOrganizationQuadrantData plots published organization pairs and leaves unavailable lenses empty', () => {
  for (const lens of ORG_QUADRANT_LENSES) {
    const data = buildOrganizationQuadrantData(snapshot.departments, lens.id, 'all', 2025, 'en');
    if (lens.id === 'hiring') {
      // The approved snapshot has no paired organization values for this lens
      // with all employees selected. Do not substitute a group or invent data.
      assert.deepEqual(data.points, []);
      assert.equal(data.xAvg, null);
      assert.equal(data.yAvg, null);
      assert.deepEqual(Object.values(data.counts), [0, 0, 0, 0]);
      continue;
    }
    assert.ok(data.points.length >= 45, `Expected >= 45 published orgs for ${lens.id}, got ${data.points.length}`);
    assert.ok(data.xAvg !== null && data.yAvg !== null);
    assert.ok(data.xMax > data.xMin && data.yMax > data.yMin);

    const sumCounts =
      data.counts.topLeft +
      data.counts.topRight +
      data.counts.bottomLeft +
      data.counts.bottomRight;
    assert.equal(sumCounts, data.points.length);

    // Must auto-label at least 3 standout organizations so novices aren't hovering blindly
    const labeled = data.points.filter((p) => p.autoLabeled);
    assert.ok(labeled.length >= 3 && labeled.length <= 6);

    // Every plotted coordinate must be finite
    for (const pt of data.points) {
      assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y));
    }
  }
});

test('buildOrganizationQuadrantData places Correctional Service Canada in bottomRight for safety lens', () => {
  const data = buildOrganizationQuadrantData(snapshot.departments, 'safety', 'all', 2025, 'en');
  const csc = data.points.find((p) => p.nameEn.includes('Correctional Service'));
  assert.ok(csc, 'Expected Correctional Service Canada in safety quadrant data');
  assert.equal(csc.quadrant, 'bottomRight');
  assert.ok(csc.x > (data.xAvg ?? 0));
  assert.ok(csc.y < (data.yAvg ?? 100));
});

test('buildBranchQuadrantData builds unique branch quadrant points for departments with branch splits', () => {
  const deptsWithBranches = getDepartmentsWithBranches(snapshot.departments);
  assert.ok(deptsWithBranches.length >= 50, `Expected >= 50 departments with branches, got ${deptsWithBranches.length}`);

  const gac = deptsWithBranches.find((d) => d.name.includes('Global Affairs'));
  assert.ok(gac, 'Expected Global Affairs Canada in branch list');

  const data = buildBranchQuadrantData(gac, 'widest', 'en');
  assert.ok(data);
  assert.ok(data.points.length >= 10, `Expected >= 10 unique branches in GAC, got ${data.points.length}`);
  assert.ok(data.availableGroups.length >= 4);

  const sumCounts =
    data.counts.topLeft +
    data.counts.topRight +
    data.counts.bottomLeft +
    data.counts.bottomRight;
  assert.equal(sumCounts, data.points.length);

  // Filter to a specific group (e.g. Black)
  const blackOnly = buildBranchQuadrantData(gac, 'Black', 'en');
  assert.ok(blackOnly);
  assert.ok(blackOnly.points.every((p) => p.focusGroup === 'Black'));
});

test('formatBranchGroupName cleans raw group typos like 2SLBGTQIA+ in EN and FR', () => {
  assert.equal(formatBranchGroupName('2SLBGTQIA+', 'en'), '2SLGBTQIA+ employees');
  assert.equal(formatBranchGroupName('2SLBGTQIA+', 'fr'), 'Employés 2ELGBTQIA+');
  assert.equal(formatBranchGroupName('Persons with disability', 'en'), 'Employees with disabilities');
});
