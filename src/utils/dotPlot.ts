/**
 * Pure, unit-tested engine for the beginner-friendly Organization Distribution
 * Dot-Plot and Plain-Language Theme/Measure Picker on the opening page.
 *
 * Rules:
 *  - Zero technical codes (no Q65, STA_14A, R113, WFA, CPA, GC-0xxx) in labels.
 *  - Missing or privacy-suppressed values remain null and are never turned into 0.
 */
import { DepartmentRecord, IdentityGroupKey, Language } from '../types/equity';
import { extractDepartmentMetric } from './analytics';

export type StarterThemeId = 'workplace' | 'hiring' | 'representation' | 'branches';

export interface StarterMeasure {
  id: string;
  theme: StarterThemeId;
  metricId: string;
  labelEn: string;
  labelFr: string;
  periodEn: string;
  periodFr: string;
  plainExplanationEn: string;
  plainExplanationFr: string;
  unit: '%' | 'pp';
  higherIsBarrier: boolean;
  sourceUrlEn: string;
  sourceUrlFr: string;
}

export const STARTER_THEMES: Array<{ id: StarterThemeId; en: string; fr: string }> = [
  { id: 'workplace', en: 'Workplace experience', fr: 'Expérience en milieu de travail' },
  { id: 'hiring', en: 'Hiring and promotion', fr: 'Embauche et promotion' },
  { id: 'representation', en: 'Workforce representation', fr: 'Représentation de l’effectif' },
  { id: 'branches', en: 'Inside departments (branches)', fr: 'À l’intérieur des ministères' },
];

