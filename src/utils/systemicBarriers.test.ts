import test from 'node:test';
import assert from 'node:assert/strict';
import rawSnapshot from '../data/gcEquitySnapshot.json';
import { GcEquitySnapshot } from '../types/equity';
import { buildCorrelationMatrix, getMetricCatalog } from './analytics';
import {
  buildInvestigationSummarySentence,
  buildMultiOrgComparison,
  buildSystemicBarrierHeatmap,
  buildThemeConvergenceDossier,
  recommendChartVisualization,
  resolveGcEquityDeepLink,
  SYSTEMIC_BARRIER_THEMES,
} from './systemicBarriers';

const snapshot = rawSnapshot as unknown as GcEquitySnapshot;

test('SYSTEMIC_BARRIER_THEMES defines all 12 workplace barrier topics with full EN/FR evidence metadata', () => {
  assert.equal(SYSTEMIC_BARRIER_THEMES.length, 12);
  for (const theme of SYSTEMIC_BARRIER_THEMES) {
    assert.ok(theme.titleEn.length > 3);
    assert.ok(theme.titleFr.length > 3);
    assert.ok(theme.primaryMetricIds.length >= 2);
    assert.ok(theme.documentedFindingsEn.length >= 1);
    assert.ok(theme.documentedFindingsFr.length >= 1);
    assert.ok(theme.questionsEn.length >= 1);
    assert.ok(theme.evidenceGapsEn.length >= 1);
  }
});

test('buildThemeConvergenceDossier separates 5 epistemic categories and computes live benchmarks', () => {
  const metrics = getMetricCatalog('black', 2025);
  const matrix = buildCorrelationMatrix(snapshot.departments, metrics, 'black', 2025);
  const dossier = buildThemeConvergenceDossier(
    'career',
    snapshot,
    snapshot.departments,
    { identityGroup: 'black', sector: 'All', sizeBand: 'All', year: 2025, search: '' },
    matrix,
    metrics,
    'en'
  );

  assert.equal(dossier.theme.id, 'career');
  assert.ok(dossier.convergingEvidence.length >= 3);
  assert.ok(dossier.documentedFindings.length >= 1);
  assert.ok(dossier.questionsToInvestigate.length >= 1);
  assert.ok(dossier.evidenceGaps.length >= 1);

  const q45 = dossier.convergingEvidence.find((c) => c.metricId === 'pses_q45');
  assert.ok(q45, 'Expected PSES Q45 in career advancement convergence dossier');
  assert.ok(q45.orgCount > 10);
  assert.ok(q45.benchmarkAll !== null);
});

test('buildSystemicBarrierHeatmap never turns missing or suppressed cells into 0', () => {
  const heatmap = buildSystemicBarrierHeatmap(snapshot.departments, 'black', 2025, 'barriers', 40);
  assert.equal(heatmap.columns.length, 6);
  assert.ok(heatmap.rows.length >= 15);

  for (const row of heatmap.rows) {
    assert.equal(row.cells.length, 6);
    for (const cell of row.cells) {
      if (cell.severity === 'missing') {
        assert.equal(cell.value, null);
        assert.equal(cell.gapVsBenchmark, null);
      } else {
        assert.equal(typeof cell.value, 'number');
      }
    }
  }
});

test('buildMultiOrgComparison supports 3+ organizations alongside a Public Service Benchmark', () => {
  const picks = snapshot.departments.slice(0, 3);
  const rows = buildMultiOrgComparison(picks, snapshot.departments, 'all', 2025);
  assert.equal(rows.length, 10);

  const discRow = rows.find((r) => r.metricId === 'pses_q65');
  assert.ok(discRow);
  assert.equal(discRow.values.length, 3);
  assert.ok(discRow.benchmark !== null && discRow.benchmark > 0);
  for (const v of discRow.values) {
    if (v.value !== null && discRow.benchmark !== null) {
      assert.equal(v.gapVsBenchmark, Number((v.value - discRow.benchmark).toFixed(1)));
    }
  }
});

