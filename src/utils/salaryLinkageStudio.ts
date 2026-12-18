/**
 * Pure, deterministic analytical engine connecting the Salary Disproportionality
 * Index (DI) to all aligned public-service-wide federal datasets (TBS Pay,
 * TBS Executives, TBS Staffing Flows, PSC Hiring & 15-Year Promotions,
 * PSES 2024 Workplace Experiences & Accommodations, SNPS 2025 Staffing Bias,
 * and 2017–2025 CPA Workforce Growth).
 *
 * Designed for plain-language clarity for everyday public servants while
 * preserving exact published figures and optional technical statistics for researchers.
 *
 * Original DI research attribution:
 *   Catalina Albury, Dr. Martin Nicholas, Brittny Vongdara, and Shamir Kanji
 *   https://employment-equity.github.io/ (TBS salary distribution data).
 */
import { GcEquitySnapshot } from '../types/equity';
import {
  DiGroupKey,
  buildHistoricalSalaryTrends,
  buildSalaryDistributionSeries,
  buildSubgroupSalaryBands,
} from './disproportionalityIndex';

// ---------------------------------------------------------------------------
// 1. "If 100 Employees Stood in a Room" — Pictogram Waffle Model
// ---------------------------------------------------------------------------

export interface WaffleTier {
  bandIndex: number;
  quintile: string;
  rangeLabel: string;
  shortLabelEn: string;
  shortLabelFr: string;
  color: string;
  textColor: string;
  groupCount: number; // exact integer out of 100
  fairCount: number; // exact integer out of 100 (All CPA)
  diffPeople: number; // groupCount - fairCount
  groupPct: number;
  fairPct: number;
  di: number;
  multiplierEn: string;
  multiplierFr: string;
}

export interface HundredPersonRoomModel {
  year: number;
  groupKey: DiGroupKey;
  groupLabelEn: string;
  groupLabelFr: string;
  tiers: WaffleTier[];
  groupTiles: number[]; // length 100, values 0..4
  fairTiles: number[]; // length 100, values 0..4
  lowestBand: WaffleTier;
  highestBand: WaffleTier;
  groupMedian: number | null;
  allMedian: number | null;
  medianDiff: number | null;
  headlineEn: string;
  headlineFr: string;
  subBlurbEn: string;
  subBlurbFr: string;
}

const TIER_PALETTE = [
  { color: '#B23844', textColor: '#ffffff', shortEn: 'Lowest pay', shortFr: 'Salaire le plus bas' },
  { color: '#d47858', textColor: '#ffffff', shortEn: 'Lower-middle', shortFr: 'Moyen inférieur' },
  { color: '#9eb3c4', textColor: '#173044', shortEn: 'Middle pay', shortFr: 'Salaire moyen' },
  { color: '#3b73a8', textColor: '#ffffff', shortEn: 'Upper-middle', shortFr: 'Moyen supérieur' },
  { color: '#083c6b', textColor: '#ffffff', shortEn: 'Top pay', shortFr: 'Salaire le plus élevé' },
];

const GROUP_LABELS: Record<DiGroupKey, { en: string; fr: string }> = {
  all: { en: 'All Public Servants', fr: 'Ensemble des fonctionnaires' },
  black: { en: 'Black Employees', fr: 'Employés noirs' },
  vm: { en: 'Visible Minorities', fr: 'Minorités visibles' },
  indigenous: { en: 'Indigenous Peoples', fr: 'Autochtones' },
  pwd: { en: 'Persons with Disabilities', fr: 'Personnes en situation de handicap' },
  nonVm: { en: 'Non-Visible Minorities', fr: 'Non-minorités visibles' },
};

/**
 * Largest-remainder rounding so percentages sum to exactly 100 whole people.
 */
export function allocateToHundred(rawPcts: number[]): number[] {
  const safe = rawPcts.map((p) => (Number.isFinite(p) && p > 0 ? p : 0));
  const total = safe.reduce((a, b) => a + b, 0);
  if (total <= 0) {
    return safe.map((_, i) => (i === 0 ? 100 : 0));
  }
  const scaled = safe.map((p) => (p / total) * 100);
  const floors = scaled.map((v) => Math.floor(v));
  let remainder = 100 - floors.reduce((a, b) => a + b, 0);
  const order = scaled
    .map((v, idx) => ({ idx, frac: v - floors[idx] }))
    .sort((a, b) => b.frac - a.frac);
  for (let i = 0; i < remainder; i++) {
    floors[order[i % order.length].idx] += 1;
  }
  return floors;
}

export function formatPlainMultiplier(di: number, lang: 'en' | 'fr'): string {
  if (Math.abs(di - 1) <= 0.05) {
    return lang === 'fr' ? 'Dans la moyenne' : 'Right at fair share';
  }
  if (di > 1) {
    const mult = di.toFixed(1).replace(/\.0$/, '');
    const pctMore = Math.round((di - 1) * 100);
    if (di >= 1.25) {
      return lang === 'fr' ? `${mult.replace('.', ',')}× plus susceptibles` : `${mult}× as likely`;
    }
    return lang === 'fr' ? `+${pctMore} % de plus que prévu` : `${pctMore}% more than expected`;
  }
  const pctLess = Math.round((1 - di) * 100);
  return lang === 'fr' ? `${pctLess} % de moins que prévu` : `${pctLess}% fewer than expected`;
}

function expandCountsToTiles(counts: number[]): number[] {
  const tiles: number[] = [];
  counts.forEach((count, bandIdx) => {
    for (let i = 0; i < count; i++) tiles.push(bandIdx);
  });
  return tiles;
}

