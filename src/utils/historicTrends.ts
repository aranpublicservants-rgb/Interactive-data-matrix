/**
 * Pure analytics helpers for Historic Employee Survey (PSES) trends (2011–2024)
 * synchronized with multi-year federal workforce, representation, pay, and restraint data.
 *
 * Rules enforced:
 *  - Null / suppressed values NEVER become 0.
 *  - Lower-is-better vs higher-is-better directionality is handled explicitly everywhere.
 *  - Plain-language EN/FR summaries without raw survey question codes.
 */
import { GcEquitySnapshot, Language } from '../types/equity';
import {
  buildCsvFromRows,
  HistoricEquityTopic,
  HistoricFederalMetric,
  HistoricOrgTrendRow,
  HistoricPsesBundlePartition,
} from './partitionLoader';

export interface MetricArcSummary {
  firstYear: number | null;
  firstValue: number | null;
  peakYear: number | null;
  peakValue: number | null;
  latestYear: number | null;
  latestValue: number | null;
  deltaFromFirst: number | null;
  deltaFromPeak: number | null;
  trendStatus: 'improved' | 'worsened' | 'steady';
}

export interface OrgShiftEntry {
  deptId: string | null;
  orgEn: string;
  orgFr: string;
  employees: number | null;
  startYear: number;
  endYear: number;
  startVal: number;
  endVal: number;
  rawDelta: number;
  /** Positive means moved in the healthier direction (lower discrimination/harassment, or higher safety/respect) */
  improvementPts: number;
}

export interface SynchronizedYearPoint {
  year: number;
  headcount: number | null;
  racializedRepPct: number | null;
  indigenousRepPct: number | null;
  disabilityRepPct: number | null;
  blackSalaryGapDollars: number | null;
  discriminationPct: number | null;
  psychHealthyPct: number | null;
  fairPromotionPct: number | null;
  respectDifferencesPct: number | null;
}

/**
 * Summarizes a multi-year federal survey metric (baseline, peak, latest, direction-aware status).
 */
export function summarizeMetricArc(metric: HistoricFederalMetric): MetricArcSummary {
  const entries = Object.entries(metric.values)
    .map(([yr, val]) => ({ year: Number(yr), value: val }))
    .filter((e): e is { year: number; value: number } => Number.isFinite(e.year) && e.value !== null && Number.isFinite(e.value))
    .sort((a, b) => a.year - b.year);

  if (entries.length === 0) {
    return {
      firstYear: null,
      firstValue: null,
      peakYear: null,
      peakValue: null,
      latestYear: null,
      latestValue: null,
      deltaFromFirst: null,
      deltaFromPeak: null,
      trendStatus: 'steady',
    };
  }

  const first = entries[0];
  const latest = entries[entries.length - 1];

  // "Best" point depends on direction (highest for higher_better, lowest for lower_better)
  let best = entries[0];
  for (const pt of entries) {
    if (metric.direction === 'higher_better' ? pt.value > best.value : pt.value < best.value) {
      best = pt;
    }
  }

  const deltaFromFirst = Number((latest.value - first.value).toFixed(1));
  const deltaFromPeak = Number((latest.value - best.value).toFixed(1));

  const signedGain = metric.direction === 'higher_better' ? deltaFromFirst : -deltaFromFirst;
  const trendStatus: MetricArcSummary['trendStatus'] =
    signedGain >= 1.5 ? 'improved' : signedGain <= -1.5 ? 'worsened' : 'steady';

  return {
    firstYear: first.year,
    firstValue: first.value,
    peakYear: best.year,
    peakValue: best.value,
    latestYear: latest.year,
    latestValue: latest.value,
    deltaFromFirst,
    deltaFromPeak,
    trendStatus,
  };
}

/**
 * Ranks reporting organizations by largest positive improvement vs. largest deterioration
 * between 2019 (or earliest available year) and 2024 on a chosen workplace measure.
 */
export function computeOrgShiftRanking(
  orgs: HistoricOrgTrendRow[],
  metricId: string,
  direction: 'higher_better' | 'lower_better',
  limit = 7
): {
  improvedMost: OrgShiftEntry[];
  worsenedMost: OrgShiftEntry[];
  totalComparable: number;
  improvedCount: number;
  worsenedCount: number;
  steadyCount: number;
} {
  const entries: OrgShiftEntry[] = [];

  for (const org of orgs) {
    const series = org.metrics[metricId];
    if (!series) continue;
    const endVal = series['2024'];
    if (endVal === null || endVal === undefined || !Number.isFinite(endVal)) continue;

    // Prefer 2019 baseline; fallback to 2020 or 2022 if metric was introduced later (e.g. Call to Action, racism safety)
    let startYear: number | null = null;
    let startVal: number | null = null;
    for (const candidate of [2019, 2020, 2022]) {
      const v = series[String(candidate)];
      if (v !== null && v !== undefined && Number.isFinite(v)) {
        startYear = candidate;
        startVal = v;
        break;
      }
    }
    if (startYear === null || startVal === null) continue;

    const rawDelta = Number((endVal - startVal).toFixed(1));
    const improvementPts = Number((direction === 'higher_better' ? rawDelta : -rawDelta).toFixed(1));
    entries.push({
      deptId: org.deptId,
      orgEn: org.orgEn,
      orgFr: org.orgFr,
      employees: org.employees,
      startYear,
      endYear: 2024,
      startVal,
      endVal,
      rawDelta,
      improvementPts,
    });
  }

  const improvedCount = entries.filter((e) => e.improvementPts >= 1).length;
  const worsenedCount = entries.filter((e) => e.improvementPts <= -1).length;
  const steadyCount = entries.length - improvedCount - worsenedCount;

  const improvedMost = [...entries]
    .filter((e) => e.improvementPts > 0)
    .sort((a, b) => b.improvementPts - a.improvementPts || a.orgEn.localeCompare(b.orgEn))
    .slice(0, limit);

  const worsenedMost = [...entries]
    .filter((e) => e.improvementPts < 0)
    .sort((a, b) => a.improvementPts - b.improvementPts || a.orgEn.localeCompare(b.orgEn))
    .slice(0, limit);

  return {
    improvedMost,
    worsenedMost,
    totalComparable: entries.length,
    improvedCount,
    worsenedCount,
    steadyCount,
  };
}

