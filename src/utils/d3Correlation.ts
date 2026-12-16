import {
  CorrelationCell,
  DatasetFamily,
  DepartmentRecord,
  IdentityGroupKey,
  MetricDefinition,
  ScatterPoint,
} from '../types/equity';
import { computePearson, computeZScores, extractDepartmentMetric } from './analytics';
import { IDENTITY_GROUPS } from './i18n';

export type CorrelationMethod = 'pearson' | 'spearman';
export type MatrixSortMode = 'family' | 'cluster' | 'strength';
export type MatrixThresholdMode = 'all' | 'moderate' | 'significant';
export type MatrixCellStyle = 'heatmap' | 'bubbles';
export type MatrixPerspective = 'datasets' | 'groups' | 'departments';
export type DeptProfileSort = 'barrier' | 'best' | 'employees' | 'name';

export const ALL_DATASET_FAMILIES: DatasetFamily[] = [
  'tbs',
  'pses',
  'snps',
  'branch',
  'dta',
  'cta',
  'plans',
  'fol',
];

export interface DatasetPreset {
  id: string;
  en: string;
  fr: string;
  families: DatasetFamily[];
}

export const DATASET_PRESETS: DatasetPreset[] = [
  {
    id: 'all',
    en: 'All 8 Datasets',
    fr: 'Les 8 jeux de données',
    families: [...ALL_DATASET_FAMILIES],
  },
  {
    id: 'barriers',
    en: 'Workplace & Hiring Barriers',
    fr: 'Obstacles au travail et en dotation',
    families: ['pses', 'snps', 'branch', 'dta'],
  },
  {
    id: 'pipeline',
    en: 'Workforce, Pledges & Plans',
    fr: 'Effectif, engagements et plans',
    families: ['tbs', 'cta', 'plans', 'pses'],
  },
  {
    id: 'pockets',
    en: 'Hidden Pockets & Language',
    fr: 'Poches cachées et langues',
    families: ['branch', 'dta', 'fol', 'pses'],
  },
];

/**
 * Computes average fractional ranks (1-based) with exact tie handling for Spearman rho.
 */
export function rankWithTies(values: number[]): number[] {
  const indexed = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const ranks = new Array<number>(values.length);
  let i = 0;
  while (i < indexed.length) {
    let j = i;
    while (j + 1 < indexed.length && indexed[j + 1].v === indexed[i].v) {
      j++;
    }
    const avgRank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) {
      ranks[indexed[k].i] = avgRank;
    }
    i = j + 1;
  }
  return ranks;
}

/**
 * Exact Spearman rank correlation (rho) with t-statistic significance tier.
 * Keeps OLS slope/intercept in the original metric scale so scatter overlays stay meaningful.
 */
export function computeSpearman(
  xs: number[],
  ys: number[]
): {
  r: number | null;
  rSquared: number | null;
  slope: number | null;
  intercept: number | null;
  n: number;
  pBand: CorrelationCell['pBand'];
} {
  const n = Math.min(xs.length, ys.length);
  if (n < 4) {
    return { r: null, rSquared: null, slope: null, intercept: null, n, pBand: 'insufficient' };
  }
  const rx = rankWithTies(xs.slice(0, n));
  const ry = rankWithTies(ys.slice(0, n));
  const rankStats = computePearson(rx, ry);
  const rawStats = computePearson(xs.slice(0, n), ys.slice(0, n));
  return {
    r: rankStats.r,
    rSquared: rankStats.rSquared,
    slope: rawStats.slope,
    intercept: rawStats.intercept,
    n: rankStats.n,
    pBand: rankStats.pBand,
  };
}

export function computePairCorrelation(
  xs: number[],
  ys: number[],
  method: CorrelationMethod
) {
  return method === 'spearman' ? computeSpearman(xs, ys) : computePearson(xs, ys);
}

/**
 * Builds an N x N correlation matrix for the selected metrics using Pearson r or Spearman rho.
 */
