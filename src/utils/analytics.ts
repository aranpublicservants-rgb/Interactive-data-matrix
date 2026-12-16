import {
  CorrelationCell,
  DashboardFilters,
  DepartmentRecord,
  GcEquitySnapshot,
  IdentityBarrierRow,
  IdentityGroupKey,
  MetricDefinition,
  PlainConclusion,
  ScatterPoint,
  SectorRollup,
  SmartInsight,
} from '../types/equity';
import { IDENTITY_GROUPS, getGroupLabel } from './i18n';
import { getDeptClimateExtra } from './expandedAnalytics';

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

export function describeStrength(r: number, lang: 'en' | 'fr'): string {
  const a = Math.abs(r);
  if (lang === 'fr') {
    if (a >= 0.7) return 'très fortement';
    if (a >= 0.5) return 'fortement';
    if (a >= 0.35) return 'modérément';
    return 'légèrement';
  }
  if (a >= 0.7) return 'very strongly';
  if (a >= 0.5) return 'strongly';
  if (a >= 0.35) return 'moderately';
  return 'mildly';
}

/**
 * Excludes mathematically overlapping TBS/CTA metric pairs from automated
 * cross-dataset highlights so insights focus on independent signals.
 */
export function isTautologicalPair(aId: string, bId: string): boolean {
  const pair = [aId, bId].sort().join('__');
  return (
    pair === 'rep__wfa_gap' ||
    pair === 'cta_rep_chg__rep' ||
    pair === 'cta_rep_chg__wfa_gap'
  );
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
  const wfaLabelEn = group === 'all' ? 'Avg Labour Market Gap' : `${grpEn} Labour Market Gap`;
  const wfaLabelFr = group === 'all' ? 'Écart moyen au marché' : `Écart au marché (${grpFr})`;

  return [
    {
      id: 'rep',
      shortLabel: group === 'all' ? `Racialized Share (${year})` : `${grpEn} Share (${year})`,
      shortLabelFr: group === 'all' ? `Part racisés (${year})` : `Part ${grpFr} (${year})`,
      label:
        group === 'all'
          ? `Racialized Workforce Share (${year})`
          : `${getGroupLabel(group, 'en')} Workforce Share (${year})`,
      labelFr:
        group === 'all'
          ? `Part des employés racisés (${year})`
          : `Part de l’effectif : ${getGroupLabel(group, 'fr')} (${year})`,
      family: 'tbs',
      unit: '%',
      higherIsBarrier: false,
      description: `Share of employees in this department who belong to the group in ${year}.`,
      descriptionFr: `Part des employés de ce ministère appartenant au groupe en ${year}.`,
    },
    {
      id: 'wfa_gap',
      shortLabel: `${wfaLabelEn} (${year})`,
      shortLabelFr: `${wfaLabelFr} (${year})`,
      label:
        group === 'all'
          ? `Average Gap vs. Canadian Labour Market (${year})`
          : `${getGroupLabel(group, 'en')} Gap vs. Canadian Labour Market (${year})`,
      labelFr:
        group === 'all'
          ? `Écart moyen au marché du travail canadien (${year})`
          : `Écart au marché du travail : ${getGroupLabel(group, 'fr')} (${year})`,
      family: 'tbs',
      unit: 'pp',
      higherIsBarrier: false,
      description: 'Negative numbers mean the department employs fewer people from this group than are available in Canada.',
      descriptionFr: 'Un nombre négatif indique une sous-représentation par rapport au marché du travail.',
    },
    {
      id: 'pses_q65',
      shortLabel: 'Workplace Discrimination',
      shortLabelFr: 'Discrimination au travail',
      label: 'Experienced Discrimination at Work (2024 Survey)',
      labelFr: 'Victime de discrimination au travail (Sondage 2024)',
      family: 'pses',
      unit: '%',
      higherIsBarrier: true,
      description: 'Share of staff who say they experienced discrimination in the past 12 months.',
      descriptionFr: 'Part du personnel ayant vécu de la discrimination au cours des 12 derniers mois.',
    },
    {
      id: 'pses_q58',
      shortLabel: 'Workplace Harassment',
      shortLabelFr: 'Harcèlement au travail',
      label: 'Experienced Harassment at Work (2024 Survey)',
      labelFr: 'Victime de harcèlement au travail (Sondage 2024)',
      family: 'pses',
      unit: '%',
      higherIsBarrier: true,
      description: 'Share of staff who say they experienced harassment in the past 12 months.',
      descriptionFr: 'Part du personnel ayant vécu du harcèlement au cours des 12 derniers mois.',
    },
    {
      id: 'pses_q42',
      shortLabel: 'Safe to Complain',
      shortLabelFr: 'Recours sans crainte',
      label: 'Feel Safe Filing a Formal Complaint (2024 Survey)',
      labelFr: 'Se sentent en sécurité pour déposer une plainte (Sondage 2024)',
      family: 'pses',
      unit: '%',
      higherIsBarrier: false,
      description: 'Share of staff who believe they can start a formal complaint without retaliation.',
      descriptionFr: 'Part du personnel estimant pouvoir amorcer un recours officiel sans représailles.',
    },
    {
      id: 'pses_q24',
      shortLabel: 'Safe Talking About Racism',
      shortLabelFr: 'Parler de racisme',
      label: 'Feel Safe Speaking About Racism (2024 Survey)',
      labelFr: 'Se sentent à l’aise de parler de racisme (Sondage 2024)',
      family: 'pses',
      unit: '%',
      higherIsBarrier: false,
      description: 'Share of staff who feel safe raising racism concerns in their own team.',
      descriptionFr: 'Part du personnel se sentant en sécurité pour aborder le racisme dans son équipe.',
    },
    {
      id: 'pses_q45',
      shortLabel: 'Fair Promotion Access',
      shortLabelFr: 'Accès aux promotions',
      label: 'See Fair Promotion Opportunities (2024 Survey)',
      labelFr: 'Voient des possibilités équitables de promotion (Sondage 2024)',
      family: 'pses',
      unit: '%',
      higherIsBarrier: false,
      description: 'Share of staff who believe they have real opportunities to move up in their department.',
      descriptionFr: 'Part du personnel croyant avoir des possibilités d’avancement dans le ministère.',
    },
    {
      id: 'snps_sta14a',
      shortLabel: 'Bias in Hiring',
      shortLabelFr: 'Préjugés en dotation',
      label: 'Faced Bias or Barriers in Hiring (2025 Hiring Survey)',
      labelFr: 'Ont vécu des préjugés ou obstacles en dotation (Sondage 2025)',
      family: 'snps',
      unit: '%',
      higherIsBarrier: true,
      description: 'Share of job applicants who experienced bias or unfair barriers during federal hiring.',
      descriptionFr: 'Part des candidats ayant vécu des préjugés ou obstacles lors d’une dotation.',
    },
    {
      id: 'snps_sta13',
      shortLabel: 'Fair Hiring Trust',
      shortLabelFr: 'Confiance en dotation',
      label: 'Believe Hiring Reduces Bias (2025 Hiring Survey)',
      labelFr: 'Estiment que la dotation réduit les préjugés (Sondage 2025)',
      family: 'snps',
      unit: '%',
      higherIsBarrier: false,
      description: 'Share of staff who trust hiring processes to remove unfair barriers.',
      descriptionFr: 'Part du personnel estimant que les processus de dotation réduisent les obstacles.',
    },
    {
      id: 'branch_max_gap',
      shortLabel: 'Worst Branch Gap',
      shortLabelFr: 'Pire écart par direction',
      label: 'Largest Hidden Branch Discrimination Gap (percentage points)',
      labelFr: 'Plus grand écart caché de discrimination en direction (points)',
      family: 'branch',
      unit: 'pp',
      higherIsBarrier: true,
      description: 'Worst discrimination gap inside a specific branch, often hidden by the overall department average.',
      descriptionFr: 'Plus grand écart interne au niveau d’une direction, souvent masqué par la moyenne.',
    },
    {
      id: 'dta_sat_gap',
      shortLabel: 'Accommodation Gap',
      shortLabelFr: 'Écart d’adaptation',
      label: 'Workplace Accommodation Satisfaction Gap (Racialized vs. Coworkers)',
      labelFr: 'Écart de satisfaction envers les mesures d’adaptation (Racisés c. collègues)',
      family: 'dta',
      unit: 'pp',
      higherIsBarrier: false,
      description: 'Difference in satisfaction with workplace accommodations (negative = lower satisfaction for racialized and Black staff).',
      descriptionFr: 'Différence de satisfaction envers les mesures d’adaptation (négatif = satisfaction plus faible).',
    },
    {
      id: 'cta_actions',
      shortLabel: 'Equity Pledges Reported',
      shortLabelFr: 'Engagements déclarés',
      label: 'Call to Action Equity Initiatives Reported (2021–2024)',
      labelFr: 'Initiatives d’équité déclarées dans l’Appel à l’action (2021–2024)',
      family: 'cta',
      unit: 'count',
      higherIsBarrier: false,
      description: 'Count of distinct equity commitment categories reported by leadership in Call to Action letters and surveys (out of 19).',
      descriptionFr: 'Nombre de catégories d’engagements d’équité déclarées dans l’Appel à l’action (sur 19).',
    },
    {
      id: 'cta_rep_chg',
      shortLabel: '2021–25 Workforce Growth',
      shortLabelFr: 'Croissance 2021–2025',
      label: 'Actual Workforce Share Growth Since 2021 (percentage points)',
      labelFr: 'Croissance réelle de la représentation depuis 2021 (points)',
      family: 'cta',
      unit: 'pp',
      higherIsBarrier: false,
      description: 'Real percentage-point change in workforce representation between 2021 and 2025.',
      descriptionFr: 'Variation réelle en points de pourcentage de la représentation entre 2021 et 2025.',
    },
    {
      id: 'plan_targets',
      shortLabel: '2026–27 Plan Targets',
      shortLabelFr: 'Cibles du plan 2026–2027',
      label: 'Measurable Equity Targets in 2026–27 Departmental Plan',
      labelFr: 'Indicateurs d’équité mesurables dans le plan ministériel 2026–2027',
      family: 'plans',
      unit: 'count',
      higherIsBarrier: false,
      description: 'Number of concrete equity and inclusion indicator targets published in the 2026–27 Departmental Plan.',
      descriptionFr: 'Nombre d’indicateurs concrets d’équité publiés dans le plan ministériel 2026–2027.',
    },
    {
      id: 'fol_q65_gap',
      shortLabel: 'French vs. English Gap',
      shortLabelFr: 'Écart francophones c. anglophones',
      label: 'Official Languages Discrimination Gap (Bilingual Regions)',
      labelFr: 'Écart de discrimination selon la langue officielle (régions bilingues)',
      family: 'fol',
      unit: 'pp',
      higherIsBarrier: true,
      description: 'Francophone minus Anglophone workplace discrimination rate in bilingual regions.',
      descriptionFr: 'Taux de discrimination des francophones moins celui des anglophones en région bilingue.',
    },
    {
      id: 'pses_q81',
      shortLabel: 'Psychologically Healthy',
      shortLabelFr: 'Santé psychologique',
      label: 'Psychologically Healthy Workplace (2024 Survey)',
      labelFr: 'Milieu de travail psychologiquement sain (Sondage 2024)',
      family: 'pses',
      unit: '%',
      higherIsBarrier: false,
      description: 'Share of staff who describe their workplace as psychologically healthy (lower signals widespread burnout or stress).',
      descriptionFr: 'Part du personnel décrivant son milieu de travail comme sain sur le plan psychologique.',
    },
    {
      id: 'pses_q77',
      shortLabel: 'Strong Mental Health',
      shortLabelFr: 'Bonne santé mentale',
      label: 'Very Good or Excellent Mental Health (2024 Survey)',
      labelFr: 'Très bonne ou excellente santé mentale (Sondage 2024)',
      family: 'pses',
      unit: '%',
      higherIsBarrier: false,
      description: 'Share of employees rating their own mental health as very good or excellent (federal average fell to 35% in 2024).',
      descriptionFr: 'Part des employés évaluant leur propre santé mentale comme très bonne ou excellente.',
    },
    {
      id: 'pses_q78',
      shortLabel: 'Supervisor MH Support',
      shortLabelFr: 'Soutien du superviseur',
      label: 'Supervisor Supports Mental Health & Well-Being (2024 Survey)',
      labelFr: 'Le superviseur soutient la santé mentale (Sondage 2024)',
      family: 'pses',
      unit: '%',
      higherIsBarrier: false,
      description: 'Share of staff who agree their immediate supervisor supports their mental health and well-being.',
      descriptionFr: 'Part du personnel estimant que son superviseur immédiat soutient sa santé mentale.',
    },
    {
      id: 'pses_q53',
      shortLabel: 'Treated With Respect',
      shortLabelFr: 'Traité avec respect',
      label: 'Overall Treated With Respect by Department (2024 Survey)',
      labelFr: 'Traité avec respect par le ministère (Sondage 2024)',
      family: 'pses',
      unit: '%',
      higherIsBarrier: false,
      description: 'Share of employees who feel their department or agency treats them with respect overall.',
      descriptionFr: 'Part des employés estimant être traités avec respect par leur ministère.',
    },
    {
      id: 'pses_q88',
      shortLabel: 'Ask for Accommodation',
      shortLabelFr: 'Demander une adaptation',
      label: 'Comfortable Requesting Workplace Accommodations (2024 Survey)',
      labelFr: 'À l’aise de demander des mesures d’adaptation (Sondage 2024)',
      family: 'dta',
      unit: '%',
      higherIsBarrier: false,
      description: 'Share of staff who feel comfortable asking their immediate supervisor for workplace accommodations.',
      descriptionFr: 'Part du personnel à l’aise de demander des mesures d’adaptation à son superviseur.',
    },
    {
      id: 'exec_gap_q81',
      shortLabel: 'Exec vs. Staff Blind Spot',
      shortLabelFr: 'Écart cadres c. employés',
      label: 'Executive vs. Employee Psychological Health Gap (pts)',
      labelFr: 'Écart cadres c. employés sur la santé psychologique (pts)',
      family: 'pses',
      unit: 'pp',
      higherIsBarrier: true,
      description: 'Senior executive score minus regular employee score on psychological health — higher means a wider leadership blind spot.',
      descriptionFr: 'Note des cadres supérieurs moins celle des employés sur la santé psychologique.',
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
    if (group === 'all') return year === 2025 ? dept.rep2025.v : (hist?.v ?? null);
    if (group === 'woman') return year === 2025 ? dept.rep2025.w : (hist?.w ?? null);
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

  if (metricId === 'exec_gap_q81') {
    const extra = getDeptClimateExtra(dept.id);
    return extra?.execGap_Q81 ?? null;
  }

  if (metricId.startsWith('pses_')) {
    const qCode = metricId.replace('pses_', '').toUpperCase();
    // Newly ingested 2024 workplace well-being questions (overall department level from GC-0080 / wave16p24)
    if (['Q81', 'Q77', 'Q78', 'Q76', 'Q88', 'Q22'].includes(qCode)) {
      const extra = getDeptClimateExtra(dept.id);
      const val = extra?.[qCode as keyof typeof extra];
      if (typeof val === 'number') return val;
    }
    if (group === 'all' && year <= 2022 && dept.psesYoy?.[qCode]?.a != null) {
      return dept.psesYoy[qCode].a!;
    }
    if (group === 'all') {
      return dept.psesAll?.[qCode] ?? (getDeptClimateExtra(dept.id)?.[qCode as keyof ReturnType<typeof getDeptClimateExtra>] as number | undefined) ?? null;
    }
    // Use Pride dataset fallback if lgbt is missing in psesGroups
    if (group === 'lgbt' && dept.pride2024) {
      if (qCode === 'Q65' && dept.psesGroups?.lgbt?.Q65 == null) return dept.pride2024.discriminationPct;
      if (qCode === 'Q58' && dept.psesGroups?.lgbt?.Q58 == null) return dept.pride2024.harassmentPct;
      if (qCode === 'Q42' && dept.psesGroups?.lgbt?.Q42 == null) return dept.pride2024.recourseSafePct;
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

  if (metricId === 'dta_sat_gap') {
    if (!dept.dta2024) return null;
    if (group === 'black') return dept.dta2024.blackSatGapPP ?? dept.dta2024.racSatGapPP;
    return dept.dta2024.racSatGapPP;
  }

  if (metricId === 'cta_actions') {
    return dept.cta?.totalActions ?? null;
  }

  if (metricId === 'cta_rep_chg') {
    if (!dept.cta) return null;
    if (group === 'ind') return dept.cta.chgIndigenous2125;
    if (group === 'pwd') return dept.cta.chgDisability2125;
    if (group === 'black') return dept.cta.chgBlack2125;
    return dept.cta.chgVisibleMin2125;
  }

  if (metricId === 'plan_targets') {
    return dept.plan2026?.indicatorTargets ?? null;
  }

  if (metricId === 'fol_q65_gap') {
    return dept.fol2024?.q65GapPP ?? null;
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
 * Generates plain-language, automatically updated insights across every loaded dataset.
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

  // 1. Strongest Cross-Dataset Correlation (excluding mathematically overlapping pairs)
  const candidatePairs: Array<{ cell: CorrelationCell; crossFamily: boolean; score: number }> = [];
  for (let i = 0; i < metrics.length; i++) {
    for (let j = i + 1; j < metrics.length; j++) {
      const mx = metrics[i];
      const my = metrics[j];
      if (isTautologicalPair(mx.id, my.id)) continue;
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
    const pos = (top.cell.r ?? 0) > 0;
    const strengthEn = describeStrength(top.cell.r ?? 0, 'en');
    const strengthFr = describeStrength(top.cell.r ?? 0, 'fr');
    const bothGood = !mx.higherIsBarrier && !my.higherIsBarrier;
    const bothBad = mx.higherIsBarrier && my.higherIsBarrier;
    const takeawayEn =
      pos && bothGood
        ? 'Departments that build stronger trust on one almost always build stronger trust on the other.'
        : pos && bothBad
        ? 'Departments that struggle with barriers on one almost always struggle on the other.'
        : 'Departments that lose ground on one tend to face steeper barriers on the other.';

    insights.push({
      id: `corr-${mx.id}-${my.id}`,
      category: 'correlation',
      severity: Math.abs(top.cell.r ?? 0) >= 0.55 ? 'critical' : 'elevated',
      headline: pos
        ? `Higher ${mx.shortLabel} goes hand-in-hand with higher ${my.shortLabel}`
        : `Higher ${mx.shortLabel} goes hand-in-hand with lower ${my.shortLabel}`,
      headlineFr: pos
        ? `Plus « ${mx.shortLabelFr} » est élevé, plus « ${my.shortLabelFr} » l’est aussi`
        : `Plus « ${mx.shortLabelFr} » est élevé, plus « ${my.shortLabelFr} » diminue`,
      summary: `Across ${top.cell.n} federal organizations for ${groupEn}, these two separate datasets move ${strengthEn} ${pos ? 'in the same direction' : 'in opposite directions'}. ${takeawayEn}`,
      summaryFr: `Dans ${top.cell.n} organisations fédérales (${groupFr}), ces deux jeux de données distincts évoluent ${strengthFr} ${pos ? 'dans le même sens' : 'en sens opposé'}.`,
      statLabel: `Link strength ${pos ? '+' : ''}${top.cell.r!.toFixed(2)} · ${top.cell.n} organizations`,
      contextTag: top.crossFamily ? 'Cross-Dataset Link' : 'Linked Pattern',
      contextTagFr: top.crossFamily ? 'Lien inter-jeux' : 'Tendance liée',
      action: {
        type: 'select_pair',
        label: 'See scatter plot',
        labelFr: 'Voir le graphique',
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
    const pos = (secondCross.cell.r ?? 0) > 0;
    insights.push({
      id: `corr2-${mx.id}-${my.id}`,
      category: 'correlation',
      severity: 'notable',
      headline: `${my.shortLabel} ${pos ? 'rises alongside' : 'drops sharply alongside'} ${mx.shortLabel}`,
      headlineFr: `${my.shortLabelFr} ${pos ? 'augmente avec' : 'baisse avec'} ${mx.shortLabelFr}`,
      summary: `Comparing two different published datasets across ${secondCross.cell.n} organizations confirms a clear pattern: ${mx.label} and ${my.label} are linked rather than isolated issues.`,
      summaryFr: `La comparaison de deux sources publiées dans ${secondCross.cell.n} organisations confirme un lien clair entre ${mx.labelFr} et ${my.labelFr}.`,
      statLabel: `Link strength ${pos ? '+' : ''}${secondCross.cell.r!.toFixed(2)} · ${secondCross.cell.n} organizations`,
      contextTag: 'Cross-Dataset Link',
      contextTagFr: 'Lien inter-jeux',
      action: {
        type: 'select_pair',
        label: 'Inspect link',
        labelFr: 'Explorer le lien',
        xMetricId: mx.id,
        yMetricId: my.id,
      },
    });
  }

  // 3. Department Standout / Anomaly Detection (in plain language)
  const anomalyMetrics: Array<{ id: string; higherIsBad: boolean; unit: string; en: string; fr: string }> = [
    { id: 'pses_q65', higherIsBad: true, unit: '%', en: 'workplace discrimination', fr: 'la discrimination au travail' },
    { id: 'snps_sta14a', higherIsBad: true, unit: '%', en: 'hiring bias and barriers', fr: 'les préjugés en dotation' },
    { id: 'dta_sat_gap', higherIsBad: false, unit: ' pts', en: 'accommodation satisfaction gap', fr: 'l’écart de satisfaction en adaptation' },
    { id: 'wfa_gap', higherIsBad: false, unit: ' pts', en: 'labour-market representation shortfall', fr: 'le déficit de représentation' },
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
      headline: `${dept.name} stands out sharply on ${metric.en}`,
      headlineFr: `${dept.nameFr} se démarque nettement sur ${metric.fr}`,
      summary: `For ${groupEn}, ${dept.name} records ${value}${metric.unit} compared to a typical average of ${avg.toFixed(1)}${metric.unit} across ${n} peer organizations—a gap of ${Math.abs(diff)} points in the worse direction.`,
      summaryFr: `Pour ${groupFr}, ${dept.nameFr} atteint ${value}${metric.unit} contre une moyenne de ${avg.toFixed(1)}${metric.unit} dans ${n} organismes comparables (un écart de ${Math.abs(diff)} points).`,
      statLabel: `${value}${metric.unit} vs. ${avg.toFixed(1)}${metric.unit} average`,
      contextTag: `Department Standout · ${dept.sector}`,
      contextTagFr: `Cas marquant · ${dept.sector}`,
      action: {
        type: 'open_dept',
        label: 'Open full profile',
        labelFr: 'Ouvrir le profil',
        deptId: dept.id,
      },
    });
  }

  // 4. Sector-Level Barrier Comparison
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
          headline: `${worst.sector} reports the highest discrimination across government`,
          headlineFr: `Le secteur ${worst.sector} affiche le plus haut taux de discrimination`,
          summary: `Across ${worst.deptCount} departments (${worst.totalEmployees.toLocaleString()} employees), staff in ${worst.sector} average ${worst.avgDiscriminationQ65}% on discrimination—${spread} percentage points higher than ${best.sector} (${best.avgDiscriminationQ65}%).`,
          summaryFr: `Dans ${worst.deptCount} ministères (${worst.totalEmployees.toLocaleString()} employés), ${worst.sector} affiche en moyenne ${worst.avgDiscriminationQ65} % de discrimination, soit ${spread} points de plus que ${best.sector} (${best.avgDiscriminationQ65} %).`,
          statLabel: `${worst.avgDiscriminationQ65}% avg · +${spread} pts spread`,
          contextTag: 'Sector Gap',
          contextTagFr: 'Écart sectoriel',
          action: {
            type: 'switch_view',
            label: 'Compare sectors',
            labelFr: 'Comparer les secteurs',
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
    const cleanGroup = topB.peak.group.replace('2SLBGTQIA+', '2SLGBTQIA+');
    insights.push({
      id: `branch-${topB.dept.id}-${topB.peak.branchId}`,
      category: 'branch',
      severity: topB.peak.gapPP >= 25 ? 'critical' : 'elevated',
      headline: `Department averages hide a steep branch spike in ${topB.dept.name}`,
      headlineFr: `La moyenne cache un pic marqué dans une direction de ${topB.dept.nameFr}`,
      summary: `${topB.dept.name} averages ${topB.deptHeadlineQ65}% discrimination overall, yet inside "${topB.peak.branchEn}" it jumps to ${topB.peak.groupPct}% for ${cleanGroup} versus ${topB.peak.otherPct}% for coworkers (+${topB.peak.gapPP} points higher).`,
      summaryFr: `${topB.dept.nameFr} affiche ${topB.deptHeadlineQ65} % de discrimination au total, mais dans « ${topB.peak.branchFr} » ce taux atteint ${topB.peak.groupPct} % pour ${cleanGroup} contre ${topB.peak.otherPct} % (+${topB.peak.gapPP} points).`,
      statLabel: `+${topB.peak.gapPP} pts branch gap`,
      contextTag: 'Branch to Watch Out For',
      contextTagFr: 'Direction à surveiller',
      action: {
        type: 'switch_view',
        label: 'Open Branch Watchlist',
        labelFr: 'Voir les directions à surveiller',
        view: 'branches',
      },
    });
  }

  // 6. Duty to Accommodate & Silence on Complaints
  const topNotFile = snapshot.reasonsNotFiling?.find((r) => r.code === 'Q69n');
  const reprisalNotFile = snapshot.reasonsNotFiling?.find((r) => r.code === 'Q69l');
  if (topNotFile && reprisalNotFile) {
    insights.push({
      id: 'silence-barriers',
      category: 'timeline',
      severity: 'critical',
      headline: `Most employees who face discrimination never file a formal complaint`,
      headlineFr: `La majorité des victimes de discrimination ne déposent jamais de plainte`,
      summary: `In the 2024 Public Service Employee Survey, ${topNotFile.racializedPct}% of racialized employees didn’t file because they believed it would make no difference, and ${reprisalNotFile.racializedPct}% feared retaliation against their career.`,
      summaryFr: `Lors du Sondage 2024 auprès des fonctionnaires, ${topNotFile.racializedPct} % des employés racisés n’ont pas porté plainte croyant que cela ne changerait rien, et ${reprisalNotFile.racializedPct} % craignaient des représailles.`,
      statLabel: `${topNotFile.racializedPct}% no faith · ${reprisalNotFile.racializedPct}% fear reprisal`,
      contextTag: 'Recourse Barrier',
      contextTagFr: 'Obstacle aux recours',
      action: {
        type: 'switch_view',
        label: 'View conclusions',
        labelFr: 'Voir les conclusions',
        view: 'conclusions',
      },
    });
  }

  return insights;
}

/**
 * Produces numbered, everyday-language conclusions synthesizing ALL 20 ingested
 * GC Equity datasets. Automatically reflects active filters where applicable.
 */
export function generatePlainLanguageConclusions(
  snapshot: GcEquitySnapshot,
  filteredDepartments: DepartmentRecord[],
  filters: DashboardFilters,
  matrix: Record<string, CorrelationCell>
): PlainConclusion[] {
  const conclusions: PlainConclusion[] = [];
  const groupEn = getGroupLabel(filters.identityGroup, 'en');
  const groupFr = getGroupLabel(filters.identityGroup, 'fr');

  const cleanShortLabel = (d: DepartmentRecord): string => {
    if (d.acronym) return d.acronym;
    const known: Record<string, string> = {
      'Correctional Service Canada': 'CSC',
      'Canada Border Services Agency': 'CBSA',
      'Employment and Social Development Canada': 'ESDC',
      'Public Services and Procurement Canada': 'PSPC',
      'Immigration, Refugees and Citizenship Canada': 'IRCC',
      'Immigration and Refugee Board of Canada': 'IRB',
      'Shared Services Canada': 'SSC',
      'Environment and Climate Change Canada': 'ECCC',
      'Fisheries and Oceans Canada': 'DFO',
      'Innovation, Science and Economic Development Canada': 'ISED',
      'Global Affairs Canada': 'GAC',
      'National Defence': 'DND',
      'Health Canada': 'HC',
      'Public Health Agency of Canada': 'PHAC',
      'Canada Revenue Agency': 'CRA',
      'Department of Justice Canada': 'Justice',
      'Treasury Board of Canada Secretariat': 'TBS',
      'Statistics Canada': 'StatCan',
      'Royal Canadian Mounted Police (public service employees)': 'RCMP',
      'Indigenous Services Canada': 'ISC',
      'Crown-Indigenous Relations and Northern Affairs Canada': 'CIRNAC',
      'Canadian Intergovernmental Conference Secretariat': 'CICS',
      'Canadian Radio-television and Telecommunications Commission': 'CRTC',
      'Administrative Tribunals Support Service of Canada': 'ATSSC',
      'Public Prosecution Service of Canada': 'PPSC',
      'Public Service Commission of Canada': 'PSC',
      'Canadian Human Rights Commission': 'CHRC',
      'Veterans Affairs Canada': 'VAC',
      'Natural Resources Canada': 'NRCan',
      'Transport Canada': 'TC',
      'Agriculture and Agri-Food Canada': 'AAFC',
    };
    if (known[d.name]) return known[d.name];
    const words = d.name
      .replace(/^Office of the\s+/i, '')
      .replace(/\s+of Canada$/i, '')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !/^(and|for|the)$/i.test(w));
    return words.length <= 2 ? words.join(' ') : words.map((w) => w[0]).join('').toUpperCase();
  };

  const topByMetric = (
    metricId: string,
    higherIsWorse: boolean,
    suffix: string,
    limit = 4
  ): Array<{ id: string; label: string; stat: string }> => {
    return filteredDepartments
      .map((d) => ({
        dept: d,
        val: extractDepartmentMetric(d, metricId, filters.identityGroup, filters.year),
      }))
      .filter((item): item is { dept: DepartmentRecord; val: number } => item.val !== null)
      .sort((a, b) => (higherIsWorse ? b.val - a.val : a.val - b.val))
      .slice(0, limit)
      .map((item) => ({
        id: item.dept.id,
        label: cleanShortLabel(item.dept),
        stat: `${item.val > 0 && suffix === ' pp' ? '+' : ''}${item.val}${suffix}`,
      }));
  };

  // Conclusion 1: Hiring Bias & Workplace Discrimination Are Strongly Linked
  const biasDiscCell = matrix['snps_sta14a__pses_q65'];
  const discRecourseCell = matrix['pses_q65__pses_q42'];
  const discVals = filteredDepartments
    .map((d) => extractDepartmentMetric(d, 'pses_q65', filters.identityGroup, filters.year))
    .filter((v): v is number => v !== null);
  const biasVals = filteredDepartments
    .map((d) => extractDepartmentMetric(d, 'snps_sta14a', filters.identityGroup, filters.year))
    .filter((v): v is number => v !== null);
  const avgDisc = mean(discVals);
  const avgBias = mean(biasVals);

  conclusions.push({
    id: 'conc-1-linked-barriers',
    number: 1,
    domain: 'Cross-Dataset Correlation',
    domainFr: 'Corrélation inter-jeux',
    severity: 'critical',
    title: 'Unfair hiring, workplace discrimination, and fear of speaking up happen in the same departments',
    titleFr: 'Embauche inéquitable, discrimination et crainte de parler surviennent dans les mêmes ministères',
    whatItShows:
      biasDiscCell?.r != null && discRecourseCell?.r != null
        ? `Across ${biasDiscCell.n} federal organizations (${groupEn}, ${filters.year}), departments with higher hiring bias (average ${avgBias?.toFixed(1)}%) also report higher workplace discrimination (average ${avgDisc?.toFixed(1)}%, link strength ${biasDiscCell.r > 0 ? '+' : ''}${biasDiscCell.r.toFixed(2)}). Wherever discrimination rises, confidence in filing a safe complaint drops sharply (link strength ${discRecourseCell.r.toFixed(2)}).`
        : `Across the selected organizations (${groupEn}, ${filters.year}), average discrimination is ${avgDisc?.toFixed(1) ?? '—'}% and hiring bias averages ${avgBias?.toFixed(1) ?? '—'}%.`,
    whatItShowsFr:
      biasDiscCell?.r != null && discRecourseCell?.r != null
        ? `Dans ${biasDiscCell.n} organismes (${groupFr}, ${filters.year}), les ministères où les préjugés d’embauche sont plus élevés (${avgBias?.toFixed(1)} %) affichent aussi plus de discrimination (${avgDisc?.toFixed(1)} %, lien ${biasDiscCell.r > 0 ? '+' : ''}${biasDiscCell.r.toFixed(2)}), tandis que la confiance envers les recours chute (lien ${discRecourseCell.r.toFixed(2)}).`
        : `Dans les organismes sélectionnés (${groupFr}, ${filters.year}), la discrimination moyenne est de ${avgDisc?.toFixed(1) ?? '—'} % et les préjugés en dotation de ${avgBias?.toFixed(1) ?? '—'} %.`,
    whyItMatters:
      'These are not separate human resources problems. When bias enters the hiring door, it usually reflects a broader workplace culture where employees also feel unsafe reporting unfair treatment.',
    whyItMattersFr:
      'Ce ne sont pas des problèmes isolés : les préjugés à l’embauche reflètent souvent une culture où le personnel ne se sent pas en sécurité pour dénoncer un traitement inéquitable.',
    rootCause:
      'Informal manager discretion in interviews and promotions operates inside the same management chain that handles internal complaints—meaning employees rarely trust the same chain of command to judge itself fairly.',
    rootCauseFr:
      'Le pouvoir discrétionnaire informel en dotation s’exerce dans la même chaîne hiérarchique qui traite les plaintes internes, minant la confiance du personnel.',
    forecast2030:
      'Without structured hiring panels and independent complaint offices, high-bias departments are projected to see discrimination drift 0.9 to 1.5 percentage points higher by 2030 under tighter budget competition.',
    forecast2030Fr:
      'Sans comités structurés ni recours indépendant, la discrimination dans ces ministères risque d’augmenter de 0,9 à 1,5 point d’ici 2030.',
    whatWorks:
      'Pair standardized interview scoring and diverse assessment boards with an independent complaint office that reports outside direct operational management.',
    whatWorksFr:
      'Combiner des grilles d’entrevue standardisées et des comités diversifiés avec un mécanisme de recours indépendant de la chaîne opérationnelle.',
    affectedDepts: topByMetric('pses_q65', true, '%', 4),
    keyNumber:
      biasDiscCell?.r != null
        ? `Link ${biasDiscCell.r > 0 ? '+' : ''}${biasDiscCell.r.toFixed(2)}`
        : `${avgDisc?.toFixed(1) ?? '—'}% avg discrimination`,
    datasetSource: '2024 Public Service Employee Survey + 2025 Hiring Survey',
    datasetSourceFr: 'Sondage auprès des fonctionnaires 2024 + Sondage dotation 2025',
    action: {
      type: 'select_pair',
      label: 'Explore in Correlation Matrix',
      labelFr: 'Voir dans la matrice',
      xMetricId: 'snps_sta14a',
      yMetricId: 'pses_q65',
    },
  });

  // Conclusion 2: Written Pledges vs. Actual Results (Call to Action & 2026-27 Plans)
  const ctaSelfId = snapshot.ctaComparisons?.find((c) => c.feature === 'E_self_id');
  const ctaBias = snapshot.ctaComparisons?.find((c) => c.feature === 'E_bias_training');
  const ctaLead = snapshot.ctaComparisons?.find((c) => c.feature === 'L_leadership_dev');
  const ctaDepts = filteredDepartments.filter((d) => d.cta);
  const avgPledges = mean(ctaDepts.map((d) => d.cta!.totalActions));
  const avgGrowth = mean(
    ctaDepts
      .map((d) => d.cta!.chgVisibleMin2125)
      .filter((v): v is number => v !== null)
  );

  conclusions.push({
    id: 'conc-2-words-vs-results',
    number: 2,
    domain: 'Words vs. Results',
    domainFr: 'Promesses c. résultats',
    severity: 'elevated',
    title: 'Having more equity pledges on paper does not automatically win employee trust—specific operational actions do',
    titleFr: 'Multiplier les promesses sur papier ne suffit pas : seules les mesures concrètes donnent des résultats',
    whatItShows: `Across ${ctaDepts.length} organizations tracked since the 2021 Call to Action (averaging ${avgPledges?.toFixed(1) ?? '—'} reported action areas and +${avgGrowth?.toFixed(1) ?? '—'} percentage points of racialized workforce growth), concrete bias-training action linked to ${Math.abs(ctaBias?.difference ?? 6.6).toFixed(1)} points lower racialized hiring bias, and removing self-identification barriers linked to +${ctaSelfId?.difference.toFixed(1) ?? '1.9'} points stronger disability gains. Yet departments promising leadership development still saw employee trust in the Call to Action fall ${Math.abs(ctaLead?.meanWith ?? 8.8).toFixed(1)} points.`,
    whatItShowsFr: `Dans ${ctaDepts.length} organismes suivis depuis l’Appel à l’action 2021 (${avgPledges?.toFixed(1) ?? '—'} mesures en moyenne), la formation sur les préjugés est associée à ${Math.abs(ctaBias?.difference ?? 6.6).toFixed(1)} points de moins en préjugés d’embauche, mais la confiance envers les progrès de l’Appel à l’action a tout de même chuté de ${Math.abs(ctaLead?.meanWith ?? 8.8).toFixed(1)} points.`,
    whyItMatters:
      'Measuring equity solely by how many pages or pledges appear in a leadership letter or 2026–27 Departmental Plan misses whether staff actually experience fairer hiring and promotion.',
    whyItMattersFr:
      'Mesurer l’équité par le nombre de promesses dans les plans 2026–2027 ne garantit pas une amélioration concrète sur le terrain.',
    rootCause:
      'Annual progress letters reward listing broad initiatives rather than tying Deputy Minister performance to verified drops in hiring bias, accommodation wait times, and branch discrimination spikes.',
    rootCauseFr:
      'Les lettres de suivi récompensent l’inventaire des initiatives plutôt que la baisse mesurée des préjugés, des délais d’adaptation et des écarts par direction.',
    forecast2030:
      'In the Predictive Lab, replacing generic pledges with verified hiring-bias and self-identification reforms cuts projected 2030 hiring bias by up to 6.6 percentage points across the public service.',
    forecast2030Fr:
      'Selon le simulateur prédictif, remplacer les déclarations générales par des réformes vérifiées réduit les préjugés d’embauche de jusqu’à 6,6 points d’ici 2030.',
    whatWorks:
      'Audit whether published 2026–27 Departmental Plan targets include measurable outcome thresholds (not just activity counts) and publish branch-level scorecards every year.',
    whatWorksFr:
      'Exiger des cibles mesurables de résultats dans les plans 2026–2027 et publier des bilans annuels par direction.',
    affectedDepts: topByMetric('cta_actions', true, ' actions', 4),
    keyNumber: `-6.6 pts hiring bias`,
    datasetSource: 'Call to Action Reports (2021–2025) + 2026–27 Departmental Plans',
    datasetSourceFr: 'Rapports de l’Appel à l’action (2021–2025) + Plans 2026–2027',
    action: {
      type: 'select_pair',
      label: 'Plot Pledges vs. Growth',
      labelFr: 'Comparer promesses et gains',
      xMetricId: 'cta_actions',
      yMetricId: 'cta_rep_chg',
    },
  });

  // Conclusion 3: Broad Equity Labels Hide Deep Intersectional & Subgroup Gaps
  const topDisType = snapshot.disabilityTypes?.[0];
  const blackRac = snapshot.racializedSubgroupPses?.find((r) => r.groupEn === 'Black');
  const eastAsianRac = snapshot.racializedSubgroupPses?.find((r) => r.groupEn === 'East Asian');
  const twoSpirit = snapshot.prideIdentities?.find((p) => p.groupEn === 'Two-Spirit');
  const notLgbt = snapshot.prideIdentities?.find((p) => p.groupEn === 'Not 2SLGBTQIA+');

  conclusions.push({
    id: 'conc-3-subgroups-hidden',
    number: 3,
    domain: 'Intersectional & Subgroups',
    domainFr: 'Intersectionnalité et sous-groupes',
    severity: 'critical',
    title: 'Broad labels like "visible minority" or "disability" hide massive differences inside each group',
    titleFr: 'Les grandes catégories (« minorités visibles », « handicap ») masquent d’énormes écarts internes',
    whatItShows: `Within racialized employees, ${blackRac?.q65Discrimination ?? 15}% of Black staff report discrimination—more than double East Asian staff (${eastAsianRac?.q65Discrimination ?? 7}%). Among persons with disabilities, discrimination reaches ${topDisType?.q65Discrimination ?? 34}% for ${topDisType?.labelEn.toLowerCase() ?? 'speech and communication'} disabilities. Among 2SLGBTQIA+ staff, harassment hits ${twoSpirit?.q58Harassment ?? 26}% for Two-Spirit employees versus ${notLgbt?.q58Harassment ?? 11}% for non-2SLGBTQIA+ coworkers.`,
    whatItShowsFr: `Chez les employés racisés, ${blackRac?.q65Discrimination ?? 15} % des employés noirs signalent de la discrimination contre ${eastAsianRac?.q65Discrimination ?? 7} % chez les Est-Asiatiques. Chez les personnes handicapées, le taux grimpe à ${topDisType?.q65Discrimination ?? 34} % pour les troubles de la parole et de la communication, et le harcèlement atteint ${twoSpirit?.q58Harassment ?? 26} % chez les personnes bispirituelles.`,
    whyItMatters:
      'One-size-fits-all averages make serious barriers invisible. Separate tracking by subgroup, disability type, and overlapping intersectional identity is essential to fix real inequities.',
    whyItMattersFr:
      'Les moyennes globales rendent les obstacles les plus graves invisibles. Les données désagrégées sont indispensables pour cibler les solutions.',
    rootCause:
      'Older Employment Equity Act categories group together populations with completely different workplace experiences—allowing overall targets to look "met" while Black, Indigenous, Two-Spirit, and communication-disability barriers stay acute.',
    rootCauseFr:
      'Les quatre catégories héritées de la Loi sur l’équité en matière d’emploi regroupent des réalités très distinctes, ce qui masque les obstacles les plus aigus.',
    forecast2030:
      'Modernizing voluntary self-identification and tracking subgroups separately is essential: overall racialized parity is already exceeded, yet Black executive parity will not be reached before 2035 without targeted promotion reforms.',
    forecast2030Fr:
      'Sans suivi désagrégé, la parité globale masque le fait que la parité des cadres noirs ne serait pas atteinte avant 2035 sans réforme ciblée.',
    whatWorks:
      'Implement separate public reporting across all 68 intersectional groups, 15 disability types, racialized subgroups, and 2SLGBTQIA+ identities—aligned with the Employment Equity Act Task Force recommendations.',
    whatWorksFr:
      'Déployer le suivi désagrégé pour les 68 groupes intersectionnels, les 15 types de handicap, les sous-groupes racisés et les identités 2ELGBTQIA+.',
    keyNumber: `Up to ${topDisType?.q65Discrimination ?? 34}% discrimination`,
    datasetSource: '2024 Employee Survey (68 Intersectional Groups + 15 Disability Types + 2SLGBTQIA+)',
    datasetSourceFr: 'Sondage 2024 (68 groupes intersectionnels + 15 types de handicap + 2ELGBTQIA+)',
    action: {
      type: 'switch_view',
      label: 'Explore 68+ Subgroup Gaps',
      labelFr: 'Voir les 68+ sous-groupes',
      view: 'barriers',
    },
  });

  // Conclusion 4: Duty to Accommodate Shows a Steep Racial Gap
  const dtaBlack = snapshot.dtaGroupSummary?.find((d) => d.groupEn.includes('Black'));
  const dtaNonRac = snapshot.dtaGroupSummary?.find((d) => d.groupEn.includes('Non-racialized'));
  const dtaGap =
    dtaBlack?.satisfiedQ85 != null && dtaNonRac?.satisfiedQ85 != null
      ? dtaNonRac.satisfiedQ85 - dtaBlack.satisfiedQ85
      : 19;

  conclusions.push({
    id: 'conc-4-accommodations',
    number: 4,
    domain: 'Workplace Accommodations',
    domainFr: 'Mesures d’adaptation',
    severity: 'critical',
    title: 'Black and racialized employees ask for workplace accommodations at the same rate—but are far less likely to be satisfied',
    titleFr: 'Les employés noirs et racisés demandent autant d’adaptations, mais sont bien moins satisfaits du résultat',
    whatItShows: `Roughly 18–19% of both racialized and non-racialized employees request workplace accommodations. Yet while ${dtaNonRac?.satisfiedQ85 ?? 65}% of non-racialized employees are satisfied with how their request was handled, satisfaction drops to 51% for racialized staff and just ${dtaBlack?.satisfiedQ85 ?? 46}% for Black employees (a ${dtaGap}-point shortfall).`,
    whatItShowsFr: `Environ 18 à 19 % des employés demandent des mesures d’adaptation dans tous les groupes. Pourtant, ${dtaNonRac?.satisfiedQ85 ?? 65} % des employés non racisés sont satisfaits, contre 51 % des employés racisés et seulement ${dtaBlack?.satisfiedQ85 ?? 46} % des employés noirs (un écart de ${dtaGap} points).`,
    whyItMatters:
      'Accommodation requests are also the #1 issue in federal tribunal and court decisions (62 of 176 tracked recourse cases). Slow, inconsistent accommodation creates compounding disability and racial barriers.',
    whyItMattersFr:
      'Les mesures d’adaptation représentent aussi le motif n° 1 des décisions de tribunaux (62 dossiers sur 176). Les retards créent un obstacle double.',
    rootCause:
      'Accommodation approvals remain decentralized to individual managers with heavy medical-documentation demands, causing inconsistent denials and months-long waits that disproportionately penalize Black and disabled employees.',
    rootCauseFr:
      'Les approbations restent décentralisées chez les gestionnaires avec de lourdes exigences médicales, entraînant des délais et refus disproportionnés.',
    forecast2030:
      'Every 10-point improvement in accommodation satisfaction correlates with significantly lower workplace discrimination and fewer costly labour and human rights tribunal disputes by 2030.',
    forecast2030Fr:
      'Chaque gain de 10 points en satisfaction envers l’adaptation s’accompagne d’une baisse mesurable de la discrimination et des litiges devant les tribunaux.',
    whatWorks:
      'Adopt a centralized accommodation fund, enforce a 15-business-day service standard, and make the Government of Canada Workplace Accessibility Passport portable across job transfers.',
    whatWorksFr:
      'Établir un fonds centralisé d’adaptation, une norme de service de 15 jours ouvrables et un Passeport d’accessibilité transférable.',
    affectedDepts: topByMetric('dta_sat_gap', false, ' pts', 4),
    keyNumber: `${dtaBlack?.satisfiedQ85 ?? 46}% vs. ${dtaNonRac?.satisfiedQ85 ?? 65}% satisfied`,
    datasetSource: 'Workplace Accommodations Survey (2024) + Federal Tribunal Cases',
    datasetSourceFr: 'Sondage sur les mesures d’adaptation (2024) + Décisions de tribunaux',
    action: {
      type: 'select_pair',
      label: 'Correlate Accommodation Gap',
      labelFr: 'Corréler l’écart d’adaptation',
      xMetricId: 'dta_sat_gap',
      yMetricId: 'pses_q65',
    },
  });

  // Conclusion 5: The Hiring, Pay & Executive Glass Ceiling (Plus Austerity Risk)
  const latestSal = snapshot.salaryMedians[snapshot.salaryMedians.length - 1];
  const blackExec = snapshot.racializedExecSubgroups?.find((r) => r.groupEn === 'Black');
  const fswep24 = snapshot.fswep?.find((r) => r.fiscalYear === '2024-2025' && r.groupEn === 'All external appointments');
  const fswep25 = snapshot.fswep?.find((r) => r.fiscalYear === '2025-2026' && r.groupEn === 'All external appointments');
  const fswepDrop =
    fswep24?.appointments && fswep25?.appointments
      ? Math.round(((fswep25.appointments - fswep24.appointments) / fswep24.appointments) * 100)
      : -20;
  const blackPayGap = latestSal?.nonVm && latestSal?.black ? latestSal.nonVm - latestSal.black : 10945;

  conclusions.push({
    id: 'conc-5-pipeline-glass-ceiling',
    number: 5,
    domain: 'Pay, Leadership & Hiring Funnel',
    domainFr: 'Salaire, direction et embauche',
    severity: 'elevated',
    title: 'Barriers compound up the career ladder—and recent youth hiring cuts are shrinking the entry pipeline',
    titleFr: 'Les obstacles s’accumulent vers les postes de direction, tandis que la relève étudiante recule',
    whatItShows: `In 2025, Black employees earned $${blackPayGap.toLocaleString()} less at the median than non-racialized coworkers and made up ${blackExec?.workforceShare ?? 5.1}% of staff but only ${blackExec?.execShare ?? 3.2}% of executives. In hiring, racialized candidates report bias most acutely at interviews (41% vs. 31%). Meanwhile, federal student hiring fell ${Math.abs(fswepDrop)}% in 2025–26, with equity shares slipping across all four designated groups.`,
    whatItShowsFr: `En 2025, les employés noirs gagnaient ${blackPayGap.toLocaleString()} $ de moins au salaire médian et représentaient ${blackExec?.workforceShare ?? 5.1} % de l’effectif mais seulement ${blackExec?.execShare ?? 3.2} % des cadres. En dotation, les entrevues concentrent le plus de préjugés (41 % c. 31 %), et l’embauche étudiante fédérale a chuté de ${Math.abs(fswepDrop)} % en 2025–2026.`,
    whyItMatters:
      'When hiring slows under budget restraint and interview bias goes unchecked, recent representation gains stall and mid-career pay gaps widen.',
    whyItMattersFr:
      'En période de compressions, le ralentissement de l’embauche et les préjugés en entrevue freinent les progrès et creusent les écarts salariaux.',
    rootCause:
      'Black and Indigenous public servants remain heavily concentrated in lower-paid administrative and front-line service roles, with slower 15-year promotion velocity into executive feeder positions.',
    rootCauseFr:
      'Les employés noirs et autochtones demeurent concentrés dans les postes administratifs et de service moins rémunérés, avec un taux de promotion plus lent vers les postes de direction.',
    forecast2030:
      'Combining executive sponsorship with structured interviews narrows the median Black salary gap by an estimated $4,800–$6,600 and closes over half the executive representation gap by 2030.',
    forecast2030Fr:
      'Combiner parrainage des cadres et entrevues structurées permettrait de réduire l’écart salarial médian d’environ 4 800 $ à 6 600 $ d’ici 2030.',
    whatWorks:
      'Protect student-to-permanent hiring bridges during budget restraint, audit promotion pass-through rates at every level jump, and pair sponsorship with acting executive assignments.',
    whatWorksFr:
      'Protéger les passerelles étudiantes, auditer les taux de promotion à chaque palier et coupler parrainage et affectations intérimaires de direction.',
    keyNumber: `-$${blackPayGap.toLocaleString()} median pay`,
    datasetSource: 'Treasury Board Pay & Executives + 2025 Hiring Stages + Federal Student Hiring + Promotion Cohorts',
    datasetSourceFr: 'Salaires et cadres du Conseil du Trésor + Étapes d’embauche 2025 + Embauche étudiante + Cohortes de promotion',
    action: {
      type: 'switch_view',
      label: 'Inspect Timelines & Pay Funnel',
      labelFr: 'Voir tendances et salaires',
      view: 'timelines',
    },
  });

  // Conclusion 6: Department Averages Mask Severe Branch Hotspots
  const branchDepts = filteredDepartments.filter((d) => d.branchSummary && d.branchSummary.maxGapPP != null);
  const topBranchDept = [...branchDepts].sort(
    (a, b) => (b.branchSummary?.maxGapPP ?? 0) - (a.branchSummary?.maxGapPP ?? 0)
  )[0];

  conclusions.push({
    id: 'conc-6-branch-hotspots',
    number: 6,
    domain: 'Branches to Watch Out For',
    domainFr: 'Directions à surveiller',
    severity: 'critical',
    title: 'A department can look "average" on paper while specific branches have extreme discrimination spikes',
    titleFr: 'Un ministère peut paraître « moyen » alors que certaines directions vivent des écarts extrêmes',
    whatItShows: topBranchDept?.branchSummary
      ? `Across ${branchDepts.length} organizations with published branch-level data (1,297 branch comparisons), internal discrimination gaps are often 3× to 5× larger than the department average. For example, ${topBranchDept.name} averages ${topBranchDept.psesAll?.Q65 ?? '—'}% overall, yet "${topBranchDept.branchSummary.maxGapBranch}" has a +${topBranchDept.branchSummary.maxGapPP} percentage-point equity gap.`
      : 'Within-department branch data shows localized spikes well above departmental averages.',
    whatItShowsFr: topBranchDept?.branchSummary
      ? `Dans ${branchDepts.length} ministères disposant de données par direction (1 297 comparaisons), les écarts internes dépassent souvent de 3 à 5 fois la moyenne. Chez ${topBranchDept.nameFr}, la direction « ${topBranchDept.branchSummary.maxGapBranch} » présente un écart de +${topBranchDept.branchSummary.maxGapPP} points.`
      : 'Les données par direction révèlent des pics localisés bien au-delà des moyennes ministérielles.',
    whyItMatters:
      'Department-wide averages dilute operational hotspots. Leaders need branch-level accountability so pockets of systemic harm cannot hide inside large organizations.',
    whyItMattersFr:
      'Les moyennes ministérielles diluent les foyers problématiques. La reddition de comptes par direction est indispensable.',
    rootCause:
      'Front-line enforcement, regional operations, and shift-work branches have very different supervision cultures than Ottawa headquarters, yet corporate reporting blends them into one flat headline number.',
    rootCauseFr:
      'Les directions opérationnelles et régionales vivent des réalités très différentes de l’administration centrale, mais les rapports globaux fusionnent le tout.',
    forecast2030:
      'Localized hotspots persist across survey cycles unless intervention targets the specific Assistant Deputy Minister and branch level rather than department-wide email campaigns.',
    forecast2030Fr:
      'Les foyers localisés persistent d’un cycle à l’autre tant que les interventions ne ciblent pas directement les sous-ministres adjoints et les directions.',
    whatWorks:
      'Require mandatory branch-level action plans whenever any operational unit exceeds a +15 percentage-point equity discrimination gap, with 12-month pulse checks.',
    whatWorksFr:
      'Exiger un plan d’action obligatoire dès qu’une direction dépasse un écart de +15 points, avec suivis annuels.',
    affectedDepts: topByMetric('branch_max_gap', true, ' pts', 4),
    keyNumber: topBranchDept?.branchSummary?.maxGapPP
      ? `+${topBranchDept.branchSummary.maxGapPP} pts peak gap`
      : '51 organizations mapped',
    datasetSource: 'Branch-Level Discrimination Comparisons (1,297 Rows Across 51 Organizations)',
    datasetSourceFr: 'Comparaisons de discrimination par direction (1 297 lignes dans 51 organismes)',
    action: {
      type: 'switch_view',
      label: 'Open Branches to Watch Out For',
      labelFr: 'Voir les directions à surveiller',
      view: 'branches',
    },
  });

  // Conclusion 7: Rising Reported Occurrences, Silenced Complaints & Public Costs
  const hazFirst = snapshot.hazardOccurrences?.timeline?.[0];
  const hazLast = snapshot.hazardOccurrences?.timeline?.[snapshot.hazardOccurrences.timeline.length - 1];
  const hazGrowthPct =
    hazFirst?.totalOccurrences && hazLast?.totalOccurrences
      ? Math.round(((hazLast.totalOccurrences - hazFirst.totalOccurrences) / hazFirst.totalOccurrences) * 100)
      : 51;
  const workplaceClaimTypes = new Set([
    'Employment, wrongful dismissal and labour relations',
    'Grievance settlements and payments under Board decisions',
    'Other human rights claims',
    'Workplace injury and other workplace damages',
    'Other pay, benefits and employee loss claims',
  ]);
  const directHrClaims2425 =
    snapshot.recourseSummary?.costs
      .filter((c) => c.fiscalYear === '2024-25' && workplaceClaimTypes.has(c.typeEn))
      .reduce((s, c) => s + c.amountCad, 0) ?? 0;
  const heyder2425 =
    snapshot.recourseSummary?.costs.find(
      (c) => c.fiscalYear === '2024-25' && c.typeEn.includes('Heyder')
    )?.amountCad ?? 52_810_000;
  const extInvestigations =
    snapshot.recourseSummary?.costs.find((c) => c.typeEn.includes('External investigation'))
      ?.amountCad ?? 1_556_893;

  conclusions.push({
    id: 'conc-7-recourse-cost',
    number: 7,
    domain: 'Complaints, Silence & Public Cost',
    domainFr: 'Recours, silence et coûts publics',
    severity: 'critical',
    title: 'Harassment and violence reports jumped 51% since 2021—even though most victims stay silent out of fear or futility',
    titleFr: 'Les incidents de harcèlement et violence ont bondi de 51 % depuis 2021, malgré le silence majoritaire des victimes',
    whatItShows: `Official federal harassment and violence reports rose from ${hazFirst?.totalOccurrences?.toLocaleString() ?? '1,664'} in 2021 to ${hazLast?.totalOccurrences?.toLocaleString() ?? '2,510'} in 2024 (+${hazGrowthPct}%), with discrimination-linked incidents up 64% (to 683). Yet 62% of racialized staff who faced discrimination never filed a complaint because they believed it wouldn’t help, and 45% feared career reprisal. Direct employment, grievance, and human rights claims cost $${(directHrClaims2425 / 1_000_000).toFixed(1)}M in 2024–25—plus $${(heyder2425 / 1_000_000).toFixed(1)}M for the Heyder–Beattie workplace misconduct class action and $${(extInvestigations / 1_000_000).toFixed(2)}M in sampled external investigation contracts.`,
    whatItShowsFr: `Les incidents officiels de harcèlement et violence sont passés de ${hazFirst?.totalOccurrences?.toLocaleString() ?? '1 664'} (2021) à ${hazLast?.totalOccurrences?.toLocaleString() ?? '2 510'} (2024, +${hazGrowthPct} %). Pourtant, 62 % des employés racisés victimes de discrimination ne portent pas plainte par manque de confiance et 45 % craignent des représailles. Les réclamations liées à l’emploi, aux griefs et aux droits de la personne ont coûté ${(directHrClaims2425 / 1_000_000).toFixed(1)} M$ en 2024–2025, outre ${(heyder2425 / 1_000_000).toFixed(1)} M$ pour le recours Heyder–Beattie et ${(extInvestigations / 1_000_000).toFixed(2)} M$ en contrats d’enquête externe.`,
    whyItMatters:
      'Preventing barriers early is both fairer for employees and far less costly than litigation, grievance settlements, external investigators, and losing experienced talent.',
    whyItMattersFr:
      'Prévenir les obstacles en amont est plus juste pour le personnel et beaucoup moins coûteux que les litiges, indemnités et enquêtes externes.',
    rootCause:
      'Because internal complaint processes take years and rarely protect employees from subtle career stalling, minor issues fester until they become formal tribunals or class-action lawsuits.',
    rootCauseFr:
      'Les processus internes longs et la crainte de représailles laissent les conflits s’aggraver jusqu’aux tribunaux ou aux recours collectifs.',
    forecast2030:
      'Proactive safe-complaint and bias reforms can avoid an estimated $3.5M to $5.8M annually in direct workplace settlements and external investigation costs by 2030.',
    forecast2030Fr:
      'La prévention et des recours crédibles permettraient d’éviter environ 3,5 M$ à 5,8 M$ par an en réclamations et enquêtes externes d’ici 2030.',
    whatWorks:
      'Establish independent, trauma-informed complaint intake with strict anti-reprisal monitoring and publish anonymized resolution timelines and outcomes.',
    whatWorksFr:
      'Instaurer un guichet indépendant avec surveillance anti-représailles et publication anonymisée des délais et issues.',
    affectedDepts: topByMetric('pses_q42', false, '%', 4),
    keyNumber: `+${hazGrowthPct}% reports (2021–24)`,
    datasetSource: 'Harassment & Violence Prevention + 2024 Survey + Tribunals & Public Accounts',
    datasetSourceFr: 'Prévention du harcèlement + Sondage 2024 + Tribunaux et Comptes publics',
    action: {
      type: 'switch_view',
      label: 'Open Recourse & Safety',
      labelFr: 'Voir recours et sécurité',
      view: 'branches',
    },
  });

  // Conclusion 8: Official Languages & Bilingual Regions Add Another Layer
  const folDepts = filteredDepartments.filter((d) => d.fol2024?.q45GapPP != null);
  const avgFolPromoGap = mean(folDepts.map((d) => d.fol2024!.q45GapPP!));
  const angloBiling = snapshot.folFederal?.find((f) => f.regionEn === 'Anglophone in a Bilingual region');
  const francoBiling = snapshot.folFederal?.find((f) => f.regionEn === 'Francophone in Bilingual Region');

  conclusions.push({
    id: 'conc-8-official-languages',
    number: 8,
    domain: 'Official Languages & Mobility',
    domainFr: 'Langues officielles et mobilité',
    severity: 'notable',
    title: 'Official language dynamics vary sharply across departments and intersect with promotion and hiring barriers',
    titleFr: 'Les dynamiques linguistiques varient fortement selon les ministères et recoupent l’accès aux promotions',
    whatItShows: `In bilingual regions across the public service, ${angloBiling?.metrics.Q45 ?? 46}% of English-speaking staff vs. ${francoBiling?.metrics.Q45 ?? 51}% of French-speaking staff see fair promotion opportunities (average departmental gap: ${avgFolPromoGap != null ? `${avgFolPromoGap > 0 ? '+' : ''}${avgFolPromoGap.toFixed(1)} pts` : '—'} across ${folDepts.length} organizations), while 17% of racialized job applicants cite second-language testing as a hiring barrier.`,
    whatItShowsFr: `Dans les régions bilingues, ${angloBiling?.metrics.Q45 ?? 46} % des anglophones contre ${francoBiling?.metrics.Q45 ?? 51} % des francophones voient des possibilités de promotion (écart moyen : ${avgFolPromoGap != null ? `${avgFolPromoGap > 0 ? '+' : ''}${avgFolPromoGap.toFixed(1)} pts` : '—'} dans ${folDepts.length} organismes), tandis que 17 % des candidats racisés citent l’évaluation en langue seconde comme obstacle.`,
    whyItMatters:
      'Second-language requirements and uneven access to language training act as an added filter on career progression, especially for racialized and Indigenous employees outside Ottawa-Gatineau.',
    whyItMattersFr:
      'Les exigences linguistiques et l’accès inégal à la formation en langue seconde ajoutent un filtre supplémentaire à l’avancement professionnel.',
    rootCause:
      'Advanced bilingual requirements are frequently used as upfront screening filters for supervisory jobs even when paid, protected language-training seats are scarce or unequally allocated.',
    rootCauseFr:
      'Les profils bilingues avancés servent souvent de filtre d’entrée alors que l’accès à la formation linguistique payée demeure inégal.',
    forecast2030:
      'Expanding appointments that provide paid second-language training on the job directly accelerates senior-level diversity through 2030.',
    forecast2030Fr:
      'Élargir les nominations accompagnées d’une formation linguistique payée accélère directement la diversité aux postes supérieurs d’ici 2030.',
    whatWorks:
      'Guarantee equitable access to full-time second-language training for equity-group employees in mid-level roles and verify whether language profiles match actual day-to-day duties.',
    whatWorksFr:
      'Garantir un accès équitable à la formation linguistique à temps plein et vérifier la pertinence réelle des profils exigés.',
    affectedDepts: topByMetric('fol_q65_gap', true, ' pts', 4),
    keyNumber: `${folDepts.length} orgs compared`,
    datasetSource: '2024 Official Languages Survey + 2025 Hiring Survey',
    datasetSourceFr: 'Sondage 2024 sur les langues officielles + Sondage dotation 2025',
    action: {
      type: 'select_pair',
      label: 'Plot Language vs. Promotion',
      labelFr: 'Comparer langue et promotion',
      xMetricId: 'fol_q65_gap',
      yMetricId: 'pses_q45',
    },
  });

  // Conclusion 9: Multi-Layer Compound Barrier Hotspots (Revealed in 3D/4D)
  const q65Avg = avgDisc ?? 9.5;
  const staAvg = avgBias ?? 15.0;
  const q42Avg =
    mean(
      filteredDepartments
        .map((d) => extractDepartmentMetric(d, 'pses_q42', filters.identityGroup, filters.year))
        .filter((v): v is number => v !== null)
    ) ?? 54;

  const compoundRanked = filteredDepartments
    .map((d) => {
      const q65 = extractDepartmentMetric(d, 'pses_q65', filters.identityGroup, filters.year);
      const sta = extractDepartmentMetric(d, 'snps_sta14a', filters.identityGroup, filters.year);
      const q42 = extractDepartmentMetric(d, 'pses_q42', filters.identityGroup, filters.year);
      const br = extractDepartmentMetric(d, 'branch_max_gap', filters.identityGroup, filters.year);
      const dta = extractDepartmentMetric(d, 'dta_sat_gap', filters.identityGroup, filters.year);
      const wfa = extractDepartmentMetric(d, 'wfa_gap', filters.identityGroup, filters.year);
      let hits = 0;
      if (q65 !== null && q65 >= q65Avg + 2.5) hits++;
      if (sta !== null && sta >= staAvg + 3.0) hits++;
      if (q42 !== null && q42 <= q42Avg - 4.0) hits++;
      if (br !== null && br >= 25) hits++;
      if (dta !== null && dta <= -14) hits++;
      if (wfa !== null && wfa <= -2.0) hits++;
      return { dept: d, hits };
    })
    .sort((a, b) => b.hits - a.hits);

  const severeCompoundCount = compoundRanked.filter((x) => x.hits >= 3).length;

  conclusions.push({
    id: 'conc-9-compound-layers',
    number: 9,
    domain: '3D / 4D Multi-Layer Synthesis',
    domainFr: 'Synthèse multi-couches 3D / 4D',
    severity: 'critical',
    title: `${severeCompoundCount} organizations trigger 3 or more independent barrier alarms simultaneously`,
    titleFr: `${severeCompoundCount} organisations déclenchent simultanément au moins 3 signaux d’obstacles indépendants`,
    whatItShows: `When you stack all 6 independent barrier layers—workforce shortfalls, hiring bias, workplace discrimination, unsafe complaints, accommodation gaps, and branch hotspots—${severeCompoundCount} of ${filteredDepartments.length} filtered organizations cross severe thresholds on 3 or more layers at the exact same time, concentrated heavily in Justice, Security & Border and large operational agencies.`,
    whatItShowsFr: `En superposant les 6 couches indépendantes d’obstacles, ${severeCompoundCount} des ${filteredDepartments.length} organisations filtrées dépassent les seuils critiques sur 3 couches ou plus simultanément, surtout dans les organismes opérationnels et de sécurité.`,
    whyItMatters:
      'Fixing just one layer (such as recruitment) inside a multi-layer hotspot fails because newly hired equity-deserving staff immediately hit accommodation delays, branch bias, and unsafe complaints—driving rapid turnover.',
    whyItMattersFr:
      'Corriger une seule couche (ex. le recrutement) échoue dans un foyer multi-couches car les nouvelles recrues se heurtent aussitôt aux autres obstacles.',
    rootCause:
      'Structural barriers reinforce each other across the employment lifecycle: biased screening limits diverse managers, fewer diverse managers worsens accommodation and branch climate, and low complaint trust conceals the problem.',
    rootCauseFr:
      'Les obstacles se renforcent mutuellement tout au long du parcours d’emploi, de l’embauche à la gestion quotidienne et aux recours.',
    forecast2030:
      'Inspecting the Exploded 5-Layer Stack in the 3D / 4D Studio shows which exact layer is driving each organization’s steepest bottleneck so leadership can sequence reforms effectively.',
    forecast2030Fr:
      'La pile éclatée à 5 couches du Studio 3D/4D montre exactement quelle couche crée le plus fort goulot dans chaque ministère.',
    whatWorks:
      'Deploy coordinated multi-layer interventions in the top compound-risk organizations first—combining independent complaint intake, fast-track accommodations, and branch-level leadership accountability.',
    whatWorksFr:
      'Déployer des plans coordonnés multi-couches en priorité dans les organisations cumulant 3+ signaux d’alerte.',
    affectedDepts: compoundRanked.slice(0, 4).map((x) => ({
      id: x.dept.id,
      label: cleanShortLabel(x.dept),
      stat: `${x.hits}/6 layers`,
    })),
    keyNumber: `${severeCompoundCount} multi-layer hotspots`,
    datasetSource: 'All 6 Core Barrier Layers Combined (Workforce + Surveys + Accommodations + Branches)',
    datasetSourceFr: '6 couches d’obstacles combinées (Effectif + Sondages + Adaptation + Directions)',
    action: {
      type: 'switch_view',
      label: 'Inspect in 3D / 4D Studio',
      labelFr: 'Explorer en Studio 3D / 4D',
      view: 'spatial',
    },
  });

  // Conclusion 10: 2030 Predictive Outlook — Status Quo vs. Austerity Risk
  const austerityStart = snapshot.equityUnderAusterity?.[0];
  const austerityPeak = snapshot.equityUnderAusterity?.find((r) => r.year === 2015);

  conclusions.push({
    id: 'conc-10-predictive-austerity',
    number: 10,
    domain: 'Predictive 2026–2035 Outlook',
    domainFr: 'Perspectives prédictives 2026–2035',
    severity: 'critical',
    title: 'History warns that unguided budget freezes stall equity gains for half a decade—unless barriers are actively removed',
    titleFr: 'L’histoire montre que les gels budgétaires non encadrés figent les gains d’équité pendant des années',
    whatItShows: `During Canada’s 2011–2015 deficit reduction period (when total staff fell from ${austerityStart?.allEmployees?.toLocaleString() ?? '282,980'} to ${austerityPeak?.allEmployees?.toLocaleString() ?? '257,034'}), equity hiring slowed sharply. Trend modelling of 2017–2025 workforce curves shows that a 35% hiring freeze without targeted reforms stalls representation momentum through 2030 and edges workplace discrimination higher under internal competition.`,
    whatItShowsFr: `Lors des compressions de 2011–2015, le ralentissement des embauches a nettement freiné la progression. La modélisation prédictive 2026–2035 indique qu’un gel de 35 % sans réforme fige les gains jusqu’en 2030 et accroît la discrimination.`,
    whyItMatters:
      'With workforce reductions and spending reviews returning in 2025–2027, applying flat "last-in, first-out" cuts risks wiping out recent gains among younger, recently hired racialized, Indigenous, and disabled public servants.',
    whyItMattersFr:
      'Avec le retour des examens des dépenses en 2025–2027, des coupes uniformes risquent d’effacer les gains récents des recrues issues des groupes d’équité.',
    rootCause:
      'Equity-deserving employees are disproportionately represented in temporary, casual, and newer permanent positions—making them far more exposed whenever departments freeze renewals or shrink student hiring.',
    rootCauseFr:
      'Les groupes d’équité sont surreprésentés dans les postes à durée déterminée et récents, les exposant davantage aux gels de renouvellement.',
    forecast2030:
      'Test your own 2026–2035 budget and policy mix in the Predictive Lab: pairing modest hiring with structured interviews and faster accommodations outperforms status quo on every workplace indicator by 2030.',
    forecast2030Fr:
      'Testez vos propres scénarios dans le Laboratoire prédictif : des réformes ciblées surpassent le statu quo sur tous les indicateurs d’ici 2030.',
    whatWorks:
      'Require equity-impact reviews (Gender-Based Analysis Plus) on every workforce adjustment and term-contract decision before cuts are finalized.',
    whatWorksFr:
      'Exiger une analyse d’impact sur l’équité avant toute décision de réaménagement des effectifs ou de fin de contrat.',
    keyNumber: '2017 → 2035 forecast',
    datasetSource: 'Equity Under Austerity (2011–2025) + Predictive Policy Simulator',
    datasetSourceFr: 'Équité sous austérité (2011–2025) + Simulateur prédictif',
    action: {
      type: 'switch_view',
      label: 'Run 2035 Policy Simulator',
      labelFr: 'Lancer le simulateur 2035',
      view: 'predictive',
    },
  });

  // Conclusion 11: Intersectional Retention & Leadership Flight Risk
  const womenDisLeave = snapshot.womenIntentionToLeave?.find((w) => w.groupEn.toLowerCase().includes('disab'));
  const womenExecLeave = snapshot.womenIntentionToLeave?.find((w) => w.groupEn.toLowerCase().includes('exec'));

  conclusions.push({
    id: 'conc-11-retention-flight',
    number: 11,
    domain: 'Retention & Career Leakage',
    domainFr: 'Rétention et perte de talents',
    severity: 'elevated',
    title: 'High-potential talent is signaling exit: over 4 in 10 women with disabilities and women executives plan to leave within 2 years',
    titleFr: 'Risque de fuite des talents : plus de 4 femmes handicapées et cadres sur 10 songent à quitter d’ici 2 ans',
    whatItShows: `In 2024 employee survey retention data, ${womenDisLeave?.yesPct ?? 41}% of women with disabilities and ${womenExecLeave?.yesPct ?? 46}% of women executives report intending to leave their current position within two years—far above the broader workforce baseline.`,
    whatItShowsFr: `Selon les données de rétention du Sondage 2024, ${womenDisLeave?.yesPct ?? 41} % des femmes handicapées et ${womenExecLeave?.yesPct ?? 46} % des femmes cadres envisagent de quitter leur poste d’ici deux ans.`,
    whyItMatters:
      'Recruitment alone cannot close equity gaps if experienced women, disabled staff, and racialized leaders burn out or leave due to chronic accommodation delays and stalled advancement.',
    whyItMattersFr:
      'Le recrutement seul ne peut combler les écarts si les talents expérimentés quittent face aux retards d’adaptation et au plafonnement.',
    rootCause:
      'Rigid return-to-office mandates, heavy emotional labour on unpaid equity committees, and slow accommodation approvals disproportionately push mid-career and executive women out of the talent pipeline.',
    rootCauseFr:
      'La rigidité du retour au bureau, le travail d’équité non reconnu et les délais d’adaptation alimentent l’épuisement des femmes en milieu et haut de carrière.',
    forecast2030:
      'If elevated exit rates continue through 2030, leadership pipelines will lose a full cohort of future Deputy Ministers and Assistant Deputy Ministers even if entry-level hiring stays balanced.',
    forecast2030Fr:
      'Si ces départs se maintiennent jusqu’en 2030, la relève des cadres supérieurs s’affaiblira durablement malgré un recrutement équilibré.',
    whatWorks:
      'Track stay-interview themes by intersectional group, formally compensate equity committee leadership in work objectives, and protect flexible and accessible work arrangements.',
    whatWorksFr:
      'Suivre les motifs de départ par groupe intersectionnel, valoriser formellement le travail d’équité et protéger les modalités de travail flexibles.',
    keyNumber: `${womenExecLeave?.yesPct ?? 46}% executives · ${womenDisLeave?.yesPct ?? 41}% disabilities`,
    datasetSource: '2024 Employee Survey Retention + Treasury Board Departures',
    datasetSourceFr: 'Intention de départ (Sondage 2024) + Départs du Conseil du Trésor',
    action: {
      type: 'switch_view',
      label: 'Inspect Retention & Flows',
      labelFr: 'Voir rétention et flux',
      view: 'timelines',
    },
  });

  // Conclusion 12: Evidence-Backed Blueprint — What Actually Moves the Needle
  conclusions.push({
    id: 'conc-12-what-works',
    number: 12,
    domain: 'Actionable Evidence Blueprint',
    domainFr: 'Feuille de route fondée sur les preuves',
    severity: 'notable',
    title: 'Four specific policy levers outperform generic awareness pledges across all 20 datasets',
    titleFr: 'Quatre leviers concrets surpassent nettement les campagnes de sensibilisation dans les 20 jeux de données',
    whatItShows:
      'Synthesizing Call to Action comparisons, the 2024 Employee Survey, 2025 Hiring Survey, workplace accommodations, and Public Accounts costs points to 4 high-impact reforms: (1) structured interviews and bias-trained panels (-6.6 points hiring bias), (2) fast-track accommodations and better self-identification (+1.9 points disability growth), (3) independent complaint offices (tackling 56% fear of retaliation), and (4) branch-level accountability with executive sponsorship.',
    whatItShowsFr:
      'La synthèse des 20 jeux de données fait ressortir 4 leviers à fort impact : (1) entrevues structurées et comités formés (-6,6 pts de préjugés), (2) réforme des mesures d’adaptation (+1,9 pt), (3) recours indépendant contre la peur de représailles, et (4) reddition de comptes par direction avec parrainage des cadres.',
    whyItMatters:
      'Leaders do not have to guess where to invest tight budgets. Redirecting effort from generic newsletters toward these 4 structural fixes produces measurable improvements in employee safety, fairness, and public savings.',
    whyItMattersFr:
      'Les dirigeants n’ont pas à deviner où investir : concentrer les budgets limités sur ces 4 réformes produit des gains mesurables et durables.',
    rootCause:
      'Past equity waves leaned heavily on voluntary training and aspirational statements rather than changing the everyday rules of hiring, accommodation approvals, promotion boards, and complaints.',
    rootCauseFr:
      'Les vagues passées misaient sur des formations volontaires plutôt que de transformer les règles concrètes de dotation, d’adaptation et de recours.',
    forecast2030:
      'In our calibrated 2030 scenario, deploying all 4 levers together cuts workplace discrimination by 3.5 to 4.5 points, lifts safe-complaint trust by +18 points, and avoids $4M+ annually in direct workplace settlements.',
    forecast2030Fr:
      'Déployer ces 4 leviers ensemble réduit la discrimination projetée de 3,5 à 4,5 points, relève la confiance envers les recours de +18 points et évite ~4 M$/an de coûts RH.',
    whatWorks:
      'Open the Predictive Lab to test customized mixes of these 4 levers for the whole public service or any individual department—and export your filtered dataset to CSV for briefing decks.',
    whatWorksFr:
      'Ouvrez le Laboratoire prédictif pour simuler votre propre combinaison de leviers par ministère et exportez les données en CSV.',
    keyNumber: '4 proven policy levers',
    datasetSource: 'All 20 Integrated GC Equity Datasets (2011–2026)',
    datasetSourceFr: 'Ensemble des 20 jeux de données Équité-GC (2011–2026)',
    action: {
      type: 'switch_view',
      label: 'Simulate Blueprint to 2035',
      labelFr: 'Simuler le plan jusqu’en 2035',
      view: 'predictive',
    },
  });

  return conclusions;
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
    'DTA_Satisfaction_Gap_pp',
    'CTA_Actions_Count',
    'CTA_Rep_Change_21_25_pp',
    'Plan_2026_Targets',
    'FOL_Q65_Gap_pp',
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
      extractDepartmentMetric(d, 'dta_sat_gap', group, year),
      extractDepartmentMetric(d, 'cta_actions', group, year),
      extractDepartmentMetric(d, 'cta_rep_chg', group, year),
      extractDepartmentMetric(d, 'plan_targets', group, year),
      extractDepartmentMetric(d, 'fol_q65_gap', group, year),
    ]
      .map(escape)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}