export function buildHundredPersonRoom(
  snapshot: GcEquitySnapshot,
  year: number,
  groupKey: DiGroupKey
): HundredPersonRoomModel {
  const dist = buildSalaryDistributionSeries(snapshot, year);
  const safeGroup: DiGroupKey = groupKey === 'all' ? 'black' : groupKey;

  const rawGroupPcts = dist.map((d) => d.values[safeGroup]?.pct ?? 20);
  const rawFairPcts = dist.map((d) => d.values.all?.pct ?? 20);

  const groupCounts = allocateToHundred(rawGroupPcts);
  const fairCounts = allocateToHundred(rawFairPcts);

  const tiers: WaffleTier[] = dist.map((row, idx) => {
    const palette = TIER_PALETTE[idx] ?? TIER_PALETTE[2];
    const di = row.values[safeGroup]?.di ?? 1.0;
    const gCount = groupCounts[idx] ?? 0;
    const fCount = fairCounts[idx] ?? 0;
    return {
      bandIndex: idx,
      quintile: row.quintile,
      rangeLabel: row.rangeLabel,
      shortLabelEn: palette.shortEn,
      shortLabelFr: palette.shortFr,
      color: palette.color,
      textColor: palette.textColor,
      groupCount: gCount,
      fairCount: fCount,
      diffPeople: gCount - fCount,
      groupPct: Number((row.values[safeGroup]?.pct ?? 0).toFixed(1)),
      fairPct: Number((row.values.all?.pct ?? 0).toFixed(1)),
      di: Number(di.toFixed(2)),
      multiplierEn: formatPlainMultiplier(di, 'en'),
      multiplierFr: formatPlainMultiplier(di, 'fr'),
    };
  });

  const lowestBand = tiers[0];
  const highestBand = tiers[tiers.length - 1];

  const medRow = snapshot.salaryMedians.find((m) => m.year === year) ?? snapshot.salaryMedians[snapshot.salaryMedians.length - 1];
  const allMedian = medRow?.all ?? null;
  const groupMedian = medRow
    ? safeGroup === 'black'
      ? medRow.black
      : safeGroup === 'vm'
      ? medRow.vm
      : safeGroup === 'indigenous'
      ? medRow.indigenous
      : safeGroup === 'pwd'
      ? medRow.pwd
      : medRow.nonVm
    : null;
  const medianDiff = allMedian != null && groupMedian != null ? groupMedian - allMedian : null;

  const label = GROUP_LABELS[safeGroup];
  const groupPhraseEn =
    safeGroup === 'black'
      ? 'Black employees'
      : safeGroup === 'indigenous'
      ? 'Indigenous employees'
      : label.en.toLowerCase();
  const headlineEn =
    lowestBand.diffPeople > 1
      ? `${lowestBand.groupCount} in 100 ${groupPhraseEn} are in the lowest pay tier, vs. ${lowestBand.fairCount} in 100 expected.`
      : highestBand.diffPeople < -1
      ? `Only ${highestBand.groupCount} in 100 ${groupPhraseEn} reach top pay, vs. ${highestBand.fairCount} in 100 expected.`
      : `${label.en} sit close to the public service average across pay tiers (${lowestBand.groupCount} in lowest, ${highestBand.groupCount} in top).`;

  const headlineFr =
    lowestBand.diffPeople > 1
      ? `${lowestBand.groupCount} sur 100 (${label.fr.toLowerCase()}) sont dans la tranche salariale la plus basse, contre ${lowestBand.fairCount} sur 100 attendus.`
      : highestBand.diffPeople < -1
      ? `Seulement ${highestBand.groupCount} sur 100 (${label.fr.toLowerCase()}) atteignent le haut de l’échelle, contre ${highestBand.fairCount} sur 100 attendus.`
      : `${label.fr} se situent près de la moyenne de la fonction publique (${lowestBand.groupCount} au bas, ${highestBand.groupCount} au sommet).`;

  const subBlurbEn =
    `Imagine 100 random employees from this group standing beside 100 employees from the whole public service. Each square is 1 person—colored from lowest pay (${lowestBand.rangeLabel}) to top pay (${highestBand.rangeLabel}).`;
  const subBlurbFr =
    `Imaginez 100 employés choisis au hasard dans ce groupe à côté de 100 employés de toute la fonction publique. Chaque carré représente 1 personne, du salaire le plus bas (${lowestBand.rangeLabel}) au plus élevé (${highestBand.rangeLabel}).`;

  return {
    year,
    groupKey: safeGroup,
    groupLabelEn: label.en,
    groupLabelFr: label.fr,
    tiers,
    groupTiles: expandCountsToTiles(groupCounts),
    fairTiles: expandCountsToTiles(fairCounts),
    lowestBand,
    highestBand,
    groupMedian,
    allMedian,
    medianDiff,
    headlineEn,
    headlineFr,
    subBlurbEn,
    subBlurbFr,
  };
}

// ---------------------------------------------------------------------------
// 2. 8-Dataset CPA Parallel Coordinates Ribbon Model
// ---------------------------------------------------------------------------

export interface ParallelAxisDef {
  id: string;
  shortEn: string;
  shortFr: string;
  fullEn: string;
  fullFr: string;
  sourceEn: string;
  sourceFr: string;
  blurbEn: string;
  blurbFr: string;
  domainMin: number;
  domainMax: number;
  unit: string;
  benchmarkRaw: number;
  benchmarkFormattedEn: string;
  benchmarkFormattedFr: string;
}

export interface ParallelGroupProfile {
  key: DiGroupKey;
  labelEn: string;
  labelFr: string;
  color: string;
  values: Record<
    string,
    {
      raw: number | null;
      score: number; // 0..100 where higher = stronger barrier
      formattedEn: string;
      formattedFr: string;
      vsBenchmarkEn: string;
      vsBenchmarkFr: string;
    }
  >;
  averageBarrierScore: number;
  summaryEn: string;
  summaryFr: string;
}

export interface EightDatasetRibbonModel {
  axes: ParallelAxisDef[];
  profiles: ParallelGroupProfile[];
  supportingContextCards: Array<{
    id: string;
    titleEn: string;
    titleFr: string;
    metricEn: string;
    metricFr: string;
    detailEn: string;
    detailFr: string;
    sourceEn: string;
    sourceFr: string;
  }>;
}

function clampScore(value: number, min: number, max: number): number {
  if (max === min) return 50;
  const pct = ((value - min) / (max - min)) * 100;
  return Math.max(4, Math.min(96, Math.round(pct)));
}