export function buildCustomCorrelationMatrix(
  departments: DepartmentRecord[],
  metrics: MetricDefinition[],
  group: IdentityGroupKey,
  year: number,
  method: CorrelationMethod
): Record<string, CorrelationCell> {
  const valueCache = new Map<string, Map<string, number | null>>();
  for (const m of metrics) {
    const map = new Map<string, number | null>();
    for (const d of departments) {
      map.set(d.id, extractDepartmentMetric(d, m.id, group, year));
    }
    valueCache.set(m.id, map);
  }

  const cells: Record<string, CorrelationCell> = {};
  for (const mx of metrics) {
    for (const my of metrics) {
      const key = `${mx.id}__${my.id}`;
      const pairedDepts: Array<{ dept: DepartmentRecord; x: number; y: number }> = [];
      const xMap = valueCache.get(mx.id)!;
      const yMap = valueCache.get(my.id)!;

      for (const d of departments) {
        const xv = xMap.get(d.id);
        const yv = yMap.get(d.id);
        if (xv !== null && xv !== undefined && yv !== null && yv !== undefined) {
          pairedDepts.push({ dept: d, x: xv, y: yv });
        }
      }

      const xs = pairedDepts.map((p) => p.x);
      const ys = pairedDepts.map((p) => p.y);
      const stats =
        mx.id === my.id
          ? {
              r: pairedDepts.length >= 4 ? 1 : null,
              rSquared: pairedDepts.length >= 4 ? 1 : null,
              slope: pairedDepts.length >= 4 ? 1 : null,
              intercept: pairedDepts.length >= 4 ? 0 : null,
              n: pairedDepts.length,
              pBand: (pairedDepts.length >= 4 ? 'p < 0.001' : 'insufficient') as CorrelationCell['pBand'],
            }
          : computePairCorrelation(xs, ys, method);

      const zX = computeZScores(xs).zScores;
      const zY = computeZScores(ys).zScores;

      const points: ScatterPoint[] = pairedDepts.map((p, idx) => {
        const zx = Number((zX[idx] ?? 0).toFixed(2));
        const zy = Number((zY[idx] ?? 0).toFixed(2));
        return {
          deptId: p.dept.id,
          name: p.dept.name,
          nameFr: p.dept.nameFr,
          acronym: p.dept.acronym,
          sector: p.dept.sector,
          employees: p.dept.employees,
          x: p.x,
          y: p.y,
          zX: zx,
          zY: zy,
          isOutlier: Math.abs(zx) >= 1.85 || Math.abs(zy) >= 1.85 || Math.hypot(zx, zy) >= 2.35,
        };
      });

      cells[key] = {
        xId: mx.id,
        yId: my.id,
        ...stats,
        points,
      };
    }
  }

  return cells;
}

/**
 * Reorders metrics by Dataset Family, Mean |r| Strength, or Greedy Correlation Clustering (seriation).
 */
export function orderMetrics(
  metrics: MetricDefinition[],
  matrix: Record<string, CorrelationCell>,
  sortMode: MatrixSortMode
): MetricDefinition[] {
  if (sortMode === 'family' || metrics.length <= 2) {
    return [...metrics];
  }

  const meanAbsR = (id: string): number => {
    let sum = 0;
    let count = 0;
    for (const other of metrics) {
      if (other.id === id) continue;
      const r = matrix[`${id}__${other.id}`]?.r;
      if (r !== null && r !== undefined) {
        sum += Math.abs(r);
        count++;
      }
    }
    return count > 0 ? sum / count : 0;
  };

  if (sortMode === 'strength') {
    return [...metrics].sort((a, b) => meanAbsR(b.id) - meanAbsR(a.id));
  }

  // Greedy seriation: start with highest total |r| metric, then repeatedly attach most similar unvisited metric
  const remaining = [...metrics];
  remaining.sort((a, b) => meanAbsR(b.id) - meanAbsR(a.id));
  const ordered: MetricDefinition[] = [remaining.shift()!];

  while (remaining.length > 0) {
    const lastId = ordered[ordered.length - 1].id;
    let bestIdx = 0;
    let bestScore = -Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const cand = remaining[i];
      const cell = matrix[`${lastId}__${cand.id}`];
      // Favor strong positive correlation first, then strong negative, then neutral
      const score = cell?.r !== null && cell?.r !== undefined ? cell.r : -2;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    ordered.push(remaining.splice(bestIdx, 1)[0]);
  }

  return ordered;
}

export interface GroupCorrelationCell extends CorrelationCell {
  meanX: number | null;
  meanY: number | null;
  meanDiffYMinusX: number | null;
}

