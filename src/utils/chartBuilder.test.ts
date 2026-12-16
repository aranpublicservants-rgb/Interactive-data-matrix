import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { GcEquitySnapshot } from '../types/equity';
import { getMetricCatalog } from './analytics';
import {
  buildCustomChartPayload,
  DEFAULT_CHART_CONFIG,
  describeCorrelationPlain,
  serializeChartCsv,
  STARTER_TEMPLATES,
} from './chartBuilder';

const snapshot: GcEquitySnapshot = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'src/data/gcEquitySnapshot.json'), 'utf8')
);

test('all 7 starter templates produce valid, non-empty chart payloads and plain-language takeaways', () => {
  assert.equal(STARTER_TEMPLATES.length, 7);
  assert.ok(STARTER_TEMPLATES.every((tpl) => tpl.patch.chartType !== 'timeline'));
  for (const tpl of STARTER_TEMPLATES) {
    const cfg = { ...DEFAULT_CHART_CONFIG, ...tpl.patch };
    const metrics = getMetricCatalog(cfg.identityGroup, cfg.year);
    const payload = buildCustomChartPayload(snapshot, snapshot.departments, metrics, cfg, 'en');

    assert.ok(payload.title.length > 10, `Template ${tpl.id} must have a clear title`);
    assert.ok(payload.takeaways.length >= 2, `Template ${tpl.id} must produce plain-language takeaways`);
    assert.ok(payload.csvRows.length >= 4, `Template ${tpl.id} must produce CSV rows`);

    if (cfg.chartType === 'bar') assert.ok(payload.barRows.length >= 8);
    if (cfg.chartType === 'dumbbell') assert.ok(payload.dumbbellRows.length >= 8);
    if (cfg.chartType === 'scatter') assert.ok(payload.scatterRows.length >= 30);
    if (cfg.chartType === 'sector') assert.ok(payload.sectorRows.length >= 6);
    if (cfg.chartType === 'timeline') assert.ok(payload.timelineSeries.length >= 3);
    if (cfg.chartType === 'groups') assert.equal(payload.groupRows.length, 7);
  }
});

test('All 7 Groups and Department Report Card chart styles build accurate multi-dataset payloads', () => {
  const metrics = getMetricCatalog('all', 2025);
  const groupsPayload = buildCustomChartPayload(
    snapshot,
    snapshot.departments,
    metrics,
    { ...DEFAULT_CHART_CONFIG, chartType: 'groups', metricId: 'pses_q65' },
    'en'
  );
  assert.equal(groupsPayload.groupRows.length, 7);
  assert.ok(groupsPayload.groupRows.every((row) => row.orgCount > 0));
  assert.match(groupsPayload.subtitle, /unweighted mean of reporting organizations/i);
  assert.equal(groupsPayload.csvHeaders[1], 'Unweighted_Reporting_Organization_Mean');

  const csc = snapshot.departments.find((d) => d.name.includes('Correctional Service'))!;
  const profilePayload = buildCustomChartPayload(
    snapshot,
    snapshot.departments,
    metrics,
    { ...DEFAULT_CHART_CONFIG, chartType: 'profile', profileDeptId: csc.id },
    'en'
  );
  assert.ok(profilePayload.profileRows.length >= 6);
  assert.ok(profilePayload.profileDeptName.includes('Correctional Service'));
  assert.ok(profilePayload.takeaways.length >= 2);
});

test('custom department selection and custom title override work deterministically', () => {
  const hc = snapshot.departments.find((d) => d.name === 'Health Canada')!;
  const csc = snapshot.departments.find((d) => d.name === 'Correctional Service Canada')!;
  const cbsa = snapshot.departments.find((d) => d.name === 'Canada Border Services Agency')!;

  const cfg = {
    ...DEFAULT_CHART_CONFIG,
    chartType: 'bar' as const,
    selectionMode: 'custom' as const,
    selectedDeptIds: [hc.id, csc.id, cbsa.id],
    customTitle: 'My Briefing Deck Chart',
    customSubtitle: 'Three priority departments',
  };
  const metrics = getMetricCatalog(cfg.identityGroup, cfg.year);
  const payload = buildCustomChartPayload(snapshot, snapshot.departments, metrics, cfg, 'en');

  assert.equal(payload.title, 'My Briefing Deck Chart');
  assert.equal(payload.subtitle, 'Three priority departments');
  assert.equal(payload.barRows.length, 3);
  assert.ok(payload.barRows[0].value >= payload.barRows[2].value);
});

test('French language output, CSV serialization, and plain-word correlation labels work cleanly', () => {
  const metrics = getMetricCatalog('pwd', 2025);
  const payloadFr = buildCustomChartPayload(
    snapshot,
    snapshot.departments,
    metrics,
    { ...DEFAULT_CHART_CONFIG, chartType: 'dumbbell', identityGroup: 'pwd' },
    'fr'
  );
  assert.ok(payloadFr.title.includes('Écart d’équité'));
  assert.ok(payloadFr.takeaways.length >= 2);

  const csv = serializeChartCsv(payloadFr.csvHeaders, payloadFr.csvRows);
  assert.equal(csv.split('\n').length, payloadFr.csvRows.length + 1);

  assert.equal(describeCorrelationPlain(0.84, 'en'), 'Very strong +');
  assert.equal(describeCorrelationPlain(-0.62, 'en'), 'Strong −');
  assert.equal(describeCorrelationPlain(0.08, 'en'), 'Weak');
  assert.equal(describeCorrelationPlain(0.75, 'fr'), 'Très fort +');
  assert.equal(describeCorrelationPlain(null, 'en'), '—');
});

test('group charts never mix federal benchmarks with organization means or compare unmatched reporting scopes', () => {
  const reporting = Array.from({ length: 60 }, (_, i) => ({
    id: 'test-' + i, name: 'Example ' + i, nameFr: 'Exemple ' + i,
    psesAll: { Q65: i % 2 ? 10 : 30 },
    psesGroups: i === 0 ? { pwd: { Q65: 40 } } : {},
  })) as unknown as GcEquitySnapshot['departments'];
  const input = {
    publicServiceBenchmark: { psesAll: { Q65: 99 }, psesGroups: { pwd: { Q65: 98 } } },
  } as unknown as GcEquitySnapshot;
  const config = { ...DEFAULT_CHART_CONFIG, chartType: 'groups' as const, metricId: 'pses_q65', year: 2024 };
  const result = buildCustomChartPayload(input, reporting, getMetricCatalog('all', 2024), config, 'en');
  const baseline = result.groupRows.find((row) => row.group === 'all');
  const disability = result.groupRows.find((row) => row.group === 'pwd');
  assert.deepEqual([baseline?.value, baseline?.orgCount], [20, 60]);
  assert.deepEqual([disability?.value, disability?.orgCount], [40, 1]);
  assert.ok(result.groupRows.every((row) => !row.isStandout));
  assert.equal(result.averageValue, null);
  assert.match(result.takeaways.join(' '), /reporting organizations differ by group/i);
});

test('fixed survey waves retain their source years when the workforce year changes', () => {
  const config = { ...DEFAULT_CHART_CONFIG, chartType: 'scatter' as const,
    metricId: 'snps_sta14a', secondaryMetricId: 'pses_q65', year: 2020 };
  const output = buildCustomChartPayload(snapshot, snapshot.departments, getMetricCatalog('all', 2020), config, 'en');
  assert.match(output.xLabel, /2025/);
  assert.match(output.yLabel, /2024/);
  assert.match(output.csvHeaders[3], /2025/);
  assert.match(output.csvHeaders[4], /2024/);
  assert.ok(output.scatterRows.length > 0);
});