export function buildCpaEightDatasetProfiles(snapshot: GcEquitySnapshot): EightDatasetRibbonModel {
  const dist2025 = buildSalaryDistributionSeries(snapshot, 2025);
  const lowBand = dist2025[0];
  const topBand = dist2025[dist2025.length - 1];
  const bench = snapshot.publicServiceBenchmark;
  const psesAll = bench.psesAll;
  const psesGroups = bench.psesGroups;

  const allLowPct = Number((lowBand?.values.all?.pct ?? 20.0).toFixed(1));
  const allTopPct = Number((topBand?.values.all?.pct ?? 23.8).toFixed(1));
  const allDisc = psesAll?.Q65 ?? 9;
  const allHarass = psesAll?.Q58 ?? 12;
  const allRacismUnsafe = 100 - (psesAll?.Q24 ?? 72);
  const allPromoDoubt = 100 - (psesAll?.Q45 ?? 51);
  const allSafeComplainGap = 100 - (psesAll?.Q42 ?? 51);

  const axes: ParallelAxisDef[] = [
    {
      id: 'low_pay',
      shortEn: 'Lowest Pay',
      shortFr: 'Bas salaire',
      fullEn: 'Share in Lowest Pay Tier (<$70K)',
      fullFr: 'Part dans la tranche la plus basse (<70 k$)',
      sourceEn: 'TBS Pay Distribution (2025)',
      sourceFr: 'Répartition salariale SCT (2025)',
      blurbEn: 'Percentage of employees in the bottom pay bracket.',
      blurbFr: 'Pourcentage d’employés dans la tranche salariale inférieure.',
      domainMin: 16,
      domainMax: 32,
      unit: '%',
      benchmarkRaw: allLowPct,
      benchmarkFormattedEn: `${allLowPct}%`,
      benchmarkFormattedFr: `${allLowPct} %`,
    },
    {
      id: 'top_pay_gap',
      shortEn: 'Top Pay Gap',
      shortFr: 'Écart haut sal.',
      fullEn: 'Shortfall Reaching Top Pay ($115K+)',
      fullFr: 'Déficit au sommet salarial (115 k$+)',
      sourceEn: 'TBS Pay Distribution (2025)',
      sourceFr: 'Répartition salariale SCT (2025)',
      blurbEn: 'How far below the public service average a group sits in the $115K+ tier.',
      blurbFr: 'Écart sous la moyenne de la fonction publique dans la tranche 115 k$+.',
      domainMin: -3,
      domainMax: 11,
      unit: 'pp',
      benchmarkRaw: 0,
      benchmarkFormattedEn: `${allTopPct}% reach top`,
      benchmarkFormattedFr: `${allTopPct} % au sommet`,
    },
    {
      id: 'exec_gap',
      shortEn: 'Executive Gap',
      shortFr: 'Écart cadres',
      fullEn: 'Executive Representation Shortfall',
      fullFr: 'Déficit chez les cadres (EX)',
      sourceEn: 'TBS Executive Workforce (2025)',
      sourceFr: 'Effectif cadre SCT (2025)',
      blurbEn: 'Difference between a group’s share of all staff and its share of executives.',
      blurbFr: 'Différence entre la part de l’effectif total et celle des cadres.',
      domainMin: -25,
      domainMax: 45,
      unit: '% gap',
      benchmarkRaw: 0,
      benchmarkFormattedEn: '1.0× fair share',
      benchmarkFormattedFr: '1,0× part équitable',
    },
    {
      id: 'hire_to_exec',
      shortEn: 'Hiring Drop-off',
      shortFr: 'Chute embauche→EX',
      fullEn: 'Entry Hiring vs. Executive Drop-off',
      fullFr: 'Écart entre embauches et postes EX',
      sourceEn: 'TBS Staffing Flows & EX (2024–25)',
      sourceFr: 'Flux de dotation et EX SCT (2024–2025)',
      blurbEn: 'Shows when a group is hired at strong rates but stalls before executive levels.',
      blurbFr: 'Montre lorsqu’un groupe est bien embauché mais plafonne avant les postes EX.',
      domainMin: -35,
      domainMax: 55,
      unit: '% drop',
      benchmarkRaw: 0,
      benchmarkFormattedEn: 'No drop-off',
      benchmarkFormattedFr: 'Aucune chute',
    },
    {
      id: 'discrimination',
      shortEn: 'Discrimination',
      shortFr: 'Discrimination',
      fullEn: 'Experienced Discrimination at Work',
      fullFr: 'Discrimination vécue au travail',
      sourceEn: 'PSES 2024 (Q65)',
      sourceFr: 'SAFF 2024 (Q65)',
      blurbEn: 'Employees reporting workplace discrimination in the past 12 months.',
      blurbFr: 'Employés ayant vécu de la discrimination au cours des 12 derniers mois.',
      domainMin: 6,
      domainMax: 24,
      unit: '%',
      benchmarkRaw: allDisc,
      benchmarkFormattedEn: `${allDisc}%`,
      benchmarkFormattedFr: `${allDisc} %`,
    },
    {
      id: 'harassment',
      shortEn: 'Harassment',
      shortFr: 'Harcèlement',
      fullEn: 'Experienced Harassment at Work',
      fullFr: 'Harcèlement vécu au travail',
      sourceEn: 'PSES 2024 (Q58)',
      sourceFr: 'SAFF 2024 (Q58)',
      blurbEn: 'Employees reporting workplace harassment in the past 12 months.',
      blurbFr: 'Employés ayant vécu du harcèlement au cours des 12 derniers mois.',
      domainMin: 8,
      domainMax: 24,
      unit: '%',
      benchmarkRaw: allHarass,
      benchmarkFormattedEn: `${allHarass}%`,
      benchmarkFormattedFr: `${allHarass} %`,
    },
    {
      id: 'racism_unsafe',
      shortEn: 'Racism Safety',
      shortFr: 'Sécurité racisme',
      fullEn: 'Not Comfortable Discussing Racism',
      fullFr: 'Inconfort à discuter de racisme',
      sourceEn: 'PSES 2024 (100% − Q24)',
      sourceFr: 'SAFF 2024 (100 % − Q24)',
      blurbEn: 'Share who do not feel safe speaking openly about racism at work.',
      blurbFr: 'Part ne se sentant pas en sécurité pour parler de racisme au travail.',
      domainMin: 18,
      domainMax: 54,
      unit: '%',
      benchmarkRaw: allRacismUnsafe,
      benchmarkFormattedEn: `${allRacismUnsafe}%`,
      benchmarkFormattedFr: `${allRacismUnsafe} %`,
    },
    {
      id: 'complain_barrier',
      shortEn: 'Complaint Trust',
      shortFr: 'Confiance plaintes',
      fullEn: 'Do Not Feel Safe Filing a Complaint',
      fullFr: 'Ne se sentent pas en sécurité de porter plainte',
      sourceEn: 'PSES 2024 (100% − Q42)',
      sourceFr: 'SAFF 2024 (100 % − Q42)',
      blurbEn: 'Share lacking confidence they can raise an issue without fear of reprisal.',
      blurbFr: 'Part ne pouvant pas déposer une plainte sans crainte de représailles.',
      domainMin: 42,
      domainMax: 62,
      unit: '%',
      benchmarkRaw: allSafeComplainGap,
      benchmarkFormattedEn: `${allSafeComplainGap}%`,
      benchmarkFormattedFr: `${allSafeComplainGap} %`,
    },
  ];

  const numOr = (val: unknown, fallback = 0): number =>
    typeof val === 'number' && Number.isFinite(val) ? val : fallback;

  const targetGroups: Array<{
    key: DiGroupKey;
    color: string;
    psesKey: string;
    cpaShare: number;
    exShare: number;
    hireShare: number;
  }> = [
    {
      key: 'black',
      color: '#B23844',
      psesKey: 'black',
      cpaShare: numOr(bench.cpa.black),
      exShare: numOr(bench.ex.black),
      hireShare: numOr(bench.flow25.black.h),
    },
    {
      key: 'vm',
      color: '#2D6099',
      psesKey: 'rac',
      cpaShare: numOr(bench.cpa.v),
      exShare: numOr(bench.ex.v),
      hireShare: numOr(bench.flow25.v.h),
    },
    {
      key: 'indigenous',
      color: '#1f6b58',
      psesKey: 'ind',
      cpaShare: numOr(bench.cpa.i),
      exShare: numOr(bench.ex.i),
      hireShare: numOr(bench.flow25.i.h),
    },
    {
      key: 'pwd',
      color: '#9a6208',
      psesKey: 'pwd',
      cpaShare: numOr(bench.cpa.d),
      exShare: numOr(bench.ex.d),
      hireShare: numOr(bench.flow25.d.h),
    },
    {
      key: 'nonVm',
      color: '#62788a',
      psesKey: 'nonrac',
      cpaShare: Number((100 - numOr(bench.cpa.v)).toFixed(1)),
      exShare: Number((100 - numOr(bench.ex.v)).toFixed(1)),
      hireShare: Number((100 - numOr(bench.flow25.v.h)).toFixed(1)),
    },
  ];

  const profiles: ParallelGroupProfile[] = targetGroups.map((g) => {
    const lowPct = Number((lowBand?.values[g.key]?.pct ?? 0).toFixed(1));
    const topPct = Number((topBand?.values[g.key]?.pct ?? 0).toFixed(1));
    const topShortfall = Number((allTopPct - topPct).toFixed(1));

    const exRatio = g.cpaShare > 0 ? g.exShare / g.cpaShare : 1;
    const execShortfallPct = Math.round((1 - exRatio) * 100); // e.g., Black: +37% shortfall

    const hireDropPct = g.hireShare > 0 ? Math.round(((g.hireShare - g.exShare) / g.hireShare) * 100) : 0; // e.g. Black: (6.4-3.2)/6.4 = +50% drop

    const pses = psesGroups?.[g.psesKey];
    const disc = pses?.Q65 ?? allDisc;
    const harass = pses?.Q58 ?? allHarass;
    const racismUnsafe = 100 - (pses?.Q24 ?? 72);
    const complainGap = 100 - (pses?.Q42 ?? 51);

    const values: ParallelGroupProfile['values'] = {
      low_pay: {
        raw: lowPct,
        score: clampScore(lowPct, axes[0].domainMin, axes[0].domainMax),
        formattedEn: `${lowPct}%`,
        formattedFr: `${lowPct} %`,
        vsBenchmarkEn:
          lowPct > allLowPct + 0.5
            ? `+${(lowPct - allLowPct).toFixed(1)} pts above avg`
            : `${(lowPct - allLowPct).toFixed(1)} pts vs. avg`,
        vsBenchmarkFr:
          lowPct > allLowPct + 0.5
            ? `+${(lowPct - allLowPct).toFixed(1)} pts au-dessus`
            : `${(lowPct - allLowPct).toFixed(1)} pts c. moy.`,
      },
      top_pay_gap: {
        raw: topShortfall,
        score: clampScore(topShortfall, axes[1].domainMin, axes[1].domainMax),
        formattedEn: `${topPct}% in $115K+`,
        formattedFr: `${topPct} % à 115 k$+`,
        vsBenchmarkEn:
          topShortfall > 0.4
            ? `${topShortfall.toFixed(1)} pts below avg`
            : topShortfall < -0.4
            ? `+${Math.abs(topShortfall).toFixed(1)} pts above avg`
            : 'Near average',
        vsBenchmarkFr:
          topShortfall > 0.4
            ? `${topShortfall.toFixed(1)} pts sous la moy.`
            : topShortfall < -0.4
            ? `+${Math.abs(topShortfall).toFixed(1)} pts au-dessus`
            : 'Près de la moyenne',
      },
      exec_gap: {
        raw: execShortfallPct,
        score: clampScore(execShortfallPct, axes[2].domainMin, axes[2].domainMax),
        formattedEn: `${g.exShare}% EX (${exRatio.toFixed(2)}×)`,
        formattedFr: `${g.exShare} % EX (${exRatio.toFixed(2).replace('.', ',')}×)`,
        vsBenchmarkEn:
          execShortfallPct > 3
            ? `${execShortfallPct}% fewer EX than staff share`
            : execShortfallPct < -3
            ? `${Math.abs(execShortfallPct)}% above staff share`
            : 'Matches staff share',
        vsBenchmarkFr:
          execShortfallPct > 3
            ? `${execShortfallPct} % moins d’EX que l’effectif`
            : execShortfallPct < -3
            ? `${Math.abs(execShortfallPct)} % au-dessus de l’effectif`
            : 'Conforme à l’effectif',
      },
      hire_to_exec: {
        raw: hireDropPct,
        score: clampScore(hireDropPct, axes[3].domainMin, axes[3].domainMax),
        formattedEn: `${g.hireShare}% hired → ${g.exShare}% EX`,
        formattedFr: `${g.hireShare} % emb. → ${g.exShare} % EX`,
        vsBenchmarkEn:
          hireDropPct > 10
            ? `${hireDropPct}% narrower at executive level`
            : hireDropPct < -5
            ? 'Higher EX share than new hires'
            : 'Balanced funnel',
        vsBenchmarkFr:
          hireDropPct > 10
            ? `Réduction de ${hireDropPct} % au niveau EX`
            : hireDropPct < -5
            ? 'Part EX supérieure aux embauches'
            : 'Parcours équilibré',
      },
      discrimination: {
        raw: disc,
        score: clampScore(disc, axes[4].domainMin, axes[4].domainMax),
        formattedEn: `${disc}%`,
        formattedFr: `${disc} %`,
        vsBenchmarkEn:
          disc > allDisc
            ? `+${disc - allDisc} pts above public service`
            : `${disc - allDisc} pts vs. public service`,
        vsBenchmarkFr:
          disc > allDisc
            ? `+${disc - allDisc} pts au-dessus de la moy.`
            : `${disc - allDisc} pts c. moyenne`,
      },
      harassment: {
        raw: harass,
        score: clampScore(harass, axes[5].domainMin, axes[5].domainMax),
        formattedEn: `${harass}%`,
        formattedFr: `${harass} %`,
        vsBenchmarkEn:
          harass > allHarass
            ? `+${harass - allHarass} pts above public service`
            : harass === allHarass
            ? 'Matches public service avg'
            : `${harass - allHarass} pts vs. public service`,
        vsBenchmarkFr:
          harass > allHarass
            ? `+${harass - allHarass} pts au-dessus de la moy.`
            : harass === allHarass
            ? 'Dans la moyenne'
            : `${harass - allHarass} pts c. moyenne`,
      },
      racism_unsafe: {
        raw: racismUnsafe,
        score: clampScore(racismUnsafe, axes[6].domainMin, axes[6].domainMax),
        formattedEn: `${racismUnsafe}%`,
        formattedFr: `${racismUnsafe} %`,
        vsBenchmarkEn:
          racismUnsafe > allRacismUnsafe
            ? `+${racismUnsafe - allRacismUnsafe} pts more hesitant`
            : `${racismUnsafe - allRacismUnsafe} pts vs. avg`,
        vsBenchmarkFr:
          racismUnsafe > allRacismUnsafe
            ? `+${racismUnsafe - allRacismUnsafe} pts plus hésitants`
            : `${racismUnsafe - allRacismUnsafe} pts c. moy.`,
      },
      complain_barrier: {
        raw: complainGap,
        score: clampScore(complainGap, axes[7].domainMin, axes[7].domainMax),
        formattedEn: `${complainGap}%`,
        formattedFr: `${complainGap} %`,
        vsBenchmarkEn:
          complainGap > allSafeComplainGap
            ? `+${complainGap - allSafeComplainGap} pts lower trust`
            : `${complainGap - allSafeComplainGap} pts vs. avg`,
        vsBenchmarkFr:
          complainGap > allSafeComplainGap
            ? `+${complainGap - allSafeComplainGap} pts moins confiants`
            : `${complainGap - allSafeComplainGap} pts c. moy.`,
      },
    };

    const scoreList = Object.values(values).map((v) => v.score);
    const avgScore = Math.round(scoreList.reduce((a, b) => a + b, 0) / scoreList.length);

    let summaryEn = '';
    let summaryFr = '';
    if (g.key === 'black') {
      summaryEn =
        'Barriers stack across almost every dataset: highest share in lowest pay (29.3%), sharp drop from hiring (6.4%) to executives (3.2%), elevated discrimination (15%), and nearly half (49%) uneasy discussing racism.';
      summaryFr =
        'Les obstacles s’additionnent dans presque tous les jeux de données : plus forte part au bas de l’échelle (29,3 %), chute de l’embauche (6,4 %) aux cadres (3,2 %), discrimination élevée (15 %) et 49 % mal à l’aise de parler de racisme.';
    } else if (g.key === 'vm') {
      summaryEn =
        'Strong external hiring (27.2%) has not closed the executive gap (17.3%) or top-pay shortfall (21.0%), alongside higher discomfort discussing racism (38%) and lower accommodation satisfaction (51%).';
      summaryFr =
        'Le recrutement élevé (27,2 %) n’a pas comblé l’écart chez les cadres (17,3 %) ni au sommet salarial (21,0 %), en plus d’un malaise accru à parler de racisme (38 %) et d’une satisfaction moindre envers les mesures d’adaptation (51 %).';
    } else if (g.key === 'indigenous') {
      summaryEn =
        'Executive share matches workforce share (5.6% vs. 5.5%), yet top-pay access trails (18.9% vs. 23.8%) and workplace barriers are severe: 16% report discrimination and 20% report harassment.';
      summaryFr =
        'La part des cadres égale celle de l’effectif (5,6 % c. 5,5 %), mais l’accès au haut de l’échelle tarde (18,9 % c. 23,8 %) et les obstacles quotidiens sont marqués : 16 % de discrimination et 20 % de harcèlement.';
    } else if (g.key === 'pwd') {
      summaryEn =
        'Pay tiers look near average overall, hiding the steepest day-to-day workplace barriers across the entire public service: 21% discrimination, 22% harassment, and 59% unable to trust the complaint process.';
      summaryFr =
        'Les tranches salariales semblent près de la moyenne, ce qui masque les obstacles quotidiens les plus aigus : 21 % de discrimination, 22 % de harcèlement et 59 % sans confiance dans le processus de plainte.';
    } else {
      summaryEn =
        'Non-visible minorities hold the largest share of top-tier pay (24.8%) and executive roles (82.7% vs. 76.1% workforce), paired with the lowest reported discrimination (8%) and highest comfort discussing racism.';
      summaryFr =
        'Les non-minorités visibles détiennent la plus grande part des hauts salaires (24,8 %) et des postes EX (82,7 % c. 76,1 % de l’effectif), avec le plus faible taux de discrimination (8 %).';
    }

    return {
      key: g.key,
      labelEn: GROUP_LABELS[g.key].en,
      labelFr: GROUP_LABELS[g.key].fr,
      color: g.color,
      values,
      averageBarrierScore: avgScore,
      summaryEn,
      summaryFr,
    };
  });

  // Additional aligned CPA datasets (Accommodations, SNPS Staffing Bias, Reasons Not Filing, FSWEP)
  const dtaList = snapshot.dtaGroupSummary || [];
  const dtaBlack = dtaList.find((d) => d.groupEn.toLowerCase().includes('black'));
  const dtaRac = dtaList.find((d) => d.groupEn.toLowerCase().startsWith('racialized employees'));
  const dtaNonRac = dtaList.find((d) => d.groupEn.toLowerCase().startsWith('non-racialized employees'));

  const snpsList = snapshot.staffingBiasStages || [];
  const snpsVm = snpsList.find((s) => s.groupEn.toLowerCase().includes('members of visible'));
  const snpsNonVm = snpsList.find((s) => s.groupEn.toLowerCase().includes('not members of visible'));
  const snpsPwd = snpsList.find((s) => s.groupEn.toLowerCase() === 'persons with disabilities');

  const reasonsList = snapshot.reasonsNotFiling || [];
  const q69Fear = reasonsList.find((r) => r.code === 'Q69l');
  const q69NoDiff = reasonsList.find((r) => r.code === 'Q69n');

  const fswepLatest = (snapshot.fswep || []).filter((f) => f.fiscalYear === '2025-2026');
  const fswepVm = fswepLatest.find((f) => f.groupEn.toLowerCase().includes('visible'));

  const supportingContextCards = [
    {
      id: 'dta',
      titleEn: 'Duty to Accommodate Satisfaction',
      titleFr: 'Satisfaction — Obligation d’adaptation',
      metricEn: `${dtaBlack?.satisfiedQ85 ?? 46}% Black · ${dtaRac?.satisfiedQ85 ?? 51}% Racialized vs. ${dtaNonRac?.satisfiedQ85 ?? 65}% Non-racialized`,
      metricFr: `${dtaBlack?.satisfiedQ85 ?? 46} % Noirs · ${dtaRac?.satisfiedQ85 ?? 51} % Racisés c. ${dtaNonRac?.satisfiedQ85 ?? 65} % Non racisés`,
      detailEn: 'Nearly 20 points fewer Black employees are satisfied with how their accommodation request was handled.',
      detailFr: 'Près de 20 points de moins d’employés noirs sont satisfaits du traitement de leur demande d’adaptation.',
      sourceEn: 'PSES 2024 (Q85)',
      sourceFr: 'SAFF 2024 (Q85)',
    },
    {
      id: 'snps_bias',
      titleEn: 'Hiring Interview Bias (SNPS 2025)',
      titleFr: 'Biais aux entrevues d’embauche (SDNP 2025)',
      metricEn: `${snpsVm?.interviews ?? 41}% Racialized · ${snpsPwd?.interviews ?? 37}% Disabilities vs. ${snpsNonVm?.interviews ?? 31}% Non-racialized`,
      metricFr: `${snpsVm?.interviews ?? 41} % Racisés · ${snpsPwd?.interviews ?? 37} % Handicap c. ${snpsNonVm?.interviews ?? 31} % Non racisés`,
      detailEn: 'Employees report interviews and screening as the top points where bias blocks promotions into higher pay.',
      detailFr: 'Les entrevues et la présélection sont les principaux points où les biais freinent l’accès aux hauts salaires.',
      sourceEn: 'PSC Staffing & Non-Partisanship Survey (2025)',
      sourceFr: 'Sondage sur la dotation et l’impartialité (2025)',
    },
    {
      id: 'complaint_silence',
      titleEn: 'Why Employees Stay Silent',
      titleFr: 'Pourquoi les employés ne portent pas plainte',
      metricEn: `${q69NoDiff?.racializedPct ?? 62}% doubt action · ${q69Fear?.racializedPct ?? 45}% fear career reprisal`,
      metricFr: `${q69NoDiff?.racializedPct ?? 62} % doutent d’un résultat · ${q69Fear?.racializedPct ?? 45} % craignent des représailles`,
      detailEn: 'Most employees who face discrimination never file a formal complaint—making official grievance counts understate real barriers.',
      detailFr: 'La majorité des personnes victimes de discrimination ne portent pas plainte, ce qui sous-estime les obstacles réels.',
      sourceEn: 'PSES 2024 (Q69)',
      sourceFr: 'SAFF 2024 (Q69)',
    },
    {
      id: 'student_pipeline',
      titleEn: 'Student Entry Pipeline vs. Top Pay',
      titleFr: 'Recrutement étudiant c. hauts salaires',
      metricEn: `${fswepVm?.sharePct ?? 32.1}% of student hires are racialized vs. 17.3% of executives`,
      metricFr: `${fswepVm?.sharePct ?? 32,1} % des recrues étudiantes sont racisées c. 17,3 % des cadres`,
      detailEn: 'Strong entry-level student hiring shows the bottleneck is advancement inside the public service, not a lack of talent applying.',
      detailFr: 'Le fort recrutement étudiant montre que le goulot est l’avancement interne, et non un manque de candidats qualifiés.',
      sourceEn: 'PSC FSWEP (2025–26) & TBS EX (2025)',
      sourceFr: 'PFETE de la CFP (2025–2026) et EX du SCT (2025)',
    },
  ];

  void allPromoDoubt;
  return { axes, profiles, supportingContextCards };
}