/**
 * Computes the percentage-point gap between an equity group and All Public Servants
 * for a given historic survey topic and year. Returns null if either side is unavailable.
 */
export function computeEquityGroupGap(
  topic: HistoricEquityTopic,
  groupId: string,
  year: number
): number | null {
  const allSeries = topic.series.find((s) => s.groupId === 'all');
  const targetSeries = topic.series.find((s) => s.groupId === groupId);
  if (!allSeries || !targetSeries) return null;
  const allVal = allSeries.values[String(year)];
  const targetVal = targetSeries.values[String(year)];
  if (allVal === null || allVal === undefined || targetVal === null || targetVal === undefined) {
    return null;
  }
  return Number((targetVal - allVal).toFixed(1));
}

/**
 * Aligns 2017–2025 Core Public Service Headcount, Workforce Representation, Median Pay Gap,
 * and Federal Employee Survey Climate onto one synchronized year axis.
 */
export function buildSynchronizedTimeline(
  snapshot: GcEquitySnapshot,
  bundle: HistoricPsesBundlePartition
): SynchronizedYearPoint[] {
  const years = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025];
  const hist = snapshot.publicServiceBenchmark.hist;
  const austerityByYear = new Map(
    (snapshot.equityUnderAusterity || []).map((r) => [r.year, r])
  );
  const salaryByYear = new Map(snapshot.salaryMedians.map((r) => [r.year, r]));

  const metricById = new Map(bundle.federalLongSpan.map((m) => [m.id, m.values]));
  const getSurvey = (id: string, yr: number): number | null => {
    const val = metricById.get(id)?.[String(yr)];
    return val !== undefined && val !== null && Number.isFinite(val) ? val : null;
  };

  return years.map((year) => {
    const hIdx = hist.years.indexOf(year);
    const aust = austerityByYear.get(year);
    const sal = salaryByYear.get(year);
    const blackGap =
      sal && sal.nonVm !== null && sal.black !== null
        ? Math.round(sal.nonVm - sal.black)
        : null;

    return {
      year,
      headcount: aust?.allEmployees ?? null,
      racializedRepPct: aust?.vmPct ?? (hIdx >= 0 ? (hist.v[hIdx] ?? null) : null),
      indigenousRepPct: aust?.indPct ?? (hIdx >= 0 ? (hist.i[hIdx] ?? null) : null),
      disabilityRepPct: aust?.pwdPct ?? (hIdx >= 0 ? (hist.d[hIdx] ?? null) : null),
      blackSalaryGapDollars: blackGap,
      discriminationPct: getSurvey('discrimination', year),
      psychHealthyPct: getSurvey('psychHealthy', year),
      fairPromotionPct: getSurvey('fairPromotion', year),
      respectDifferencesPct: getSurvey('respectDifferences', year),
    };
  });
}

/**
 * Generates an RFC-4180 CSV export for the active 2019–2024 organizational survey metric.
 */
export function buildHistoricOrgTrendsCsv(
  orgs: HistoricOrgTrendRow[],
  metricId: string,
  metricLabel: string,
  lang: Language
): string {
  const headers =
    lang === 'fr'
      ? ['Organisation', 'Indicateur', '2019 (%)', '2020 (%)', '2022 (%)', '2024 (%)', 'Écart 2019–2024 (pts)']
      : ['Organization', 'Measure', '2019 (%)', '2020 (%)', '2022 (%)', '2024 (%)', '2019–2024 Change (pts)'];

  const rows = orgs
    .filter((o) => Boolean(o.metrics[metricId]))
    .map((o) => {
      const m = o.metrics[metricId];
      const y19 = m['2019'] ?? null;
      const y20 = m['2020'] ?? null;
      const y22 = m['2022'] ?? null;
      const y24 = m['2024'] ?? null;
      const delta = y19 !== null && y24 !== null ? Number((y24 - y19).toFixed(1)) : null;
      return [lang === 'fr' ? o.orgFr : o.orgEn, metricLabel, y19, y20, y22, y24, delta];
    });

  return buildCsvFromRows(headers, rows);
}
