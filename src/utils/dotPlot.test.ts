import test from 'node:test';
import assert from 'node:assert/strict';
import rawSnapshot from '../data/gcEquitySnapshot.json';
import { GcEquitySnapshot } from '../types/equity';
import {
  buildDotPlotDistribution,
  formatComparisonSentence,
  getMeasuresForTheme,
  STARTER_MEASURES,
} from './dotPlot';

const snapshot = rawSnapshot as unknown as GcEquitySnapshot;

test('starter measures contain zero technical codes like Q65, STA_14A, R113, or GC-0', () => {
  const banned = /\b(R113|Q65|Q58|Q42|Q81|Q53|Q88|STA_14A|STA_13|GC-0\d+|WFA|CPA|FETT|FDR)\b/i;
  for (const m of STARTER_MEASURES) {
    assert.equal(banned.test(m.labelEn), false, `Jargon found in labelEn: ${m.labelEn}`);
    assert.equal(banned.test(m.labelFr), false, `Jargon found in labelFr: ${m.labelFr}`);
    assert.equal(banned.test(m.plainExplanationEn), false, `Jargon found in plainExplanationEn: ${m.plainExplanationEn}`);
  }
});

test('buildDotPlotDistribution computes real CRA vs ISC discrimination comparison without turning nulls to zero', () => {
  const discMeasure = getMeasuresForTheme('workplace')[0];
  const cra = snapshot.departments.find((d) => d.name.includes('Canada Revenue Agency'))!;
  const isc = snapshot.departments.find((d) => d.name.includes('Indigenous Services Canada'))!;
  assert.ok(cra && isc);

  const dist = buildDotPlotDistribution(
    snapshot.departments,
    discMeasure,
    'all',
    2025,
    cra.id,
    isc.id
  );

  assert.equal(dist.availableCount, 60);
  assert.equal(dist.totalCount, 75);
  assert.equal(dist.pointA?.value, 7);
  assert.equal(dist.pointB?.value, 10);
  assert.equal(dist.diffBMinusA, 3);
  assert.equal(
    formatComparisonSentence(dist, discMeasure, 'en'),
    'B is 3 percentage points higher than A.'
  );
});
