/**
 * Pure, deterministic analytical engine for the GC Equity
 * Disproportionality Index (DI), Salary Distribution & Career Equity Suite.
 *
 * Original DI research attribution:
 *   Catalina Albury, Dr. Martin Nicholas, Brittny Vongdara, and Shamir Kanji
 *   https://employment-equity.github.io/ (MIT License for original website code;
 *   underlying salary distribution data from Treasury Board of Canada Secretariat).
 *
 * GC Equity independent extensions:
 *   Cross-dataset compatibility checker, Pearson/Spearman exploratory correlations,
 *   18-subgroup 2025 salary distribution integration, 9-stage career-lifecycle
 *   evidence convergence, and 72-indicator coverage & evidence-gap register.
 */
import { GcEquitySnapshot, Language } from '../types/equity';
import { buildCsvFromRows } from './csvDownload';

export type DiGroupKey = 'all' | 'nonVm' | 'vm' | 'black' | 'indigenous' | 'pwd';

export interface DiGroupMeta {
  key: DiGroupKey;
  en: string;
  fr: string;
  shortEn: string;
  shortFr: string;
  origin: 'original_team' | 'gc_equity_extension';
  color: string;
  noteEn?: string;
  noteFr?: string;
}

export const DI_GROUPS: DiGroupMeta[] = [
  {
    key: 'all',
    en: 'All CPA Employees (Benchmark)',
    fr: 'Tous les employés de l’APC (repère)',
    shortEn: 'All CPA',
    shortFr: 'Tous APC',
    origin: 'original_team',
    color: '#173044',
  },
  {
    key: 'black',
    en: 'Black Employees',
    fr: 'Employés noirs',
    shortEn: 'Black',
    shortFr: 'Noirs',
    origin: 'original_team',
    color: '#B23844',
  },
  {
    key: 'vm',
    en: 'Visible Minorities (Racialized)',
    fr: 'Minorités visibles (racisés)',
    shortEn: 'Visible Minorities',
    shortFr: 'Min. visibles',
    origin: 'original_team',
    color: '#2D6099',
  },
  {
    key: 'indigenous',
    en: 'Indigenous Peoples',
    fr: 'Autochtones',
    shortEn: 'Indigenous',
    shortFr: 'Autochtones',
    origin: 'original_team',
    color: '#1f6b58',
  },
  {
    key: 'pwd',
    en: 'Persons with Disabilities',
    fr: 'Personnes en situation de handicap',
    shortEn: 'Disabilities',
    shortFr: 'Handicap',
    origin: 'original_team',
    color: '#8a5a0a',
  },
  {
    key: 'nonVm',
    en: 'Non-Visible Minorities (not equivalent to White)',
    fr: 'Non-minorités visibles (non équivalent aux personnes blanches)',
    shortEn: 'Non-VM',
    shortFr: 'Non-MV',
    origin: 'original_team',
    color: '#62788a',
    noteEn:
      'Includes employees who did not self-identify as a visible minority (including Indigenous employees and non-respondents). Do not equate with White employees.',
    noteFr:
      'Inclut les personnes ne s’étant pas auto-identifiées comme minorité visible (y compris les Autochtones et non-répondants). Ne pas assimiler aux personnes blanches.',
  },
];

/**
 * Published Statistics Canada Annual Average CPI (All-items, 2002 = 100)
 * used strictly for optional nominal vs. constant-2025-dollar comparison.
 * Source: Statistics Canada Table 18-10-0005-01.
 */
export const CANADA_CPI_ANNUAL: Record<number, number> = {
  2017: 130.4,
  2018: 133.4,
  2019: 136.0,
  2020: 137.0,
  2021: 141.6,
  2022: 151.2,
  2023: 157.1,
  2024: 160.8,
  2025: 164.0,
};

export interface SalaryBandBoundaryAudit {
  year: number;
  bottomBand: string;
  topBand: string;
  labelFlagsEn: string[];
  labelFlagsFr: string[];
}

export function auditSalaryBandBoundaries(snapshot: GcEquitySnapshot): SalaryBandBoundaryAudit[] {
  const years = [...new Set(snapshot.salaryDI.map((r) => r.year))].sort((a, b) => a - b);
  return years.map((year) => {
    const rows = snapshot.salaryDI.filter((r) => r.year === year && r.quintile !== 'All ranges');
    const bottom = rows[0]?.quintile || '';
    const top = rows[rows.length - 1]?.quintile || '';
    const labelFlagsEn: string[] = [];
    const labelFlagsFr: string[] = [];

    for (const r of rows) {
      if (r.rangeLabel && /[a-z]/.test(r.rangeLabel) && r.rangeLabel.toLowerCase().includes('k')) {
        labelFlagsEn.push(
          `Published short label "${r.rangeLabel}" uses lowercase "k" (preserved verbatim from source table).`
        );
        labelFlagsFr.push(
          `L’étiquette publiée « ${r.rangeLabel} » utilise un « k » minuscule (conservée telle quelle de la source).`
        );
      }
    }
    if (year === 2020) {
      labelFlagsEn.push('Salary quintile cut-offs shifted upward from 2017–2019 thresholds (<$55K / >$95K → <$60K / >$100K).');
      labelFlagsFr.push('Les seuils des quintiles salariaux ont augmenté par rapport à 2017–2019 (<55 k$ / >95 k$ → <60 k$ / >100 k$).');
    }
    if (year === 2024) {
      labelFlagsEn.push('Bottom quintile boundary shifted to <$70,000 and top quintile shifted to >$110,000 following collective agreements.');
      labelFlagsFr.push('Le quintile inférieur est passé à <70 000 $ et le supérieur à >110 000 $ après les conventions collectives.');
    }
    if (year === 2025) {
      labelFlagsEn.push('Top quintile boundary rose to >$115,000 ($100K–$114,999 in 4th quintile); compare quintile positions rather than fixed dollar brackets across years.');
      labelFlagsFr.push('Le quintile supérieur est passé à >115 000 $; comparez les positions par quintile plutôt que des tranches fixes en dollars.');
    }

    return { year, bottomBand: bottom, topBand: top, labelFlagsEn, labelFlagsFr };
  });
}

export interface SalaryDistributionRow {
  year: number;
  quintile: string;
  rangeLabel: string;
  quintileLabel: string;
  tierPosition: 'lower' | 'middle' | 'upper';
  values: Record<
    DiGroupKey,
    {
      di: number | null;
      pct: number | null;
      estimatedCount: number | null;
      dataStatus: 'published' | 'derived_estimate';
    }
  >;
}

/**
 * Estimates CPA headcount denominators for 2025 (from published TBS CPA 2025 benchmark)
 * so users viewing estimated counts always see the exact denominator and "estimated" badge.
 */
function getEstimatedCpaGroupHeadcount(
  snapshot: GcEquitySnapshot,
  group: DiGroupKey,
  year: number
): number | null {
  if (year !== 2025) return null;
  const cpa = snapshot.publicServiceBenchmark.cpa;
  if (!cpa?.n) return null;
  if (group === 'all') return cpa.n;
  if (group === 'black') return Math.round((cpa.n * cpa.black) / 100);
  if (group === 'vm') return Math.round((cpa.n * cpa.v) / 100);
  if (group === 'indigenous') return Math.round((cpa.n * cpa.i) / 100);
  if (group === 'pwd') return Math.round((cpa.n * cpa.d) / 100);
  if (group === 'nonVm') return Math.round((cpa.n * (100 - cpa.v)) / 100);
  return null;
}

export function buildSalaryDistributionSeries(
  snapshot: GcEquitySnapshot,
  year: number
): SalaryDistributionRow[] {
  const rows = snapshot.salaryDI.filter((r) => r.year === year && r.quintile !== 'All ranges');
  return rows.map((row, idx) => {
    const tierPosition: 'lower' | 'middle' | 'upper' =
      idx <= 1 ? 'lower' : idx === 2 ? 'middle' : 'upper';

    // Recover implied All-CPA share from published perBlack / diBlack when available (or perNonVm / diNonVm)
    const impliedAllPct =
      row.diBlack != null && row.diBlack > 0 && row.perBlack != null && row.perBlack > 0
        ? Number((row.perBlack / row.diBlack).toFixed(2))
        : row.diNonVm != null && row.diNonVm > 0 && row.perNonVm != null && row.perNonVm > 0
        ? Number((row.perNonVm / row.diNonVm).toFixed(2))
        : 20.0;

    const makeEntry = (
      group: DiGroupKey,
      di: number | null,
      pct: number | null,
      isDerivedPct = false
    ) => {
      const denom = getEstimatedCpaGroupHeadcount(snapshot, group, year);
      const estimatedCount =
        denom !== null && pct !== null ? Math.round((denom * pct) / 100) : null;
      return {
        di,
        pct,
        estimatedCount,
        dataStatus: isDerivedPct ? ('derived_estimate' as const) : ('published' as const),
      };
    };

    return {
      year,
      quintile: row.quintile,
      rangeLabel: row.rangeLabel,
      quintileLabel: row.quintileLabel,
      tierPosition,
      values: {
        all: makeEntry('all', 1.0, impliedAllPct, true),
        black: makeEntry('black', row.diBlack, row.perBlack),
        vm: makeEntry('vm', row.diVm, row.perVm),
        indigenous: makeEntry('indigenous', row.diIndigenous, row.perIndigenous),
        pwd: makeEntry('pwd', row.diPwd, row.perPwd),
        nonVm: makeEntry('nonVm', row.diNonVm, row.perNonVm),
      },
    };
  });
}

