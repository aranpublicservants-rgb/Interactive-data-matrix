import {
  BiasTypologyKey,
  DepartmentRecord,
  DenominatorShiftComparison,
  DriverOutcomeKey,
  DriverPredictorKey,
  HiddenBiasCohortMode,
  HiddenBiasCorrMethod,
  HiddenBiasCorrResult,
  HiddenBiasMetricKey,
  HiddenBiasOrgRow,
  IdentityGroupKey,
  InterventionTierKey,
  Language,
  MultivariableDriverResult,
} from '../types/equity';
import { extractDepartmentMetric } from './analytics';
import { getSectorLabel } from './i18n';

export interface HiddenBiasMetricMeta {
  key: HiddenBiasMetricKey;
  labelEn: string;
  labelFr: string;
  shortEn: string;
  shortFr: string;
  descriptionEn: string;
  descriptionFr: string;
  format: (v: number | null) => string;
}

const fmtPct = (v: number | null) => (v === null ? '—' : `${v.toFixed(1)}%`);
const fmtPts = (v: number | null) =>
  v === null ? '—' : `${v > 0 ? '+' : ''}${v.toFixed(1)} pts`;
const fmtPts2 = (v: number | null) =>
  v === null ? '—' : `${v > 0 ? '+' : ''}${v.toFixed(2)} pts`;
const fmtCount = (v: number | null) => (v === null ? '—' : Math.round(v).toLocaleString());

export const HIDDEN_BIAS_METRICS: HiddenBiasMetricMeta[] = [
  {
    key: 'employees',
    labelEn: 'Organization Size (2025 Staff)',
    labelFr: 'Taille de l’organisation (effectif 2025)',
    shortEn: 'Staff Size',
    shortFr: 'Effectif',
    descriptionEn: 'Total federal employees in the organization in 2025.',
    descriptionFr: 'Nombre total d’employés fédéraux dans l’organisation en 2025.',
    format: fmtCount,
  },
  {
    key: 'representationPct',
    labelEn: 'Workforce Representation (%)',
    labelFr: 'Représentation de l’effectif (%)',
    shortEn: 'Workforce %',
    shortFr: 'Repr. %',
    descriptionEn: 'Percentage of employees in the selected equity group.',
    descriptionFr: 'Pourcentage d’employés appartenant au groupe d’équité sélectionné.',
    format: fmtPct,
  },
  {
    key: 'labourMarketGap',
    labelEn: 'Labour Market Benchmark Gap (pts)',
    labelFr: 'Écart par rapport au marché du travail (pts)',
    shortEn: 'Market Gap',
    shortFr: 'Écart marché',
    descriptionEn:
      'Department workforce share minus Canadian qualified labour market availability (negative means under-represented).',
    descriptionFr:
      'Part ministérielle moins la disponibilité sur le marché du travail canadien (négatif = sous-représentation).',
    format: fmtPts,
  },
  {
    key: 'discriminationPct',
    labelEn: 'Workplace Discrimination Rate (%)',
    labelFr: 'Taux de discrimination au travail (%)',
    shortEn: 'Discrimination',
    shortFr: 'Discrim.',
    descriptionEn: 'Share of staff who experienced workplace discrimination in the past 12 months.',
    descriptionFr: 'Part du personnel ayant subi de la discrimination au cours des 12 derniers mois.',
    format: fmtPct,
  },
  {
    key: 'harassmentPct',
    labelEn: 'Workplace Harassment Rate (%)',
    labelFr: 'Taux de harcèlement au travail (%)',
    shortEn: 'Harassment',
    shortFr: 'Harcèl.',
    descriptionEn: 'Share of staff who experienced workplace harassment in the past 12 months.',
    descriptionFr: 'Part du personnel ayant subi du harcèlement au cours des 12 derniers mois.',
    format: fmtPct,
  },
  {
    key: 'recourseSafetyPct',
    labelEn: 'Feel Safe Filing a Complaint (%)',
    labelFr: 'Sécurité pour porter plainte (%)',
    shortEn: 'Safe Complaint',
    shortFr: 'Plainte sûre',
    descriptionEn: 'Share of staff who believe they can file a formal complaint without fear of retaliation.',
    descriptionFr: 'Part du personnel estimant pouvoir porter plainte sans crainte de représailles.',
    format: fmtPct,
  },
  {
    key: 'fairPromotionPct',
    labelEn: 'Fair Promotion Access (%)',
    labelFr: 'Accès équitable aux promotions (%)',
    shortEn: 'Promotions',
    shortFr: 'Promotions',
    descriptionEn: 'Share of staff who believe they have fair opportunities for career advancement.',
    descriptionFr: 'Part du personnel estimant disposer de possibilités équitables d’avancement.',
    format: fmtPct,
  },
  {
    key: 'hiringBiasPct',
    labelEn: 'Observed Hiring Bias (%)',
    labelFr: 'Préjugés observés à l’embauche (%)',
    shortEn: 'Hiring Bias',
    shortFr: 'Biais emb.',
    descriptionEn: 'Share of job applicants reporting unfair bias or barriers in hiring.',
    descriptionFr: 'Part des candidats signalant des préjugés ou obstacles inéquitables à l’embauche.',
    format: fmtPct,
  },
  {
    key: 'biasReductionTrustPct',
    labelEn: 'Trust in Bias Reduction (%)',
    labelFr: 'Confiance en la réduction des biais (%)',
    shortEn: 'Hiring Trust',
    shortFr: 'Conf. emb.',
    descriptionEn: 'Share of staff who trust hiring practices to actively reduce unfair bias.',
    descriptionFr: 'Part du personnel confiant que les pratiques d’embauche réduisent les biais.',
    format: fmtPct,
  },
  {
    key: 'branchPeakGap',
    labelEn: 'Worst Branch Hotspot Gap (pts)',
    labelFr: 'Pire foyer caché par direction (pts)',
    shortEn: 'Branch Gap',
    shortFr: 'Écart dir.',
    descriptionEn:
      'Largest discrimination gap inside a single operational branch compared with coworkers in that same branch.',
    descriptionFr:
      'Plus grand écart de discrimination dans une seule direction par rapport aux collègues de la même direction.',
    format: (v) => (v === null ? '—' : `${v.toFixed(1)} pts`),
  },
  {
    key: 'accommodationGap',
    labelEn: 'Accommodation Satisfaction Gap (pts)',
    labelFr: 'Écart de satisfaction en adaptation (pts)',
    shortEn: 'Accomm. Gap',
    shortFr: 'Écart adapt.',
    descriptionEn:
      'Difference in workplace accommodation satisfaction (negative means equity-group staff are less satisfied).',
    descriptionFr:
      'Écart de satisfaction envers les mesures d’adaptation (négatif = satisfaction moindre).',
    format: fmtPts,
  },
  {
    key: 'officialLangGap',
    labelEn: 'Official Languages Discrimination Gap (pts)',
    labelFr: 'Écart selon la langue officielle (pts)',
    shortEn: 'Lang. Gap',
    shortFr: 'Écart lang.',
    descriptionEn: 'Francophone minus Anglophone workplace discrimination rate in bilingual regions.',
    descriptionFr: 'Taux de discrimination francophone moins anglophone en région bilingue.',
    format: fmtPts,
  },
  {
    key: 'ctaActionsCount',
    labelEn: 'Leadership Equity Pledges Reported',
    labelFr: 'Initiatives d’équité déclarées',
    shortEn: 'Pledges',
    shortFr: 'Engagements',
    descriptionEn: 'Number of distinct equity initiative categories reported by department leaders.',
    descriptionFr: 'Nombre de catégories d’initiatives d’équité déclarées par la direction.',
    format: fmtCount,
  },
  {
    key: 'ctaRepChange',
    labelEn: '2021–25 Workforce Share Growth (pts)',
    labelFr: 'Croissance de représentation 2021–2025 (pts)',
    shortEn: '4-Yr Growth',
    shortFr: 'Croiss. 4 ans',
    descriptionEn: 'Real percentage-point change in workforce representation between 2021 and 2025.',
    descriptionFr: 'Variation réelle en points de pourcentage de la représentation entre 2021 et 2025.',
    format: fmtPts,
  },
  {
    key: 'plan2026Targets',
    labelEn: '2026–27 Departmental Plan Targets',
    labelFr: 'Cibles du plan ministériel 2026–2027',
    shortEn: 'Plan Targets',
    shortFr: 'Cibles 2026',
    descriptionEn: 'Number of concrete equity performance targets published in the 2026–27 plan.',
    descriptionFr: 'Nombre d’indicateurs concrets d’équité dans le plan ministériel 2026–2027.',
    format: fmtCount,
  },
  {
    key: 'silencingIndex',
    labelEn: 'Silencing Risk Ratio (Harm ÷ Safe Complaints)',
    labelFr: 'Indice de silence (préjudice ÷ plaintes sûres)',
    shortEn: 'Silencing',
    shortFr: 'Silence',
    descriptionEn:
      'Flags organizations where workplace discrimination is high while employee confidence in filing a safe complaint is low.',
    descriptionFr:
      'Signale les organisations où la discrimination est élevée alors que la confiance envers les plaintes sûres est faible.',
    format: (v) => (v === null ? '—' : v.toFixed(3)),
  },
  {
    key: 'unreportedHarmBurdenPct',
    labelEn: 'Unreported Harm Burden (%)',
    labelFr: 'Fardeau de préjudice non signalé (%)',
    shortEn: 'Unreported',
    shortFr: 'Non signalé',
    descriptionEn:
      'Estimated share of all employees who experienced workplace discrimination AND do not feel safe filing a formal complaint.',
    descriptionFr:
      'Part estimée du personnel ayant subi de la discrimination ET ne se sentant pas en sécurité pour porter plainte.',
    format: (v) => (v === null ? '—' : `${v.toFixed(2)}%`),
  },
  {
    key: 'pocketDisparityRatio',
    labelEn: 'Branch Hotspot Multiplier (Branch Peak ÷ Dept Avg)',
    labelFr: 'Multiplicateur de foyer caché (pic direction ÷ moyenne)',
    shortEn: 'Hotspot ×',
    shortFr: 'Foyer ×',
    descriptionEn:
      'Exposes severe localized branch hotspots masked by calm-looking department-wide averages (e.g., 6.0× means a branch gap six times higher than the department rate).',
    descriptionFr:
      'Expose les foyers localisés masqués par une moyenne ministérielle rassurante (ex. 6,0× signifie un écart six fois plus élevé).',
    format: (v) => (v === null ? '—' : `${v.toFixed(2)}×`),
  },
  {
    key: 'sizeAdjustedDiscResidual',
    labelEn: 'Size-Adjusted Discrimination Gap (Actual − Expected)',
    labelFr: 'Écart ajusté selon la taille (réel − attendu)',
    shortEn: 'Size Gap',
    shortFr: 'Écart taille',
    descriptionEn:
      'Actual workplace discrimination minus the expected rate for an organization of the same staff headcount and workforce representation.',
    descriptionFr:
      'Discrimination réelle moins le taux attendu pour une organisation de même taille et de même représentation.',
    format: fmtPts2,
  },
  {
    key: 'sectorAdjustedDiscResidual',
    labelEn: 'Sector-Adjusted Discrimination Gap (Actual − Peer Avg)',
    labelFr: 'Écart ajusté selon le secteur (réel − moyenne pairs)',
    shortEn: 'Sector Gap',
    shortFr: 'Écart secteur',
    descriptionEn:
      'Actual workplace discrimination minus the average rate of peer organizations in the exact same operational sector.',
    descriptionFr:
      'Discrimination réelle moins la moyenne des organisations homologues du même secteur opérationnel.',
    format: fmtPts2,
  },
  {
    key: 'actionOutcomeGapScore',
    labelEn: 'Pledge-vs-Results Gap (Relative Score)',
    labelFr: 'Écart promesses-résultats (score relatif)',
    shortEn: 'Pledge Gap',
    shortFr: 'Écart prom.',
    descriptionEn:
      'Compares how many leadership equity pledges were reported against actual 2021–25 workforce gains (positive means high pledge volume but slower real gains).',
    descriptionFr:
      'Compare le volume d’engagements déclarés aux gains réels 2021–2025 (positif = beaucoup de promesses, gains plus lents).',
    format: (v) => (v === null ? '—' : `${v > 0 ? '+' : ''}${v.toFixed(2)}`),
  },
  {
    key: 'staffingTrustDeficit',
    labelEn: 'Hiring Trust Deficit (Observed Bias − Distrust)',
    labelFr: 'Déficit de confiance en embauche (biais − méfiance)',
    shortEn: 'Trust Gap',
    shortFr: 'Déf. conf.',
    descriptionEn:
      'Compares reported hiring bias against the share of staff who doubt leadership reduces bias (more negative means distrust far exceeds direct incidents).',
    descriptionFr:
      'Compare les préjugés observés à la part du personnel doutant des mesures de réduction des biais.',
    format: fmtPts,
  },
  {
    key: 'systemicFrictionScore',
    labelEn: 'Overall Systemic Friction Score (0–100)',
    labelFr: 'Score global de friction systémique (0–100)',
    shortEn: 'Friction',
    shortFr: 'Friction',
    descriptionEn:
      'Combined 0–100 percentile ranking across workplace discrimination, complaint fear, branch hotspots, hiring bias, and accommodation friction.',
    descriptionFr:
      'Classement percentile 0–100 combinant discrimination, crainte de plainte, foyers par direction, biais à l’embauche et adaptation.',
    format: (v) => (v === null ? '—' : v.toFixed(1)),
  },
];

