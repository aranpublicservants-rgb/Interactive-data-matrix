/**
 * Pure, unit-tested multi-dataset barrier consolidation engine.
 *
 * Combines 6 independent published Government of Canada signals per organization
 * without fabricating missing values or turning suppressed cells into zero:
 *   1. Workplace discrimination (Employee Survey)
 *   2. Workplace harassment (Employee Survey)
 *   3. Bias or barriers in hiring (Staffing Survey)
 *   4. Feeling safe to file a complaint (Employee Survey)
 *   5. Comfort requesting accommodation (Employee Survey)
 *   6. Internal branch hotspot gap (Branch Survey Results)
 */
import { DepartmentRecord, IdentityGroupKey, Language } from '../types/equity';
import { extractDepartmentMetric } from './analytics';
import { GcEquityCompletePartition } from './partitionLoader';

export type BarrierSignalId =
  | 'discrimination'
  | 'harassment'
  | 'hiringBias'
  | 'complaintSafety'
  | 'accommodation'
  | 'branchHotspot';

export interface BarrierSignalMeta {
  id: BarrierSignalId;
  metricId: string;
  labelEn: string;
  labelFr: string;
  shortEn: string;
  shortFr: string;
  sourceEn: string;
  sourceFr: string;
  higherIsBarrier: boolean;
  unit: '%' | 'pp';
  elevatedThresholdPts: number;
  maxScalePts: number;
}

export const BARRIER_SIGNALS: BarrierSignalMeta[] = [
  {
    id: 'discrimination',
    metricId: 'pses_q65',
    labelEn: 'Workplace discrimination',
    labelFr: 'Discrimination au travail',
    shortEn: 'Discrimination',
    shortFr: 'Discrimination',
    sourceEn: '2024 Employee Survey',
    sourceFr: 'Sondage des employés 2024',
    higherIsBarrier: true,
    unit: '%',
    elevatedThresholdPts: 1.5,
    maxScalePts: 35,
  },
  {
    id: 'harassment',
    metricId: 'pses_q58',
    labelEn: 'Workplace harassment',
    labelFr: 'Harcèlement au travail',
    shortEn: 'Harassment',
    shortFr: 'Harcèlement',
    sourceEn: '2024 Employee Survey',
    sourceFr: 'Sondage des employés 2024',
    higherIsBarrier: true,
    unit: '%',
    elevatedThresholdPts: 1.5,
    maxScalePts: 35,
  },
  {
    id: 'hiringBias',
    metricId: 'snps_sta14a',
    labelEn: 'Bias or barriers in hiring',
    labelFr: 'Préjugés ou obstacles en dotation',
    shortEn: 'Hiring bias',
    shortFr: 'Dotation',
    sourceEn: '2025 Staffing Survey',
    sourceFr: 'Sondage sur la dotation 2025',
    higherIsBarrier: true,
    unit: '%',
    elevatedThresholdPts: 1.5,
    maxScalePts: 40,
  },
  {
    id: 'complaintSafety',
    metricId: 'pses_q42',
    labelEn: 'Feel safe filing a complaint',
    labelFr: 'Se sentent en sécurité pour se plaindre',
    shortEn: 'Complaints',
    shortFr: 'Recours',
    sourceEn: '2024 Employee Survey',
    sourceFr: 'Sondage des employés 2024',
    higherIsBarrier: false,
    unit: '%',
    elevatedThresholdPts: 2.0,
    maxScalePts: 100,
  },
  {
    id: 'accommodation',
    metricId: 'pses_q88',
    labelEn: 'Comfortable asking for accommodation',
    labelFr: 'À l’aise de demander une adaptation',
    shortEn: 'Accomm.',
    shortFr: 'Adapt.',
    sourceEn: '2024 Employee Survey',
    sourceFr: 'Sondage des employés 2024',
    higherIsBarrier: false,
    unit: '%',
    elevatedThresholdPts: 2.0,
    maxScalePts: 100,
  },
  {
    id: 'branchHotspot',
    metricId: 'branch_max_gap',
    labelEn: 'Internal branch hotspot',
    labelFr: 'Écart caché entre directions',
    shortEn: 'Branch spike',
    shortFr: 'Directions',
    sourceEn: '2024 Branch Results',
    sourceFr: 'Résultats par direction 2024',
    higherIsBarrier: true,
    unit: 'pp',
    elevatedThresholdPts: 2.0,
    maxScalePts: 30,
  },
];

export interface OrgBarrierSignalReading {
  id: BarrierSignalId;
  value: number | null;
  federalAvg: number | null;
  /** Positive means steeper barrier than federal average; negative means stronger than average. */
  barrierGapPts: number | null;
  isElevated: boolean;
  /** 0..1 visual intensity (0 if unpublished). */
  intensity: number;
}