export interface SubgroupSalaryBandRow {
  group: string;
  under50k: number | null;
  b50to75k: number | null;
  b75to100k: number | null;
  over100k: number | null;
  diUnder75k: number | null;
  diOver100k: number | null;
  hasSuppression: boolean;
}

/**
 * GC Equity extension: 2025 4-tier TBS CPA salary bands across 18 equity & racialized/Indigenous subgroups,
 * preserving official suppressed `null` cells without reconstructing confidential counts.
 */
export function buildSubgroupSalaryBands(snapshot: GcEquitySnapshot): SubgroupSalaryBandRow[] {
  const raw = snapshot.publicServiceBenchmark.salaryBands || [];
  const allRow = raw.find((r) => String(r[0]).toLowerCase() === 'all employees');
  const allUnder75 =
    allRow && typeof allRow[1] === 'number' && typeof allRow[2] === 'number'
      ? allRow[1] + allRow[2]
      : 29.0;
  const allOver100 = allRow && typeof allRow[4] === 'number' ? allRow[4] : 41.5;

  return raw.map((entry) => {
    const group = String(entry[0]);
    const u50 = typeof entry[1] === 'number' ? entry[1] : null;
    const b50 = typeof entry[2] === 'number' ? entry[2] : null;
    const b75 = typeof entry[3] === 'number' ? entry[3] : null;
    const o100 = typeof entry[4] === 'number' ? entry[4] : null;
    const diUnder75k =
      u50 !== null && b50 !== null && allUnder75 > 0
        ? Number(((u50 + b50) / allUnder75).toFixed(2))
        : null;
    const diOver100k =
      o100 !== null && allOver100 > 0 ? Number((o100 / allOver100).toFixed(2)) : null;

    return {
      group,
      under50k: u50,
      b50to75k: b50,
      b75to100k: b75,
      over100k: o100,
      diUnder75k,
      diOver100k,
      hasSuppression: u50 === null || b50 === null || b75 === null || o100 === null,
    };
  });
}

export type DiInterpretationTone =
  | 'high_concentration_lower'
  | 'high_concentration_upper'
  | 'low_concentration_upper'
  | 'low_concentration_lower'
  | 'proportional';

export interface DiHeatmapCell {
  di: number;
  pct: number;
  tierPosition: 'lower' | 'middle' | 'upper';
  tone: DiInterpretationTone;
  symbol: string;
}

export function classifyDiCell(di: number, tierPosition: 'lower' | 'middle' | 'upper'): {
  tone: DiInterpretationTone;
  symbol: string;
} {
  const delta = Number(Math.abs(di - 1.0).toFixed(4));
  if (delta <= 0.05) {
    return { tone: 'proportional', symbol: '●' };
  }
  if (di > 1.05) {
    if (tierPosition === 'lower') {
      return { tone: 'high_concentration_lower', symbol: di >= 1.2 ? '▲▲' : '▲' };
    }
    return { tone: 'high_concentration_upper', symbol: di >= 1.15 ? '▲▲' : '▲' };
  }
  if (tierPosition === 'upper') {
    return { tone: 'low_concentration_upper', symbol: di <= 0.8 ? '▼▼' : '▼' };
  }
  return { tone: 'low_concentration_lower', symbol: di <= 0.85 ? '▼▼' : '▼' };
}

export interface DiHeatmapGrid {
  mode: 'groups_by_band' | 'years_by_band';
  columns: Array<{ key: string; label: string; subLabel: string; tierPosition: 'lower' | 'middle' | 'upper' }>;
  rows: Array<{
    key: string;
    labelEn: string;
    labelFr: string;
    cells: DiHeatmapCell[];
  }>;
}

export function buildDiHeatmap(
  snapshot: GcEquitySnapshot,
  mode: 'groups_by_band' | 'years_by_band',
  year: number,
  groupKey: DiGroupKey
): DiHeatmapGrid {
  if (mode === 'groups_by_band') {
    const dist = buildSalaryDistributionSeries(snapshot, year);
    const columns = dist.map((d) => ({
      key: d.quintile,
      label: d.rangeLabel,
      subLabel: d.quintileLabel,
      tierPosition: d.tierPosition,
    }));
    const targetGroups = DI_GROUPS.filter((g) => g.key !== 'all');
    const rows = targetGroups.map((g) => ({
      key: g.key,
      labelEn: g.shortEn,
      labelFr: g.shortFr,
      cells: dist.map((d) => {
        const entry = d.values[g.key];
        const di = entry.di ?? 1.0;
        const pct = entry.pct ?? 0;
        const cls = classifyDiCell(di, d.tierPosition);
        return { di, pct, tierPosition: d.tierPosition, ...cls };
      }),
    }));
    return { mode, columns, rows };
  }

  // Years (2017–2025) × Quintile Positions (Bottom 20th → Top 20th)
  const years = [...new Set(snapshot.salaryDI.map((r) => r.year))].sort((a, b) => a - b);
  const quintileSlots: Array<{ label: string; subLabel: string; tierPosition: 'lower' | 'middle' | 'upper' }> = [
    { label: 'Bottom 20th', subLabel: 'Q1 (Lowest)', tierPosition: 'lower' },
    { label: '20th to 40th', subLabel: 'Q2 (Lower-Mid)', tierPosition: 'lower' },
    { label: '40th to 60th', subLabel: 'Q3 (Middle)', tierPosition: 'middle' },
    { label: '60th to 80th', subLabel: 'Q4 (Upper-Mid)', tierPosition: 'upper' },
    { label: 'Top 20th', subLabel: 'Q5 (Highest)', tierPosition: 'upper' },
  ];
  const columns = quintileSlots.map((q) => ({ key: q.label, ...q }));
  const rows = years.map((yr) => {
    const dist = buildSalaryDistributionSeries(snapshot, yr);
    return {
      key: String(yr),
      labelEn: String(yr),
      labelFr: String(yr),
      cells: dist.slice(0, 5).map((d, idx) => {
        const entry = d.values[groupKey];
        const di = entry.di ?? 1.0;
        const pct = entry.pct ?? 0;
        const tierPos = quintileSlots[idx]?.tierPosition ?? d.tierPosition;
        const cls = classifyDiCell(di, tierPos);
        return { di, pct, tierPosition: tierPos, ...cls };
      }),
    };
  });
  return { mode, columns, rows };
}

export interface HistoricalSalaryTrendPoint {
  year: number;
  allMedian: number;
  groupMedian: number;
  dollarGap: number;
  pctGap: number;
  bottom20Di: number | null;
  top20Di: number | null;
  bottom20Pct: number | null;
  top20Pct: number | null;
}

export function buildHistoricalSalaryTrends(
  snapshot: GcEquitySnapshot,
  groupKey: DiGroupKey,
  inflationAdjusted2025 = false
): HistoricalSalaryTrendPoint[] {
  const baseCpi = CANADA_CPI_ANNUAL[2025] || 164.0;
  return snapshot.salaryMedians.map((row) => {
    const factor = inflationAdjusted2025 ? baseCpi / (CANADA_CPI_ANNUAL[row.year] || baseCpi) : 1;
    const rawAll = row.all ?? 0;
    const allMedian = Math.round(rawAll * factor);
    const rawGroup =
      groupKey === 'all'
        ? row.all
        : groupKey === 'black'
        ? row.black
        : groupKey === 'vm'
        ? row.vm
        : groupKey === 'indigenous'
        ? row.indigenous
        : groupKey === 'pwd'
        ? row.pwd
        : row.nonVm;
    const groupMedian = Math.round((rawGroup ?? rawAll) * factor);
    const dollarGap = groupMedian - allMedian;
    const pctGap = allMedian > 0 ? Number(((dollarGap / allMedian) * 100).toFixed(1)) : 0;

    const dist = buildSalaryDistributionSeries(snapshot, row.year);
    const bottom = dist[0]?.values[groupKey];
    const top = dist[dist.length - 1]?.values[groupKey];

    return {
      year: row.year,
      allMedian,
      groupMedian,
      dollarGap,
      pctGap,
      bottom20Di: bottom?.di ?? null,
      top20Di: top?.di ?? null,
      bottom20Pct: bottom?.pct ?? null,
      top20Pct: top?.pct ?? null,
    };
  });
}

// ---------------------------------------------------------------------------
// Cross-Dataset Compatibility Checker & Exploratory Correlation Engine
// ---------------------------------------------------------------------------

export type CompatibilityStatus = 'statistical' | 'descriptive' | 'incompatible';