export const HIDDEN_BIAS_MATRIX_KEYS: HiddenBiasMetricKey[] = [
  'employees',
  'representationPct',
  'labourMarketGap',
  'discriminationPct',
  'harassmentPct',
  'recourseSafetyPct',
  'fairPromotionPct',
  'hiringBiasPct',
  'biasReductionTrustPct',
  'branchPeakGap',
  'accommodationGap',
  'officialLangGap',
  'ctaActionsCount',
  'ctaRepChange',
  'silencingIndex',
  'systemicFrictionScore',
];

export const DIAGNOSTIC_INDEX_KEYS: HiddenBiasMetricKey[] = [
  'silencingIndex',
  'unreportedHarmBurdenPct',
  'pocketDisparityRatio',
  'sizeAdjustedDiscResidual',
  'sectorAdjustedDiscResidual',
  'actionOutcomeGapScore',
  'staffingTrustDeficit',
  'systemicFrictionScore',
];

export const DRIVER_OUTCOMES: Array<{
  key: DriverOutcomeKey;
  labelEn: string;
  labelFr: string;
}> = [
  {
    key: 'discriminationPct',
    labelEn: 'Workplace Discrimination Rate (%)',
    labelFr: 'Taux de discrimination au travail (%)',
  },
  {
    key: 'harassmentPct',
    labelEn: 'Workplace Harassment Rate (%)',
    labelFr: 'Taux de harcèlement au travail (%)',
  },
  {
    key: 'fairPromotionPct',
    labelEn: 'Fair Promotion Access (%)',
    labelFr: 'Accès équitable aux promotions (%)',
  },
  {
    key: 'ctaRepChange',
    labelEn: '2021–25 Workforce Share Growth (pts)',
    labelFr: 'Croissance de représentation 2021–2025 (pts)',
  },
];

export const DRIVER_PREDICTORS: Array<{
  key: DriverPredictorKey;
  labelEn: string;
  labelFr: string;
}> = [
  {
    key: 'logEmployees',
    labelEn: 'Organization Size (Log Scale)',
    labelFr: 'Taille de l’organisation (échelle logarithmique)',
  },
  {
    key: 'representationPct',
    labelEn: 'Workforce Representation (%)',
    labelFr: 'Représentation de l’effectif (%)',
  },
  {
    key: 'recourseSafetyPct',
    labelEn: 'Feel Safe Filing a Complaint (%)',
    labelFr: 'Sécurité pour porter plainte (%)',
  },
  {
    key: 'hiringBiasPct',
    labelEn: 'Observed Hiring Bias (%)',
    labelFr: 'Préjugés observés à l’embauche (%)',
  },
  {
    key: 'biasReductionTrustPct',
    labelEn: 'Trust in Bias Reduction (%)',
    labelFr: 'Confiance en la réduction des biais (%)',
  },
  {
    key: 'accommodationGap',
    labelEn: 'Accommodation Satisfaction Gap (pts)',
    labelFr: 'Écart de satisfaction en adaptation (pts)',
  },
];