export const STARTER_MEASURES: StarterMeasure[] = [
  // Theme 1: Workplace experience
  {
    id: 'disc',
    theme: 'workplace',
    metricId: 'pses_q65',
    labelEn: 'Experienced discrimination',
    labelFr: 'A vécu de la discrimination',
    periodEn: '2024 Employee Survey',
    periodFr: 'Sondage des employés 2024',
    plainExplanationEn:
      'Share of employees who say they experienced discrimination at work in the past 12 months.',
    plainExplanationFr:
      'Part des employés qui déclarent avoir subi de la discrimination au travail au cours des 12 derniers mois.',
    unit: '%',
    higherIsBarrier: true,
    sourceUrlEn: 'https://open.canada.ca/data/en/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f',
    sourceUrlFr: 'https://ouvert.canada.ca/data/fr/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f',
  },
  {
    id: 'harass',
    theme: 'workplace',
    metricId: 'pses_q58',
    labelEn: 'Experienced harassment',
    labelFr: 'A vécu du harcèlement',
    periodEn: '2024 Employee Survey',
    periodFr: 'Sondage des employés 2024',
    plainExplanationEn:
      'Share of employees who say they experienced harassment on the job in the past 12 months.',
    plainExplanationFr:
      'Part des employés qui déclarent avoir subi du harcèlement au travail au cours des 12 derniers mois.',
    unit: '%',
    higherIsBarrier: true,
    sourceUrlEn: 'https://open.canada.ca/data/en/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f',
    sourceUrlFr: 'https://ouvert.canada.ca/data/fr/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f',
  },
  {
    id: 'safe_recourse',
    theme: 'workplace',
    metricId: 'pses_q42',
    labelEn: 'Feel safe filing a formal complaint',
    labelFr: 'Se sentent en sécurité pour déposer un recours',
    periodEn: '2024 Employee Survey',
    periodFr: 'Sondage des employés 2024',
    plainExplanationEn:
      'Share of employees who feel they can start a formal complaint process without fear of reprisal.',
    plainExplanationFr:
      'Part des employés qui estiment pouvoir entamer un recours officiel sans crainte de représailles.',
    unit: '%',
    higherIsBarrier: false,
    sourceUrlEn: 'https://open.canada.ca/data/en/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f',
    sourceUrlFr: 'https://ouvert.canada.ca/data/fr/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f',
  },
  {
    id: 'psych_health',
    theme: 'workplace',
    metricId: 'pses_q81',
    labelEn: 'Psychologically healthy workplace',
    labelFr: 'Milieu de travail psychologiquement sain',
    periodEn: '2024 Employee Survey',
    periodFr: 'Sondage des employés 2024',
    plainExplanationEn:
      'Share of employees who agree their workplace is psychologically healthy.',
    plainExplanationFr:
      'Part des employés qui estiment que leur milieu de travail est psychologiquement sain.',
    unit: '%',
    higherIsBarrier: false,
    sourceUrlEn: 'https://open.canada.ca/data/en/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f',
    sourceUrlFr: 'https://ouvert.canada.ca/data/fr/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f',
  },
  {
    id: 'respect',
    theme: 'workplace',
    metricId: 'pses_q53',
    labelEn: 'Treated with respect at work',
    labelFr: 'Traités avec respect au travail',
    periodEn: '2024 Employee Survey',
    periodFr: 'Sondage des employés 2024',
    plainExplanationEn:
      'Share of employees who feel they are treated with respect in their day-to-day workplace.',
    plainExplanationFr:
      'Part des employés qui estiment être traités avec respect dans leur milieu de travail.',
    unit: '%',
    higherIsBarrier: false,
    sourceUrlEn: 'https://open.canada.ca/data/en/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f',
    sourceUrlFr: 'https://ouvert.canada.ca/data/fr/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f',
  },
  {
    id: 'accom_comfort',
    theme: 'workplace',
    metricId: 'pses_q88',
    labelEn: 'Comfortable asking for workplace accommodation',
    labelFr: 'À l’aise de demander une mesure d’adaptation',
    periodEn: '2024 Employee Survey',
    periodFr: 'Sondage des employés 2024',
    plainExplanationEn:
      'Share of employees who feel comfortable requesting workplace accommodation when needed.',
    plainExplanationFr:
      'Part des employés qui se sentent à l’aise de demander une mesure d’adaptation au besoin.',
    unit: '%',
    higherIsBarrier: false,
    sourceUrlEn: 'https://open.canada.ca/data/en/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f',
    sourceUrlFr: 'https://ouvert.canada.ca/data/fr/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f',
  },

  // Theme 2: Hiring and promotion
  {
    id: 'hiring_bias',
    theme: 'hiring',
    metricId: 'snps_sta14a',
    labelEn: 'Experienced bias or barriers in hiring',
    labelFr: 'A vécu des préjugés ou obstacles en dotation',
    periodEn: '2025 Staffing Survey',
    periodFr: 'Sondage sur la dotation 2025',
    plainExplanationEn:
      'Share of job applicants who say they experienced bias or barriers in an advertised federal hiring process.',
    plainExplanationFr:
      'Part des candidats qui déclarent avoir vécu des préjugés ou obstacles dans un processus de dotation annoncé.',
    unit: '%',
    higherIsBarrier: true,
    sourceUrlEn: 'https://www.canada.ca/en/public-service-commission/services/publications/staffing-and-non-partisanship-survey.html',
    sourceUrlFr: 'https://www.canada.ca/fr/commission-fonction-publique/services/publications/sondage-dotation-impartialite-politique.html',
  },
  {
    id: 'staffing_fair',
    theme: 'hiring',
    metricId: 'snps_sta13',
    labelEn: 'Hiring processes reduce bias and barriers',
    labelFr: 'Les processus réduisent les préjugés et obstacles',
    periodEn: '2025 Staffing Survey',
    periodFr: 'Sondage sur la dotation 2025',
    plainExplanationEn:
      'Share of employees who agree their organization’s hiring processes actively reduce bias and barriers.',
    plainExplanationFr:
      'Part des employés qui conviennent que la dotation dans leur organisation réduit les préjugés et obstacles.',
    unit: '%',
    higherIsBarrier: false,
    sourceUrlEn: 'https://www.canada.ca/en/public-service-commission/services/publications/staffing-and-non-partisanship-survey.html',
    sourceUrlFr: 'https://www.canada.ca/fr/commission-fonction-publique/services/publications/sondage-dotation-impartialite-politique.html',
  },
  {
    id: 'fair_promotions',
    theme: 'hiring',
    metricId: 'pses_q45',
    labelEn: 'Believe promotions are fair',
    labelFr: 'Estiment que les promotions sont équitables',
    periodEn: '2024 Employee Survey',
    periodFr: 'Sondage des employés 2024',
    plainExplanationEn:
      'Share of employees who believe they have fair opportunities for career advancement and promotion.',
    plainExplanationFr:
      'Part des employés qui estiment avoir des possibilités équitables d’avancement et de promotion.',
    unit: '%',
    higherIsBarrier: false,
    sourceUrlEn: 'https://open.canada.ca/data/en/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f',
    sourceUrlFr: 'https://ouvert.canada.ca/data/fr/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f',
  },

  // Theme 3: Workforce representation
  {
    id: 'rep_share',
    theme: 'representation',
    metricId: 'rep',
    labelEn: 'Share of department workforce',
    labelFr: 'Part de l’effectif du ministère',
    periodEn: '2025 Workforce Data',
    periodFr: 'Données d’effectif 2025',
    plainExplanationEn:
      'Percentage of each organization’s workforce belonging to the selected employee group (defaults to Racialized staff when "All Staff" is selected).',
    plainExplanationFr:
      'Pourcentage de l’effectif de chaque organisation appartenant au groupe sélectionné (personnes racisées par défaut pour « Tous »).',
    unit: '%',
    higherIsBarrier: false,
    sourceUrlEn: 'https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/employment-equity-public-service-canada.html',
    sourceUrlFr: 'https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/equite-emploi-fonction-publique-canada.html',
  },
  {
    id: 'rep_benchmark_gap',
    theme: 'representation',
    metricId: 'wfa_gap',
    labelEn: 'Difference from Canadian workforce benchmark',
    labelFr: 'Écart par rapport au marché du travail canadien',
    periodEn: '2025 Workforce Data',
    periodFr: 'Données d’effectif 2025',
    plainExplanationEn:
      'How many percentage points above (+) or below (−) the Canadian workforce benchmark each organization sits.',
    plainExplanationFr:
      'Écart en points de pourcentage au-dessus (+) ou au-dessous (−) de la disponibilité sur le marché du travail canadien.',
    unit: 'pp',
    higherIsBarrier: false,
    sourceUrlEn: 'https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/employment-equity-public-service-canada.html',
    sourceUrlFr: 'https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/equite-emploi-fonction-publique-canada.html',
  },

  // Theme 4: Branches & hidden gaps
  {
    id: 'branch_spike',
    theme: 'branches',
    metricId: 'branch_max_gap',
    labelEn: 'Biggest internal branch discrimination gap',
    labelFr: 'Plus grand écart interne entre directions',
    periodEn: '2024 Branch Survey Results',
    periodFr: 'Résultats par direction 2024',
    plainExplanationEn:
      'Largest percentage-point gap inside any single branch of the organization — showing where local hotspots hide behind department averages.',
    plainExplanationFr:
      'Plus grand écart en points à l’intérieur d’une direction du ministère — révélant les foyers cachés derrière la moyenne globale.',
    unit: 'pp',
    higherIsBarrier: true,
    sourceUrlEn: 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/branch-equity.html?lang=en',
    sourceUrlFr: 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/branch-equity.html?lang=fr',
  },
];

