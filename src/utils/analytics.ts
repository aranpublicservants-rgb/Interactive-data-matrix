import {
  CorrelationCell,
  DashboardFilters,
  DepartmentRecord,
  GcEquitySnapshot,
  IdentityBarrierRow,
  IdentityGroupKey,
  MetricDefinition,
  ScatterPoint,
  SectorRollup,
  SmartInsight,
} from '../types/equity';
import { IDENTITY_GROUPS, getGroupLabel } from './i18n';

export const AVAILABLE_YEARS = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025] as const;

export function mean(vals: number[]): number | null {
  if (!vals.length) return null;
  return vals.reduce((acc, v) => acc + v, 0) / vals.length;
}

export function stdDev(vals: number[]): number {
  if (vals.length < 2) return 0;
  const m = vals.reduce((acc, v) => acc + v, 0) / vals.length;
  const variance = vals.reduce((acc, v) => acc + (v - m) ** 2, 0) / (vals.length - 1);
  return Math.sqrt(variance);
}

export function computeZScores(values: number[]): { mean: number; sd: number; zScores: number[] } {
  if (!values.length) return { mean: 0, sd: 0, zScores: [] };
  const m = values.reduce((a, b) => a + b, 0) / values.length;
  const sd = stdDev(values);
  if (sd === 0) {
    return { mean: m, sd: 0, zScores: values.map(() => 0) };
  }
  return {
    mean: m,
    sd,
    zScores: values.map((v) => (v - m) / sd),
  };
}

/**
 * Exact Pearson r, R², OLS slope/intercept, and significance tier via t-statistic.
 */
export function computePearson(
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

  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const mx = sumX / n;
  const my = sumY / n;

  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }

  if (denX === 0 || denY === 0) {
    return { r: null, rSquared: null, slope: null, intercept: null, n, pBand: 'insufficient' };
  }

  const r = Math.max(-1, Math.min(1, num / Math.sqrt(denX * denY)));
  const rSquared = r * r;
  const slope = num / denX;
  const intercept = my - slope * mx;

  // Two-tailed t-statistic significance thresholds by degrees of freedom (df = n - 2)
  const df = n - 2;
  const tStat = Math.abs(r) >= 0.999999 ? Infinity : Math.abs(r) * Math.sqrt(df / (1 - r * r));
  let pBand: CorrelationCell['pBand'] = 'n.s.';
  const t001 = df <= 8 ? 5.04 : df <= 15 ? 4.07 : df <= 30 ? 3.65 : 3.46;
  const t01 = df <= 8 ? 3.36 : df <= 15 ? 2.95 : df <= 30 ? 2.75 : 2.66;
  const t05 = df <= 8 ? 2.31 : df <= 15 ? 2.13 : df <= 30 ? 2.04 : 2.0;

  if (tStat >= t001) pBand = 'p < 0.001';
  else if (tStat >= t01) pBand = 'p < 0.01';
  else if (tStat >= t05) pBand = 'p < 0.05';

  return {
    r: Number(r.toFixed(3)),
    rSquared: Number(rSquared.toFixed(3)),
    slope: Number(slope.toFixed(4)),
    intercept: Number(intercept.toFixed(3)),
    n,
    pBand,
  };
}