export interface QuadrantPreset {
  id: string;
  labelEn: string;
  labelFr: string;
  xKey: HiddenBiasMetricKey;
  yKey: HiddenBiasMetricKey;
}

export const QUADRANT_PRESETS: QuadrantPreset[] = [
  {
    id: 'illusion',
    labelEn: '1. Hiring Targets vs. Discrimination',
    labelFr: '1. Cibles d’embauche c. discrimination',
    xKey: 'labourMarketGap',
    yKey: 'discriminationPct',
  },
  {
    id: 'recourse',
    labelEn: '2. Safe Complaints vs. Discrimination',
    labelFr: '2. Plaintes sûres c. discrimination',
    xKey: 'recourseSafetyPct',
    yKey: 'discriminationPct',
  },
  {
    id: 'branch',
    labelEn: '3. Dept Average vs. Branch Hotspot',
    labelFr: '3. Moyenne ministère c. foyer direction',
    xKey: 'discriminationPct',
    yKey: 'branchPeakGap',
  },
  {
    id: 'dta_lang',
    labelEn: '4. Accommodation Friction vs. Language Gap',
    labelFr: '4. Friction d’adaptation c. écart linguistique',
    xKey: 'accommodationGap',
    yKey: 'officialLangGap',
  },
  {
    id: 'pledges',
    labelEn: '5. Leadership Pledges vs. Real Gains',
    labelFr: '5. Engagements c. gains réels (2021–2025)',
    xKey: 'ctaActionsCount',
    yKey: 'ctaRepChange',
  },
];

export function getHiddenBiasMetricMeta(key: HiddenBiasMetricKey): HiddenBiasMetricMeta {
  return HIDDEN_BIAS_METRICS.find((m) => m.key === key) || HIDDEN_BIAS_METRICS[0];
}

export function getTypologyLabel(typology: BiasTypologyKey, lang: Language): string {
  const map: Record<BiasTypologyKey, [string, string]> = {
    'Representation Illusion': ['Representation Illusion', 'Illusion de représentation'],
    'Compounded Deficit': ['Compounded Deficit', 'Déficit cumulatif'],
    'Pipeline Gap Only': ['Hiring Pipeline Gap Only', 'Écart de bassin seulement'],
    'Aligned Baseline': ['Aligned Baseline', 'Base alignée'],
    'Incomplete Data': ['Incomplete Survey Data', 'Données de sondage incomplètes'],
  };
  return lang === 'fr' ? map[typology][1] : map[typology][0];
}

export function getInterventionTierInfo(tier: InterventionTierKey, lang: Language): {
  short: string;
  title: string;
  desc: string;
  color: string;
} {
  const map: Record<
    InterventionTierKey,
    {
      shortEn: string;
      shortFr: string;
      titleEn: string;
      titleFr: string;
      descEn: string;
      descFr: string;
      color: string;
    }
  > = {
    tier1: {
      shortEn: 'Tier 1: Climate & Safe Complaints',
      shortFr: 'Niveau 1 : Climat et plaintes sûres',
      titleEn: 'Tier 1: Systemic Climate & Safe Complaints Priority',
      titleFr: 'Niveau 1 : Priorité climat systémique et plaintes sûres',
      descEn:
        'Overall friction score of 68 or higher: high workplace discrimination paired with low confidence in filing a complaint safely and elevated hiring bias.',
      descFr:
        'Score de friction de 68 ou plus : discrimination élevée combinée à une faible confiance envers les plaintes sûres et à des biais à l’embauche.',
      color: '#7f232e',
    },
    tier2: {
      shortEn: 'Tier 2: Branch & Accommodation Audit',
      shortFr: 'Niveau 2 : Audit directions et adaptation',
      titleEn: 'Tier 2: Targeted Branch & Accommodation Audit',
      titleFr: 'Niveau 2 : Audit ciblé des directions et mesures d’adaptation',
      descEn:
        'Branch hotspot multiplier of 4.5× or higher, or accommodation satisfaction gap of -20 pts or worse: hidden local hotspots despite calm department averages.',
      descFr:
        'Multiplicateur de foyer d’au moins 4,5× ou écart d’adaptation de -20 pts ou pire : foyers localisés malgré une moyenne ministérielle calme.',
      color: '#B23844',
    },
    tier3: {
      shortEn: 'Tier 3: Career Mobility & Retention',
      shortFr: 'Niveau 3 : Mobilité et rétention',
      titleEn: 'Tier 3: Targeted Retention & Career Mobility',
      titleFr: 'Niveau 3 : Rétention et mobilité de carrière ciblées',
      descEn:
        'Representation Illusion or Compounded Deficit: focus on fair promotion access, executive feeder pipelines, and workplace belonging.',
      descFr:
        'Illusion de représentation ou déficit cumulatif : priorité à l’équité des promotions et au bassin vers la direction.',
      color: '#2D6099',
    },
    tier4: {
      shortEn: 'Tier 4: Peer Benchmark / Pipeline',
      shortFr: 'Niveau 4 : Référence comparative / bassin',
      titleEn: 'Tier 4: Peer Benchmark / Hiring Pipeline Focus',
      titleFr: 'Niveau 4 : Référence comparative / bassin d’embauche',
      descEn:
        'Lower overall workplace friction: share effective practices across the public service and maintain steady hiring pipelines.',
      descFr:
        'Friction globale plus faible : partager les pratiques efficaces et maintenir des bassins d’embauche équitables.',
      color: '#5584b5',
    },
  };
  const item = map[tier];
  return {
    short: lang === 'fr' ? item.shortFr : item.shortEn,
    title: lang === 'fr' ? item.titleFr : item.titleEn,
    desc: lang === 'fr' ? item.descFr : item.descEn,
    color: item.color,
  };
}

/**
 * Helper: solve linear system Ax = b via Gaussian elimination with partial pivoting.
 */
function solveLinearSystem(A: number[][], b: number[]): number[] | null {
  const k = A.length;
  if (k === 0) return [];
  const aug = A.map((row, i) => [...row, b[i]]);
  for (let i = 0; i < k; i++) {
    let maxRow = i;
    for (let r = i + 1; r < k; r++) {
      if (Math.abs(aug[r][i]) > Math.abs(aug[maxRow][i])) {
        maxRow = r;
      }
    }
    [aug[i], aug[maxRow]] = [aug[maxRow], aug[i]];
    const piv = aug[i][i];
    if (Math.abs(piv) < 1e-10) return null;
    for (let c = i; c <= k; c++) aug[i][c] /= piv;
    for (let r = 0; r < k; r++) {
      if (r !== i) {
        const factor = aug[r][i];
        for (let c = i; c <= k; c++) aug[r][c] -= factor * aug[i][c];
      }
    }
  }
  return aug.map((row) => row[k]);
}

function percentileRanks(values: Array<number | null>): Array<number | null> {
  const indexed = values
    .map((v, i) => ({ v, i }))
    .filter((item): item is { v: number; i: number } => item.v !== null && Number.isFinite(item.v));
  const out: Array<number | null> = new Array(values.length).fill(null);
  if (indexed.length === 0) return out;
  if (indexed.length === 1) {
    out[indexed[0].i] = 50;
    return out;
  }
  const sorted = [...indexed].sort((a, b) => a.v - b.v);
  // Average rank for ties (standard midrank percentile in 0..100)
  let i = 0;
  while (i < sorted.length) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1].v === sorted[i].v) {
      j++;
    }
    const avgRank = (i + j) / 2;
    const pct = (avgRank / (sorted.length - 1)) * 100;
    for (let k = i; k <= j; k++) {
      out[sorted[k].i] = pct;
    }
    i = j + 1;
  }
  return out;
}

function standardizeNullSafe(values: Array<number | null>): Array<number | null> {
  const valid = values.filter((v): v is number => v !== null && Number.isFinite(v));
  if (valid.length < 2) return values.map(() => null);
  const m = valid.reduce((a, b) => a + b, 0) / valid.length;
  const sd = Math.sqrt(valid.reduce((a, b) => a + (b - m) ** 2, 0) / (valid.length - 1));
  if (sd === 0) return values.map((v) => (v === null ? null : 0));
  return values.map((v) => (v === null ? null : (v - m) / sd));
}