export type IndicatorScope =
  | 'cpa_subgroup_2025'
  | 'cpa_timeseries_2017_2025'
  | 'psc_timeseries_2017_2023'
  | 'cpa_equity_group_2025'
  | 'departmental_org_level';

export interface CrossDatasetIndicator {
  id: string;
  labelEn: string;
  labelFr: string;
  domainEn: string;
  domainFr: string;
  scope: IndicatorScope;
  unit: 'DI' | '%' | '$' | 'ratio' | 'pp';
  sourceEn: string;
  sourceFr: string;
  referenceYears: string;
  freshness: 'current' | 'historical' | 'awaiting_release';
  origin: 'official_published' | 'original_research_team' | 'gc_equity_calculated';
  suggestedRelatedIds: string[];
}

export const CAREER_EQUITY_INDICATORS: CrossDatasetIndicator[] = [
  {
    id: 'di_over100k_subgroup',
    labelEn: 'High-Salary Tier DI ($100K+ vs. All CPA, 18 subgroups)',
    labelFr: 'ID tranche salariale élevée (100 k$+ c. APC, 18 sous-groupes)',
    domainEn: 'Salary & Disproportionality (CPA)',
    domainFr: 'Salaire et disproportionnalité (APC)',
    scope: 'cpa_subgroup_2025',
    unit: 'DI',
    sourceEn: 'TBS Employment Equity CPA Salary Bands (2025) · GC Equity DI calculation',
    sourceFr: 'Tranches salariales APC ÉE du SCT (2025) · Calcul ID Équité-GC',
    referenceYears: '2025',
    freshness: 'current',
    origin: 'gc_equity_calculated',
    suggestedRelatedIds: ['exec_to_workforce_ratio_subgroup', 'workforce_share_subgroup', 'di_under75k_subgroup'],
  },
  {
    id: 'di_under75k_subgroup',
    labelEn: 'Lower-Salary Tier DI (<$75K vs. All CPA, 18 subgroups)',
    labelFr: 'ID tranche salariale inférieure (<75 k$ c. APC, 18 sous-groupes)',
    domainEn: 'Salary & Disproportionality (CPA)',
    domainFr: 'Salaire et disproportionnalité (APC)',
    scope: 'cpa_subgroup_2025',
    unit: 'DI',
    sourceEn: 'TBS Employment Equity CPA Salary Bands (2025) · GC Equity DI calculation',
    sourceFr: 'Tranches salariales APC ÉE du SCT (2025) · Calcul ID Équité-GC',
    referenceYears: '2025',
    freshness: 'current',
    origin: 'gc_equity_calculated',
    suggestedRelatedIds: ['exec_to_workforce_ratio_subgroup', 'di_over100k_subgroup'],
  },
  {
    id: 'exec_to_workforce_ratio_subgroup',
    labelEn: 'Executive-to-Workforce Representation Ratio (EX ÷ Staff, racialized subgroups)',
    labelFr: 'Ratio représentation cadres / effectif (EX ÷ personnel, sous-groupes racisés)',
    domainEn: 'Representation & Hierarchy (CPA)',
    domainFr: 'Représentation et hiérarchie (APC)',
    scope: 'cpa_subgroup_2025',
    unit: 'ratio',
    sourceEn: 'TBS Employment Equity Executive Representation (2025)',
    sourceFr: 'Représentation des cadres ÉE du SCT (2025)',
    referenceYears: '2025',
    freshness: 'current',
    origin: 'official_published',
    suggestedRelatedIds: ['di_over100k_subgroup', 'di_under75k_subgroup'],
  },
  {
    id: 'workforce_share_subgroup',
    labelEn: 'Overall CPA Workforce Share (%, disaggregated subgroups)',
    labelFr: 'Part globale de l’effectif APC (%, sous-groupes désagrégés)',
    domainEn: 'Representation & Hierarchy (CPA)',
    domainFr: 'Représentation et hiérarchie (APC)',
    scope: 'cpa_subgroup_2025',
    unit: '%',
    sourceEn: 'TBS Employment Equity Workforce Snapshot (2025)',
    sourceFr: 'Portrait de l’effectif ÉE du SCT (2025)',
    referenceYears: '2025',
    freshness: 'current',
    origin: 'official_published',
    suggestedRelatedIds: ['exec_to_workforce_ratio_subgroup', 'di_over100k_subgroup'],
  },
  {
    id: 'di_top20_time',
    labelEn: 'Top-20th Salary Quintile DI over Time (2017–2025)',
    labelFr: 'ID du quintile salarial supérieur dans le temps (2017–2025)',
    domainEn: 'Historical Salary DI (CPA)',
    domainFr: 'ID salarial historique (APC)',
    scope: 'cpa_timeseries_2017_2025',
    unit: 'DI',
    sourceEn: 'Employment Equity Research Team (Albury, Nicholas, Vongdara & Kanji) / TBS',
    sourceFr: 'Équipe de recherche Équité en matière d’emploi / SCT',
    referenceYears: '2017–2025',
    freshness: 'current',
    origin: 'original_research_team',
    suggestedRelatedIds: ['median_gap_pct_time', 'psc_appointments_time', 'di_bottom20_time'],
  },
  {
    id: 'di_bottom20_time',
    labelEn: 'Bottom-20th Salary Quintile DI over Time (2017–2025)',
    labelFr: 'ID du quintile salarial inférieur dans le temps (2017–2025)',
    domainEn: 'Historical Salary DI (CPA)',
    domainFr: 'ID salarial historique (APC)',
    scope: 'cpa_timeseries_2017_2025',
    unit: 'DI',
    sourceEn: 'Employment Equity Research Team / TBS CPA Salary Distributions',
    sourceFr: 'Équipe de recherche Équité en matière d’emploi / SCT',
    referenceYears: '2017–2025',
    freshness: 'current',
    origin: 'original_research_team',
    suggestedRelatedIds: ['di_top20_time', 'median_gap_pct_time', 'psc_appointments_time'],
  },
  {
    id: 'median_gap_pct_time',
    labelEn: 'Estimated Median Salary Gap vs. All CPA (%, 2017–2025)',
    labelFr: 'Écart de salaire médian estimé c. APC (%, 2017–2025)',
    domainEn: 'Historical Salary DI (CPA)',
    domainFr: 'ID salarial historique (APC)',
    scope: 'cpa_timeseries_2017_2025',
    unit: '%',
    sourceEn: 'Employment Equity Research Team / TBS CPA Salary Medians',
    sourceFr: 'Équipe de recherche Équité en matière d’emploi / SCT',
    referenceYears: '2017–2025',
    freshness: 'current',
    origin: 'original_research_team',
    suggestedRelatedIds: ['di_top20_time', 'psc_appointments_time'],
  },
  {
    id: 'psc_appointments_time',
    labelEn: 'PSC Appointment Share over Time (%, 2017–2023)',
    labelFr: 'Part des nominations CFP dans le temps (%, 2017–2023)',
    domainEn: 'Staffing & Recruitment (PSEA)',
    domainFr: 'Dotation et recrutement (LEFP)',
    scope: 'psc_timeseries_2017_2023',
    unit: '%',
    sourceEn: 'Public Service Commission Annual Staffing Timeline (2013–2023)',
    sourceFr: 'Chronologie annuelle de dotation de la CFP (2013–2023)',
    referenceYears: '2017–2023',
    freshness: 'awaiting_release',
    origin: 'official_published',
    suggestedRelatedIds: ['di_top20_time', 'median_gap_pct_time'],
  },
  {
    id: 'pses_group_discrimination_2024',
    labelEn: 'PSES 2024 Workplace Discrimination by Equity Group (CPA-wide)',
    labelFr: 'Discrimination au travail SAFF 2024 par groupe d’équité (APC)',
    domainEn: 'Workplace Experiences (PSES 2024)',
    domainFr: 'Expériences en milieu de travail (SAFF 2024)',
    scope: 'cpa_equity_group_2025',
    unit: '%',
    sourceEn: 'Public Service Employee Survey (PSES 2024)',
    sourceFr: 'Sondage auprès des fonctionnaires fédéraux (SAFF 2024)',
    referenceYears: '2024',
    freshness: 'current',
    origin: 'official_published',
    suggestedRelatedIds: ['di_top20_time', 'di_bottom20_time'],
  },
  {
    id: 'dept_pses_discrimination',
    labelEn: 'Department-Level Discrimination (PSES 2024, 60 individual departments)',
    labelFr: 'Discrimination par ministère (SAFF 2024, 60 ministères individuels)',
    domainEn: 'Departmental Matrix (Org-Level)',
    domainFr: 'Matrice ministérielle (par organisation)',
    scope: 'departmental_org_level',
    unit: '%',
    sourceEn: 'PSES 2024 Organizational Results',
    sourceFr: 'Résultats organisationnels du SAFF 2024',
    referenceYears: '2024',
    freshness: 'current',
    origin: 'official_published',
    suggestedRelatedIds: ['pses_group_discrimination_2024'],
  },
];