export interface IdentityGroupMatrixResult {
  metricId: string;
  groups: typeof IDENTITY_GROUPS;
  cells: Record<string, GroupCorrelationCell>;
  groupsWithDataCount: number;
}

/**
 * Computes a 7x7 correlation matrix across all GC Equity identity groups for a chosen dataset metric.
 * Reveals whether departments with steep barriers for one group also create barriers for others.
 */
export function buildIdentityGroupCorrelationMatrix(
  departments: DepartmentRecord[],
  metricId: string,
  year: number,
  method: CorrelationMethod
): IdentityGroupMatrixResult {
  const groupValues = new Map<IdentityGroupKey, Map<string, number | null>>();
  let groupsWithDataCount = 0;

  for (const g of IDENTITY_GROUPS) {
    const map = new Map<string, number | null>();
    let validCount = 0;
    for (const d of departments) {
      const v = extractDepartmentMetric(d, metricId, g.key, year);
      map.set(d.id, v);
      if (v !== null) validCount++;
    }
    if (validCount >= 4) groupsWithDataCount++;
    groupValues.set(g.key, map);
  }

  const cells: Record<string, GroupCorrelationCell> = {};
  for (const gx of IDENTITY_GROUPS) {
    for (const gy of IDENTITY_GROUPS) {
      const key = `${gx.key}__${gy.key}`;
      const paired: Array<{ dept: DepartmentRecord; x: number; y: number }> = [];
      const xMap = groupValues.get(gx.key)!;
      const yMap = groupValues.get(gy.key)!;

      for (const d of departments) {
        const xv = xMap.get(d.id);
        const yv = yMap.get(d.id);
        if (xv !== null && xv !== undefined && yv !== null && yv !== undefined) {
          paired.push({ dept: d, x: xv, y: yv });
        }
      }

      const xs = paired.map((p) => p.x);
      const ys = paired.map((p) => p.y);
      const stats =
        gx.key === gy.key
          ? {
              r: paired.length >= 4 ? 1 : null,
              rSquared: paired.length >= 4 ? 1 : null,
              slope: paired.length >= 4 ? 1 : null,
              intercept: paired.length >= 4 ? 0 : null,
              n: paired.length,
              pBand: (paired.length >= 4 ? 'p < 0.001' : 'insufficient') as CorrelationCell['pBand'],
            }
          : computePairCorrelation(xs, ys, method);

      const meanX = xs.length ? Number((xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1)) : null;
      const meanY = ys.length ? Number((ys.reduce((a, b) => a + b, 0) / ys.length).toFixed(1)) : null;
      const meanDiffYMinusX =
        meanX !== null && meanY !== null ? Number((meanY - meanX).toFixed(1)) : null;

      const zX = computeZScores(xs).zScores;
      const zY = computeZScores(ys).zScores;
      const points: ScatterPoint[] = paired.map((p, idx) => {
        const zx = Number((zX[idx] ?? 0).toFixed(2));
        const zy = Number((zY[idx] ?? 0).toFixed(2));
        return {
          deptId: p.dept.id,
          name: p.dept.name,
          nameFr: p.dept.nameFr,
          acronym: p.dept.acronym,
          sector: p.dept.sector,
          employees: p.dept.employees,
          x: p.x,
          y: p.y,
          zX: zx,
          zY: zy,
          isOutlier: Math.abs(zx) >= 1.85 || Math.abs(zy) >= 1.85 || Math.hypot(zx, zy) >= 2.35,
        };
      });

      cells[key] = {
        xId: gx.key,
        yId: gy.key,
        ...stats,
        points,
        meanX,
        meanY,
        meanDiffYMinusX,
      };
    }
  }

  return {
    metricId,
    groups: IDENTITY_GROUPS,
    cells,
    groupsWithDataCount,
  };
}

export interface DepartmentProfileCell {
  deptId: string;
  metricId: string;
  rawValue: number | null;
  /** Barrier-oriented Z-score: positive (>0) = steeper barrier / worse outcome; negative (<0) = stronger outcome */
  barrierZ: number | null;
  metricMean: number | null;
}

export interface DepartmentProfileRow {
  dept: DepartmentRecord;
  compositeBarrierZ: number | null;
  measuredCount: number;
  cells: Record<string, DepartmentProfileCell>;
}