function roundTo(v: number | null, decimals: number): number | null {
  if (v === null || !Number.isFinite(v)) return null;
  const f = 10 ** decimals;
  return Math.round(v * f) / f;
}

const ORG_ACRONYM_MAP: Record<string, [string, string]> = {
  'Employment and Social Development Canada': ['ESDC', 'EDSC'],
  'National Defence': ['DND', 'MDN'],
  'Correctional Service Canada': ['CSC', 'SCC'],
  'Public Services and Procurement Canada': ['PSPC', 'SPAC'],
  'Canada Border Services Agency': ['CBSA', 'ASFC'],
  'Fisheries and Oceans Canada': ['DFO', 'MPO'],
  'Immigration, Refugees and Citizenship Canada': ['IRCC', 'IRCC'],
  'Royal Canadian Mounted Police (public service employees)': ['RCMP', 'GRC'],
  'Health Canada': ['HC', 'SC'],
  'Shared Services Canada': ['SSC', 'SPC'],
  'Indigenous Services Canada': ['ISC', 'SAC'],
  'Environment and Climate Change Canada': ['ECCC', 'ECCC'],
  'Global Affairs Canada': ['GAC', 'AMC'],
  'Statistics Canada': ['StatCan', 'StatCan'],
  'Transport Canada': ['TC', 'TC'],
  'Innovation, Science and Economic Development Canada': ['ISED', 'ISDE'],
  'Department of Justice Canada': ['Justice', 'Justice'],
  'Natural Resources Canada': ['NRCan', 'RNCan'],
  'Agriculture and Agri-Food Canada': ['AAFC', 'AAC'],
  'Public Health Agency of Canada': ['PHAC', 'ASPC'],
  'Veterans Affairs Canada': ['VAC', 'ACC'],
  'Treasury Board of Canada Secretariat': ['TBS', 'SCT'],
  'Crown-Indigenous Relations and Northern Affairs Canada': ['CIRNAC', 'RCAANC'],
  'Immigration and Refugee Board of Canada': ['IRB', 'CISR'],
  'Canadian Heritage': ['PCH', 'PC'],
  'Public Safety Canada': ['PS', 'SP'],
  'Public Prosecution Service of Canada': ['PPSC', 'SPPC'],
  'Privy Council Office': ['PCO', 'BCP'],
  'Library and Archives Canada': ['LAC', 'BAC'],
  'Department of Finance Canada': ['Finance', 'Finances'],
  'Canadian Space Agency': ['CSA', 'ASC'],
  'Courts Administration Service': ['CAS', 'SATJ'],
  'Public Service Commission of Canada': ['PSC', 'CFP'],
  'Canadian Radio-television and Telecommunications Commission': ['CRTC', 'CRTC'],
  'Administrative Tribunals Support Service of Canada': ['ATSSC', 'SCDATA'],
  'Canada School of Public Service': ['CSPS', 'EFPC'],
  'Atlantic Canada Opportunities Agency': ['ACOA', 'APECA'],
  'Impact Assessment Agency of Canada': ['IAAC', 'AEIC'],
  'Canadian Grain Commission': ['CGC', 'CCG'],
  'Parole Board of Canada': ['PBC', 'CLCC'],
  'Women and Gender Equality Canada': ['WAGE', 'FEGC'],
  'Canada Economic Development for Quebec Regions': ['CED', 'DEC'],
  'Canadian Transportation Agency': ['CTA', 'OTC'],
  'Canadian Human Rights Commission': ['CHRC', 'CCDP'],
  'Federal Economic Development Agency for Southern Ontario': ['FedDev ON', 'FedDev ON'],
  'Federal Economic Development Agency for Northern Ontario': ['FedNor', 'FedNor'],
  'Transportation Safety Board of Canada': ['TSB', 'BST'],
  'Office of the Commissioner of Official Languages': ['OCOL', 'CLO'],
  'Office of the Secretary to the Governor General': ['OSGG', 'BSGG'],
  'Veterans Review and Appeal Board': ['VRAB', 'TACRA'],
  'Canadian Northern Economic Development Agency': ['CanNor', 'CanNor'],
  'Canadian Dairy Commission': ['CDC', 'CCL'],
  'Patented Medicine Prices Review Board Canada': ['PMPRB', 'CEPMB'],
  'Office of the Commissioner for Federal Judicial Affairs Canada': ['FJA', 'CMF'],
  'Accessibility Standards Canada': ['ASC', 'NAC'],
  'Military Grievances External Review Committee': ['MGERC', 'CEEGM'],
  'Canadian Intergovernmental Conference Secretariat': ['CICS', 'SCIC'],
  'Office of the Public Sector Integrity Commissioner of Canada': ['PSIC', 'CISFP'],
  'Office of the Commissioner of Lobbying of Canada': ['OCL', 'CAL'],
  'International Joint Commission': ['IJC', 'CMI'],
  'Military Police Complaints Commission of Canada': ['MPCC', 'CPPM'],
  'Copyright Board Canada': ['Copyright Bd', 'CDA'],
  'Secretariat of the National Security and Intelligence Committee of Parliamentarians': ['NSICOP', 'CPSNR'],
  'Canadian Food Inspection Agency': ['CFIA', 'ACIA'],
  'National Research Council Canada': ['NRC', 'CNRC'],
  'Parks Canada': ['Parks', 'Parcs'],
  'Elections Canada': ['Elections', 'Élections'],
  'Canada Revenue Agency': ['CRA', 'ARC'],
  'Prairies Economic Development Canada': ['PrairiesCan', 'PrairiesCan'],
  'Pacific Economic Development Canada': ['PacifiCan', 'PacifiCan'],
  'Housing, Infrastructure and Communities Canada': ['HICC', 'LICC'],
  'Infrastructure Canada': ['INFC', 'INFC'],
  'Financial Consumer Agency of Canada': ['FCAC', 'ACFC'],
  'Office of the Superintendent of Financial Institutions': ['OSFI', 'BSIF'],
  'Canadian Nuclear Safety Commission': ['CNSC', 'CCSN'],
  'Canada Energy Regulator': ['CER', 'REC'],
  'Canadian Institutes of Health Research': ['CIHR', 'IRSC'],
  'Natural Sciences and Engineering Research Council of Canada': ['NSERC', 'CRSNG'],
  'Social Sciences and Humanities Research Council of Canada': ['SSHRC', 'CRSH'],
  'National Film Board': ['NFB', 'ONF'],
  'Western Economic Diversification Canada': ['WD', 'DEO'],
};

function resolveOrgAcronyms(dept: DepartmentRecord): { en: string; fr: string } {
  const mapped = ORG_ACRONYM_MAP[dept.name];
  if (mapped) return { en: mapped[0], fr: mapped[1] };
  if (dept.acronym && dept.acronym.trim()) {
    return { en: dept.acronym.trim(), fr: dept.acronym.trim() };
  }
  const cleaned = dept.name
    .replace(/\([^)]*\)/g, ' ')
    .replace(/^Office of the\s+/i, '')
    .replace(/^Department of\s+/i, '')
    .replace(/\s+of Canada$/i, '')
    .replace(/\s+Canada$/i, '')
    .trim();
  const words = cleaned
    .split(/[\s-]+/)
    .map((w) => w.replace(/[^A-Za-zÀ-ÿ]/g, ''))
    .filter((w) => w.length > 2 && !/^(and|for|the)$/i.test(w));
  const fallback =
    words.length <= 1
      ? cleaned.slice(0, 8)
      : words
          .slice(0, 5)
          .map((w) => w[0])
          .join('')
          .toUpperCase();
  return { en: fallback, fr: fallback };
}

/**
 * Dynamically builds the complete 39-indicator Hidden Bias diagnostic dataset
 * from the live federal departments snapshot for any selected identity group and year.
 */