export interface OrgConsolidatedBarrierProfile {
  deptId: string;
  nameEn: string;
  nameFr: string;
  sector: string;
  headcount: number | null;
  signals: Record<BarrierSignalId, OrgBarrierSignalReading>;
  elevatedCount: number;
  publishedCount: number;
  /** Average positive barrier pressure across published signals (0..100 scale for ranking). */
  pressureIndex: number;
  topBarrierSignal: BarrierSignalId | null;
}

export function buildOrgBarrierProfiles(
  departments: DepartmentRecord[],
  identityGroup: IdentityGroupKey,
  year: number
): {
  profiles: OrgConsolidatedBarrierProfile[];
  federalAverages: Record<BarrierSignalId, number | null>;
} {
  // Step 1: Extract published values and compute true federal averages (never counting nulls)
  const rawByDept = new Map<string, Record<BarrierSignalId, number | null>>();
  const sums: Record<BarrierSignalId, { sum: number; count: number }> = {
    discrimination: { sum: 0, count: 0 },
    harassment: { sum: 0, count: 0 },
    hiringBias: { sum: 0, count: 0 },
    complaintSafety: { sum: 0, count: 0 },
    accommodation: { sum: 0, count: 0 },
    branchHotspot: { sum: 0, count: 0 },
  };

  for (const dept of departments) {
    const rec = {} as Record<BarrierSignalId, number | null>;
    for (const sig of BARRIER_SIGNALS) {
      const val = extractDepartmentMetric(dept, sig.metricId, identityGroup, year);
      const clean = val !== null && Number.isFinite(val) ? Number(val.toFixed(1)) : null;
      rec[sig.id] = clean;
      if (clean !== null) {
        sums[sig.id].sum += clean;
        sums[sig.id].count += 1;
      }
    }
    rawByDept.set(dept.id, rec);
  }

  const federalAverages = {} as Record<BarrierSignalId, number | null>;
  for (const sig of BARRIER_SIGNALS) {
    const bucket = sums[sig.id];
    federalAverages[sig.id] =
      bucket.count > 0 ? Number((bucket.sum / bucket.count).toFixed(1)) : null;
  }

  // Step 2: Build consolidated per-organization profiles
  const profiles: OrgConsolidatedBarrierProfile[] = departments.map((dept) => {
    const rec = rawByDept.get(dept.id)!;
    const signals = {} as Record<BarrierSignalId, OrgBarrierSignalReading>;
    let elevatedCount = 0;
    let publishedCount = 0;
    let intensitySum = 0;
    let topSignal: BarrierSignalId | null = null;
    let topGap = -Infinity;

    for (const sig of BARRIER_SIGNALS) {
      const value = rec[sig.id];
      const fed = federalAverages[sig.id];
      if (value === null) {
        signals[sig.id] = {
          id: sig.id,
          value: null,
          federalAvg: fed,
          barrierGapPts: null,
          isElevated: false,
          intensity: 0,
        };
        continue;
      }

      publishedCount += 1;
      // Positive barrierGapPts ALWAYS means worse barrier than federal average
      const barrierGapPts =
        fed !== null
          ? Number((sig.higherIsBarrier ? value - fed : fed - value).toFixed(1))
          : null;
      const isElevated = barrierGapPts !== null && barrierGapPts >= sig.elevatedThresholdPts;
      if (isElevated) elevatedCount += 1;

      // Normalized 0..1 intensity combining level and gap above federal average
      const baseIntensity = sig.higherIsBarrier
        ? Math.min(1, Math.max(0, value / sig.maxScalePts))
        : Math.min(1, Math.max(0, (100 - value) / 70));
      const gapBoost = barrierGapPts !== null ? Math.max(0, Math.min(0.45, barrierGapPts / 18)) : 0;
      const intensity = Number(Math.min(1, baseIntensity * 0.65 + gapBoost).toFixed(3));
      intensitySum += intensity;

      if (barrierGapPts !== null && barrierGapPts > topGap) {
        topGap = barrierGapPts;
        topSignal = sig.id;
      }

      signals[sig.id] = {
        id: sig.id,
        value,
        federalAvg: fed,
        barrierGapPts,
        isElevated,
        intensity,
      };
    }

    const pressureIndex =
      publishedCount > 0 ? Math.round((intensitySum / publishedCount) * 100) : 0;

    return {
      deptId: dept.id,
      nameEn: dept.name,
      nameFr: dept.nameFr,
      sector: dept.sector,
      headcount: dept.employees,
      signals,
      elevatedCount,
      publishedCount,
      pressureIndex,
      topBarrierSignal: topSignal,
    };
  });

  profiles.sort(
    (a, b) =>
      b.elevatedCount - a.elevatedCount ||
      b.pressureIndex - a.pressureIndex ||
      a.nameEn.localeCompare(b.nameEn)
  );

  return { profiles, federalAverages };
}

/**
 * Matches a department name against the 37 organizations published in the
 * 2025 Staffing Survey reported grounds dataset.
 */