/**
 * Computes standardized barrier-oriented Z-scores across departments x selected GC Equity datasets.
 * Positive barrierZ (+1.0 to +2.5) always indicates worse-than-average barriers (crimson);
 * Negative barrierZ (-1.0 to -2.5) always indicates stronger-than-average outcomes (blue).
 */
export function buildDepartmentProfileMatrix(
  departments: DepartmentRecord[],
  metrics: MetricDefinition[],
  group: IdentityGroupKey,
  year: number,
  sortBy: DeptProfileSort = 'barrier',
  maxDepts = 24
): DepartmentProfileRow[] {
  const metricStats = new Map<string, { mean: number; sd: number; values: Map<string, number | null> }>();

  for (const m of metrics) {
    const valMap = new Map<string, number | null>();
    const nums: number[] = [];
    for (const d of departments) {
      const v = extractDepartmentMetric(d, m.id, group, year);
      valMap.set(d.id, v);
      if (v !== null) nums.push(v);
    }
    const { mean, sd } = computeZScores(nums);
    metricStats.set(m.id, { mean, sd, values: valMap });
  }

  const rows: DepartmentProfileRow[] = departments.map((dept) => {
    const cells: Record<string, DepartmentProfileCell> = {};
    const zVals: number[] = [];

    for (const m of metrics) {
      const st = metricStats.get(m.id)!;
      const raw = st.values.get(dept.id) ?? null;
      let barrierZ: number | null = null;
      if (raw !== null && st.sd > 0) {
        const rawZ = (raw - st.mean) / st.sd;
        const signed = m.higherIsBarrier ? rawZ : -rawZ;
        barrierZ = Number(Math.max(-3, Math.min(3, signed)).toFixed(2));
        zVals.push(barrierZ);
      } else if (raw !== null) {
        barrierZ = 0;
        zVals.push(0);
      }
      cells[m.id] = {
        deptId: dept.id,
        metricId: m.id,
        rawValue: raw,
        barrierZ,
        metricMean: Number(st.mean.toFixed(1)),
      };
    }

    const compositeBarrierZ =
      zVals.length >= 2
        ? Number((zVals.reduce((a, b) => a + b, 0) / zVals.length).toFixed(2))
        : zVals.length === 1
        ? zVals[0]
        : null;

    return {
      dept,
      compositeBarrierZ,
      measuredCount: zVals.length,
      cells,
    };
  });

  const sorted = rows
    .filter((r) => r.measuredCount > 0)
    .sort((a, b) => {
      if (sortBy === 'barrier') {
        return (b.compositeBarrierZ ?? -99) - (a.compositeBarrierZ ?? -99);
      }
      if (sortBy === 'best') {
        return (a.compositeBarrierZ ?? 99) - (b.compositeBarrierZ ?? 99);
      }
      if (sortBy === 'employees') {
        return (b.dept.employees ?? 0) - (a.dept.employees ?? 0);
      }
      return a.dept.name.localeCompare(b.dept.name);
    });

  return sorted.slice(0, maxDepts);
}

/**
 * Returns true if a cell passes the active significance / strength threshold mask.
 */
export function passesThresholdMask(
  cell: Pick<CorrelationCell, 'r' | 'pBand'> | undefined,
  isDiagonal: boolean,
  threshold: MatrixThresholdMode
): boolean {
  if (isDiagonal) return true;
  if (!cell || cell.r === null) return false;
  if (threshold === 'all') return true;
  if (threshold === 'moderate') return Math.abs(cell.r) >= 0.3;
  return cell.pBand === 'p < 0.001' || cell.pBand === 'p < 0.01' || cell.pBand === 'p < 0.05';
}

/**
 * Generates a clean CSV export of any square or rectangular matrix.
 */
export function buildCorrelationMatrixCsv(
  rowLabels: string[],
  colLabels: string[],
  getCellValue: (rowIdx: number, colIdx: number) => number | null
): string {
  const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const header = ['Row / Column', ...colLabels].map(esc).join(',');
  const lines = rowLabels.map((rLabel, rIdx) => {
    const vals = colLabels.map((_, cIdx) => {
      const v = getCellValue(rIdx, cIdx);
      return v === null ? '' : v.toFixed(3);
    });
    return [esc(rLabel), ...vals].join(',');
  });
  return [header, ...lines].join('\n');
}