export function buildHiddenBiasDataset(
  departments: DepartmentRecord[],
  group: IdentityGroupKey = 'all',
  year = 2025
): HiddenBiasOrgRow[] {
  const totalEmployees = departments.reduce((acc, d) => acc + (d.employees ?? 0), 0);

  // Step 1: Base extraction per department
  const baseRows = departments.map((dept) => {
    const acronyms = resolveOrgAcronyms(dept);
    const employees = dept.employees ?? null;
    const includeInMainCorr = (employees ?? 0) >= 250;
    const sizeTier =
      (employees ?? 0) >= 2000
        ? 'Large (>=2,000)'
        : (employees ?? 0) >= 250
          ? 'Medium (250–1,999)'
          : 'Micro (<250)';

    const representationPct = extractDepartmentMetric(dept, 'rep', group, year);
    const labourMarketGap = extractDepartmentMetric(dept, 'wfa_gap', group, year);
    const discriminationPct = extractDepartmentMetric(dept, 'pses_q65', group, year);
    const harassmentPct = extractDepartmentMetric(dept, 'pses_q58', group, year);
    const recourseSafetyPct = extractDepartmentMetric(dept, 'pses_q42', group, year);
    const fairPromotionPct = extractDepartmentMetric(dept, 'pses_q45', group, year);
    const hiringBiasPct = extractDepartmentMetric(dept, 'snps_sta14a', group, year);
    const biasReductionTrustPct = extractDepartmentMetric(dept, 'snps_sta13', group, year);
    const branchPeakGap = extractDepartmentMetric(dept, 'branch_max_gap', group, year);
    const accommodationGap = extractDepartmentMetric(dept, 'dta_sat_gap', group, year);
    const officialLangGap = extractDepartmentMetric(dept, 'fol_q65_gap', group, year);
    const ctaActionsCount = extractDepartmentMetric(dept, 'cta_actions', group, year);
    const ctaRepChange = extractDepartmentMetric(dept, 'cta_rep_chg', group, year);
    const plan2026Targets = extractDepartmentMetric(dept, 'plan_targets', group, year);

    const silencingIndex =
      discriminationPct !== null && recourseSafetyPct !== null && recourseSafetyPct > 0
        ? roundTo(discriminationPct / recourseSafetyPct, 3)
        : null;

    const unreportedHarmBurdenPct =
      discriminationPct !== null && recourseSafetyPct !== null
        ? roundTo(discriminationPct * (1 - recourseSafetyPct / 100), 2)
        : null;

    const estAffectedEmployees =
      employees !== null && discriminationPct !== null
        ? Math.round((employees * discriminationPct) / 100)
        : null;

    const pocketDisparityRatio =
      branchPeakGap !== null && discriminationPct !== null && discriminationPct > 0
        ? roundTo(branchPeakGap / discriminationPct, 2)
        : null;

    const staffingTrustDeficit =
      hiringBiasPct !== null && biasReductionTrustPct !== null
        ? roundTo(hiringBiasPct - (100 - biasReductionTrustPct), 1)
        : null;

    return {
      deptId: dept.id,
      acronym: acronyms.en,
      acronymFr: acronyms.fr,
      name: dept.name,
      nameFr: dept.nameFr || dept.name,
      sector: dept.sector,
      sectorFr: getSectorLabel(dept.sector, 'fr'),
      sizeTier,
      includeInMainCorr,
      employmentSharePct:
        totalEmployees > 0 && employees !== null ? Number(((employees / totalEmployees) * 100).toFixed(3)) : 0,
      employees,
      representationPct,
      labourMarketGap,
      discriminationPct,
      harassmentPct,
      recourseSafetyPct,
      fairPromotionPct,
      hiringBiasPct,
      biasReductionTrustPct,
      branchPeakGap,
      accommodationGap,
      officialLangGap,
      ctaActionsCount,
      ctaRepChange,
      plan2026Targets,
      silencingIndex,
      unreportedHarmBurdenPct,
      estAffectedEmployees,
      pocketDisparityRatio,
      staffingTrustDeficit,
    };
  });

  // Step 2: Cohort-referenced statistics (Core >=250 cohort for stable residuals & z-scores)
  const coreIndices = baseRows
    .map((r, i) => (r.includeInMainCorr ? i : -1))
    .filter((i) => i >= 0);

  // 2a. Action-Outcome Gap z-score over core cohort
  const ctaActsZAll = standardizeNullSafe(
    baseRows.map((r) => (r.includeInMainCorr ? r.ctaActionsCount : null))
  );
  const ctaChgZAll = standardizeNullSafe(
    baseRows.map((r) => (r.includeInMainCorr ? r.ctaRepChange : null))
  );
  // Also allow non-core orgs to be scored against core mean/sd if they have both values
  const coreCtaActs = coreIndices
    .map((i) => baseRows[i].ctaActionsCount)
    .filter((v): v is number => v !== null);
  const coreCtaChg = coreIndices
    .map((i) => baseRows[i].ctaRepChange)
    .filter((v): v is number => v !== null);
  const meanActs = coreCtaActs.length
    ? coreCtaActs.reduce((a, b) => a + b, 0) / coreCtaActs.length
    : 0;
  const sdActs =
    coreCtaActs.length > 1
      ? Math.sqrt(
          coreCtaActs.reduce((a, b) => a + (b - meanActs) ** 2, 0) / (coreCtaActs.length - 1)
        )
      : 1;
  const meanChg = coreCtaChg.length
    ? coreCtaChg.reduce((a, b) => a + b, 0) / coreCtaChg.length
    : 0;
  const sdChg =
    coreCtaChg.length > 1
      ? Math.sqrt(
          coreCtaChg.reduce((a, b) => a + (b - meanChg) ** 2, 0) / (coreCtaChg.length - 1)
        )
      : 1;

  // 2b. Sector mean discrimination (computed over core cohort per sector, fallback to all rows in sector)
  const sectorMeans = new Map<string, number>();
  const sectors = Array.from(new Set(baseRows.map((r) => r.sector)));
  for (const sec of sectors) {
    const coreVals = baseRows
      .filter((r) => r.sector === sec && r.includeInMainCorr && r.discriminationPct !== null)
      .map((r) => r.discriminationPct as number);
    const fallbackVals = baseRows
      .filter((r) => r.sector === sec && r.discriminationPct !== null)
      .map((r) => r.discriminationPct as number);
    const useVals = coreVals.length ? coreVals : fallbackVals;
    if (useVals.length) {
      sectorMeans.set(sec, useVals.reduce((a, b) => a + b, 0) / useVals.length);
    }
  }

  // 2c. Size & Representation Adjusted Discrimination OLS model on core cohort:
  // Y = b0 + b1 * log10(Employees) + b2 * RepresentationPct
  const olsSamples = baseRows.filter(
    (r) =>
      r.includeInMainCorr &&
      r.employees !== null &&
      r.employees > 0 &&
      r.representationPct !== null &&
      r.discriminationPct !== null
  );
  let sizeOlsCoeffs: number[] | null = null;
  if (olsSamples.length >= 6) {
    const X = olsSamples.map((r) => [
      1,
      Math.log10(r.employees as number),
      r.representationPct as number,
    ]);
    const Y = olsSamples.map((r) => r.discriminationPct as number);
    const XtX = Array.from({ length: 3 }, (_, i) =>
      Array.from({ length: 3 }, (_, j) => X.reduce((acc, row) => acc + row[i] * row[j], 0))
    );
    const XtY = Array.from({ length: 3 }, (_, i) =>
      X.reduce((acc, row, idx) => acc + row[i] * Y[idx], 0)
    );
    sizeOlsCoeffs = solveLinearSystem(XtX, XtY);
  }

  // 2d. Systemic Friction Score (0-100 multi-survey percentile across 5 risk dimensions)
  const pDisc = percentileRanks(baseRows.map((r) => r.discriminationPct));
  const pRecourseFear = percentileRanks(
    baseRows.map((r) => (r.recourseSafetyPct !== null ? 100 - r.recourseSafetyPct : null))
  );
  const pBranch = percentileRanks(baseRows.map((r) => r.branchPeakGap));
  const pHiringBias = percentileRanks(baseRows.map((r) => r.hiringBiasPct));
  const pAccommFriction = percentileRanks(
    baseRows.map((r) => (r.accommodationGap !== null ? -r.accommodationGap : null))
  );

  // Step 3: Assemble final rows with typology & 4-tier triage
  return baseRows.map((r, i) => {
    let actionOutcomeGapScore: number | null = null;
    if (r.ctaActionsCount !== null && r.ctaRepChange !== null) {
      if (r.includeInMainCorr && ctaActsZAll[i] !== null && ctaChgZAll[i] !== null) {
        actionOutcomeGapScore = roundTo((ctaActsZAll[i] as number) - (ctaChgZAll[i] as number), 2);
      } else if (sdActs > 0 && sdChg > 0) {
        actionOutcomeGapScore = roundTo(
          (r.ctaActionsCount - meanActs) / sdActs - (r.ctaRepChange - meanChg) / sdChg,
          2
        );
      }
    }

    const sectorMeanDiscPct = sectorMeans.has(r.sector)
      ? roundTo(sectorMeans.get(r.sector) as number, 2)
      : null;

    const sectorAdjustedDiscResidual =
      r.discriminationPct !== null && sectorMeanDiscPct !== null
        ? roundTo(r.discriminationPct - sectorMeanDiscPct, 2)
        : null;

    let sizeAdjustedDiscResidual: number | null = null;
    if (
      sizeOlsCoeffs &&
      r.employees !== null &&
      r.employees > 0 &&
      r.representationPct !== null &&
      r.discriminationPct !== null
    ) {
      const predicted =
        sizeOlsCoeffs[0] +
        sizeOlsCoeffs[1] * Math.log10(r.employees) +
        sizeOlsCoeffs[2] * r.representationPct;
      sizeAdjustedDiscResidual = roundTo(r.discriminationPct - predicted, 2);
    }

    const frictionComponents = [
      pDisc[i],
      pRecourseFear[i],
      pBranch[i],
      pHiringBias[i],
      pAccommFriction[i],
    ].filter((v): v is number => v !== null);

    const systemicFrictionScore =
      frictionComponents.length >= 2
        ? roundTo(
            frictionComponents.reduce((a, b) => a + b, 0) / frictionComponents.length,
            1
          )
        : null;

    // Classify 4-quadrant Bias Typology
    let biasTypology: BiasTypologyKey = 'Incomplete Data';
    if (r.labourMarketGap !== null && r.discriminationPct !== null) {
      const meetsBenchmark = r.labourMarketGap >= 0;
      const highFriction =
        r.discriminationPct >= 10 || (r.recourseSafetyPct !== null && r.recourseSafetyPct < 50);
      if (meetsBenchmark && highFriction) biasTypology = 'Representation Illusion';
      else if (!meetsBenchmark && highFriction) biasTypology = 'Compounded Deficit';
      else if (!meetsBenchmark && !highFriction) biasTypology = 'Pipeline Gap Only';
      else biasTypology = 'Aligned Baseline';
    }

    // Classify 4-tier Governance Action Priority
    let interventionTier: InterventionTierKey = 'tier4';
    if (systemicFrictionScore !== null && systemicFrictionScore >= 68) {
      interventionTier = 'tier1';
    } else if (
      (r.pocketDisparityRatio !== null && r.pocketDisparityRatio >= 4.5) ||
      (r.accommodationGap !== null && r.accommodationGap <= -20)
    ) {
      interventionTier = 'tier2';
    } else if (
      biasTypology === 'Representation Illusion' ||
      biasTypology === 'Compounded Deficit'
    ) {
      interventionTier = 'tier3';
    }

    return {
      ...r,
      actionOutcomeGapScore,
      systemicFrictionScore,
      sizeAdjustedDiscResidual,
      sectorMeanDiscPct,
      sectorAdjustedDiscResidual,
      biasTypology,
      interventionTier,
    };
  });
}