export interface CompatibilityAssessment {
  status: CompatibilityStatus;
  titleEn: string;
  titleFr: string;
  reasonEn: string;
  reasonFr: string;
  caveatEn: string;
  caveatFr: string;
}

export function checkDatasetCompatibility(
  xIndicatorId: string,
  yIndicatorId: string,
  lagYears = 0
): CompatibilityAssessment {
  const x = CAREER_EQUITY_INDICATORS.find((i) => i.id === xIndicatorId);
  const y = CAREER_EQUITY_INDICATORS.find((i) => i.id === yIndicatorId);

  if (!x || !y) {
    return {
      status: 'incompatible',
      titleEn: 'Not comparable',
      titleFr: 'Non comparable',
      reasonEn: 'One or both selected indicators are not in the verified compatibility registry.',
      reasonFr: 'Un ou plusieurs indicateurs sélectionnés ne figurent pas dans le registre vérifié.',
      caveatEn: 'Choose two indicators from the registry to run a compatibility check.',
      caveatFr: 'Sélectionnez deux indicateurs du registre pour vérifier leur compatibilité.',
    };
  }

  if (x.id === y.id) {
    return {
      status: 'incompatible',
      titleEn: 'Not comparable (identical indicator)',
      titleFr: 'Non comparable (indicateur identique)',
      reasonEn: 'Select two distinct indicators rather than correlating a measure with itself.',
      reasonFr: 'Sélectionnez deux indicateurs distincts plutôt qu’une mesure avec elle-même.',
      caveatEn: 'Self-correlation is mathematically 1.00 and provides no cross-dataset insight.',
      caveatFr: 'L’autocorrélation vaut toujours 1,00 et n’apporte aucun éclairage croisé.',
    };
  }

  // Strict safeguard: NEVER correlate CPA-wide salary data with individual department-level records
  if (
    (x.scope === 'departmental_org_level' && y.scope !== 'departmental_org_level') ||
    (y.scope === 'departmental_org_level' && x.scope !== 'departmental_org_level')
  ) {
    return {
      status: 'incompatible',
      titleEn: 'Not comparable — incompatible population scope',
      titleFr: 'Non comparable — portée populationnelle incompatible',
      reasonEn:
        'Original salary DI distributions are published only at the Core Public Administration (CPA) aggregate level, whereas departmental indicators measure individual organizations. Assigning CPA-wide salary figures to individual departments would be invalid.',
      reasonFr:
        'Les distributions salariales (ID) sont publiées uniquement pour l’ensemble de l’APC, alors que les indicateurs ministériels mesurent des organisations individuelles. Attribuer les salaires de l’APC à des ministères précis serait invalide.',
      caveatEn:
        'Use the Departmental Full Matrix for org-to-org correlations, or compare CPA-wide subgroup/time-series indicators here.',
      caveatFr:
        'Utilisez la Matrice complète pour les corrélations entre ministères, ou comparez des indicateurs de l’APC ici.',
    };
  }

  // Subgroup-to-subgroup 2025 CPA (n = 10-12 non-overlapping racialized subgroups): Statistically comparable!
  if (x.scope === 'cpa_subgroup_2025' && y.scope === 'cpa_subgroup_2025') {
    return {
      status: 'statistical',
      titleEn: 'Suitable for statistical comparison (exploratory)',
      titleFr: 'Compatible pour comparaison statistique (exploratoire)',
      reasonEn:
        'Both indicators measure the same 2025 Core Public Administration (CPA) disaggregated equity subgroups with matching population scope and reference year.',
      reasonFr:
        'Les deux indicateurs mesurent les mêmes sous-groupes désagrégés de l’APC en 2025 avec une portée et une année de référence concordantes.',
      caveatEn:
        'Aggregate subgroup associations (n ≤ 12) are exploratory and do not establish causation or unequal pay for equivalent work. Suppressed cells (e.g., Korean/Japanese <$75K) are excluded, never set to zero.',
      caveatFr:
        'Les associations agrégées entre sous-groupes (n ≤ 12) sont exploratoires et n’établissent ni causalité ni inégalité salariale à travail égal. Les cellules supprimées sont exclues, jamais mises à zéro.',
    };
  }

  // Time-series CPA vs CPA (2017–2025, n = 9) or CPA vs PSC (2017–2023, n = 7; or lagged)
  const isTimeX = x.scope === 'cpa_timeseries_2017_2025' || x.scope === 'psc_timeseries_2017_2023';
  const isTimeY = y.scope === 'cpa_timeseries_2017_2025' || y.scope === 'psc_timeseries_2017_2023';
  if (isTimeX && isTimeY) {
    const involvesPsc =
      x.scope === 'psc_timeseries_2017_2023' || y.scope === 'psc_timeseries_2017_2023';
    if (lagYears > 0) {
      return {
        status: 'statistical',
        titleEn: `Suitable for exploratory lagged comparison (+${lagYears} yr lag)`,
        titleFr: `Compatible pour analyse exploratoire décalée (+${lagYears} an)`,
        reasonEn: `Matches earlier annual observations against salary outcomes ${lagYears} year(s) later over overlapping reference periods.`,
        reasonFr: `Associe les observations annuelles antérieures aux résultats salariaux ${lagYears} an(s) plus tard sur les années concordantes.`,
        caveatEn:
          'Short annual time series (n = 5–9) are vulnerable to shared historical trends and autocorrelation. Treat lagged results strictly as exploratory.',
        caveatFr:
          'Les séries annuelles courtes (n = 5–9) sont sensibles aux tendances communes et à l’autocorrélation. Interpréter comme strictement exploratoire.',
      };
    }
    return {
      status: 'statistical',
      titleEn: 'Suitable for statistical comparison (short annual series)',
      titleFr: 'Compatible pour comparaison statistique (série annuelle courte)',
      reasonEn: involvesPsc
        ? 'Matches overlapping annual observations (2017–2023) between PSEA/PSC staffing data and CPA salary DI outcomes.'
        : 'Matches 9 annual Core Public Administration observations (2017–2025) for the same selected equity group.',
      reasonFr: involvesPsc
        ? 'Associe les observations annuelles communes (2017–2023) entre la dotation CFP (LEFP) et l’ID salarial de l’APC.'
        : 'Associe 9 observations annuelles de l’APC (2017–2025) pour le même groupe d’équité sélectionné.',
      caveatEn:
        'Short time series can share macroeconomic trends or autocorrelation; report both Pearson r and Spearman ρ and never infer causation.',
      caveatFr:
        'Les séries courtes peuvent partager des tendances communes ou de l’autocorrélation; consulter r de Pearson et ρ de Spearman sans conclure à une causalité.',
    };
  }

  // Cross-group 2024 PSES vs 2025 CPA Salary DI (only 4–5 overlapping equity groups) -> Descriptive ONLY!
  return {
    status: 'descriptive',
    titleEn: 'Suitable for descriptive comparison only',
    titleFr: 'Compatible pour comparaison descriptive seulement',
    reasonEn:
      'These datasets cover overlapping designated equity groups (e.g., Black employees are a subgroup of Visible Minorities, and individuals belong to multiple groups) and/or different survey years (2024 PSES vs. 2025 TBS salary bands), with fewer than 6 independent groups.',
    reasonFr:
      'Ces jeux de données couvrent des groupes d’équité qui se chevauchent (ex. les employés noirs font partie des minorités visibles) ou des années différentes (SAFF 2024 c. salaires SCT 2025), avec trop peu de groupes indépendants pour une corrélation.',
    caveatEn:
      'Side-by-side values are displayed for transparent context without computing an invalid correlation coefficient.',
    caveatFr:
      'Les valeurs sont présentées côte à côte à titre descriptif sans calculer de coefficient de corrélation invalide.',
  };
}

export interface CrossDatasetObservation {
  label: string;
  x: number | null;
  y: number | null;
  note?: string;
}

export interface CrossDatasetComparisonResult {
  compatibility: CompatibilityAssessment;
  xIndicator: CrossDatasetIndicator;
  yIndicator: CrossDatasetIndicator;
  matchedCount: number;
  missingCount: number;
  pearsonR: number | null;
  spearmanRho: number | null;
  directionEn: string;
  directionFr: string;
  observations: CrossDatasetObservation[];
  missingNoteEn: string;
  missingNoteFr: string;
}

function computePearson(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 4) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let vx = 0;
  let vy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    num += dx * dy;
    vx += dx * dx;
    vy += dy * dy;
  }
  const denom = Math.sqrt(vx * vy);
  if (denom === 0) return null;
  return Number((num / denom).toFixed(3));
}

function rankArray(vals: number[]): number[] {
  const indexed = vals.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const ranks = new Array<number>(vals.length);
  let i = 0;
  while (i < indexed.length) {
    let j = i;
    while (j + 1 < indexed.length && indexed[j + 1].v === indexed[i].v) j++;
    const avgRank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) ranks[indexed[k].i] = avgRank;
    i = j + 1;
  }
  return ranks;
}

