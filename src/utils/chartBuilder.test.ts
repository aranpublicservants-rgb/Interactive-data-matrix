import assert from 'node:assert/strict';
import { test } from 'node:test';
import snapshot from '../data/gcEquitySnapshot.json';
import type { DepartmentRecord, GcEquitySnapshot } from '../types/equity';
import { extractDepartmentMetric } from './analytics';
import { chartCsv, chartMeasures, chartRows, chartSvg, hasPublishedChartRows, maxChartOrganizations, starterIds } from './chartBuilder';

const departments = (snapshot as unknown as GcEquitySnapshot).departments;
const source = 'https://example.invalid/survey?lang=fr';

test('fixed 2024 survey rows match the existing Matrix extractor across both languages', () => {
  assert.equal(starterIds.filter(id => departments.some(d => d.id === id)).length, 3);
  for (const m of chartMeasures) {
    for (const group of ['all', 'pwd', 'black'] as const) {
      const en = chartRows(departments, starterIds, m.id, group, 'en');
      const fr = chartRows(departments, starterIds, m.id, group, 'fr');
      assert.deepEqual(en.map(({ id, value }) => ({ id, value })), fr.map(({ id, value }) => ({ id, value })));
      for (const row of fr) {
        const dept = departments.find(d => d.id === row.id)!;
        assert.equal(row.label, dept.nameFr || dept.name);
        assert.equal(row.value, extractDepartmentMetric(dept, m.id, group, 2025));
      }
    }
  }
});

test('use only known unique organization IDs and cap the comparison', () => {
  const ids = departments.slice(0, 8).map(d => d.id);
  assert.deepEqual(chartRows(departments, ['missing-id-for-test', ids[0], ...ids], 'pses_q65', 'all', 'en').map(r => r.id),
    ids.slice(0, maxChartOrganizations));
});

test('table model and standalone CSV and SVG preserve zero and unavailable', () => {
  const zero = { id: 'test-zero', name: 'A & B', nameFr: 'A & B', psesAll: { Q65: 0 } } as unknown as DepartmentRecord;
  const absent = { id: 'test-absent', name: 'Missing', nameFr: 'Manquant', psesAll: {} } as unknown as DepartmentRecord;
  const rows = chartRows([zero, absent], [zero.id, absent.id], 'pses_q65', 'all', 'fr');
  assert.deepEqual(rows.map(r => r.value), [0, null]);
  const csv = chartCsv(rows, 'pses_q65', 'all', source);
  assert.equal(csv.charCodeAt(0), 0xfeff);
  assert.ok(csv.includes('"test-zero","A & B","Q65","2024","all","0","published"'));
  assert.ok(csv.includes('"test-absent","Manquant","Q65","2024","all",,"unavailable_in_view"'));
  for (const dots of [false, true]) {
    const svg = chartSvg(rows, 'Q65 <test>', 'Sondage 2024', 'Non publié', dots, 'fr-CA');
    assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
    assert.ok(svg.endsWith('</svg>'));
    assert.ok(svg.includes('Q65 &lt;test&gt;'));
    assert.ok(svg.includes('A &amp; B'));
    assert.ok(svg.includes('Non publié'));
    assert.equal((svg.match(dots ? /<circle/g : /<rect x=/g) ?? []).length, 1);
    assert.ok(!svg.includes('href='));
  }
});

test('an SVG requires at least one published result, including a true zero', () => {
  assert.equal(hasPublishedChartRows([]), false);
  assert.equal(hasPublishedChartRows([{ id: 'a', label: 'A', value: null }]), false);
  assert.equal(hasPublishedChartRows([{ id: 'a', label: 'A', value: 0 }]), true);
});

test('CSV neutralizes spreadsheet formulas in dynamic text without changing numbers', () => {
  for (const prefix of ['=', '+', '-', '@', '  =', '\t', '\r', '\n', '\uFEFF+']) {
    const label = prefix + 'Unsafe';
    const result = chartCsv([{ id: 'org', label, value: 0 }], 'pses_q42', 'all', source);
    assert.ok(result.includes('"\'' + label + '"'));
    assert.ok(result.includes(',"0","published"'));
  }
  assert.ok(chartCsv([{ id: 'org', label: 'A "quoted" entry', value: 12.5 }], 'pses_q42', 'all', source).includes('"A ""quoted"" entry"'));
});