test('recommendChartVisualization disables incompatible options and picks appropriate defaults', () => {
  const singleYearAll = recommendChartVisualization({
    metricId: 'pses_q65',
    identityGroup: 'all',
    compareAgainst: 'benchmark',
    orgScope: 'top_12',
    timeScope: 'latest',
  });
  assert.equal(singleYearAll.recommendedType, 'bar');
  assert.equal(singleYearAll.supportsMultiYear, false);
  assert.ok(singleYearAll.disabledTypes.dumbbell, 'Dumbbell gap should be disabled for All Employees');
  assert.ok(singleYearAll.disabledTypes.timeline, 'Timeline should be disabled for single-year PSES measure');

  const gapMode = recommendChartVisualization({
    metricId: 'pses_q65',
    identityGroup: 'black',
    compareAgainst: 'all_employees',
    orgScope: 'top_12',
    timeScope: 'latest',
  });
  assert.equal(gapMode.recommendedType, 'dumbbell');
  assert.equal(gapMode.disabledTypes.dumbbell, undefined);

  const multiGroup = recommendChartVisualization({
    metricId: 'pses_q65',
    identityGroup: 'all',
    compareAgainst: 'all_groups',
    orgScope: 'all_orgs',
    timeScope: 'latest',
  });
  assert.equal(multiGroup.recommendedType, 'groups');

  const twoMeasures = recommendChartVisualization({
    metricId: 'pses_q65',
    identityGroup: 'all',
    compareAgainst: 'second_metric',
    orgScope: 'all_orgs',
    timeScope: 'latest',
  });
  assert.equal(twoMeasures.recommendedType, 'scatter');

  const singleOrg = recommendChartVisualization({
    metricId: 'rep',
    identityGroup: 'ind',
    compareAgainst: 'benchmark',
    orgScope: 'single_org',
    timeScope: 'all_comparable',
  });
  assert.equal(singleOrg.recommendedType, 'profile');
  assert.equal(singleOrg.supportsMultiYear, true);
});

test('resolveGcEquityDeepLink maps thematic, group, org, pair, and advanced routes accurately', () => {
  const themeRes = resolveGcEquityDeepLink('?theme=career&group=black');
  assert.equal(themeRes.view, 'investigate');
  assert.equal(themeRes.theme, 'career');
  assert.equal(themeRes.identityGroup, 'black');

  const advRes = resolveGcEquityDeepLink('?view=advanced');
  assert.equal(advRes.view, 'spatial');

  const groupRes = resolveGcEquityDeepLink('?group=indigenous');
  assert.equal(groupRes.view, 'barriers');
  assert.equal(groupRes.identityGroup, 'ind');

  const pairRes = resolveGcEquityDeepLink('?x=pses_q81&y=pses_q65');
  assert.equal(pairRes.view, 'matrix');
  assert.deepEqual(pairRes.pair, { xId: 'pses_q81', yId: 'pses_q65' });
});

test('buildInvestigationSummarySentence renders clear EN and FR descriptions', () => {
  const en = buildInvestigationSummarySentence(
    'Workplace Discrimination',
    'black',
    'all_employees',
    'top_12',
    'latest',
    2025,
    'en'
  );
  assert.ok(en.includes('Workplace Discrimination'));
  assert.ok(en.includes('Black'));

  const fr = buildInvestigationSummarySentence(
    'Discrimination au travail',
    'black',
    'all_employees',
    'top_12',
    'latest',
    2025,
    'fr'
  );
  assert.ok(fr.includes('Discrimination au travail'));
  assert.ok(fr.includes('comparés'));
});

test('heatmap uses fixed published periods and a selected-organization reference', () => {
  const nrcan = snapshot.departments.find(d => d.id === 'natural-resources-canada')!;
  assert.equal(nrcan.psesYoy?.Q65?.a, 6);
  for (const selectedYear of [2022, 2025]) {
    const h = buildSystemicBarrierHeatmap([nrcan], 'all', selectedYear);
    assert.equal(h.columns.find(c => c.id === 'pses_q65')?.sourceYear, 2024);
    assert.equal(h.columns.find(c => c.id === 'snps_sta14a')?.sourceYear, 2025);
    assert.equal(h.rows[0].cells.find(c => c.columnId === 'pses_q65')?.value, 10);
    assert.equal(h.benchmarks.pses_q65, 10);
  }
  const other = {...nrcan,id:'test-organization',employees:1000000,psesAll:{...nrcan.psesAll,Q65:30}};
  const absent = {...nrcan.psesAll}; delete absent.Q65;
  const suppressed = {...nrcan,id:'unavailable-test',psesAll:absent};
  const h = buildSystemicBarrierHeatmap([nrcan,other,suppressed], 'all', 2022, 'employees', 1);
  assert.equal(h.rows.length,1);
  assert.equal(h.benchmarks.pses_q65,20, 'reference ignores row limit, workforce weights, and missing values');
  const blank = buildSystemicBarrierHeatmap([suppressed], 'all', 2025);
  assert.equal(blank.benchmarks.pses_q65,null);
  assert.equal(blank.rows[0].cells.find(c=>c.columnId==='pses_q65')?.value,null);
});