// ---------------------------------------------------------------------------
// 3. 11-Community Multi-Dataset Linkage Studio (Pay × EX × PSC Promotions × PSES)
// ---------------------------------------------------------------------------

export type CommunityLensId = 'exec' | 'promotions' | 'discrimination' | 'racism_safe';

export interface CommunityLinkedRecord {
  id: string;
  labelEn: string;
  labelFr: string;
  workforceCount: number;
  workforceShare: number;
  over100kPct: number | null;
  diOver100k: number | null;
  under75kPct: number | null;
  execRatio: number; // TBS 2025 EX share / workforce share
  execCount: number;
  promoGapEarly: number | null; // PSC 2005–2018 15-yr promotion gap (pp)
  promoGapRecent: number | null; // PSC 2010–2023 promotion gap (pp)
  psesDiscrimination: number | null; // PSES 2024 Q65 (%)
  psesRacismSafe: number | null; // PSES 2024 Q24 (%)
  psesMatchNoteEn?: string;
  psesMatchNoteFr?: string;
}

export interface PlainLinkageSummary {
  lensId: CommunityLensId;
  titleEn: string;
  titleFr: string;
  yLabelEn: string;
  yLabelFr: string;
  yUnit: string;
  sourceEn: string;
  sourceFr: string;
  strengthTagEn: string;
  strengthTagFr: string;
  directionTone: 'strong_positive' | 'strong_negative' | 'moderate' | 'mixed';
  plainBlurbEn: string;
  plainBlurbFr: string;
  matchedCount: number;
  researcherR: number | null; // tucked away for researcher details only
  points: Array<{
    record: CommunityLinkedRecord;
    x: number; // % earning $100K+
    y: number; // lens metric
    size: number; // workforceCount
  }>;
}