export function filterHiddenBiasCohort(
  rows: HiddenBiasOrgRow[],
  cohort: HiddenBiasCohortMode,
  sectorFilter: string
): HiddenBiasOrgRow[] {
  return rows.filter((row) => {
    const emp = row.employees ?? 0;
    if (cohort === 'ge250' && emp < 250) return false;
    if (cohort === 'ge2000' && emp < 2000) return false;
    if (sectorFilter !== 'ALL' && sectorFilter !== 'All' && row.sector !== sectorFilter) {
      return false;
    }
    return true;
  });
}

/**
 * Computes Unweighted Pearson, Workforce-Weighted Pearson, or Outlier-Resistant Spearman Rank correlation.
 */
export function computeCohortCorrelation(
  rows: HiddenBiasOrgRow[],
  k1: HiddenBiasMetricKey,
  k2: HiddenBiasMetricKey,
  method: HiddenBiasCorrMethod = 'pearson'
): HiddenBiasCorrResult {
  const valid = rows.filter((r) => {
    const v1 = r[k1];
    const v2 = r[k2];
    return typeof v1 === 'number' && Number.isFinite(v1) && typeof v2 === 'number' && Number.isFinite(v2);
  });

  if (valid.length < 4) {
    return { r: null, n: valid.length, slope: 0, intercept: 0 };
  }

  let x = valid.map((r) => r[k1] as number);
  let y = valid.map((r) => r[k2] as number);
  const w = valid.map((r) => (method === 'weighted' ? Math.max(1, r.employees ?? 1) : 1));

  if (method === 'spearman') {
    const rankMid = (arr: number[]): number[] => {
      const sorted = arr.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
      const ranks = new Array<number>(arr.length);
      let i = 0;
      while (i < sorted.length) {
        let j = i;
        while (j + 1 < sorted.length && sorted[j + 1].v === sorted[i].v) j++;
        const mid = (i + j) / 2 + 1;
        for (let k = i; k <= j; k++) ranks[sorted[k].i] = mid;
        i = j + 1;
      }
      return ranks;
    };
    x = rankMid(x);
    y = rankMid(y);
  }

  const wSum = w.reduce((a, b) => a + b, 0);
  const mx = x.reduce((acc, v, i) => acc + w[i] * v, 0) / wSum;
  const my = y.reduce((acc, v, i) => acc + w[i] * v, 0) / wSum;

  let num = 0;
  let dx2 = 0;
  let dy2 = 0;
  for (let i = 0; i < x.length; i++) {
    const dx = x[i] - mx;
    const dy = y[i] - my;
    num += w[i] * dx * dy;
    dx2 += w[i] * dx * dx;
    dy2 += w[i] * dy * dy;
  }

  const denom = Math.sqrt(dx2 * dy2);
  const slope = dx2 === 0 ? 0 : num / dx2;
  const intercept = my - slope * mx;
  const r = denom === 0 ? 0 : Math.max(-1, Math.min(1, num / denom));
  return { r, n: valid.length, slope, intercept };
}

/**
 * Compares correlation across All Organizations vs Core Cohort (>=250 staff),
 * Workforce-Weighted (>=250), and Spearman Rank (>=250) to expose micro-agency denominator artifacts.
 */
export function computeDenominatorShift(
  allRows: HiddenBiasOrgRow[],
  k1: HiddenBiasMetricKey,
  k2: HiddenBiasMetricKey
): DenominatorShiftComparison {
  const coreRows = allRows.filter((r) => (r.employees ?? 0) >= 250);
  const allOrgs = computeCohortCorrelation(allRows, k1, k2, 'pearson');
  const coreCohort = computeCohortCorrelation(coreRows, k1, k2, 'pearson');
  const workforceWeighted = computeCohortCorrelation(coreRows, k1, k2, 'weighted');
  const spearmanRank = computeCohortCorrelation(coreRows, k1, k2, 'spearman');
  const shiftDelta =
    allOrgs.r !== null && coreCohort.r !== null
      ? Number((coreCohort.r - allOrgs.r).toFixed(3))
      : null;

  return {
    xKey: k1,
    yKey: k2,
    allOrgs,
    coreCohort,
    workforceWeighted,
    spearmanRank,
    shiftDelta,
  };
}

/**
 * Simultaneous multivariable regression on standardized predictors (partial effects).
 */