export function filterDepartments(
  departments: DepartmentRecord[],
  filters: DashboardFilters
): DepartmentRecord[] {
  const q = filters.search.trim().toLowerCase();
  return departments.filter((d) => {
    if (filters.sector !== 'All' && d.sector !== filters.sector) return false;
    if (filters.sizeBand !== 'All' && d.sizeBand !== filters.sizeBand) return false;
    if (q) {
      const hay = [
        d.name,
        d.nameFr,
        d.acronym,
        d.sector,
        ...(d.branchSummary?.rows.map((r) => `${r.branchEn} ${r.branchFr}`) || []),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function getMetricCatalog(group: IdentityGroupKey, year: number): MetricDefinition[] {
  const grpEn = group === 'all' ? 'Racialized' : getGroupLabel(group, 'en', true);
  const grpFr = group === 'all' ? 'Racisés' : getGroupLabel(group, 'fr', true);
  const wfaLabelEn = group === 'all' ? 'Avg WFA Gap' : `${grpEn} WFA Gap`;
  const wfaLabelFr = group === 'all' ? 'Écart DMT moy.' : `Écart DMT (${grpFr})`;

  return [
    {
      id: 'rep',
      shortLabel: group === 'all' ? `Racialized Rep (${year})` : `${grpEn} Rep (${year})`,
      shortLabelFr: group === 'all' ? `Rép. racisés (${year})` : `Rép. ${grpFr} (${year})`,
      label:
        group === 'all'
          ? `Racialized Workforce Representation (${year})`
          : `${getGroupLabel(group, 'en')} Representation (${year})`,
      labelFr:
        group === 'all'
          ? `Représentation des employés racisés (${year})`
          : `Représentation : ${getGroupLabel(group, 'fr')} (${year})`,
      family: 'tbs',
      unit: '%',
      higherIsBarrier: false,
      description: `TBS published representation share in ${year}.`,
      descriptionFr: `Part de représentation publiée par le SCT en ${year}.`,
    },
    {
      id: 'wfa_gap',
      shortLabel: `${wfaLabelEn} (${year})`,
      shortLabelFr: `${wfaLabelFr} (${year})`,
      label:
        group === 'all'
          ? `Composite WFA Representation Gap (${year})`
          : `${getGroupLabel(group, 'en')} vs. Workforce Availability (${year})`,
      labelFr:
        group === 'all'
          ? `Écart moyen à la disponibilité sur le marché du travail (${year})`
          : `Écart à la DMT : ${getGroupLabel(group, 'fr')} (${year})`,
      family: 'tbs',
      unit: 'pp',
      higherIsBarrier: false,
      description: 'Representation minus Workforce Availability (negative = underrepresentation).',
      descriptionFr: 'Représentation moins disponibilité sur le marché du travail (négatif = sous-représentation).',
    },
    {
      id: 'pses_q65',
      shortLabel: 'Discrimination (Q65)',
      shortLabelFr: 'Discrimination (Q65)',
      label: 'Victim of Discrimination in Past 12 Months (PSES Q65)',
      labelFr: 'Victime de discrimination au cours des 12 derniers mois (SAFF Q65)',
      family: 'pses',
      unit: '%',
      higherIsBarrier: true,
      description: 'PSES 2024 share reporting workplace discrimination.',
      descriptionFr: 'Part du SAFF 2024 ayant signalé de la discrimination au travail.',
    },
    {
      id: 'pses_q58',
      shortLabel: 'Harassment (Q58)',
      shortLabelFr: 'Harcèlement (Q58)',
      label: 'Victim of Harassment in Past 12 Months (PSES Q58)',
      labelFr: 'Victime de harcèlement au cours des 12 derniers mois (SAFF Q58)',
      family: 'pses',
      unit: '%',
      higherIsBarrier: true,
      description: 'PSES 2024 share reporting workplace harassment.',
      descriptionFr: 'Part du SAFF 2024 ayant signalé du harcèlement au travail.',
    },
    {
      id: 'pses_q42',
      shortLabel: 'Recourse Safety (Q42)',
      shortLabelFr: 'Recours sans crainte (Q42)',
      label: 'Can Initiate Formal Recourse Without Fear of Reprisal (PSES Q42)',
      labelFr: 'Peut amorcer un recours officiel sans crainte de représailles (SAFF Q42)',
      family: 'pses',
      unit: '%',
      higherIsBarrier: false,
      description: 'Psychological safety to file a grievance, complaint, or appeal.',
      descriptionFr: 'Sécurité psychologique pour déposer un grief, une plainte ou un appel.',
    },
    {
      id: 'pses_q24',
      shortLabel: 'Racism Safety (Q24)',
      shortLabelFr: 'Parler racisme (Q24)',
      label: 'Feels Safe Speaking About Racism Without Reprisal (PSES Q24)',
      labelFr: 'Se sent à l’aise de parler de racisme sans crainte de représailles (SAFF Q24)',
      family: 'pses',
      unit: '%',
      higherIsBarrier: false,
      description: 'Work-unit safety to raise racism concerns.',
      descriptionFr: 'Sécurité dans l’unité de travail pour aborder le racisme.',
    },
    {
      id: 'pses_q45',
      shortLabel: 'Promotion Access (Q45)',
      shortLabelFr: 'Accès promotion (Q45)',
      label: 'Believes They Have Opportunities for Promotion (PSES Q45)',
      labelFr: 'Estime avoir des possibilités de promotion (SAFF Q45)',
      family: 'pses',
      unit: '%',
      higherIsBarrier: false,
      description: 'Perceived upward mobility inside the department.',
      descriptionFr: 'Mobilité ascendante perçue dans le ministère.',
    },
    {
      id: 'pses_q49',
      shortLabel: 'Anti-Racism Action (Q49)',
      shortLabelFr: 'Initiatives antiracisme (Q49)',
      label: 'Department Implements Anti-Racism Initiatives (PSES Q49)',
      labelFr: 'Le ministère met en œuvre des initiatives antiracisme (SAFF Q49)',
      family: 'pses',
      unit: '%',
      higherIsBarrier: false,
      description: 'Employee confidence in departmental anti-racism implementation.',
      descriptionFr: 'Confiance des employés envers les initiatives antiracisme.',
    },
    {
      id: 'snps_sta14a',
      shortLabel: 'Staffing Bias (STA_14A)',
      shortLabelFr: 'Préjugés dotation (STA_14A)',
      label: 'Experienced Biases or Barriers in Staffing Process (SNPS 2025)',
      labelFr: 'Confronté à des préjugés ou obstacles en dotation (SDIP 2025)',
      family: 'snps',
      unit: '%',
      higherIsBarrier: true,
      description: 'SNPS 2025 respondents in advertised processes reporting bias/barriers.',
      descriptionFr: 'Répondants SDIP 2025 ayant vécu des préjugés ou obstacles en dotation.',
    },
    {
      id: 'snps_sta13',
      shortLabel: 'Bias Reduction (STA_13)',
      shortLabelFr: 'Réduction préjugés (STA_13)',
      label: 'Staffing Processes Reduce or Eliminate Biases (SNPS 2025)',
      labelFr: 'Les processus de dotation réduisent les préjugés (SDIP 2025)',
      family: 'snps',
      unit: '%',
      higherIsBarrier: false,
      description: 'SNPS 2025 confidence that staffing mitigates systemic barriers.',
      descriptionFr: 'Confiance SDIP 2025 que la dotation atténue les obstacles systémiques.',
    },
    {
      id: 'branch_max_gap',
      shortLabel: 'Branch Peak Q65 Gap',
      shortLabelFr: 'Pic écart Q65 (directions)',
      label: 'Peak Within-Department Branch Discrimination Disparity (Q65 pp)',
      labelFr: 'Écart maximal de discrimination au niveau des directions (Q65 pp)',
      family: 'branch',
      unit: 'pp',
      higherIsBarrier: true,
      description: 'Largest branch-level equity gap hidden beneath the departmental average.',
      descriptionFr: 'Plus grand écart interne par direction masqué par la moyenne ministérielle.',
    },
  ];
}

const SNPS_METRIC_TO_CODE: Record<string, string> = {
  snps_sta14a: 'STA_14A',
  snps_sta13: 'STA_13',
  snps_sta01e: 'STA_01E',
  snps_sta01f: 'STA_01F',
  snps_sta01a: 'STA_01A',
  snps_sta09c: 'STA_09C',
  snps_sta04: 'STA_04',
};

export function resolveSnpsCode(metricId: string): string {
  return SNPS_METRIC_TO_CODE[metricId] || metricId.replace('snps_', '').toUpperCase();
}

export function extractDepartmentMetric(
  dept: DepartmentRecord,
  metricId: string,
  group: IdentityGroupKey,
  year: number
): number | null {
  const gMeta = IDENTITY_GROUPS.find((g) => g.key === group) || IDENTITY_GROUPS[0];
  const yrStr = String(year);

  if (metricId === 'rep') {
    const hist = dept.repHistory?.[yrStr];
    if (group === 'all') {
      if (year === 2025) return dept.rep2025.v;
      return hist?.v ?? null;
    }
    if (group === 'woman') {
      if (year === 2025) return dept.rep2025.w;
      return hist?.w ?? (year === 2025 ? dept.rep2025.w : null);
    }
    if (group === 'ind') return year === 2025 ? dept.rep2025.i : (hist?.i ?? null);
    if (group === 'pwd') return year === 2025 ? dept.rep2025.d : (hist?.d ?? null);
    if (group === 'rac') return year === 2025 ? dept.rep2025.v : (hist?.v ?? null);
    if (group === 'black') return hist?.b ?? (year === 2025 ? (dept.rep2025.b ?? null) : null);
    return null;
  }

  if (metricId === 'wfa_gap') {
    const hist = dept.repHistory?.[yrStr];
    if (group === 'all') {
      if (year === 2025 && dept.wfaGap2025) {
        const vals = [dept.wfaGap2025.i, dept.wfaGap2025.d, dept.wfaGap2025.v].filter(
          (v): v is number => v !== null
        );
        return vals.length ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1)) : null;
      }
      if (!hist) return null;
      const gaps: number[] = [];
      if (hist.i != null && hist.iWfa != null) gaps.push(hist.i - hist.iWfa);
      if (hist.d != null && hist.dWfa != null) gaps.push(hist.d - hist.dWfa);
      if (hist.v != null && hist.vWfa != null) gaps.push(hist.v - hist.vWfa);
      return gaps.length ? Number((gaps.reduce((a, b) => a + b, 0) / gaps.length).toFixed(1)) : null;
    }
    if (group === 'woman') {
      if (year === 2025) return dept.wfaGap2025?.w ?? null;
      return hist?.w != null && hist?.wWfa != null ? Number((hist.w - hist.wWfa).toFixed(1)) : null;
    }
    if (group === 'ind') {
      if (year === 2025) return dept.wfaGap2025?.i ?? null;
      return hist?.i != null && hist?.iWfa != null ? Number((hist.i - hist.iWfa).toFixed(1)) : null;
    }
    if (group === 'pwd') {
      if (year === 2025) return dept.wfaGap2025?.d ?? null;
      return hist?.d != null && hist?.dWfa != null ? Number((hist.d - hist.dWfa).toFixed(1)) : null;
    }
    if (group === 'rac') {
      if (year === 2025) return dept.wfaGap2025?.v ?? null;
      return hist?.v != null && hist?.vWfa != null ? Number((hist.v - hist.vWfa).toFixed(1)) : null;
    }
    return null;
  }

  if (metricId.startsWith('pses_')) {
    const qCode = metricId.replace('pses_', '').toUpperCase();
    // If year <= 2022 and group === 'all', use published 2022 PSES baseline from YOY when available
    if (group === 'all' && year <= 2022 && dept.psesYoy?.[qCode]?.a != null) {
      return dept.psesYoy[qCode].a!;
    }
    if (group === 'all') {
      return dept.psesAll?.[qCode] ?? null;
    }
    const psesKey = gMeta.psesKey;
    if (!psesKey) return null;
    return dept.psesGroups?.[psesKey]?.[qCode] ?? null;
  }

  if (metricId.startsWith('snps_')) {
    const qCode = resolveSnpsCode(metricId);
    if (!dept.snps2025) return null;
    const snpsKey = gMeta.snpsKey || 'all';
    const bucket = dept.snps2025[snpsKey];
    if (!bucket || typeof bucket === 'string') return null;
    return bucket[qCode] ?? null;
  }

  if (metricId === 'branch_max_gap') {
    if (!dept.branchSummary) return null;
    if (group === 'all') return dept.branchSummary.maxGapPP;
    const matching = dept.branchSummary.rows.filter((r) =>
      gMeta.branchGroupNames.some((bn) => r.group.toLowerCase() === bn.toLowerCase())
    );
    if (!matching.length) return null;
    return Math.max(...matching.map((m) => m.gapPP));
  }

  return null;
}

export function buildCorrelationMatrix(
  departments: DepartmentRecord[],
  metrics: MetricDefinition[],
  group: IdentityGroupKey,
  year: number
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
          : computePearson(xs, ys);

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

export type BarrierLensId =
  | 'pses_q65'
  | 'pses_q58'
  | 'snps_sta14a'
  | 'pses_q42'
  | 'pses_q24'
  | 'pses_q45'
  | 'wfa_gap';

export function buildIdentityBarrierTable(
  departments: DepartmentRecord[],
  lens: BarrierLensId,
  year: number
): IdentityBarrierRow[] {
  const eqGroups: Array<Exclude<IdentityGroupKey, 'all'>> = [
    'woman',
    'ind',
    'pwd',
    'rac',
    'black',
    'lgbt',
  ];
  const higherIsBad = lens === 'pses_q65' || lens === 'pses_q58' || lens === 'snps_sta14a';

  return departments.map((dept) => {
    const allVal = extractDepartmentMetric(dept, lens, 'all', year);
    const values = {} as Record<Exclude<IdentityGroupKey, 'all'>, number | null>;
    const gaps = {} as Record<Exclude<IdentityGroupKey, 'all'>, number | null>;

    let worstGap: number | null = null;
    let worstGroup: Exclude<IdentityGroupKey, 'all'> | null = null;

    for (const g of eqGroups) {
      const gMeta = IDENTITY_GROUPS.find((item) => item.key === g)!;
      const val = extractDepartmentMetric(dept, lens, g, year);
      values[g] = val;

      let gap: number | null = null;
      if (lens === 'wfa_gap') {
        gap = val;
      } else if (lens.startsWith('pses_') && val !== null) {
        const qCode = lens.replace('pses_', '').toUpperCase();
        const peer = gMeta.psesPeerKey ? dept.psesGroups?.[gMeta.psesPeerKey]?.[qCode] : allVal;
        if (peer !== null && peer !== undefined) {
          gap = Number((val - peer).toFixed(1));
        }
      } else if (lens.startsWith('snps_') && val !== null && dept.snps2025) {
        const qCode = resolveSnpsCode(lens);
        const peerBucket = gMeta.snpsPeerKey ? dept.snps2025[gMeta.snpsPeerKey] : dept.snps2025.all;
        const peer =
          peerBucket && typeof peerBucket !== 'string' ? peerBucket[qCode] : allVal;
        if (peer !== null && peer !== undefined) {
          gap = Number((val - peer).toFixed(1));
        }
      }
      gaps[g] = gap;

      if (gap !== null) {
        // Normalize barrier severity as positive number where larger = worse barrier
        const severity = higherIsBad ? gap : -gap;
        const currentWorst = worstGap !== null ? (higherIsBad ? worstGap : -worstGap) : -Infinity;
        if (severity > currentWorst) {
          worstGap = gap;
          worstGroup = g;
        }
      }
    }

    return {
      deptId: dept.id,
      name: dept.name,
      nameFr: dept.nameFr,
      acronym: dept.acronym,
      sector: dept.sector,
      employees: dept.employees,
      allVal,
      values,
      gaps,
      worstGap,
      worstGroup,
    };
  });
}

export function buildSectorRollups(
  departments: DepartmentRecord[],
  group: IdentityGroupKey,
  year: number
): SectorRollup[] {
  const bySector = new Map<string, DepartmentRecord[]>();
  for (const d of departments) {
    const arr = bySector.get(d.sector) || [];
    arr.push(d);
    bySector.set(d.sector, arr);
  }

  const rollups: SectorRollup[] = [];
  for (const [sector, list] of bySector.entries()) {
    const avgOf = (metricId: string): number | null => {
      const vals = list
        .map((d) => extractDepartmentMetric(d, metricId, group, year))
        .filter((v): v is number => v !== null);
      const m = mean(vals);
      return m !== null ? Number(m.toFixed(1)) : null;
    };

    rollups.push({
      sector,
      deptCount: list.length,
      totalEmployees: list.reduce((s, d) => s + (d.employees || 0), 0),
      avgDiscriminationQ65: avgOf('pses_q65'),
      avgHarassmentQ58: avgOf('pses_q58'),
      avgRecourseQ42: avgOf('pses_q42'),
      avgPromotionQ45: avgOf('pses_q45'),
      avgStaffingBiasSta14a: avgOf('snps_sta14a'),
      avgWfaGap: avgOf('wfa_gap'),
      avgBranchPeakGap: avgOf('branch_max_gap'),
    });
  }

  return rollups.sort((a, b) => (b.avgDiscriminationQ65 ?? -1) - (a.avgDiscriminationQ65 ?? -1));
}

/**
 * Deterministically analyzes the active dataset slice to surface high-signal
 * statistical correlations, z-score anomalies, sector barriers, hidden branch
 * spikes, and longitudinal pay/representation shifts.
 */
export function generateSmartInsights(
  snapshot: GcEquitySnapshot,
  filteredDepartments: DepartmentRecord[],
  filters: DashboardFilters,
  matrix: Record<string, CorrelationCell>,
  metrics: MetricDefinition[]
): SmartInsight[] {
  const insights: SmartInsight[] = [];
  const metricById = new Map(metrics.map((m) => [m.id, m]));
  const groupEn = getGroupLabel(filters.identityGroup, 'en');
  const groupFr = getGroupLabel(filters.identityGroup, 'fr');

  // 1. Strongest Cross-Dataset-Family Correlation (excluding tautological rep vs wfa_gap)
  const candidatePairs: Array<{ cell: CorrelationCell; crossFamily: boolean; score: number }> = [];
  for (let i = 0; i < metrics.length; i++) {
    for (let j = i + 1; j < metrics.length; j++) {
      const mx = metrics[i];
      const my = metrics[j];
      const isTautology =
        (mx.id === 'rep' && my.id === 'wfa_gap') ||
        (mx.id === 'wfa_gap' && my.id === 'rep');
      if (isTautology) continue;
      const cell = matrix[`${mx.id}__${my.id}`];
      if (!cell || cell.r === null || cell.n < 8) continue;
      const crossFamily = mx.family !== my.family;
      const absR = Math.abs(cell.r);
      if (absR >= 0.28) {
        candidatePairs.push({
          cell,
          crossFamily,
          score: absR + (crossFamily ? 0.55 : 0),
        });
      }
    }
  }
  candidatePairs.sort((a, b) => b.score - a.score);

  if (candidatePairs.length > 0) {
    const top = candidatePairs[0];
    const mx = metricById.get(top.cell.xId)!;
    const my = metricById.get(top.cell.yId)!;
    const dirEn = (top.cell.r ?? 0) > 0 ? 'positively' : 'inversely';
    const dirFr = (top.cell.r ?? 0) > 0 ? 'positivement' : 'inversement';
    const pctVar = Math.round((top.cell.rSquared ?? 0) * 100);

    insights.push({
      id: `corr-${mx.id}-${my.id}`,
      category: 'correlation',
      severity: Math.abs(top.cell.r ?? 0) >= 0.55 ? 'critical' : 'elevated',
      headline: `${mx.shortLabel} correlates ${dirEn} with ${my.shortLabel}`,
      headlineFr: `${mx.shortLabelFr} est corrélé ${dirFr} avec ${my.shortLabelFr}`,
      summary: `Across ${top.cell.n} organizations for ${groupEn}, ${mx.label} and ${my.label} move ${dirEn} (r = ${top.cell.r! > 0 ? '+' : ''}${top.cell.r!.toFixed(2)}, ${top.cell.pBand}), accounting for ${pctVar}% of observed cross-departmental variance.`,
      summaryFr: `Parmi ${top.cell.n} organisations (${groupFr}), ${mx.labelFr} et ${my.labelFr} évoluent ${dirFr} (r = ${top.cell.r! > 0 ? '+' : ''}${top.cell.r!.toFixed(2)}, ${top.cell.pBand}), expliquant ${pctVar} % de la variance observée.`,
      statLabel: `r = ${top.cell.r! > 0 ? '+' : ''}${top.cell.r!.toFixed(2)} · n = ${top.cell.n} · ${top.cell.pBand}`,
      contextTag: top.crossFamily ? 'Cross-Dataset Signal' : 'Within-Dataset Correlation',
      contextTagFr: top.crossFamily ? 'Signal inter-jeux de données' : 'Corrélation intra-jeu',
      action: {
        type: 'select_pair',
        label: 'Inspect in scatter plot',
        labelFr: 'Voir dans le nuage',
        xMetricId: mx.id,
        yMetricId: my.id,
      },
    });
  }

  // 2. Second strong cross-dataset pair if distinct
  const secondCross = candidatePairs.find(
    (p, idx) =>
      idx > 0 &&
      p.crossFamily &&
      p.cell.xId !== candidatePairs[0]?.cell.xId &&
      p.cell.yId !== candidatePairs[0]?.cell.yId
  );
  if (secondCross) {
    const mx = metricById.get(secondCross.cell.xId)!;
    const my = metricById.get(secondCross.cell.yId)!;
    const dirEn = (secondCross.cell.r ?? 0) > 0 ? 'rises alongside' : 'drops sharply as';
    const dirFr = (secondCross.cell.r ?? 0) > 0 ? 'augmente parallèlement à' : 'diminue fortement lorsque';
    insights.push({
      id: `corr2-${mx.id}-${my.id}`,
      category: 'correlation',
      severity: 'notable',
      headline: `${my.shortLabel} ${dirEn} ${mx.shortLabel}`,
      headlineFr: `${my.shortLabelFr} ${dirFr} ${mx.shortLabelFr}`,
      summary: `Linking ${mx.family.toUpperCase()} and ${my.family.toUpperCase()} datasets across ${secondCross.cell.n} organizations reveals r = ${secondCross.cell.r! > 0 ? '+' : ''}${secondCross.cell.r!.toFixed(2)} (${secondCross.cell.pBand}), pointing to structural alignment between workforce outcomes and employee-reported barriers.`,
      summaryFr: `Le croisement des données ${mx.family.toUpperCase()} et ${my.family.toUpperCase()} sur ${secondCross.cell.n} organisations révèle r = ${secondCross.cell.r! > 0 ? '+' : ''}${secondCross.cell.r!.toFixed(2)} (${secondCross.cell.pBand}).`,
      statLabel: `r = ${secondCross.cell.r! > 0 ? '+' : ''}${secondCross.cell.r!.toFixed(2)} · n = ${secondCross.cell.n}`,
      contextTag: 'Cross-Dataset Link',
      contextTagFr: 'Lien inter-jeux',
      action: {
        type: 'select_pair',
        label: 'Plot pair',
        labelFr: 'Tracer la paire',
        xMetricId: mx.id,
        yMetricId: my.id,
      },
    });
  }

  // 3. Statistical Anomaly Detection (z-score outlier across Q65 Discrimination, SNPS Staffing Bias, or WFA Gap)
  const anomalyMetrics: Array<{ id: string; higherIsBad: boolean; unit: string; en: string; fr: string }> = [
    { id: 'pses_q65', higherIsBad: true, unit: '%', en: 'discrimination rate (Q65)', fr: 'taux de discrimination (Q65)' },
    { id: 'snps_sta14a', higherIsBad: true, unit: '%', en: 'staffing bias rate (STA_14A)', fr: 'taux de préjugés en dotation (STA_14A)' },
    { id: 'wfa_gap', higherIsBad: false, unit: ' pp', en: 'WFA representation gap', fr: 'écart de représentation DMT' },
  ];

  let topAnomaly: {
    dept: DepartmentRecord;
    metric: (typeof anomalyMetrics)[number];
    value: number;
    avg: number;
    z: number;
    n: number;
  } | null = null;

  for (const am of anomalyMetrics) {
    const valid = filteredDepartments
      .map((d) => ({ dept: d, val: extractDepartmentMetric(d, am.id, filters.identityGroup, filters.year) }))
      .filter((item): item is { dept: DepartmentRecord; val: number } => item.val !== null);
    if (valid.length < 6) continue;
    const { mean: m, zScores } = computeZScores(valid.map((v) => v.val));
    for (let idx = 0; idx < valid.length; idx++) {
      const item = valid[idx];
      const z = zScores[idx];
      const badZ = am.higherIsBad ? z : -z;
      if (badZ >= 1.55 && (!topAnomaly || badZ > (topAnomaly.metric.higherIsBad ? topAnomaly.z : -topAnomaly.z))) {
        topAnomaly = {
          dept: item.dept,
          metric: am,
          value: item.val,
          avg: m,
          z,
          n: valid.length,
        };
      }
    }
  }

  if (topAnomaly) {
    const { dept, metric, value, avg, z, n } = topAnomaly;
    const diff = Number((value - avg).toFixed(1));
    insights.push({
      id: `anom-${dept.id}-${metric.id}`,
      category: 'anomaly',
      severity: Math.abs(z) >= 2.2 ? 'critical' : 'elevated',
      headline: `Statistical outlier: ${dept.acronym || dept.name} on ${metric.en}`,
      headlineFr: `Anomalie statistique : ${dept.acronym || dept.nameFr} sur ${metric.fr}`,
      summary: `For ${groupEn}, ${dept.name} records ${value}${metric.unit} versus a filtered mean of ${avg.toFixed(1)}${metric.unit} (${diff > 0 ? '+' : ''}${diff} points, z = ${z > 0 ? '+' : ''}${z.toFixed(2)} across ${n} organizations).`,
      summaryFr: `Pour ${groupFr}, ${dept.nameFr} affiche ${value}${metric.unit} contre une moyenne de ${avg.toFixed(1)}${metric.unit} (${diff > 0 ? '+' : ''}${diff} points, z = ${z > 0 ? '+' : ''}${z.toFixed(2)} sur ${n} organisations).`,
      statLabel: `z = ${z > 0 ? '+' : ''}${z.toFixed(2)} · ${value}${metric.unit} vs ${avg.toFixed(1)}${metric.unit} avg`,
      contextTag: `Anomaly · ${dept.sector}`,
      contextTagFr: `Anomalie · ${dept.sector}`,
      action: {
        type: 'open_dept',
        label: 'Open department dossier',
        labelFr: 'Ouvrir le dossier',
        deptId: dept.id,
      },
    });
  }

  // 4. Sector-Level Barrier Comparison (when viewing All sectors)
  const sectorRollups = buildSectorRollups(filteredDepartments, filters.identityGroup, filters.year);
  if (sectorRollups.length >= 2) {
    const withDisc = sectorRollups.filter((s) => s.avgDiscriminationQ65 !== null);
    if (withDisc.length >= 2) {
      const worst = withDisc[0];
      const best = withDisc[withDisc.length - 1];
      const spread = Number(((worst.avgDiscriminationQ65 ?? 0) - (best.avgDiscriminationQ65 ?? 0)).toFixed(1));
      if (spread >= 1.5) {
        insights.push({
          id: `sector-${worst.sector}`,
          category: 'sector',
          severity: spread >= 4.5 ? 'critical' : 'elevated',
          headline: `${worst.sector} shows highest sector discrimination rate`,
          headlineFr: `${worst.sector} présente le taux de discrimination sectoriel le plus élevé`,
          summary: `Across ${worst.deptCount} departments (${worst.totalEmployees.toLocaleString()} employees), ${worst.sector} averages ${worst.avgDiscriminationQ65}% on PSES Q65${worst.avgStaffingBiasSta14a !== null ? ` and ${worst.avgStaffingBiasSta14a}% on SNPS staffing bias` : ''}—${spread} pp higher than ${best.sector} (${best.avgDiscriminationQ65}%).`,
          summaryFr: `Sur ${worst.deptCount} ministères (${worst.totalEmployees.toLocaleString()} employés), ${worst.sector} atteint en moyenne ${worst.avgDiscriminationQ65} % au SAFF Q65, soit ${spread} pp de plus que ${best.sector} (${best.avgDiscriminationQ65} %).`,
          statLabel: `${worst.avgDiscriminationQ65}% Q65 · +${spread} pp sector spread`,
          contextTag: 'Sector Structural Gap',
          contextTagFr: 'Écart structurel sectoriel',
          action: {
            type: 'switch_view',
            label: 'Compare sectors & branches',
            labelFr: 'Comparer secteurs et directions',
            view: 'branches',
          },
        });
      }
    }
  }

  // 5. Hidden Branch-Level Hotspot
  const branchCandidates = filteredDepartments
    .filter((d) => d.branchSummary && d.branchSummary.maxGapPP !== null && d.psesAll?.Q65 != null)
    .map((d) => {
      const gMeta = IDENTITY_GROUPS.find((g) => g.key === filters.identityGroup)!;
      const rows =
        filters.identityGroup === 'all'
          ? d.branchSummary!.rows
          : d.branchSummary!.rows.filter((r) =>
              gMeta.branchGroupNames.some((bn) => r.group.toLowerCase() === bn.toLowerCase())
            );
      const peak = [...rows].sort((a, b) => b.gapPP - a.gapPP)[0];
      return peak ? { dept: d, peak, deptHeadlineQ65: d.psesAll!.Q65 } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => b.peak.gapPP - a.peak.gapPP);

  if (branchCandidates.length > 0) {
    const topB = branchCandidates[0];
    insights.push({
      id: `branch-${topB.dept.id}-${topB.peak.branchId}`,
      category: 'branch',
      severity: topB.peak.gapPP >= 25 ? 'critical' : 'elevated',
      headline: `Hidden branch spike inside ${topB.dept.acronym || topB.dept.name}`,
      headlineFr: `Pic caché dans une direction de ${topB.dept.acronym || topB.dept.nameFr}`,
      summary: `While ${topB.dept.name} reports an overall Q65 discrimination rate of ${topB.deptHeadlineQ65}%, "${topB.peak.branchEn}" reaches ${topB.peak.groupPct}% for ${topB.peak.group} vs. ${topB.peak.otherPct}% for peers (+${topB.peak.gapPP} pp branch gap).`,
      summaryFr: `Alors que ${topB.dept.nameFr} affiche un taux global Q65 de ${topB.deptHeadlineQ65} %, « ${topB.peak.branchFr} » atteint ${topB.peak.groupPct} % pour ${topB.peak.group} contre ${topB.peak.otherPct} % (+${topB.peak.gapPP} pp).`,
      statLabel: `+${topB.peak.gapPP} pp branch gap · ${topB.peak.groupPct}% vs ${topB.peak.otherPct}%`,
      contextTag: 'Within-Department Dispersion',
      contextTagFr: 'Dispersion intra-ministérielle',
      action: {
        type: 'open_dept',
        label: 'Inspect branch data',
        labelFr: 'Inspecter les directions',
        deptId: topB.dept.id,
      },
    });
  }

  // 6. Pay Equity & Longitudinal Timeline Signal
  const latestSal = snapshot.salaryMedians[snapshot.salaryMedians.length - 1];
  const latestTopDI = snapshot.salaryDI.find(
    (r) => r.year === latestSal?.year && r.quintileLabel === 'Top 20th'
  );
  if (latestSal && latestSal.nonVm && latestSal.black && latestTopDI) {
    const blackPayGap = latestSal.nonVm - latestSal.black;
    const indPayGap = latestSal.indigenous ? latestSal.nonVm - latestSal.indigenous : null;
    insights.push({
      id: `timeline-pay-${latestSal.year}`,
      category: 'timeline',
      severity: 'elevated',
      headline: `${latestSal.year} pay disproportionality persists in top salary quintile`,
      headlineFr: `La disproportionnalité salariale persiste dans le quintile supérieur (${latestSal.year})`,
      summary: `In ${latestSal.year}, Black public servants earned a median of $${latestSal.black.toLocaleString()}—$${blackPayGap.toLocaleString()} below non-visible minority peers ($${latestSal.nonVm.toLocaleString()})—with a top-20% salary Disproportionality Index of ${latestTopDI.diBlack?.toFixed(2)} (parity = 1.00)${indPayGap ? `, while Indigenous employees trailed by $${indPayGap.toLocaleString()}` : ''}.`,
      summaryFr: `En ${latestSal.year}, les employés noirs gagnaient un salaire médian de ${latestSal.black.toLocaleString()} $, soit ${blackPayGap.toLocaleString()} $ de moins que les pairs non-minorités visibles (${latestSal.nonVm.toLocaleString()} $), avec un indice de disproportionnalité de ${latestTopDI.diBlack?.toFixed(2)} dans le quintile supérieur.`,
      statLabel: `DI = ${latestTopDI.diBlack?.toFixed(2)} · -$${blackPayGap.toLocaleString()} median gap`,
      contextTag: `Pay Equity · 2017–${latestSal.year}`,
      contextTagFr: `Équité salariale · 2017–${latestSal.year}`,
      action: {
        type: 'switch_view',
        label: 'Open timelines & pay',
        labelFr: 'Voir les tendances',
        view: 'timelines',
      },
    });
  }

  return insights;
}

export function buildFilteredCsv(
  departments: DepartmentRecord[],
  group: IdentityGroupKey,
  year: number
): string {
  const headers = [
    'Department',
    'Acronym',
    'Sector',
    'Employees_2025',
    `Representation_${group}_${year}_pct`,
    `WFA_Gap_${group}_${year}_pp`,
    `PSES_Discrimination_Q65_${group}_pct`,
    `PSES_Harassment_Q58_${group}_pct`,
    `PSES_Recourse_Safety_Q42_${group}_pct`,
    `PSES_Promotion_Q45_${group}_pct`,
    `SNPS_Staffing_Bias_STA14A_${group}_pct`,
    `SNPS_Bias_Reduction_STA13_${group}_pct`,
    'Branch_Peak_Q65_Gap_pp',
  ];

  const escape = (v: string | number | null) => {
    if (v === null || v === undefined) return '';
    const s = String(v);
    return s.includes(',') || s.includes('"') || s.includes('\n')
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };

  const rows = departments.map((d) =>
    [
      d.name,
      d.acronym,
      d.sector,
      d.employees,
      extractDepartmentMetric(d, 'rep', group, year),
      extractDepartmentMetric(d, 'wfa_gap', group, year),
      extractDepartmentMetric(d, 'pses_q65', group, year),
      extractDepartmentMetric(d, 'pses_q58', group, year),
      extractDepartmentMetric(d, 'pses_q42', group, year),
      extractDepartmentMetric(d, 'pses_q45', group, year),
      extractDepartmentMetric(d, 'snps_sta14a', group, year),
      extractDepartmentMetric(d, 'snps_sta13', group, year),
      extractDepartmentMetric(d, 'branch_max_gap', group, year),
    ]
      .map(escape)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}