function computeSpearman(xs: number[], ys: number[]): number | null {
  if (xs.length < 4) return null;
  return computePearson(rankArray(xs), rankArray(ys));
}

function normalizeSubgroupName(name: string): string {
  return name
    .toLowerCase()
    .replace(/non-white\s+/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function buildCrossDatasetComparison(
  snapshot: GcEquitySnapshot,
  xIndicatorId: string,
  yIndicatorId: string,
  groupKey: DiGroupKey,
  lagYears = 0
): CrossDatasetComparisonResult {
  const xIndicator =
    CAREER_EQUITY_INDICATORS.find((i) => i.id === xIndicatorId) || CAREER_EQUITY_INDICATORS[0];
  const yIndicator =
    CAREER_EQUITY_INDICATORS.find((i) => i.id === yIndicatorId) || CAREER_EQUITY_INDICATORS[2];
  const compatibility = checkDatasetCompatibility(xIndicator.id, yIndicator.id, lagYears);

  const observations: CrossDatasetObservation[] = [];

  if (xIndicator.scope === 'cpa_subgroup_2025' && yIndicator.scope === 'cpa_subgroup_2025') {
    const bands = buildSubgroupSalaryBands(snapshot);
    const execs = snapshot.racializedExecSubgroups || [];
    const bandMap = new Map(bands.map((b) => [normalizeSubgroupName(b.group), b]));

    for (const ex of execs) {
      const band = bandMap.get(normalizeSubgroupName(ex.groupEn));
      const getVal = (id: string): number | null => {
        if (id === 'di_over100k_subgroup') return band?.diOver100k ?? null;
        if (id === 'di_under75k_subgroup') return band?.diUnder75k ?? null;
        if (id === 'exec_to_workforce_ratio_subgroup') return ex.ratio;
        if (id === 'workforce_share_subgroup') return ex.workforceShare;
        return null;
      };
      observations.push({
        label: ex.groupEn,
        x: getVal(xIndicator.id),
        y: getVal(yIndicator.id),
        note: band?.hasSuppression ? 'Official TBS suppression present on one or more bands' : undefined,
      });
    }
  } else if (
    (xIndicator.scope === 'cpa_timeseries_2017_2025' || xIndicator.scope === 'psc_timeseries_2017_2023') &&
    (yIndicator.scope === 'cpa_timeseries_2017_2025' || yIndicator.scope === 'psc_timeseries_2017_2023')
  ) {
    const trends = buildHistoricalSalaryTrends(snapshot, groupKey, false);
    const trendByYear = new Map(trends.map((t) => [t.year, t]));

    // Map PSC fiscal year "2017-2018" -> 2018 end year
    const pscByYear = new Map<number, number | null>();
    for (const row of snapshot.pscTimeline || []) {
      const endYr = Number(row.fiscalYear.split('-')[1]);
      if (!Number.isFinite(endYr)) continue;
      let val: number | null = null;
      if (groupKey === 'vm') val = row.appointments?.v ?? null;
      else if (groupKey === 'indigenous') val = row.appointments?.i ?? null;
      else if (groupKey === 'pwd') val = row.appointments?.d ?? null;
      pscByYear.set(endYr, val);
    }

    const years = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025];
    const readSeries = (id: string, yr: number): number | null => {
      const tr = trendByYear.get(yr);
      if (id === 'di_top20_time') return tr?.top20Di ?? null;
      if (id === 'di_bottom20_time') return tr?.bottom20Di ?? null;
      if (id === 'median_gap_pct_time') return tr?.pctGap ?? null;
      if (id === 'psc_appointments_time') return pscByYear.get(yr) ?? null;
      return null;
    };

    for (const yr of years) {
      const targetYYear = yr + lagYears;
      const xv = readSeries(xIndicator.id, yr);
      const yv = readSeries(yIndicator.id, targetYYear);
      observations.push({
        label: lagYears > 0 ? `${yr} → ${targetYYear}` : String(yr),
        x: xv,
        y: yv,
      });
    }
  } else if (compatibility.status === 'descriptive') {
    // Descriptive side-by-side comparison across the 5 CPA equity groups (2024 PSES vs 2025 Salary DI)
    const dist2025 = buildSalaryDistributionSeries(snapshot, 2025);
    const top2025 = dist2025[dist2025.length - 1];
    const bot2025 = dist2025[0];
    const med2025 = snapshot.salaryMedians.find((m) => m.year === 2025);
    const pses = snapshot.publicServiceBenchmark.psesGroups;

    const groupRows: Array<{ label: string; key: DiGroupKey; psesKey: string | null }> = [
      { label: 'Black Employees', key: 'black', psesKey: 'black' },
      { label: 'Visible Minorities', key: 'vm', psesKey: 'rac' },
      { label: 'Indigenous Peoples', key: 'indigenous', psesKey: 'ind' },
      { label: 'Persons with Disabilities', key: 'pwd', psesKey: 'pwd' },
      { label: 'Non-Visible Minorities', key: 'nonVm', psesKey: 'nonrac' },
    ];

    const readGroupMetric = (id: string, g: { key: DiGroupKey; psesKey: string | null }): number | null => {
      if (id === 'pses_group_discrimination_2024') {
        return g.psesKey && pses?.[g.psesKey]?.Q65 != null ? pses[g.psesKey].Q65 : null;
      }
      if (id === 'di_top20_time') return top2025?.values[g.key]?.di ?? null;
      if (id === 'di_bottom20_time') return bot2025?.values[g.key]?.di ?? null;
      if (id === 'median_gap_pct_time' && med2025 && med2025.all != null && med2025.all > 0) {
        const gm =
          g.key === 'black'
            ? med2025.black
            : g.key === 'vm'
            ? med2025.vm
            : g.key === 'indigenous'
            ? med2025.indigenous
            : g.key === 'pwd'
            ? med2025.pwd
            : med2025.nonVm;
        if (gm == null) return null;
        return Number((((gm - med2025.all) / med2025.all) * 100).toFixed(1));
      }
      return null;
    };

    for (const g of groupRows) {
      observations.push({
        label: g.label,
        x: readGroupMetric(xIndicator.id, g),
        y: readGroupMetric(yIndicator.id, g),
      });
    }
  }

  const matched = observations.filter(
    (o): o is { label: string; x: number; y: number } => o.x !== null && o.y !== null
  );
  const missingCount = observations.length - matched.length;

  let pearsonR: number | null = null;
  let spearmanRho: number | null = null;
  if (compatibility.status === 'statistical' && matched.length >= 5) {
    pearsonR = computePearson(
      matched.map((m) => m.x),
      matched.map((m) => m.y)
    );
    spearmanRho = computeSpearman(
      matched.map((m) => m.x),
      matched.map((m) => m.y)
    );
  }

  const absR = pearsonR !== null ? Math.abs(pearsonR) : null;
  let directionEn = 'No statistical correlation computed';
  let directionFr = 'Aucune corrélation statistique calculée';
  if (pearsonR !== null && absR !== null) {
    const strengthEn =
      absR >= 0.7 ? 'Strong' : absR >= 0.45 ? 'Moderate' : absR >= 0.2 ? 'Weak' : 'Negligible / null';
    const strengthFr =
      absR >= 0.7 ? 'Forte' : absR >= 0.45 ? 'Modérée' : absR >= 0.2 ? 'Faible' : 'Négligeable / nulle';
    const dirEn = pearsonR >= 0 ? 'positive' : 'negative';
    const dirFr = pearsonR >= 0 ? 'positive' : 'négative';
    directionEn = `${strengthEn} ${dirEn} exploratory association`;
    directionFr = `Association exploratoire ${strengthFr.toLowerCase()} ${dirFr}`;
  }

  const missingNoteEn =
    missingCount > 0
      ? `${missingCount} observation(s) lack a published value (e.g., official TBS suppression, disaggregated Black PSC series unavailable, or non-overlapping years) and were excluded rather than imputed.`
      : 'All available observations in this scope matched cleanly without imputation.';
  const missingNoteFr =
    missingCount > 0
      ? `${missingCount} observation(s) sans donnée publiée (suppression officielle du SCT, série désagrégée non publiée par la CFP ou années hors chevauchement) ont été exclues sans imputation.`
      : 'Toutes les observations disponibles dans cette portée concordent sans imputation.';

  return {
    compatibility,
    xIndicator,
    yIndicator,
    matchedCount: matched.length,
    missingCount,
    pearsonR,
    spearmanRho,
    directionEn,
    directionFr,
    observations,
    missingNoteEn,
    missingNoteFr,
  };
}

// ---------------------------------------------------------------------------
// 9-Stage Career Lifecycle Evidence Convergence & 72-Indicator Coverage Inventory
// ---------------------------------------------------------------------------

export interface CareerLifecycleStage {
  stepNumber: number;
  id: string;
  titleEn: string;
  titleFr: string;
  status: 'converging' | 'mixed' | 'gap';
  headlineMetricEn: string;
  headlineMetricFr: string;
  sourceEn: string;
  sourceFr: string;
  evidenceSummaryEn: string;
  evidenceSummaryFr: string;
  gapEn: string;
  gapFr: string;
}

export function buildCareerLifecycleStages(
  snapshot: GcEquitySnapshot,
  groupKey: DiGroupKey
): CareerLifecycleStage[] {
  const bench = snapshot.publicServiceBenchmark;
  const dist2025 = buildSalaryDistributionSeries(snapshot, 2025);
  const bot = dist2025[0]?.values[groupKey];
  const top = dist2025[dist2025.length - 1]?.values[groupKey];
  const med2025 = snapshot.salaryMedians.find((m) => m.year === 2025);
  const groupMed = med2025
    ? groupKey === 'black'
      ? med2025.black
      : groupKey === 'vm'
      ? med2025.vm
      : groupKey === 'indigenous'
      ? med2025.indigenous
      : groupKey === 'pwd'
      ? med2025.pwd
      : groupKey === 'nonVm'
      ? med2025.nonVm
      : med2025.all
    : null;
  const medGap =
    groupMed != null && med2025?.all != null ? groupMed - med2025.all : null;

  const flowKey =
    groupKey === 'black'
      ? 'black'
      : groupKey === 'vm'
      ? 'v'
      : groupKey === 'indigenous'
      ? 'i'
      : groupKey === 'pwd'
      ? 'd'
      : null;
  const flow = flowKey ? bench.flow25?.[flowKey] : null;
  const rawExVal =
    groupKey === 'black'
      ? bench.ex.black
      : groupKey === 'vm'
      ? bench.ex.v
      : groupKey === 'indigenous'
      ? bench.ex.i
      : groupKey === 'pwd'
      ? bench.ex.d
      : null;
  const exShare = typeof rawExVal === 'number' ? rawExVal : null;
  const exTotalN = typeof bench.ex.n === 'number' ? bench.ex.n : 0;
  const repShare =
    groupKey === 'black'
      ? bench.cpa.black
      : groupKey === 'vm'
      ? bench.cpa.v
      : groupKey === 'indigenous'
      ? bench.cpa.i
      : groupKey === 'pwd'
      ? bench.cpa.d
      : 100;

  const psesKey =
    groupKey === 'black'
      ? 'black'
      : groupKey === 'vm'
      ? 'rac'
      : groupKey === 'indigenous'
      ? 'ind'
      : groupKey === 'pwd'
      ? 'pwd'
      : groupKey === 'nonVm'
      ? 'nonrac'
      : null;
  const psesGrp = psesKey ? bench.psesGroups?.[psesKey] : bench.psesAll;

  const pscPromRow = snapshot.pscPromotionRates?.find((r) =>
    groupKey === 'black'
      ? r.groupEn.toLowerCase() === 'black'
      : groupKey === 'vm'
      ? r.groupEn.toLowerCase().includes('visible minorities')
      : groupKey === 'indigenous'
      ? r.groupEn.toLowerCase().includes('indigenous')
      : groupKey === 'pwd'
      ? r.groupEn.toLowerCase().includes('disabil')
      : false
  );

  return [
    {
      stepNumber: 1,
      id: 'recruitment',
      titleEn: 'Recruitment',
      titleFr: 'Recrutement',
      status: flow ? 'converging' : 'gap',
      headlineMetricEn: flow ? `Hire share: ${flow.h}% vs. ${flow.rep}% workforce` : 'CPA aggregate benchmark',
      headlineMetricFr: flow ? `Part d’embauche : ${flow.h} % c. ${flow.rep} % effectif` : 'Repère global APC',
      sourceEn: 'TBS Employment Equity Flows (2024–25) & PSC Recruitment Audits',
      sourceFr: 'Flux d’équité en matière d’emploi SCT (2024–2025) et vérifications CFP',
      evidenceSummaryEn:
        'External hiring volume can exceed existing workforce share while still concentrating new hires into lower classification tiers.',
      evidenceSummaryFr:
        'Le recrutement externe peut dépasser la part actuelle de l’effectif tout en concentrant les nouvelles recrues dans les niveaux inférieurs.',
      gapEn: 'Public TBS data does not break down external hiring counts by classification level × subgroup.',
      gapFr: 'Les données publiques du SCT ne ventilent pas les embauches par niveau de classification × sous-groupe.',
    },
    {
      stepNumber: 2,
      id: 'assessment',
      titleEn: 'Assessment',
      titleFr: 'Évaluation',
      status: 'converging',
      headlineMetricEn: 'PSC audit drop-offs documented across screening, exams & SLE',
      headlineMetricFr: 'Chutes documentées par la CFP à la présélection, aux examens et à l’ELS',
      sourceEn: 'PSC Audit of EE Representation in Recruitment & SNPS 2025',
      sourceFr: 'Vérification CFP sur le recrutement et SDNP 2025',
      evidenceSummaryEn:
        'PSC audit evidence and SNPS 2025 responses converge on assessment screening, interviews, and second-language evaluation as recurring bottlenecks.',
      evidenceSummaryFr:
        'Les vérifications de la CFP et le SDNP 2025 convergent vers la présélection, les entrevues et l’ELS comme goulots récurrents.',
      gapEn: 'Assessment accommodation wait-times and disaggregated SLE pass rates by subgroup remain only partially published.',
      gapFr: 'Les délais d’adaptation aux examens et taux de réussite ELS par sous-groupe ne sont publiés que partiellement.',
    },
    {
      stepNumber: 3,
      id: 'appointment',
      titleEn: 'Appointment',
      titleFr: 'Nomination',
      status: 'mixed',
      headlineMetricEn: 'PSC advertised vs. non-advertised & tenure composition',
      headlineMetricFr: 'Nominations annoncées c. non annoncées et statut d’emploi',
      sourceEn: 'PSC Annual Staffing Reports (2013–2023) & TBS Tenure Snapshots',
      sourceFr: 'Rapports annuels CFP (2013–2023) et portraits d’emploi SCT',
      evidenceSummaryEn:
        'Appointment shares track whether applicants convert into indeterminate vs. term/casual roles that carry lower earnings stability.',
      evidenceSummaryFr:
        'Les parts de nomination montrent la conversion vers des postes permanents c. temporaires ou occasionnels.',
      gapEn: 'PSC disaggregated Black appointment timelines are not yet published across the 2013–2023 series.',
      gapFr: 'La série historique CFP 2013–2023 ne publie pas encore les nominations désagrégées pour les employés noirs.',
    },
    {
      stepNumber: 4,
      id: 'career_dev',
      titleEn: 'Career development',
      titleFr: 'Perfectionnement professionnel',
      status: psesGrp?.Q45 != null ? 'converging' : 'gap',
      headlineMetricEn:
        psesGrp?.Q45 != null
          ? `Promotion opportunity score: ${psesGrp.Q45}% (All CPA: ${bench.psesAll?.Q45 ?? '—'}%)`
          : 'PSES 2024 career development & training series',
      headlineMetricFr:
        psesGrp?.Q45 != null
          ? `Possibilités de promotion : ${psesGrp.Q45} % (APC : ${bench.psesAll?.Q45 ?? '—'} %)`
          : 'Série perfectionnement SAFF 2024',
      sourceEn: 'PSES 2024 (Q45 Opportunities for Promotion, Q47, Q49)',
      sourceFr: 'SAFF 2024 (Q45 Possibilités de promotion, Q47, Q49)',
      evidenceSummaryEn:
        'Employee-reported opportunities for promotion, training access, and fair performance assessment diverge across equity groups.',
      evidenceSummaryFr:
        'Les possibilités perçues de promotion, l’accès à la formation et l’équité des évaluations divergent selon les groupes.',
      gapEn: 'Longitudinal mentorship and developmental assignment participation is not systematically tracked across departments.',
      gapFr: 'Le mentorat et les affectations de perfectionnement ne font pas l’objet d’un suivi longitudinal uniforme.',
    },
    {
      stepNumber: 5,
      id: 'acting',
      titleEn: 'Acting opportunities',
      titleFr: 'Postes intérimaires',
      status: 'gap',
      headlineMetricEn: 'PSC Acting Appointment Audit highlights uneven access',
      headlineMetricFr: 'La vérification CFP sur l’intérim souligne un accès inégal',
      sourceEn: 'PSC Acting Appointment Audit & Staffing Studies',
      sourceFr: 'Vérification CFP sur les nominations intérimaires',
      evidenceSummaryEn:
        'Acting appointments are a primary gateway to permanent promotions and EX feeder roles, yet access varies by informal network visibility.',
      evidenceSummaryFr:
        'Les affectations intérimaires constituent une porte d’entrée majeure vers les promotions et la relève EX.',
      gapEn: 'Annual department-by-group acting appointment rates (duration >4 months) are not published as open machine-readable tables.',
      gapFr: 'Les taux annuels d’intérim (>4 mois) par ministère et groupe ne sont pas publiés en données ouvertes.',
    },
    {
      stepNumber: 6,
      id: 'promotion',
      titleEn: 'Promotion',
      titleFr: 'Promotion',
      status: pscPromRow || flow ? 'converging' : 'mixed',
      headlineMetricEn:
        pscPromRow && pscPromRow.p2010_23 != null
          ? `PSC Cohort Promotion Diff (2010–23): ${pscPromRow.p2010_23 >= 0 ? '+' : ''}${pscPromRow.p2010_23} pp`
          : flow
          ? `2024–25 Promotion share: ${flow.p}%`
          : 'PSC Promotion Rate Studies',
      headlineMetricFr:
        pscPromRow && pscPromRow.p2010_23 != null
          ? `Écart promotion CFP (2010–2023) : ${pscPromRow.p2010_23 >= 0 ? '+' : ''}${pscPromRow.p2010_23} pts`
          : flow
          ? `Part des promotions 2024–2025 : ${flow.p} %`
          : 'Études CFP sur les taux de promotion',
      sourceEn: 'PSC Promotion Rate Studies & TBS Employment Equity Annual Report',
      sourceFr: 'Études CFP sur les taux de promotion et Rapport annuel ÉE du SCT',
      evidenceSummaryEn:
        'PSC longitudinal cohort studies documented prolonged promotion deficits for Black employees (-4.8 pp in 2005–18) before recent gains.',
      evidenceSummaryFr:
        'Les études de cohortes de la CFP ont documenté des déficits prolongés de promotion chez les employés noirs (-4,8 pts en 2005–2018).',
      gapEn: 'Promotion rates disaggregated by occupational classification (AS, PM, EC, IT) × equity group are not publicly released.',
      gapFr: 'Les taux de promotion par groupe professionnel (AS, PM, EC, IT) × groupe d’équité ne sont pas publiés.',
    },
    {
      stepNumber: 7,
      id: 'leadership',
      titleEn: 'Leadership (EX)',
      titleFr: 'Direction (EX)',
      status: exShare !== null ? 'converging' : 'mixed',
      headlineMetricEn:
        exShare !== null
          ? `EX share: ${exShare}% vs. ${repShare}% workforce (${(exShare / Math.max(0.1, repShare)).toFixed(2)}× ratio)`
          : `EX total: ${exTotalN.toLocaleString('en-CA')} executives`,
      headlineMetricFr:
        exShare !== null
          ? `Part EX : ${exShare} % c. ${repShare} % effectif (ratio ${(exShare / Math.max(0.1, repShare)).toFixed(2)}×)`
          : `Total EX : ${exTotalN.toLocaleString('fr-CA')} cadres`,
      sourceEn: 'TBS Employment Equity Executive Representation (EX-01 to EX-05, 2025)',
      sourceFr: 'Représentation des cadres ÉE du SCT (EX-01 à EX-05, 2025)',
      evidenceSummaryEn:
        'Racialized (17.3% EX vs. 23.9% CPA) and Black employees (3.2% EX vs. 5.1% CPA; EX-04/EX-05 suppressed) show pronounced leadership compression.',
      evidenceSummaryFr:
        'Les employés racisés (17,3 % EX c. 23,9 % APC) et noirs (3,2 % EX c. 5,1 % APC) affichent un net écart de représentation aux postes EX.',
      gapEn: 'EX-04 and EX-05 counts for Black employees and intersectional EX breakdowns are suppressed or unpublished.',
      gapFr: 'Les effectifs EX-04 et EX-05 pour les employés noirs et les ventilations intersectionnelles EX sont supprimés ou non publiés.',
    },
    {
      stepNumber: 8,
      id: 'salary',
      titleEn: 'Salary outcomes (DI)',
      titleFr: 'Résultats salariaux (ID)',
      status: 'converging',
      headlineMetricEn:
        bot && top && medGap !== null
          ? `Bottom-20th DI: ${bot.di?.toFixed(2)} · Top-20th DI: ${top.di?.toFixed(2)} · Median gap: ${medGap >= 0 ? '+' : '-'}$${Math.abs(medGap).toLocaleString('en-CA')}`
          : '2025 CPA Salary Distribution & DI',
      headlineMetricFr:
        bot && top && medGap !== null
          ? `ID Q1 : ${bot.di?.toFixed(2)} · ID Q5 : ${top.di?.toFixed(2)} · Écart médian : ${medGap >= 0 ? '+' : '-'}${Math.abs(medGap).toLocaleString('fr-CA')} $`
          : 'Distribution salariale APC et ID 2025',
      sourceEn: 'Original DI Research (Albury, Nicholas, Vongdara & Kanji) / TBS 2017–2025',
      sourceFr: 'Recherche ID originale (Albury, Nicholas, Vongdara et Kanji) / SCT 2017–2025',
      evidenceSummaryEn:
        'Aggregate salary distributions capture the cumulative effect of occupational concentration, classification level, and leadership representation.',
      evidenceSummaryFr:
        'Les distributions salariales agrégées reflètent l’effet cumulatif de la concentration professionnelle, des niveaux et de la représentation EX.',
      gapEn: 'TBS does not publish salary distributions by individual department × equity group, nor total compensation beyond base salary.',
      gapFr: 'Le SCT ne publie pas les tranches salariales par ministère × groupe d’équité, ni la rémunération globale au-delà du salaire de base.',
    },
    {
      stepNumber: 9,
      id: 'retention',
      titleEn: 'Retention & workplace safety',
      titleFr: 'Rétention et sécurité au travail',
      status: psesGrp?.Q65 != null ? 'converging' : 'mixed',
      headlineMetricEn:
        psesGrp?.Q65 != null
          ? `Discrimination: ${psesGrp.Q65}% · Safe recourse: ${psesGrp.Q42}%${flow ? ` · Sep. share: ${flow.s}%` : ''}`
          : 'PSES 2024 & TBS Separation Flows',
      headlineMetricFr:
        psesGrp?.Q65 != null
          ? `Discrimination : ${psesGrp.Q65} % · Recours sûr : ${psesGrp.Q42} %${flow ? ` · Départs : ${flow.s} %` : ''}`
          : 'SAFF 2024 et flux de départs SCT',
      sourceEn: 'PSES 2024 (Q65, Q58, Q42) & TBS Employment Equity Separations (2024–25)',
      sourceFr: 'SAFF 2024 (Q65, Q58, Q42) et départs ÉE du SCT (2024–2025)',
      evidenceSummaryEn:
        'Elevated workplace discrimination, harassment, and low recourse safety create retention friction that can compound career progression gaps.',
      evidenceSummaryFr:
        'La discrimination, le harcèlement et la faible confiance envers les recours créent des frictions de rétention qui amplifient les écarts.',
      gapEn: 'Individual-level linked longitudinal career progression (entry classification → exit salary) is unavailable in public datasets.',
      gapFr: 'Un suivi longitudinal individuel complet (niveau d’entrée → salaire de départ) n’existe pas dans les données publiques.',
    },
  ];
}

export interface EvidenceGapItem {
  id: string;
  categoryEn: string;
  categoryFr: string;
  indicatorEn: string;
  indicatorFr: string;
  status: 'published_integrated' | 'descriptive_partial' | 'evidence_gap';
  reasonEn: string;
  reasonFr: string;
  sourceNeededEn: string;
  sourceNeededFr: string;
}

export const EVIDENCE_GAP_INVENTORY: EvidenceGapItem[] = [
  {
    id: 'gap-dept-salary',
    categoryEn: 'Salary & Pay Distribution',
    categoryFr: 'Distribution salariale',
    indicatorEn: 'Salary distributions by individual department × equity group',
    indicatorFr: 'Tranches salariales par ministère × groupe d’équité',
    status: 'evidence_gap',
    reasonEn: 'TBS publishes salary brackets only at the aggregate Core Public Administration (CPA) level.',
    reasonFr: 'Le SCT publie les tranches salariales uniquement pour l’ensemble de l’APC.',
    sourceNeededEn: 'TBS Open Data departmental salary-band cross-tabulations with standard privacy suppression.',
    sourceNeededFr: 'Tableaux croisés ministériels des tranches salariales par le SCT avec règles de confidentialité.',
  },
  {
    id: 'gap-prom-occ',
    categoryEn: 'Staffing & Career Progression',
    categoryFr: 'Dotation et progression',
    indicatorEn: 'Promotions by occupational classification (AS, PM, EC, IT) × equity group',
    indicatorFr: 'Promotions par groupe professionnel (AS, PM, EC, IT) × groupe d’équité',
    status: 'evidence_gap',
    reasonEn: 'PSC promotion studies report equity groups overall without public occupational-group breakdowns.',
    reasonFr: 'Les études de la CFP présentent les groupes d’équité globalement sans ventilation publique par profession.',
    sourceNeededEn: 'PSC / TBS linked promotion-rate open dataset by occupational group and level.',
    sourceNeededFr: 'Jeu de données ouvert CFP / SCT sur les promotions par groupe et niveau professionnel.',
  },
  {
    id: 'gap-acting-rates',
    categoryEn: 'Staffing & Career Progression',
    categoryFr: 'Dotation et progression',
    indicatorEn: 'Annual acting appointment rates (>4 months) by department & equity subgroup',
    indicatorFr: 'Taux annuels d’intérim (>4 mois) par ministère et sous-groupe',
    status: 'evidence_gap',
    reasonEn: 'Periodic PSC audits highlight acting disparities, but annual machine-readable tables are not released.',
    reasonFr: 'Des vérifications ponctuelles de la CFP signalent des écarts, sans tableaux annuels en données ouvertes.',
    sourceNeededEn: 'Annual PSC open CSV of acting appointments disaggregated by designated group and subgroup.',
    sourceNeededFr: 'CSV annuel ouvert de la CFP sur les nominations intérimaires désagrégées.',
  },
  {
    id: 'gap-ex-intersectional',
    categoryEn: 'Representation & Hierarchy',
    categoryFr: 'Représentation et hiérarchie',
    indicatorEn: 'Intersectional representation across EX-01 through EX-05 levels',
    indicatorFr: 'Représentation intersectionnelle aux niveaux EX-01 à EX-05',
    status: 'evidence_gap',
    reasonEn: 'EX-04/EX-05 Black counts are suppressed and gender × racialized × disability EX intersections are unpublished.',
    reasonFr: 'Les effectifs EX-04/EX-05 des employés noirs sont supprimés et les intersections EX ne sont pas publiées.',
    sourceNeededEn: 'TBS multi-year pooled EX intersectional reporting (3-year rolling aggregates to preserve privacy).',
    sourceNeededFr: 'Rapports EX intersectionnels regroupés sur 3 ans par le SCT pour protéger la vie privée.',
  },
  {
    id: 'gap-longitudinal-career',
    categoryEn: 'Career Progression',
    categoryFr: 'Progression professionnelle',
    indicatorEn: 'Longitudinal individual-level career progression by years of service',
    indicatorFr: 'Progression professionnelle longitudinale individuelle selon les années de service',
    status: 'evidence_gap',
    reasonEn: 'Public TBS snapshots are cross-sectional; they cannot track individual trajectories from entry to EX.',
    reasonFr: 'Les portraits publics du SCT sont transversaux et ne suivent pas les parcours individuels.',
    sourceNeededEn: 'Authorized Statistics Canada / TBS anonymized longitudinal public-service cohort release.',
    sourceNeededFr: 'Diffusion longitudinale anonymisée de cohortes par Statistique Canada / SCT.',
  },
  {
    id: 'gap-psc-black-timeline',
    categoryEn: 'Recruitment & Assessment',
    categoryFr: 'Recrutement et évaluation',
    indicatorEn: 'Annual PSC applicant & appointment timeline disaggregated for Black candidates (2013–2025)',
    indicatorFr: 'Chronologie annuelle CFP des candidatures et nominations désagrégée pour les candidats noirs',
    status: 'descriptive_partial',
    reasonEn: 'Published PSC timeline covers the 4 statutory EE groups through 2022–23; 2023–25 and Black subgroup series are pending.',
    reasonFr: 'La série CFP publiée couvre les 4 groupes légaux jusqu’en 2022–2023; 2023–2025 et les sous-groupes manquent.',
    sourceNeededEn: 'Updated PSC Open Data staffing timeline including disaggregated racialized subgroups.',
    sourceNeededFr: 'Mise à jour des données ouvertes de dotation de la CFP avec sous-groupes racisés.',
  },
  {
    id: 'int-cpa-di-2017-2025',
    categoryEn: 'Salary & Disproportionality',
    categoryFr: 'Salaire et disproportionnalité',
    indicatorEn: 'CPA Salary Distribution, Disproportionality Index & Estimated Medians (2017–2025)',
    indicatorFr: 'Distribution salariale APC, Indice de disproportionnalité et médianes estimées (2017–2025)',
    status: 'published_integrated',
    reasonEn: 'Fully integrated from Employment Equity research team & TBS (9 years × 5 quintiles + 18-subgroup 2025 bands).',
    reasonFr: 'Entièrement intégré à partir de l’équipe de recherche et du SCT (9 ans × 5 quintiles + 18 sous-groupes 2025).',
    sourceNeededEn: 'Annual update upon each March 31 TBS Employment Equity release.',
    sourceNeededFr: 'Mise à jour annuelle après chaque diffusion ÉE du SCT au 31 mars.',
  },
  {
    id: 'int-exec-subgroups',
    categoryEn: 'Representation & Hierarchy',
    categoryFr: 'Représentation et hiérarchie',
    indicatorEn: 'Executive vs. Workforce Representation & EX-01 to EX-05 Levels (2025)',
    indicatorFr: 'Représentation EX c. effectif et niveaux EX-01 à EX-05 (2025)',
    status: 'published_integrated',
    reasonEn: 'Integrated for all statutory groups and 12 racialized subgroups; statistically matched with 2025 salary tiers.',
    reasonFr: 'Intégré pour les groupes légaux et 12 sous-groupes racisés; couplé statistiquement aux tranches salariales 2025.',
    sourceNeededEn: 'Annual TBS Employment Equity update.',
    sourceNeededFr: 'Mise à jour annuelle du SCT.',
  },
];

export function buildEvidenceGapReportCsv(lang: Language): string {
  const headers =
    lang === 'fr'
      ? ['Catégorie', 'Indicateur', 'Statut', 'Explication', 'Source publique requise']
      : ['Category', 'Indicator', 'Status', 'Explanation', 'Public Source Needed'];

  const statusMap = {
    published_integrated: lang === 'fr' ? 'Publié et intégré' : 'Published & integrated',
    descriptive_partial: lang === 'fr' ? 'Partiel / descriptif' : 'Partial / descriptive',
    evidence_gap: lang === 'fr' ? 'Lacune de données (non publié)' : 'Evidence gap (not published)',
  };

  const rows = EVIDENCE_GAP_INVENTORY.map((item) => [
    lang === 'fr' ? item.categoryFr : item.categoryEn,
    lang === 'fr' ? item.indicatorFr : item.indicatorEn,
    statusMap[item.status],
    lang === 'fr' ? item.reasonFr : item.reasonEn,
    lang === 'fr' ? item.sourceNeededFr : item.sourceNeededEn,
  ]);

  const headerNote = [
    '# GC Equity Interactive Data Matrix — Career Equity & Disproportionality Index Evidence-Gap Report',
    '# Attribution: Salary DI methodology developed by Dr. Martin Nicholas; analysis website by Catalina Albury, Brittny Vongdara, and Shamir Kanji (https://employment-equity.github.io/).',
    '# Note: Unavailable evidence is distinguished explicitly from zero values.',
  ].join('\n');

  return `${headerNote}\n${buildCsvFromRows(headers, rows)}`;
}

export function buildDiDataCsv(
  snapshot: GcEquitySnapshot,
  year: number,
  lang: Language
): string {
  const rows = buildSalaryDistributionSeries(snapshot, year);
  const headers =
    lang === 'fr'
      ? [
          'Année',
          'Tranche_salariale',
          'Quintile',
          'Statut',
          'ID_Noirs',
          'Pct_Noirs',
          'ID_Min_Visibles',
          'Pct_Min_Visibles',
          'ID_Autochtones',
          'Pct_Autochtones',
          'ID_Handicap',
          'Pct_Handicap',
          'ID_Non_MV',
          'Pct_Non_MV',
        ]
      : [
          'Year',
          'Salary_Band',
          'Quintile',
          'Status',
          'DI_Black',
          'Pct_Black',
          'DI_Visible_Minorities',
          'Pct_Visible_Minorities',
          'DI_Indigenous',
          'Pct_Indigenous',
          'DI_Disability',
          'Pct_Disability',
          'DI_Non_VM',
          'Pct_Non_VM',
        ];

  const dataRows = rows.map((r) => [
    r.year,
    r.quintile,
    r.quintileLabel,
    'published_cpa_aggregate',
    r.values.black.di ?? '',
    r.values.black.pct ?? '',
    r.values.vm.di ?? '',
    r.values.vm.pct ?? '',
    r.values.indigenous.di ?? '',
    r.values.indigenous.pct ?? '',
    r.values.pwd.di ?? '',
    r.values.pwd.pct ?? '',
    r.values.nonVm.di ?? '',
    r.values.nonVm.pct ?? '',
  ]);

  const headerNote = [
    `# Source: Treasury Board of Canada Secretariat CPA Employment Equity Salary Distributions (${year})`,
    '# Original DI Research Attribution: Catalina Albury, Dr. Martin Nicholas (DI methodology), Brittny Vongdara, and Shamir Kanji (https://employment-equity.github.io/)',
    '# Licence: Underlying TBS data under Open Government Licence - Canada; DI methodology attribution preserved.',
    '# Scope Warning: Core Public Administration (CPA) aggregate only — never attribute to individual departments. Non-Visible Minorities is not equivalent to White employees.',
  ].join('\n');

  return `${headerNote}\n${buildCsvFromRows(headers, dataRows)}`;
}