export function runMultivariableDriverModel(
  rows: HiddenBiasOrgRow[],
  outcomeKey: DriverOutcomeKey,
  predictorKeys: DriverPredictorKey[]
): MultivariableDriverResult {
  if (predictorKeys.length === 0) {
    return { outcomeKey, n: 0, rSquared: null, sufficient: false, coefficients: [] };
  }

  const extractPred = (row: HiddenBiasOrgRow, key: DriverPredictorKey): number | null => {
    if (key === 'logEmployees') {
      return row.employees !== null && row.employees > 0 ? Math.log10(row.employees) : null;
    }
    return row[key];
  };

  const valid = rows.filter((r) => {
    const y = r[outcomeKey];
    if (y === null || !Number.isFinite(y)) return false;
    return predictorKeys.every((pk) => {
      const v = extractPred(r, pk);
      return v !== null && Number.isFinite(v);
    });
  });

  const n = valid.length;
  const k = predictorKeys.length;
  if (n <= k + 2) {
    return { outcomeKey, n, rSquared: null, sufficient: false, coefficients: [] };
  }

  const standardize = (arr: number[]): number[] => {
    const m = arr.reduce((a, b) => a + b, 0) / arr.length;
    const sd = Math.sqrt(arr.reduce((a, b) => a + (b - m) ** 2, 0) / (arr.length - 1)) || 1;
    return arr.map((v) => (v - m) / sd);
  };

  const Y = standardize(valid.map((r) => r[outcomeKey] as number));
  const Xs = predictorKeys.map((pk) => standardize(valid.map((r) => extractPred(r, pk) as number)));

  const XtX = Array.from({ length: k }, (_, i) =>
    Array.from({ length: k }, (_, j) => Xs[i].reduce((acc, v, idx) => acc + v * Xs[j][idx], 0))
  );
  const XtY = Array.from({ length: k }, (_, i) =>
    Xs[i].reduce((acc, v, idx) => acc + v * Y[idx], 0)
  );

  const betas = solveLinearSystem(XtX, XtY);
  if (!betas) {
    return { outcomeKey, n, rSquared: null, sufficient: false, coefficients: [] };
  }

  let ssRes = 0;
  let ssTot = 0;
  for (let idx = 0; idx < n; idx++) {
    let pred = 0;
    for (let j = 0; j < k; j++) pred += betas[j] * Xs[j][idx];
    ssRes += (Y[idx] - pred) ** 2;
    ssTot += Y[idx] ** 2;
  }

  const rSquared = ssTot > 0 ? Math.max(0, Math.min(1, 1 - ssRes / ssTot)) : 0;

  return {
    outcomeKey,
    n,
    rSquared,
    sufficient: true,
    coefficients: predictorKeys.map((key, idx) => ({
      key,
      beta: Number(betas[idx].toFixed(3)),
    })),
  };
}

/**
 * Generates an enriched 34-column CSV string matching standard open-government export format.
 */
export function exportEnrichedHiddenBiasCsv(rows: HiddenBiasOrgRow[]): string {
  const columns: Array<{ header: string; get: (r: HiddenBiasOrgRow) => string | number | boolean | null }> = [
    { header: 'Acronym', get: (r) => r.acronym },
    { header: 'Department', get: (r) => r.name },
    { header: 'Department_FR', get: (r) => r.nameFr },
    { header: 'Sector', get: (r) => r.sector },
    { header: 'Size_Tier', get: (r) => r.sizeTier },
    { header: 'Include_In_Main_Corr', get: (r) => r.includeInMainCorr },
    { header: 'Employees_2025', get: (r) => r.employees },
    { header: 'Employment_Share_pct', get: (r) => r.employmentSharePct },
    { header: 'Representation_pct', get: (r) => r.representationPct },
    { header: 'Labour_Market_Gap_pts', get: (r) => r.labourMarketGap },
    { header: 'Discrimination_pct', get: (r) => r.discriminationPct },
    { header: 'Harassment_pct', get: (r) => r.harassmentPct },
    { header: 'Recourse_Safety_pct', get: (r) => r.recourseSafetyPct },
    { header: 'Fair_Promotion_pct', get: (r) => r.fairPromotionPct },
    { header: 'Hiring_Bias_pct', get: (r) => r.hiringBiasPct },
    { header: 'Bias_Reduction_Trust_pct', get: (r) => r.biasReductionTrustPct },
    { header: 'Branch_Peak_Gap_pts', get: (r) => r.branchPeakGap },
    { header: 'Accommodation_Gap_pts', get: (r) => r.accommodationGap },
    { header: 'Official_Languages_Gap_pts', get: (r) => r.officialLangGap },
    { header: 'Leadership_Pledges_Count', get: (r) => r.ctaActionsCount },
    { header: 'Workforce_Growth_21_25_pts', get: (r) => r.ctaRepChange },
    { header: 'Plan_2026_Targets', get: (r) => r.plan2026Targets },
    { header: 'Silencing_Index', get: (r) => r.silencingIndex },
    { header: 'Unreported_Harm_Burden_pct', get: (r) => r.unreportedHarmBurdenPct },
    { header: 'Est_Affected_Employees', get: (r) => r.estAffectedEmployees },
    { header: 'Pocket_Disparity_Ratio', get: (r) => r.pocketDisparityRatio },
    { header: 'Action_Outcome_Gap_Score', get: (r) => r.actionOutcomeGapScore },
    { header: 'Staffing_Trust_Deficit', get: (r) => r.staffingTrustDeficit },
    { header: 'Systemic_Friction_Score', get: (r) => r.systemicFrictionScore },
    { header: 'Size_Adjusted_Residual_pts', get: (r) => r.sizeAdjustedDiscResidual },
    { header: 'Sector_Mean_Discrimination_pct', get: (r) => r.sectorMeanDiscPct },
    { header: 'Sector_Adjusted_Residual_pts', get: (r) => r.sectorAdjustedDiscResidual },
    { header: 'Bias_Typology', get: (r) => r.biasTypology },
    { header: 'Intervention_Tier', get: (r) => getInterventionTierInfo(r.interventionTier, 'en').title },
  ];

  const escapeCsv = (val: string | number | boolean | null): string => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    return str.includes(',') || str.includes('"') || str.includes('\n')
      ? `"${str.replace(/"/g, '""')}"`
      : str;
  };

  return [
    columns.map((c) => c.header).join(','),
    ...rows.map((row) => columns.map((c) => escapeCsv(c.get(row))).join(',')),
  ].join('\n');
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Parses a user-uploaded CSV (supporting both our exported schema and the GC Equity v4 CSV schema).
 */