export function findOrgStaffingGrounds(
  complete: GcEquityCompletePartition | null,
  orgNameEn: string
) {
  if (!complete?.staffingGrounds2025?.byOrganization?.length || !orgNameEn) return null;
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  const target = norm(orgNameEn);
  return (
    complete.staffingGrounds2025.byOrganization.find((o) => {
      const cand = norm(o.orgEn);
      return cand === target || cand.includes(target) || target.includes(cand);
    }) || null
  );
}

/**
 * Builds a clean, plain-language cited evidence summary combining published figures
 * across independent federal datasets for one organization.
 */
export function buildCitedEvidenceBrief(
  profile: OrgConsolidatedBarrierProfile,
  groupLabel: string,
  orgGrounds: ReturnType<typeof findOrgStaffingGrounds>,
  lang: Language
): string {
  const name = lang === 'fr' ? profile.nameFr : profile.nameEn;
  const lines: string[] = [];

  lines.push(
    lang === 'fr'
      ? `${name} — Résumé des résultats publiés (${groupLabel})`
      : `${name} — Summary of Published Evidence (${groupLabel})`
  );
  lines.push(
    lang === 'fr'
      ? `Obstacles plus élevés que la moyenne fédérale : ${profile.elevatedCount} sur ${profile.publishedCount} indicateurs publiés.`
      : `Steeper barriers than the federal average: ${profile.elevatedCount} of ${profile.publishedCount} published measures.`
  );

  for (const sig of BARRIER_SIGNALS) {
    const r = profile.signals[sig.id];
    if (r.value === null) continue;
    const label = lang === 'fr' ? sig.labelFr : sig.labelEn;
    const src = lang === 'fr' ? sig.sourceFr : sig.sourceEn;
    const unit = sig.unit === 'pp' ? ' pts' : '%';
    const avgPart =
      r.federalAvg !== null
        ? lang === 'fr'
          ? ` (moyenne fédérale : ${r.federalAvg}${unit})`
          : ` (federal average: ${r.federalAvg}${unit})`
        : '';
    lines.push(`• ${label}: ${r.value}${unit}${avgPart} — ${src}`);
  }

  if (orgGrounds && orgGrounds.grounds.length > 0) {
    const top3 = orgGrounds.grounds
      .filter((g) => g.pct > 0)
      .slice(0, 3)
      .map((g) => `${lang === 'fr' ? g.groundFr : g.groundEn} (${g.pct}%)`)
      .join(', ');
    if (top3) {
      lines.push(
        lang === 'fr'
          ? `• Principaux motifs de préjugés en dotation déclarés (Sondage 2025) : ${top3}`
          : `• Most reported grounds of hiring bias (2025 Staffing Survey): ${top3}`
      );
    }
  }

  lines.push(
    lang === 'fr'
      ? 'Source : Données publiques du gouvernement du Canada compilées via GC Equity.'
      : 'Source: Published Government of Canada datasets compiled via GC Equity.'
  );

  return lines.join('\n');
}

export interface ExecutiveLadderInsight {
  asOf: string;
  levels: Array<{
    level: string;
    total: number;
    womenPct: number | null;
    indigenousPct: number | null;
    disabilityPct: number | null;
    racializedPct: number | null;
  }>;
  availability: {
    women: number | null;
    indigenous: number | null;
    disability: number | null;
    racialized: number | null;
  };
  ex01ToEx05Shift: {
    women: number | null;
    indigenous: number | null;
    disability: number | null;
    racialized: number | null;
  };
}

export function summarizeExecutiveLadder(
  execLevels: GcEquityCompletePartition['executiveLevels2025']
): ExecutiveLadderInsight | null {
  if (!execLevels || !execLevels.levels?.length) return null;
  const exOnly = execLevels.levels
    .filter((l) => /^EX-0[1-5]$/i.test(l.level))
    .map((l) => ({
      level: l.level,
      total: l.total ?? 0,
      womenPct: l.womenPct,
      indigenousPct: l.indigenousPct,
      disabilityPct: l.disabilityPct,
      racializedPct: l.racializedPct,
    }));

  if (exOnly.length === 0) return null;
  const ex01 = exOnly.find((l) => l.level === 'EX-01');
  const ex05 = exOnly.find((l) => l.level === 'EX-05');
  const diff = (a: number | null | undefined, b: number | null | undefined) =>
    a != null && b != null ? Number((b - a).toFixed(1)) : null;

  return {
    asOf: execLevels.asOf,
    levels: exOnly,
    availability: execLevels.overallExecutiveAvailability,
    ex01ToEx05Shift: {
      women: diff(ex01?.womenPct, ex05?.womenPct),
      indigenous: diff(ex01?.indigenousPct, ex05?.indigenousPct),
      disability: diff(ex01?.disabilityPct, ex05?.disabilityPct),
      racialized: diff(ex01?.racializedPct, ex05?.racializedPct),
    },
  };
}