export interface DotPlotPoint {
  deptId: string;
  nameEn: string;
  nameFr: string;
  value: number;
  roundedBucket: number;
  stackIndex: number;
}

export interface DotPlotDistribution {
  points: DotPlotPoint[];
  availableCount: number;
  totalCount: number;
  minValue: number;
  maxValue: number;
  federalAvg: number | null;
  lowestPoint: DotPlotPoint | null;
  highestPoint: DotPlotPoint | null;
  axisMin: number;
  axisMax: number;
  midTick: number;
  maxStack: number;
  pointA: DotPlotPoint | null;
  pointB: DotPlotPoint | null;
  diffBMinusA: number | null;
}

export function getMeasuresForTheme(theme: StarterThemeId): StarterMeasure[] {
  return STARTER_MEASURES.filter((m) => m.theme === theme);
}

/**
 * Computes clean stacked integer/step dot-plot coordinates for all organizations
 * that have a published value for the selected measure.
 */
export function buildDotPlotDistribution(
  departments: DepartmentRecord[],
  measure: StarterMeasure,
  identityGroup: IdentityGroupKey,
  year: number,
  deptAId: string,
  deptBId: string
): DotPlotDistribution {
  const rawPoints: Array<{ deptId: string; nameEn: string; nameFr: string; value: number }> = [];

  for (const d of departments) {
    const val = extractDepartmentMetric(d, measure.metricId, identityGroup, year);
    if (val !== null && Number.isFinite(val)) {
      rawPoints.push({
        deptId: d.id,
        nameEn: d.name,
        nameFr: d.nameFr,
        value: Number(val.toFixed(1)),
      });
    }
  }

  if (rawPoints.length === 0) {
    return {
      points: [],
      availableCount: 0,
      totalCount: departments.length,
      minValue: 0,
      maxValue: 0,
      federalAvg: null,
      lowestPoint: null,
      highestPoint: null,
      axisMin: 0,
      axisMax: 24,
      midTick: 12,
      maxStack: 1,
      pointA: null,
      pointB: null,
      diffBMinusA: null,
    };
  }

  const minValue = Math.min(...rawPoints.map((p) => p.value));
  const maxValue = Math.max(...rawPoints.map((p) => p.value));
  const federalAvg = Number(
    (rawPoints.reduce((acc, p) => acc + p.value, 0) / rawPoints.length).toFixed(1)
  );

  // Choose clean rounded axis bounds matching the calm GC Equity dot-plot style
  const axisMin = minValue < 0 ? Math.floor(minValue / 5) * 5 : 0;
  const rawSpan = Math.max(12, maxValue - axisMin);
  const step = rawSpan > 50 ? 10 : rawSpan > 24 ? 5 : 2;
  const axisMax = Math.ceil((maxValue + step * 0.5) / step) * step;
  const midTick = Math.round((axisMin + axisMax) / 2);

  // Bin dots cleanly (by whole percentage point when span <= 45, else 2-point bins)
  const binSize = axisMax - axisMin <= 45 ? 1 : 2;
  const stacks = new Map<number, number>();
  const sorted = [...rawPoints].sort((a, b) => a.value - b.value || a.nameEn.localeCompare(b.nameEn));

  const points: DotPlotPoint[] = sorted.map((p) => {
    const bucket = Math.round(p.value / binSize) * binSize;
    const stackIndex = stacks.get(bucket) ?? 0;
    stacks.set(bucket, stackIndex + 1);
    return {
      ...p,
      roundedBucket: bucket,
      stackIndex,
    };
  });

  const maxStack = Math.max(1, ...points.map((p) => p.stackIndex + 1));
  const pointA = points.find((p) => p.deptId === deptAId) || null;
  const pointB = points.find((p) => p.deptId === deptBId) || null;
  const diffBMinusA =
    pointA && pointB ? Number((pointB.value - pointA.value).toFixed(1)) : null;

  return {
    points,
    availableCount: points.length,
    totalCount: departments.length,
    minValue,
    maxValue,
    federalAvg,
    lowestPoint: points[0] || null,
    highestPoint: points[points.length - 1] || null,
    axisMin,
    axisMax,
    midTick,
    maxStack,
    pointA,
    pointB,
    diffBMinusA,
  };
}

export function formatComparisonSentence(
  dist: DotPlotDistribution,
  measure: StarterMeasure,
  lang: Language
): string {
  if (!dist.pointA || !dist.pointB || dist.diffBMinusA === null) {
    return lang === 'fr'
      ? 'Choisissez deux organisations ci-dessous pour comparer leurs résultats.'
      : 'Choose two organizations below to compare their results.';
  }
  const absDiff = Math.abs(dist.diffBMinusA);
  const unitWord =
    lang === 'fr'
      ? absDiff === 1
        ? 'point de pourcentage'
        : 'points de pourcentage'
      : absDiff === 1
      ? 'percentage point'
      : 'percentage points';

  if (absDiff < 0.1) {
    return lang === 'fr'
      ? 'A et B obtiennent le même résultat pour cette mesure.'
      : 'A and B have the same result on this measure.';
  }
  if (dist.diffBMinusA > 0) {
    return lang === 'fr'
      ? `B est supérieur de ${absDiff} ${unitWord} à A.`
      : `B is ${absDiff} ${unitWord} higher than A.`;
  }
  return lang === 'fr'
    ? `B est inférieur de ${absDiff} ${unitWord} à A.`
    : `B is ${absDiff} ${unitWord} lower than A.`;
}