export function parseCustomHiddenBiasCsv(csvText: string): HiddenBiasOrgRow[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) return [];

  const headers = splitCsvLine(lines[0]).map((h) => h.replace(/^"|"$/g, ''));
  const idxOf = (...candidates: string[]) => {
    for (const c of candidates) {
      const idx = headers.findIndex((h) => h.toLowerCase() === c.toLowerCase());
      if (idx >= 0) return idx;
    }
    return -1;
  };

  const numAt = (vals: string[], idx: number): number | null => {
    if (idx < 0 || idx >= vals.length) return null;
    const raw = vals[idx].replace(/^"|"$/g, '').trim();
    if (!raw || raw.toLowerCase() === 'null' || raw.toLowerCase() === 'nan') return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  };

  const strAt = (vals: string[], idx: number, fallback = ''): string => {
    if (idx < 0 || idx >= vals.length) return fallback;
    return vals[idx].replace(/^"|"$/g, '').trim() || fallback;
  };

  const rows: HiddenBiasOrgRow[] = [];
  for (let r = 1; r < lines.length; r++) {
    const vals = splitCsvLine(lines[r]);
    const name = strAt(vals, idxOf('Department', 'Organization', 'name'));
    const acronym = strAt(vals, idxOf('Acronym', 'acronym'), name.slice(0, 6).toUpperCase());
    if (!name && !acronym) continue;

    const employees = numAt(vals, idxOf('Employees_2025', 'Employees', 'employees'));
    const representationPct = numAt(
      vals,
      idxOf('Representation_pct', 'Representation_racialized_2025_pct', 'Representation_all_2025_pct', 'representationPct')
    );
    const labourMarketGap = numAt(
      vals,
      idxOf('Labour_Market_Gap_pts', 'Mean_Available_WFA_Gaps_Indigenous_Disability_Racialized_2025_pp', 'WFA_Gap_all_2025_pp', 'labourMarketGap')
    );
    const discriminationPct = numAt(
      vals,
      idxOf('Discrimination_pct', 'PSES_Discrimination_Q65_all_pct', 'discriminationPct')
    );
    const harassmentPct = numAt(
      vals,
      idxOf('Harassment_pct', 'PSES_Harassment_Q58_all_pct', 'harassmentPct')
    );
    const recourseSafetyPct = numAt(
      vals,
      idxOf('Recourse_Safety_pct', 'PSES_Recourse_Safety_Q42_all_pct', 'recourseSafetyPct')
    );
    const fairPromotionPct = numAt(
      vals,
      idxOf('Fair_Promotion_pct', 'PSES_Promotion_Q45_all_pct', 'fairPromotionPct')
    );
    const hiringBiasPct = numAt(
      vals,
      idxOf('Hiring_Bias_pct', 'SNPS_Staffing_Bias_STA14A_all_pct', 'hiringBiasPct')
    );
    const biasReductionTrustPct = numAt(
      vals,
      idxOf('Bias_Reduction_Trust_pct', 'SNPS_Bias_Reduction_STA13_all_pct', 'biasReductionTrustPct')
    );
    const branchPeakGap = numAt(
      vals,
      idxOf('Branch_Peak_Gap_pts', 'Branch_Peak_Q65_Gap_pp', 'branchPeakGap')
    );
    const accommodationGap = numAt(
      vals,
      idxOf('Accommodation_Gap_pts', 'accommodationGap')
    );
    const officialLangGap = numAt(
      vals,
      idxOf('Official_Languages_Gap_pts', 'FOL_Q65_Gap_pp', 'officialLangGap')
    );
    const ctaActionsCount = numAt(
      vals,
      idxOf('Leadership_Pledges_Count', 'CTA_Actions_Count', 'ctaActionsCount')
    );
    const ctaRepChange = numAt(
      vals,
      idxOf('Workforce_Growth_21_25_pts', 'CTA_Rep_Change_racialized_21_25_pp', 'CTA_Rep_Change_21_25_pp', 'ctaRepChange')
    );
    const plan2026Targets = numAt(vals, idxOf('Plan_2026_Targets', 'plan2026Targets'));

    const silencingIndex =
      numAt(vals, idxOf('Silencing_Index', 'silencingIndex')) ??
      (discriminationPct !== null && recourseSafetyPct !== null && recourseSafetyPct > 0
        ? roundTo(discriminationPct / recourseSafetyPct, 3)
        : null);

    const unreportedHarmBurdenPct =
      numAt(vals, idxOf('Unreported_Harm_Burden_pct', 'unreportedHarmBurdenPct')) ??
      (discriminationPct !== null && recourseSafetyPct !== null
        ? roundTo(discriminationPct * (1 - recourseSafetyPct / 100), 2)
        : null);

    const estAffectedEmployees =
      numAt(vals, idxOf('Est_Affected_Employees', 'estAffectedEmployees')) ??
      (employees !== null && discriminationPct !== null
        ? Math.round((employees * discriminationPct) / 100)
        : null);

    const pocketDisparityRatio =
      numAt(vals, idxOf('Pocket_Disparity_Ratio', 'pocketDisparityRatio')) ??
      (branchPeakGap !== null && discriminationPct !== null && discriminationPct > 0
        ? roundTo(branchPeakGap / discriminationPct, 2)
        : null);

    const staffingTrustDeficit =
      numAt(vals, idxOf('Staffing_Trust_Deficit', 'staffingTrustDeficit')) ??
      (hiringBiasPct !== null && biasReductionTrustPct !== null
        ? roundTo(hiringBiasPct - (100 - biasReductionTrustPct), 1)
        : null);

    const systemicFrictionScore = numAt(
      vals,
      idxOf('Systemic_Friction_Score', 'systemicFrictionScore')
    );
    const actionOutcomeGapScore = numAt(
      vals,
      idxOf('Action_Outcome_Gap_Score', 'Action_Outcome_Gap_z', 'actionOutcomeGapScore')
    );
    const sizeAdjustedDiscResidual = numAt(
      vals,
      idxOf('Size_Adjusted_Residual_pts', 'Q65_Size_Adjusted_Residual_pp', 'sizeAdjustedDiscResidual')
    );
    const sectorAdjustedDiscResidual = numAt(
      vals,
      idxOf(
        'Sector_Adjusted_Residual_pts',
        'Sector_Adjusted_Q65_Residual_pp',
        'sectorAdjustedDiscResidual'
      )
    );
    const sectorMeanDiscPct = numAt(
      vals,
      idxOf('Sector_Mean_Discrimination_pct', 'Sector_Mean_Q65_pct', 'sectorMeanDiscPct')
    );

    const sector = strAt(vals, idxOf('Sector', 'sector'), 'Other Federal Organizations');
    const rawTypology = strAt(vals, idxOf('Bias_Typology', 'biasTypology'));
    let biasTypology: BiasTypologyKey = 'Incomplete Data';
    if (
      rawTypology === 'Representation Illusion' ||
      rawTypology === 'Compounded Deficit' ||
      rawTypology === 'Pipeline Gap Only' ||
      rawTypology === 'Aligned Baseline' ||
      rawTypology === 'Incomplete Data'
    ) {
      biasTypology = rawTypology;
    } else if (labourMarketGap !== null && discriminationPct !== null) {
      const meets = labourMarketGap >= 0;
      const highFric =
        discriminationPct >= 10 || (recourseSafetyPct !== null && recourseSafetyPct < 50);
      biasTypology = meets
        ? highFric
          ? 'Representation Illusion'
          : 'Aligned Baseline'
        : highFric
          ? 'Compounded Deficit'
          : 'Pipeline Gap Only';
    }

    const rawTier = strAt(vals, idxOf('Intervention_Tier', 'Intervention_Priority')).toLowerCase();
    let interventionTier: InterventionTierKey = 'tier4';
    if (rawTier.includes('tier 1') || rawTier.includes('niveau 1')) interventionTier = 'tier1';
    else if (rawTier.includes('tier 2') || rawTier.includes('niveau 2')) interventionTier = 'tier2';
    else if (rawTier.includes('tier 3') || rawTier.includes('niveau 3')) interventionTier = 'tier3';
    else if (systemicFrictionScore !== null && systemicFrictionScore >= 68) interventionTier = 'tier1';
    else if (
      (pocketDisparityRatio !== null && pocketDisparityRatio >= 4.5) ||
      (accommodationGap !== null && accommodationGap <= -20)
    ) {
      interventionTier = 'tier2';
    } else if (
      biasTypology === 'Representation Illusion' ||
      biasTypology === 'Compounded Deficit'
    ) {
      interventionTier = 'tier3';
    }

    rows.push({
      deptId: `csv-${r}-${acronym.toLowerCase()}`,
      acronym,
      acronymFr: strAt(vals, idxOf('Acronym_FR'), acronym),
      name: name || acronym,
      nameFr: strAt(vals, idxOf('Department_FR', 'nameFr'), name || acronym),
      sector,
      sectorFr: strAt(vals, idxOf('Sector_FR'), getSectorLabel(sector, 'fr')),
      sizeTier: strAt(
        vals,
        idxOf('Size_Tier'),
        (employees ?? 0) >= 2000
          ? 'Large (>=2,000)'
          : (employees ?? 0) >= 250
            ? 'Medium (250–1,999)'
            : 'Micro (<250)'
      ),
      includeInMainCorr: (employees ?? 0) >= 250,
      employmentSharePct: numAt(vals, idxOf('Employment_Share_pct')) ?? 0,
      employees,
      representationPct,
      labourMarketGap,
      discriminationPct,
      harassmentPct,
      recourseSafetyPct,
      fairPromotionPct,
      hiringBiasPct,
      biasReductionTrustPct,
      branchPeakGap,
      accommodationGap,
      officialLangGap,
      ctaActionsCount,
      ctaRepChange,
      plan2026Targets,
      silencingIndex,
      unreportedHarmBurdenPct,
      estAffectedEmployees,
      pocketDisparityRatio,
      actionOutcomeGapScore,
      staffingTrustDeficit,
      systemicFrictionScore,
      sizeAdjustedDiscResidual,
      sectorMeanDiscPct,
      sectorAdjustedDiscResidual,
      biasTypology,
      interventionTier,
    });
  }

  return rows;
}