function normCommunity(name: string): string {
  return name
    .toLowerCase()
    .replace(/non-white\s+/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function simpleLinearCorr(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 4) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dx2 = 0;
  let dy2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    num += dx * dy;
    dx2 += dx * dx;
    dy2 += dy * dy;
  }
  const denom = Math.sqrt(dx2 * dy2);
  if (denom === 0) return null;
  return Number((num / denom).toFixed(2));
}

export function buildCommunityMultiDatasetLinks(snapshot: GcEquitySnapshot): {
  communities: CommunityLinkedRecord[];
  lenses: Record<CommunityLensId, PlainLinkageSummary>;
  allCpaOver100kPct: number;
} {
  const bands = buildSubgroupSalaryBands(snapshot);
  const allBand = bands.find((b) => b.group.toLowerCase() === 'all employees');
  const allCpaOver100kPct = allBand?.over100k ?? 41.5;

  const bandMap = new Map(bands.map((b) => [normCommunity(b.group), b]));
  const promoMap = new Map((snapshot.pscPromotionRates || []).map((p) => [normCommunity(p.groupEn), p]));
  const psesList = snapshot.racializedSubgroupPses || [];

  const lookupPses = (groupEn: string): {
    disc: number | null;
    racismSafe: number | null;
    noteEn?: string;
    noteFr?: string;
  } => {
    const n = normCommunity(groupEn);
    if (n === 'black') {
      const m = psesList.find((p) => p.groupEn === 'Black');
      return { disc: m?.q65Discrimination ?? null, racismSafe: m?.q24RacismSafe ?? null };
    }
    if (n.includes('south asian')) {
      const m = psesList.find((p) => p.groupEn === 'South Asian');
      return { disc: m?.q65Discrimination ?? null, racismSafe: m?.q24RacismSafe ?? null };
    }
    if (n.includes('southeast asian') || n === 'filipino') {
      const m = psesList.find((p) => p.groupEn === 'Southeast Asian');
      return {
        disc: m?.q65Discrimination ?? null,
        racismSafe: m?.q24RacismSafe ?? null,
        noteEn: n === 'filipino' ? 'PSES groups Filipino within Southeast Asian' : undefined,
        noteFr: n === 'filipino' ? 'Le SAFF regroupe les Philippins dans Asiatiques du Sud-Est' : undefined,
      };
    }
    if (n === 'chinese' || n === 'korean' || n === 'japanese') {
      const m = psesList.find((p) => p.groupEn === 'East Asian');
      return {
        disc: m?.q65Discrimination ?? null,
        racismSafe: m?.q24RacismSafe ?? null,
        noteEn: 'PSES reports Chinese, Korean & Japanese together as East Asian',
        noteFr: 'Le SAFF regroupe Chinois, Coréens et Japonais sous Asiatiques de l’Est',
      };
    }
    if (n.includes('latin american')) {
      const m = psesList.find((p) => p.groupEn === 'Latin American');
      return { disc: m?.q65Discrimination ?? null, racismSafe: m?.q24RacismSafe ?? null };
    }
    if (n.includes('west asian') || n.includes('arab')) {
      const wa = psesList.find((p) => p.groupEn === 'West Asian');
      const ar = psesList.find((p) => p.groupEn === 'Arab');
      if (
        wa &&
        ar &&
        wa.q65Discrimination != null &&
        ar.q65Discrimination != null &&
        wa.q24RacismSafe != null &&
        ar.q24RacismSafe != null
      ) {
        return {
          disc: Number(((wa.q65Discrimination + ar.q65Discrimination) / 2).toFixed(1)),
          racismSafe: Number(((wa.q24RacismSafe + ar.q24RacismSafe) / 2).toFixed(1)),
          noteEn: 'Average of PSES Arab (12%) & West Asian (14%) categories',
          noteFr: 'Moyenne des catégories SAFF Arabe (12 %) et Asiatique de l’Ouest (14 %)',
        };
      }
    }
    if (n.includes('other visible')) {
      const m = psesList.find((p) => p.groupEn === 'Another racial group');
      return { disc: m?.q65Discrimination ?? null, racismSafe: m?.q24RacismSafe ?? null };
    }
    return { disc: null, racismSafe: null };
  };

  const execRows = (snapshot.racializedExecSubgroups || []).filter(
    (r) => r.groupEn.toLowerCase() !== 'total'
  );

  const SHORT_LABELS: Record<string, { en: string; fr: string }> = {
    black: { en: 'Black', fr: 'Noirs' },
    'latin american': { en: 'Latin American', fr: 'Latino-Américains' },
    'person of mixed origin': { en: 'Mixed Origin', fr: 'Origine mixte' },
    chinese: { en: 'Chinese', fr: 'Chinois' },
    japanese: { en: 'Japanese', fr: 'Japonais' },
    korean: { en: 'Korean', fr: 'Coréens' },
    filipino: { en: 'Filipino', fr: 'Philippins' },
    'south asian east indian': { en: 'South Asian', fr: 'Asiatiques du Sud' },
    'west asian north african or arab': { en: 'Arab / West Asian', fr: 'Arabes / Asie de l’Ouest' },
    'southeast asian': { en: 'Southeast Asian', fr: 'Asiatiques du Sud-Est' },
    'other visible minority groups': { en: 'Other Racialized', fr: 'Autres racisés' },
  };

  const communities: CommunityLinkedRecord[] = execRows.map((ex) => {
    const key = normCommunity(ex.groupEn);
    const band = bandMap.get(key);
    const promo =
      promoMap.get(key) ??
      (key.includes('other visible') ? promoMap.get('other visible minority') : undefined);
    const pses = lookupPses(ex.groupEn);
    const short = SHORT_LABELS[key] ?? { en: ex.groupEn, fr: ex.groupFr };
    const under75kPct =
      band && band.under50k !== null && band.b50to75k !== null
        ? Number((band.under50k + band.b50to75k).toFixed(1))
        : null;

    return {
      id: key.replace(/\s+/g, '_'),
      labelEn: short.en,
      labelFr: short.fr,
      workforceCount: ex.workforceCount ?? 0,
      workforceShare: ex.workforceShare ?? 0,
      over100kPct: band?.over100k ?? null,
      diOver100k: band?.diOver100k ?? null,
      under75kPct,
      execRatio: ex.ratio ?? 0,
      execCount: ex.execCount ?? 0,
      promoGapEarly: promo?.p2005_18 ?? null,
      promoGapRecent: promo?.p2010_23 ?? null,
      psesDiscrimination: pses.disc,
      psesRacismSafe: pses.racismSafe,
      psesMatchNoteEn: pses.noteEn,
      psesMatchNoteFr: pses.noteFr,
    };
  });

  const makeLens = (
    lensId: CommunityLensId,
    config: {
      titleEn: string;
      titleFr: string;
      yLabelEn: string;
      yLabelFr: string;
      yUnit: string;
      sourceEn: string;
      sourceFr: string;
      getY: (c: CommunityLinkedRecord) => number | null;
      blurbFactory: (r: number | null) => { en: string; fr: string };
    }
  ): PlainLinkageSummary => {
    const points = communities
      .map((c) => {
        const y = config.getY(c);
        if (c.over100kPct === null || y === null) return null;
        return { record: c, x: c.over100kPct, y, size: c.workforceCount };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null);

    const r = simpleLinearCorr(
      points.map((p) => p.x),
      points.map((p) => p.y)
    );
    const absR = r !== null ? Math.abs(r) : 0;
    let strengthTagEn = 'Mixed pattern across communities';
    let strengthTagFr = 'Tendance variable selon les communautés';
    let directionTone: PlainLinkageSummary['directionTone'] = 'mixed';

    if (r !== null && absR >= 0.65) {
      strengthTagEn = r > 0 ? 'Very strong match — move together' : 'Very strong inverse link';
      strengthTagFr = r > 0 ? 'Lien très fort — évoluent ensemble' : 'Lien inverse très fort';
      directionTone = r > 0 ? 'strong_positive' : 'strong_negative';
    } else if (r !== null && absR >= 0.4) {
      strengthTagEn = r > 0 ? 'Clear match — move together' : 'Clear inverse pattern';
      strengthTagFr = r > 0 ? 'Lien clair — évoluent ensemble' : 'Tendance inverse claire';
      directionTone = r > 0 ? 'strong_positive' : 'strong_negative';
    } else if (r !== null && absR >= 0.22) {
      strengthTagEn = 'Moderate pattern — varies by community';
      strengthTagFr = 'Lien modéré — varie selon la communauté';
      directionTone = 'moderate';
    }

    const blurb = config.blurbFactory(r);
    return {
      lensId,
      titleEn: config.titleEn,
      titleFr: config.titleFr,
      yLabelEn: config.yLabelEn,
      yLabelFr: config.yLabelFr,
      yUnit: config.yUnit,
      sourceEn: config.sourceEn,
      sourceFr: config.sourceFr,
      strengthTagEn,
      strengthTagFr,
      directionTone,
      plainBlurbEn: blurb.en,
      plainBlurbFr: blurb.fr,
      matchedCount: points.length,
      researcherR: r,
      points,
    };
  };

  const lenses: Record<CommunityLensId, PlainLinkageSummary> = {
    exec: makeLens('exec', {
      titleEn: 'Top Pay × Executive Access',
      titleFr: 'Hauts salaires × Accès aux postes EX',
      yLabelEn: 'Executive Access Ratio (1.0 = fair share)',
      yLabelFr: 'Ratio d’accès aux cadres (1,0 = part équitable)',
      yUnit: '×',
      sourceEn: 'TBS Pay Bands (2025) + TBS Executives (2025)',
      sourceFr: 'Tranches salariales SCT (2025) + Cadres SCT (2025)',
      getY: (c) => c.execRatio,
      blurbFactory: () => ({
        en: 'Communities with fewer employees earning $100K+—especially Filipino (21%), Black (29%), and Latin American (31%) staff—are almost always the same communities shut out of executive roles.',
        fr: 'Les communautés moins présentes au-dessus de 100 k$ — surtout les employés philippins (21 %), noirs (29 %) et latino-américains (31 %) — sont presque toujours celles qui ont le moins accès aux postes de cadres.',
      }),
    }),
    promotions: makeLens('promotions', {
      titleEn: 'Top Pay × 15-Year PSC Promotion Gap',
      titleFr: 'Hauts salaires × Écart de promotion CFP (15 ans)',
      yLabelEn: 'PSC Promotion Gap vs. Non-Racialized (pp, 2005–18 cohort)',
      yLabelFr: 'Écart de promotion CFP c. non-racisés (pts, cohorte 2005–18)',
      yUnit: ' pts',
      sourceEn: 'TBS Pay Bands (2025) + PSC Longitudinal Promotions',
      sourceFr: 'Tranches salariales SCT (2025) + Promotions longitudinales CFP',
      getY: (c) => c.promoGapEarly,
      blurbFactory: () => ({
        en: 'Communities that waited longest for promotions in the PSC 15-year cohort—like Filipino (-7.5 pts), Latin American (-6.4 pts), and Black (-4.8 pts) employees—still sit at the bottom of the $100K+ pay ladder today.',
        fr: 'Les communautés qui ont attendu le plus longtemps pour obtenir une promotion selon la CFP (Philippins -7,5 pts, Latino-Américains -6,4 pts, Noirs -4,8 pts) restent aujourd’hui au bas de l’échelle des 100 k$+.',
      }),
    }),
    discrimination: makeLens('discrimination', {
      titleEn: 'Top Pay × Workplace Discrimination',
      titleFr: 'Hauts salaires × Discrimination au travail',
      yLabelEn: 'Reported Workplace Discrimination (%, PSES 2024)',
      yLabelFr: 'Discrimination vécue au travail (%, SAFF 2024)',
      yUnit: '%',
      sourceEn: 'TBS Pay Bands (2025) + PSES 2024 (Q65)',
      sourceFr: 'Tranches salariales SCT (2025) + SAFF 2024 (Q65)',
      getY: (c) => c.psesDiscrimination,
      blurbFactory: () => ({
        en: 'Pay gaps and daily workplace bias reinforce each other—Black employees face both one of the lowest shares in $100K+ pay (28.5%) and among the highest discrimination rates (15%, nearly double the 8% White rate).',
        fr: 'Les écarts salariaux et les biais quotidiens se renforcent mutuellement : les employés noirs cumulent une faible part à 100 k$+ (28,5 %) et l’un des taux de discrimination les plus élevés (15 %, presque le double de 8 %).',
      }),
    }),
    racism_safe: makeLens('racism_safe', {
      titleEn: 'Top Pay × Feeling Safe Discussing Racism',
      titleFr: 'Hauts salaires × Sécurité pour parler de racisme',
      yLabelEn: 'Feel Safe Discussing Racism (%, PSES 2024 Q24)',
      yLabelFr: 'Se sentent en sécurité de parler de racisme (%, SAFF Q24)',
      yUnit: '%',
      sourceEn: 'TBS Pay Bands (2025) + PSES 2024 (Q24)',
      sourceFr: 'Tranches salariales SCT (2025) + SAFF 2024 (Q24)',
      getY: (c) => c.psesRacismSafe,
      blurbFactory: () => ({
        en: 'Higher-paid communities generally report greater psychological safety discussing racism (69% East Asian vs. 51% Black), showing how power and seniority shape who feels safe speaking up.',
        fr: 'Les communautés mieux rémunérées se sentent généralement plus en sécurité pour discuter de racisme (69 % Asiatiques de l’Est c. 51 % Noirs), illustrant comment le pouvoir et l’ancienneté influencent la liberté de parole.',
      }),
    }),
  };

  return { communities, lenses, allCpaOver100kPct };
}

// ---------------------------------------------------------------------------
// 4. Synchronized 2017–2025 Multi-Dataset Timeline (Hiring → Workforce → Top Pay → Median Gap)
// ---------------------------------------------------------------------------

export interface MultiYearLinkagePoint {
  year: number;
  workforceSharePct: number | null; // TBS CPA workforce share (2017–2025)
  pscHiringSharePct: number | null; // PSC external appointments % (2017–2023)
  topPayDi: number | null; // TBS top-20% DI (1.00 = fair share)
  topPayPct: number | null;
  bottomPayDi: number | null;
  medianDollarGap: number; // Group median - All CPA median
  groupMedian: number;
  allMedian: number;
}

export interface MultiYearHiringToPayModel {
  groupKey: DiGroupKey;
  groupLabelEn: string;
  groupLabelFr: string;
  color: string;
  points: MultiYearLinkagePoint[];
  headlineEn: string;
  headlineFr: string;
  blurbEn: string;
  blurbFr: string;
  hasPscSeries: boolean;
  hasWorkforceSeries: boolean;
}

export function buildMultiYearHiringToPaySeries(
  snapshot: GcEquitySnapshot,
  groupKey: DiGroupKey
): MultiYearHiringToPayModel {
  const safeGroup: DiGroupKey = groupKey === 'all' || groupKey === 'nonVm' ? 'vm' : groupKey;
  const trends = buildHistoricalSalaryTrends(snapshot, safeGroup, false);

  const austerityByYear = new Map((snapshot.equityUnderAusterity || []).map((r) => [r.year, r]));
  const pscByYear = new Map<number, number | null>();
  for (const row of snapshot.pscTimeline || []) {
    const endYr = Number(row.fiscalYear.split('-')[1]);
    if (!Number.isFinite(endYr)) continue;
    const val =
      safeGroup === 'vm'
        ? row.appointments?.v ?? null
        : safeGroup === 'indigenous'
        ? row.appointments?.i ?? null
        : safeGroup === 'pwd'
        ? row.appointments?.d ?? null
        : null;
    pscByYear.set(endYr, val !== null ? Number(val.toFixed(1)) : null);
  }

  const points: MultiYearLinkagePoint[] = trends.map((t) => {
    const aus = austerityByYear.get(t.year);
    const workforceSharePct =
      safeGroup === 'vm'
        ? aus?.vmPct ?? null
        : safeGroup === 'indigenous'
        ? aus?.indPct ?? null
        : safeGroup === 'pwd'
        ? aus?.pwdPct ?? null
        : t.year === 2025
        ? snapshot.publicServiceBenchmark.cpa.black
        : null;

    return {
      year: t.year,
      workforceSharePct,
      pscHiringSharePct: pscByYear.get(t.year) ?? null,
      topPayDi: t.top20Di,
      topPayPct: t.top20Pct,
      bottomPayDi: t.bottom20Di,
      medianDollarGap: t.dollarGap,
      groupMedian: t.groupMedian,
      allMedian: t.allMedian,
    };
  });

  const first = points[0];
  const last = points[points.length - 1];
  const hasPscSeries = points.some((p) => p.pscHiringSharePct !== null);
  const hasWorkforceSeries = points.filter((p) => p.workforceSharePct !== null).length >= 3;

  const colors: Record<string, string> = {
    black: '#B23844',
    vm: '#2D6099',
    indigenous: '#1f6b58',
    pwd: '#9a6208',
  };

  let headlineEn = '';
  let headlineFr = '';
  let blurbEn = '';
  let blurbFr = '';

  if (safeGroup === 'vm') {
    headlineEn = `Visible minority staff grew from ${first?.workforceSharePct ?? 15.1}% to ${last?.workforceSharePct ?? 23.9}%—yet top-pay fair share still lags (${last?.topPayDi?.toFixed(2)}×).`;
    headlineFr = `La part des minorités visibles est passée de ${first?.workforceSharePct ?? 15.1} % à ${last?.workforceSharePct ?? 23.9} % — pourtant l’accès aux hauts salaires tarde encore (${last?.topPayDi?.toFixed(2)}×).`;
    blurbEn =
      'Hiring rose sharply between 2017 and 2025, but new hires overwhelmingly entered junior and middle tiers. Growing the front door did not automatically open the top tier.';
    blurbFr =
      'L’embauche a fortement augmenté entre 2017 et 2025, mais surtout aux échelons inférieurs et intermédiaires. Ouvrir la porte d’entrée n’a pas automatiquement ouvert le sommet.';
  } else if (safeGroup === 'black') {
    headlineEn = `Over 9 straight years (2017–2025), Black employees remained ~37% below fair share in top pay while the median pay gap widened to -$${Math.abs(last?.medianDollarGap ?? 10450).toLocaleString('en-CA')}.`;
    headlineFr = `Pendant 9 années de suite (2017–2025), les employés noirs sont restés ~37 % sous leur part équitable au sommet salarial, et l’écart médian a atteint -${Math.abs(last?.medianDollarGap ?? 10450).toLocaleString('fr-CA')} $.`;
    blurbEn =
      'Even after years of equity commitments, Black public servants remain the most concentrated in lowest pay (1.46×) and the furthest from top pay (0.63×). Separate annual PSC hiring totals for Black applicants are not yet published.';
    blurbFr =
      'Malgré les engagements en matière d’équité, les fonctionnaires noirs restent les plus concentrés au bas de l’échelle (1,46×) et les plus éloignés du sommet (0,63×). Les totaux annuels CFP distincts pour les candidats noirs ne sont pas encore publiés.';
  } else if (safeGroup === 'indigenous') {
    headlineEn = `Indigenous workforce share barely budged (${first?.workforceSharePct ?? 5.2}% → ${last?.workforceSharePct ?? 5.5}%) while top-pay access stayed 21% below fair share.`;
    headlineFr = `La part autochtone de l’effectif a à peine bougé (${first?.workforceSharePct ?? 5.2} % → ${last?.workforceSharePct ?? 5.5} %), tandis que l’accès aux hauts salaires reste 21 % sous la part équitable.`;
    blurbEn =
      'PSC external appointments hovered around 4%–4.4% through 2023—below workforce share—making retention and progression into $115K+ tiers persistently slow.';
    blurbFr =
      'Les nominations externes CFP ont stagné autour de 4 % à 4,4 % jusqu’en 2023, freinant le renouvellement et la progression vers la tranche 115 k$+.';
  } else {
    headlineEn = `Self-identified employees with disabilities grew from ${first?.workforceSharePct ?? 5.5}% to ${last?.workforceSharePct ?? 9.0}%, reaching near-average pay while daily barriers stayed highest.`;
    headlineFr = `Les employés en situation de handicap sont passés de ${first?.workforceSharePct ?? 5.5} % à ${last?.workforceSharePct ?? 9.0} %, atteignant un salaire près de la moyenne malgré les plus forts obstacles quotidiens.`;
    blurbEn =
      'Rising representation reflects both increased hiring (6.9% by 2023) and more mid-career employees self-identifying, explaining why pay medians sit close to average even as harassment and discrimination remain the highest in government.';
    blurbFr =
      'Cette hausse reflète à la fois l’embauche (6,9 % en 2023) et une plus grande auto-identification en mi-carrière, expliquant un salaire médian près de la moyenne malgré les taux les plus élevés de harcèlement et de discrimination.';
  }

  return {
    groupKey: safeGroup,
    groupLabelEn: GROUP_LABELS[safeGroup].en,
    groupLabelFr: GROUP_LABELS[safeGroup].fr,
    color: colors[safeGroup] ?? '#2D6099',
    points,
    headlineEn,
    headlineFr,
    blurbEn,
    blurbFr,
    hasPscSeries,
    hasWorkforceSeries,
  };
}
