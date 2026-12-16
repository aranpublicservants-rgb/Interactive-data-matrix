import {
  DepartmentRecord,
  GcEquitySnapshot,
  IdentityGroupKey,
  Language,
  MetricDefinition,
} from '../types/equity';
import {
  AVAILABLE_YEARS,
  buildSectorRollups,
  computePearson,
  extractDepartmentMetric,
  mean,
} from './analytics';
import { getGroupLabel, getSectorLabel, IDENTITY_GROUPS } from './i18n';

export type CustomChartType =
  | 'bar'
  | 'dumbbell'
  | 'scatter'
  | 'sector'
  | 'timeline'
  | 'groups'
  | 'profile';
export type DeptSelectionMode = 'top_highest' | 'top_lowest' | 'largest' | 'custom';

export interface CustomChartConfig {
  chartType: CustomChartType;
  metricId: string;
  secondaryMetricId: string;
  identityGroup: IdentityGroupKey;
  year: number;
  selectionMode: DeptSelectionMode;
  topN: number;
  selectedDeptIds: string[];
  profileDeptId?: string;
  showAverageLine: boolean;
  showValueLabels: boolean;
  highlightStandouts: boolean;
  customTitle: string;
  customSubtitle: string;
}

export interface SavedCustomChart {
  id: string;
  savedAt: string;
  title: string;
  config: CustomChartConfig;
}

export interface StarterTemplate {
  id: string;
  questionEn: string;
  questionFr: string;
  hintEn: string;
  hintFr: string;
  patch: Partial<CustomChartConfig>;
}

export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: 'highest-disc',
    questionEn: 'Which departments have the highest discrimination?',
    questionFr: 'Quels ministères ont le plus haut taux de discrimination ?',
    hintEn: 'Ranked horizontal bars with federal average line',
    hintFr: 'Barres classées avec ligne de moyenne fédérale',
    patch: {
      chartType: 'bar',
      metricId: 'pses_q65',
      selectionMode: 'top_highest',
      topN: 12,
      showAverageLine: true,
      showValueLabels: true,
      highlightStandouts: true,
      customTitle: '',
      customSubtitle: '',
    },
  },
  {
    id: 'equity-gap-dumbbell',
    questionEn: 'How wide is the equity gap inside each department?',
    questionFr: 'Quelle est l’ampleur de l’écart d’équité par ministère ?',
    hintEn: 'Connects selected group vs. coworkers side by side',
    hintFr: 'Relie le groupe choisi à ses collègues côte à côte',
    patch: {
      chartType: 'dumbbell',
      metricId: 'pses_q65',
      identityGroup: 'pwd',
      selectionMode: 'top_highest',
      topN: 12,
      showAverageLine: true,
      showValueLabels: true,
      highlightStandouts: true,
      customTitle: '',
      customSubtitle: '',
    },
  },
  {
    id: 'hiring-vs-disc',
    questionEn: 'Does hiring bias rise with workplace discrimination?',
    questionFr: 'Les préjugés en dotation vont-ils avec la discrimination ?',
    hintEn: 'Two-measure bubble chart with plain-language quadrants',
    hintFr: 'Nuage de bulles à deux mesures avec quadrants clairs',
    patch: {
      chartType: 'scatter',
      metricId: 'snps_sta14a',
      secondaryMetricId: 'pses_q65',
      selectionMode: 'largest',
      topN: 75,
      showAverageLine: true,
      showValueLabels: true,
      highlightStandouts: true,
      customTitle: '',
      customSubtitle: '',
    },
  },
  {
    id: 'sector-compare',
    questionEn: 'Which government sectors face the steepest barriers?',
    questionFr: 'Quels secteurs fédéraux font face aux plus grands obstacles ?',
    hintEn: 'Clean sector-by-sector rollup across all 8 portfolios',
    hintFr: 'Synthèse claire par secteur pour les 8 portefeuilles',
    patch: {
      chartType: 'sector',
      metricId: 'pses_q65',
      showAverageLine: true,
      showValueLabels: true,
      highlightStandouts: true,
      customTitle: '',
      customSubtitle: '',
    },
  },
  {
    id: 'timeline-2017-2025',
    questionEn: 'How has workforce share changed from 2017 to 2025?',
    questionFr: 'Comment la représentation a-t-elle évolué de 2017 à 2025 ?',
    hintEn: 'Multi-year trend line vs. Canadian labour market',
    hintFr: 'Courbe pluriannuelle comparée au marché du travail',
    patch: {
      chartType: 'timeline',
      metricId: 'rep',
      identityGroup: 'rac',
      selectionMode: 'largest',
      topN: 5,
      showAverageLine: true,
      showValueLabels: true,
      highlightStandouts: false,
      customTitle: '',
      customSubtitle: '',
    },
  },
  {
    id: 'all-groups-compare',
    questionEn: 'How do all 7 identity groups compare side by side?',
    questionFr: 'Comment les 7 groupes d’identité se comparent-ils ?',
    hintEn: 'Compare every identity group on any survey or hiring measure',
    hintFr: 'Compare chaque groupe sur n’importe quel indicateur',
    patch: {
      chartType: 'groups',
      metricId: 'pses_q65',
      showAverageLine: true,
      showValueLabels: true,
      highlightStandouts: true,
      customTitle: '',
      customSubtitle: '',
    },
  },
  {
    id: 'psych-safety-lowest',
    questionEn: 'Where is psychological health & well-being lowest?',
    questionFr: 'Où la santé psychologique au travail est-elle la plus faible ?',
    hintEn: '2024 Employee Survey well-being scores across departments',
    hintFr: 'Notes de santé psychologique 2024 par ministère',
    patch: {
      chartType: 'bar',
      metricId: 'pses_q81',
      identityGroup: 'all',
      selectionMode: 'top_lowest',
      topN: 12,
      showAverageLine: true,
      showValueLabels: true,
      highlightStandouts: true,
      customTitle: '',
      customSubtitle: '',
    },
  },
];

export const DEFAULT_CHART_CONFIG: CustomChartConfig = {
  chartType: 'bar',
  metricId: 'pses_q65',
  secondaryMetricId: 'snps_sta14a',
  identityGroup: 'all',
  year: 2025,
  selectionMode: 'top_highest',
  topN: 12,
  selectedDeptIds: [],
  showAverageLine: true,
  showValueLabels: true,
  highlightStandouts: true,
  customTitle: '',
  customSubtitle: '',
};

export interface BarDatum {
  deptId: string;
  label: string;
  fullName: string;
  sector: string;
  employees: number | null;
  value: number;
  isStandout: boolean;
}

export interface DumbbellDatum {
  deptId: string;
  label: string;
  fullName: string;
  sector: string;
  groupVal: number;
  peerVal: number;
  gap: number;
  isWorse: boolean;
}

export interface CustomScatterDatum {
  deptId: string;
  label: string;
  fullName: string;
  sector: string;
  employees: number;
  x: number;
  y: number;
  isStandout: boolean;
}

export interface SectorChartDatum {
  sector: string;
  label: string;
  deptCount: number;
  totalEmployees: number;
  value: number;
  isStandout: boolean;
}

export interface TimelineSeries {
  id: string;
  label: string;
  isBenchmark: boolean;
  points: Array<{ year: number; value: number }>;
}

export interface GroupCompareDatum {
  group: IdentityGroupKey;
  label: string;
  value: number;
  orgCount: number;
  isBaseline: boolean;
  isStandout: boolean;
}

export interface ProfileMetricDatum {
  metricId: string;
  label: string;
  deptVal: number;
  federalAvg: number;
  unit: '%' | 'pp' | 'count';
  higherIsBarrier: boolean;
  isWorse: boolean;
}

export interface BuiltChartPayload {
  title: string;
  subtitle: string;
  xLabel: string;
  yLabel: string;
  unit: '%' | 'pp' | 'count';
  secondaryUnit: '%' | 'pp' | 'count';
  higherIsBarrier: boolean;
  averageValue: number | null;
  secondaryAverageValue: number | null;
  barRows: BarDatum[];
  dumbbellRows: DumbbellDatum[];
  dumbbellGroupLabel: string;
  dumbbellPeerLabel: string;
  scatterRows: CustomScatterDatum[];
  scatterSlope: number | null;
  scatterIntercept: number | null;
  scatterR: number | null;
  sectorRows: SectorChartDatum[];
  timelineSeries: TimelineSeries[];
  wfaBenchmarkLine: number | null;
  groupRows: GroupCompareDatum[];
  profileRows: ProfileMetricDatum[];
  profileDeptName: string;
  takeaways: string[];
  csvHeaders: string[];
  csvRows: Array<Array<string | number | null>>;
}

const DEPT_SHORT_NAMES: Record<string, string> = {
  'Correctional Service Canada': 'CSC',
  'Canada Border Services Agency': 'CBSA',
  'Public Prosecution Service of Canada': 'PPSC',
  'Public Service Commission of Canada': 'PSC',
  'Canadian Human Rights Commission': 'CHRC',
  'Parole Board of Canada': 'PBC',
  'Employment and Social Development Canada': 'ESDC',
  'Public Services and Procurement Canada': 'PSPC',
  'Immigration, Refugees and Citizenship Canada': 'IRCC',
  'Royal Canadian Mounted Police (public service employees)': 'RCMP (PS)',
  'Shared Services Canada': 'SSC',
  'Department of Justice Canada': 'Justice',
  'Treasury Board of Canada Secretariat': 'TBS',
  'Privy Council Office': 'PCO',
  'Environment and Climate Change Canada': 'ECCC',
  'Fisheries and Oceans Canada': 'DFO',
  'Innovation, Science and Economic Development Canada': 'ISED',
  'Global Affairs Canada': 'GAC',
  'National Defence': 'DND',
  'Health Canada': 'HC',
  'Public Health Agency of Canada': 'PHAC',
  'Canada Revenue Agency': 'CRA',
};

export function friendlyDeptLabel(dept: DepartmentRecord, lang: Language): string {
  const full = lang === 'fr' ? dept.nameFr : dept.name;
  if (dept.acronym) return `${dept.acronym} — ${full.length > 24 ? `${full.slice(0, 23)}…` : full}`;
  if (DEPT_SHORT_NAMES[dept.name]) return DEPT_SHORT_NAMES[dept.name];
  return full.length > 28 ? `${full.slice(0, 27)}…` : full;
}

export function compactDeptCode(dept: DepartmentRecord): string {
  if (dept.acronym) return dept.acronym;
  if (DEPT_SHORT_NAMES[dept.name]) return DEPT_SHORT_NAMES[dept.name];
  return dept.name.length > 16 ? `${dept.name.slice(0, 15)}…` : dept.name;
}

function unitSuffix(u: '%' | 'pp' | 'count'): string {
  return u === '%' ? '%' : u === 'pp' ? ' pts' : '';
}

function extractPeerComparisonValue(
  dept: DepartmentRecord,
  metricId: string,
  group: IdentityGroupKey,
  year: number
): number | null {
  const gMeta = IDENTITY_GROUPS.find((g) => g.key === group);
  if (!gMeta) return null;

  if (metricId.startsWith('pses_')) {
    const qCode = metricId.replace('pses_', '').toUpperCase();
    if (group === 'all') return dept.psesAll?.[qCode] ?? null;
    if (gMeta.psesPeerKey && dept.psesGroups?.[gMeta.psesPeerKey]?.[qCode] != null) {
      return dept.psesGroups[gMeta.psesPeerKey][qCode];
    }
    return dept.psesAll?.[qCode] ?? null;
  }

  if (metricId.startsWith('snps_') && dept.snps2025) {
    const qCode = metricId === 'snps_sta14a' ? 'STA_14A' : 'STA_13';
    if (gMeta.snpsPeerKey) {
      const b = dept.snps2025[gMeta.snpsPeerKey];
      if (b && typeof b !== 'string' && b[qCode] != null) return b[qCode];
    }
    const allB = dept.snps2025.all;
    if (allB && typeof allB !== 'string' && allB[qCode] != null) return allB[qCode];
    return null;
  }

  if (metricId === 'rep') {
    const hist = dept.repHistory?.[String(year)];
    if (group === 'woman') return year === 2025 ? (dept.wfa2025?.w ?? null) : (hist?.wWfa ?? null);
    if (group === 'ind') return year === 2025 ? (dept.wfa2025?.i ?? null) : (hist?.iWfa ?? null);
    if (group === 'pwd') return year === 2025 ? (dept.wfa2025?.d ?? null) : (hist?.dWfa ?? null);
    if (group === 'rac' || group === 'all') {
      return year === 2025 ? (dept.wfa2025?.v ?? null) : (hist?.vWfa ?? null);
    }
    return null;
  }

  return extractDepartmentMetric(dept, metricId, 'all', year);
}

/**
 * Pure, deterministic builder for all 5 custom D3 chart types plus auto-written plain-language takeaways.
 */
export function buildCustomChartPayload(
  snapshot: GcEquitySnapshot,
  departments: DepartmentRecord[],
  metrics: MetricDefinition[],
  config: CustomChartConfig,
  lang: Language
): BuiltChartPayload {
  const metricById = new Map(metrics.map((m) => [m.id, m]));
  const primary = metricById.get(config.metricId) || metrics[2] || metrics[0];
  const secondary = metricById.get(config.secondaryMetricId) || metrics[7] || metrics[0];
  const grpName = getGroupLabel(config.identityGroup, lang);
  const grpShort = getGroupLabel(config.identityGroup, lang, true);
  const pLabel = lang === 'fr' ? primary.shortLabelFr : primary.shortLabel;
  const sLabel = lang === 'fr' ? secondary.shortLabelFr : secondary.shortLabel;
  const uSuf = unitSuffix(primary.unit);
  const sSuf = unitSuffix(secondary.unit);

  const effectiveDepts =
    config.selectionMode === 'custom' && config.selectedDeptIds.length > 0
      ? departments.filter((d) => config.selectedDeptIds.includes(d.id))
      : departments;

  // Defaults
  let autoTitle = '';
  let autoSubtitle = '';
  let xLabel = pLabel;
  let yLabel = sLabel;
  let averageValue: number | null = null;
  let secondaryAverageValue: number | null = null;
  let barRows: BarDatum[] = [];
  let dumbbellRows: DumbbellDatum[] = [];
  let dumbbellGroupLabel = grpShort;
  let dumbbellPeerLabel = lang === 'fr' ? 'Collègues / Moyenne' : 'Coworkers / Benchmark';
  let scatterRows: CustomScatterDatum[] = [];
  let scatterSlope: number | null = null;
  let scatterIntercept: number | null = null;
  let scatterR: number | null = null;
  let sectorRows: SectorChartDatum[] = [];
  let timelineSeries: TimelineSeries[] = [];
  let wfaBenchmarkLine: number | null = null;
  let groupRows: GroupCompareDatum[] = [];
  let profileRows: ProfileMetricDatum[] = [];
  let profileDeptName = '';
  const takeaways: string[] = [];
  let csvHeaders: string[] = [];
  let csvRows: Array<Array<string | number | null>> = [];

  if (config.chartType === 'bar') {
    const allWithVal = departments
      .map((d) => ({ dept: d, val: extractDepartmentMetric(d, primary.id, config.identityGroup, config.year) }))
      .filter((x): x is { dept: DepartmentRecord; val: number } => x.val !== null);
    const avg = mean(allWithVal.map((x) => x.val));
    averageValue = avg !== null ? Number(avg.toFixed(1)) : null;

    let pool = effectiveDepts
      .map((d) => ({ dept: d, val: extractDepartmentMetric(d, primary.id, config.identityGroup, config.year) }))
      .filter((x): x is { dept: DepartmentRecord; val: number } => x.val !== null);

    if (config.selectionMode === 'top_highest') {
      pool.sort((a, b) => b.val - a.val);
      pool = pool.slice(0, config.topN);
    } else if (config.selectionMode === 'top_lowest') {
      pool.sort((a, b) => a.val - b.val);
      pool = pool.slice(0, config.topN);
    } else if (config.selectionMode === 'largest') {
      pool.sort((a, b) => (b.dept.employees ?? 0) - (a.dept.employees ?? 0));
      pool = pool.slice(0, config.topN).sort((a, b) => b.val - a.val);
    } else {
      pool.sort((a, b) => b.val - a.val);
    }

    barRows = pool.map(({ dept, val }) => {
      const isStandout =
        averageValue !== null &&
        (primary.higherIsBarrier ? val >= averageValue * 1.25 || val - averageValue >= 4 : val <= averageValue * 0.85 || averageValue - val >= 6);
      return {
        deptId: dept.id,
        label: friendlyDeptLabel(dept, lang),
        fullName: lang === 'fr' ? dept.nameFr : dept.name,
        sector: dept.sector,
        employees: dept.employees,
        value: val,
        isStandout,
      };
    });

    autoTitle =
      lang === 'fr'
        ? `${pLabel} par ministère (${grpShort}, ${config.year})`
        : `${pLabel} Across Federal Departments (${grpShort}, ${config.year})`;
    autoSubtitle =
      lang === 'fr'
        ? `Comparaison de ${barRows.length} organisations fédérales · Moyenne fédérale : ${averageValue ?? '—'}${uSuf}`
        : `Comparing ${barRows.length} federal organizations · Federal average: ${averageValue ?? '—'}${uSuf}`;

    if (barRows.length > 0) {
      const highest = [...barRows].sort((a, b) => b.value - a.value)[0];
      const lowest = [...barRows].sort((a, b) => a.value - b.value)[0];
      const spread = Number((highest.value - lowest.value).toFixed(1));
      takeaways.push(
        lang === 'fr'
          ? `Le niveau le plus élevé est observé à ${highest.fullName} (${highest.value}${uSuf}), contre ${lowest.value}${uSuf} à ${lowest.fullName}.`
          : `Highest shown: ${highest.fullName} at ${highest.value}${uSuf}, compared with ${lowest.fullName} at ${lowest.value}${uSuf}.`
      );
      if (averageValue !== null) {
        const aboveAvg = barRows.filter((r) =>
          primary.higherIsBarrier ? r.value > averageValue! : r.value < averageValue!
        ).length;
        takeaways.push(
          lang === 'fr'
            ? `La moyenne de l’ensemble des ministères mesurés est de ${averageValue}${uSuf}; ${aboveAvg} des ${barRows.length} ministères affichés sont du côté le plus préoccupant.`
            : `The average across all measured organizations is ${averageValue}${uSuf}; ${aboveAvg} of the ${barRows.length} departments shown fall on the steeper-barrier side.`
        );
      }
      takeaways.push(
        lang === 'fr'
          ? `L’écart total entre le haut et le bas du graphique atteint ${spread}${uSuf} — ce qui montre que la réalité varie fortement d’un ministère à l’autre.`
          : `There is a ${spread}${uSuf} spread from top to bottom in this view, showing how differently staff experience the same issue across departments.`
      );
    }

    csvHeaders = ['Department', 'Sector', 'Employees', `${pLabel} (${primary.unit})`, 'Federal_Average'];
    csvRows = barRows.map((r) => [r.fullName, r.sector, r.employees, r.value, averageValue]);
  } else if (config.chartType === 'dumbbell') {
    const activeGroup: IdentityGroupKey =
      config.identityGroup === 'all' ? 'pwd' : config.identityGroup;
    dumbbellGroupLabel = getGroupLabel(activeGroup, lang, true);
    dumbbellPeerLabel =
      primary.id === 'rep'
        ? lang === 'fr'
          ? 'Marché du travail'
          : 'Labour Market'
        : lang === 'fr'
        ? 'Collègues / Ensemble'
        : 'Coworkers / All Staff';

    let pool = effectiveDepts
      .map((dept) => {
        const gVal = extractDepartmentMetric(dept, primary.id, activeGroup, config.year);
        const pVal = extractPeerComparisonValue(dept, primary.id, activeGroup, config.year);
        if (gVal === null || pVal === null) return null;
        const gap = Number((gVal - pVal).toFixed(1));
        const severity = primary.higherIsBarrier ? gap : -gap;
        return {
          dept,
          groupVal: gVal,
          peerVal: pVal,
          gap,
          severity,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (config.selectionMode === 'top_highest') {
      pool.sort((a, b) => b.severity - a.severity);
      pool = pool.slice(0, config.topN);
    } else if (config.selectionMode === 'top_lowest') {
      pool.sort((a, b) => a.severity - b.severity);
      pool = pool.slice(0, config.topN);
    } else if (config.selectionMode === 'largest') {
      pool.sort((a, b) => (b.dept.employees ?? 0) - (a.dept.employees ?? 0));
      pool = pool.slice(0, config.topN).sort((a, b) => b.severity - a.severity);
    } else {
      pool.sort((a, b) => b.severity - a.severity);
    }

    dumbbellRows = pool.map((item) => ({
      deptId: item.dept.id,
      label: friendlyDeptLabel(item.dept, lang),
      fullName: lang === 'fr' ? item.dept.nameFr : item.dept.name,
      sector: item.dept.sector,
      groupVal: item.groupVal,
      peerVal: item.peerVal,
      gap: item.gap,
      isWorse: item.severity > 0,
    }));

    const avgGap = mean(dumbbellRows.map((r) => r.gap));
    averageValue = avgGap !== null ? Number(avgGap.toFixed(1)) : null;

    autoTitle =
      lang === 'fr'
        ? `Écart d’équité sur « ${pLabel} » : ${dumbbellGroupLabel} c. ${dumbbellPeerLabel}`
        : `${pLabel} Gap: ${dumbbellGroupLabel} vs. ${dumbbellPeerLabel}`;
    autoSubtitle =
      lang === 'fr'
        ? `Compare les collègues (point clair) à « ${dumbbellGroupLabel} » (rouge = écart défavorable, bleu = favorable).`
        : `Compares ${dumbbellPeerLabel} (light dot) to ${dumbbellGroupLabel} (crimson = wider barrier, blue = better).`;

    if (dumbbellRows.length > 0) {
      const worst = dumbbellRows[0];
      const worseCount = dumbbellRows.filter((r) => r.isWorse).length;
      takeaways.push(
        lang === 'fr'
          ? `Le plus grand écart se trouve à ${worst.fullName} : ${worst.groupVal}${uSuf} pour ${dumbbellGroupLabel} contre ${worst.peerVal}${uSuf} pour ${dumbbellPeerLabel} (${worst.gap > 0 ? '+' : ''}${worst.gap} pts).`
          : `Widest gap shown: ${worst.fullName}, where ${dumbbellGroupLabel} is ${worst.groupVal}${uSuf} versus ${worst.peerVal}${uSuf} for ${dumbbellPeerLabel} (${worst.gap > 0 ? '+' : ''}${worst.gap} pts).`
      );
      takeaways.push(
        lang === 'fr'
          ? `Dans ${worseCount} des ${dumbbellRows.length} ministères affichés, ${dumbbellGroupLabel} fait face à un résultat moins favorable.`
          : `In ${worseCount} of the ${dumbbellRows.length} departments shown, ${dumbbellGroupLabel} faces a steeper barrier than ${dumbbellPeerLabel}.`
      );
      if (averageValue !== null) {
        takeaways.push(
          lang === 'fr'
            ? `L’écart moyen dans ce groupe de ministères est de ${averageValue > 0 ? '+' : ''}${averageValue} points.`
            : `The average gap across the displayed departments is ${averageValue > 0 ? '+' : ''}${averageValue} percentage points.`
        );
      }
    }

    csvHeaders = ['Department', 'Sector', dumbbellGroupLabel, dumbbellPeerLabel, 'Gap_Points'];
    csvRows = dumbbellRows.map((r) => [r.fullName, r.sector, r.groupVal, r.peerVal, r.gap]);
  } else if (config.chartType === 'scatter') {
    const paired = effectiveDepts
      .map((dept) => {
        const xv = extractDepartmentMetric(dept, primary.id, config.identityGroup, config.year);
        const yv = extractDepartmentMetric(dept, secondary.id, config.identityGroup, config.year);
        if (xv === null || yv === null) return null;
        return { dept, x: xv, y: yv };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null);

    const xs = paired.map((p) => p.x);
    const ys = paired.map((p) => p.y);
    const mx = mean(xs);
    const my = mean(ys);
    averageValue = mx !== null ? Number(mx.toFixed(1)) : null;
    secondaryAverageValue = my !== null ? Number(my.toFixed(1)) : null;

    const stats = computePearson(xs, ys);
    scatterR = stats.r;
    scatterSlope = stats.slope;
    scatterIntercept = stats.intercept;

    scatterRows = paired.map((p) => {
      const highX = mx !== null && (primary.higherIsBarrier ? p.x > mx * 1.25 : p.x < mx * 0.85);
      const highY = my !== null && (secondary.higherIsBarrier ? p.y > my * 1.25 : p.y < my * 0.85);
      return {
        deptId: p.dept.id,
        label: compactDeptCode(p.dept),
        fullName: lang === 'fr' ? p.dept.nameFr : p.dept.name,
        sector: p.dept.sector,
        employees: p.dept.employees ?? 500,
        x: p.x,
        y: p.y,
        isStandout: highX && highY,
      };
    });

    xLabel = pLabel;
    yLabel = sLabel;
    autoTitle =
      lang === 'fr'
        ? `${pLabel} comparé à ${sLabel} (${grpShort})`
        : `${pLabel} Compared With ${sLabel} (${grpShort})`;
    autoSubtitle =
      lang === 'fr'
        ? `Chaque bulle représente un ministère fédéral (${scatterRows.length} organismes) · Taille = effectif`
        : `Each bubble is a federal department (${scatterRows.length} organizations) · Bubble size = workforce`;

    if (scatterRows.length >= 4 && scatterR !== null) {
      const sameDir = scatterR > 0;
      const strengthEn =
        Math.abs(scatterR) >= 0.6
          ? 'strongly'
          : Math.abs(scatterR) >= 0.3
          ? 'clearly'
          : 'weakly';
      const strengthFr =
        Math.abs(scatterR) >= 0.6
          ? 'fortement'
          : Math.abs(scatterR) >= 0.3
          ? 'clairement'
          : 'faiblement';
      takeaways.push(
        lang === 'fr'
          ? `Dans ${scatterRows.length} ministères, ces deux mesures évoluent ${strengthFr} ${sameDir ? 'dans le même sens' : 'en sens opposé'} (lien ${sameDir ? '+' : ''}${scatterR.toFixed(2)}).`
          : `Across ${scatterRows.length} departments, these two measures move ${strengthEn} ${sameDir ? 'together in the same direction' : 'in opposite directions'} (link ${sameDir ? '+' : ''}${scatterR.toFixed(2)}).`
      );
      if (averageValue !== null && secondaryAverageValue !== null) {
        takeaways.push(
          lang === 'fr'
            ? `Les lignes pointillées marquent les moyennes fédérales : ${averageValue}${uSuf} pour « ${pLabel} » et ${secondaryAverageValue}${sSuf} pour « ${sLabel} ».`
            : `The dashed crosshairs mark the federal averages: ${averageValue}${uSuf} for ${pLabel} and ${secondaryAverageValue}${sSuf} for ${sLabel}.`
        );
      }
      const standouts = scatterRows.filter((r) => r.isStandout).slice(0, 3);
      if (standouts.length > 0) {
        takeaways.push(
          lang === 'fr'
            ? `Ministères à surveiller sur les deux mesures à la fois : ${standouts.map((s) => s.label).join(', ')}.`
            : `Departments standing out on both measures at once: ${standouts.map((s) => s.label).join(', ')}.`
        );
      }
    }

    csvHeaders = ['Department', 'Sector', 'Employees', `${pLabel} (${primary.unit})`, `${sLabel} (${secondary.unit})`];
    csvRows = scatterRows.map((r) => [r.fullName, r.sector, r.employees, r.x, r.y]);
  } else if (config.chartType === 'sector') {
    const bySector = new Map<string, { vals: number[]; depts: number; emp: number }>();
    for (const d of departments) {
      const v = extractDepartmentMetric(d, primary.id, config.identityGroup, config.year);
      if (v === null) continue;
      const cur = bySector.get(d.sector) || { vals: [], depts: 0, emp: 0 };
      cur.vals.push(v);
      cur.depts += 1;
      cur.emp += d.employees || 0;
      bySector.set(d.sector, cur);
    }

    const rollups = buildSectorRollups(departments, config.identityGroup, config.year);
    const allSectorVals: number[] = [];
    const tempRows: SectorChartDatum[] = [];
    for (const r of rollups) {
      const bucket = bySector.get(r.sector);
      if (!bucket || !bucket.vals.length) continue;
      const avg = Number((bucket.vals.reduce((a, b) => a + b, 0) / bucket.vals.length).toFixed(1));
      allSectorVals.push(avg);
      tempRows.push({
        sector: r.sector,
        label: getSectorLabel(r.sector, lang),
        deptCount: bucket.depts,
        totalEmployees: bucket.emp,
        value: avg,
        isStandout: false,
      });
    }

    const overall = mean(allSectorVals);
    averageValue = overall !== null ? Number(overall.toFixed(1)) : null;

    tempRows.sort((a, b) => (primary.higherIsBarrier ? b.value - a.value : a.value - b.value));
    sectorRows = tempRows.map((row, idx) => ({
      ...row,
      isStandout: idx === 0 || (averageValue !== null && (primary.higherIsBarrier ? row.value > averageValue + 1.5 : row.value < averageValue - 3)),
    }));

    autoTitle =
      lang === 'fr'
        ? `${pLabel} par secteur fédéral (${grpShort}, ${config.year})`
        : `${pLabel} by Federal Government Sector (${grpShort}, ${config.year})`;
    autoSubtitle =
      lang === 'fr'
        ? `Moyenne de chaque portefeuille gouvernemental (${sectorRows.length} secteurs)`
        : `Average across each government portfolio (${sectorRows.length} sectors)`;

    if (sectorRows.length >= 2) {
      const top = sectorRows[0];
      const bot = sectorRows[sectorRows.length - 1];
      const diff = Number(Math.abs(top.value - bot.value).toFixed(1));
      takeaways.push(
        lang === 'fr'
          ? `Le secteur « ${top.label} » affiche le niveau le plus préoccupant (${top.value}${uSuf} sur ${top.deptCount} ministères).`
          : `${top.label} shows the steepest barrier level at ${top.value}${uSuf} across ${top.deptCount} departments.`
      );
      takeaways.push(
        lang === 'fr'
          ? `À l’opposé, « ${bot.label} » atteint ${bot.value}${uSuf} — un écart de ${diff}${uSuf} entre secteurs.`
          : `At the other end, ${bot.label} averages ${bot.value}${uSuf} — a ${diff}${uSuf} difference across portfolios.`
      );
      takeaways.push(
        lang === 'fr'
          ? `Les secteurs opérationnels et de première ligne présentent généralement des écarts plus marqués que les petits organismes de réglementation.`
          : `Operational and frontline portfolios typically show wider disparities than smaller policy or regulatory agencies.`
      );
    }

    csvHeaders = ['Sector', 'Departments', 'Employees', `${pLabel} (${primary.unit})`];
    csvRows = sectorRows.map((r) => [r.label, r.deptCount, r.totalEmployees, r.value]);
  } else if (config.chartType === 'timeline') {
    // TIMELINE TREND (2017 - 2025)
    const activeGroup: IdentityGroupKey =
      config.identityGroup === 'all' ? 'rac' : config.identityGroup;
    const grpLabelTl = getGroupLabel(activeGroup, lang);
    const histKey: 'w' | 'i' | 'd' | 'v' | 'b' =
      activeGroup === 'woman'
        ? 'w'
        : activeGroup === 'ind'
        ? 'i'
        : activeGroup === 'pwd'
        ? 'd'
        : activeGroup === 'black'
        ? 'b'
        : 'v';

    // Federal benchmark series from snapshot.publicServiceBenchmark.hist
    const benchHist = snapshot.publicServiceBenchmark.hist;
    if (histKey !== 'b') {
      const arr = benchHist[histKey];
      const pts = benchHist.years
        .map((yr, idx) => ({ year: yr, value: arr[idx] }))
        .filter((p) => typeof p.value === 'number' && !Number.isNaN(p.value));
      if (pts.length >= 2) {
        timelineSeries.push({
          id: 'federal-benchmark',
          label: lang === 'fr' ? 'Moyenne fonction publique' : 'Public Service Average',
          isBenchmark: true,
          points: pts,
        });
      }
      const wfa = snapshot.publicServiceBenchmark.wfa?.[histKey];
      if (typeof wfa === 'number') wfaBenchmarkLine = wfa;
    }

    // Pick up to 5 departments
    let deptPool = effectiveDepts.filter((d) => {
      const pts = AVAILABLE_YEARS.filter((yr) => d.repHistory?.[String(yr)]?.[histKey] != null);
      return pts.length >= 3;
    });

    if (config.selectionMode === 'custom' && config.selectedDeptIds.length > 0) {
      deptPool = deptPool.slice(0, 6);
    } else if (config.selectionMode === 'top_highest') {
      deptPool.sort((a, b) => (b.repHistory?.['2025']?.[histKey] ?? 0) - (a.repHistory?.['2025']?.[histKey] ?? 0));
      deptPool = deptPool.slice(0, Math.min(5, config.topN));
    } else if (config.selectionMode === 'top_lowest') {
      deptPool.sort((a, b) => (a.repHistory?.['2025']?.[histKey] ?? 99) - (b.repHistory?.['2025']?.[histKey] ?? 99));
      deptPool = deptPool.slice(0, Math.min(5, config.topN));
    } else {
      deptPool.sort((a, b) => (b.employees ?? 0) - (a.employees ?? 0));
      deptPool = deptPool.slice(0, Math.min(5, config.topN));
    }

    for (const d of deptPool) {
      const pts: Array<{ year: number; value: number }> = [];
      for (const yr of AVAILABLE_YEARS) {
        const val = d.repHistory?.[String(yr)]?.[histKey];
        if (val != null) {
          pts.push({ year: yr, value: val });
        }
      }
      if (pts.length >= 2) {
        timelineSeries.push({
          id: d.id,
          label: compactDeptCode(d),
          isBenchmark: false,
          points: pts,
        });
      }
    }

    autoTitle =
      lang === 'fr'
        ? `Évolution de la représentation (2017–2025) : ${grpLabelTl}`
        : `Workforce Share Over Time (2017–2025): ${grpLabelTl}`;
    autoSubtitle =
      lang === 'fr'
        ? `Suivi pluriannuel comparé à la disponibilité sur le marché du travail canadien`
        : `Multi-year trend compared against Canadian labour market availability`;
    xLabel = lang === 'fr' ? 'Année' : 'Year';
    yLabel = lang === 'fr' ? 'Part de l’effectif (%)' : 'Workforce Share (%)';

    if (timelineSeries.length > 0) {
      const main = timelineSeries[0];
      const first = main.points[0];
      const last = main.points[main.points.length - 1];
      const delta = Number((last.value - first.value).toFixed(1));
      takeaways.push(
        lang === 'fr'
          ? `Entre ${first.year} et ${last.year}, « ${main.label} » est passé de ${first.value}% à ${last.value}% (${delta > 0 ? '+' : ''}${delta} points).`
          : `From ${first.year} to ${last.year}, ${main.label} moved from ${first.value}% to ${last.value}% (${delta > 0 ? '+' : ''}${delta} percentage points).`
      );
      if (wfaBenchmarkLine !== null) {
        const gap = Number((last.value - wfaBenchmarkLine).toFixed(1));
        takeaways.push(
          lang === 'fr'
            ? `Le repère du marché du travail canadien est de ${wfaBenchmarkLine}% — soit ${gap >= 0 ? `+${gap} pts au-dessus` : `${Math.abs(gap)} pts sous`} ce repère en ${last.year}.`
            : `The Canadian labour-market benchmark is ${wfaBenchmarkLine}% — putting ${main.label} ${gap >= 0 ? `${gap} pts above` : `${Math.abs(gap)} pts below`} parity in ${last.year}.`
        );
      }
      if (timelineSeries.length > 1) {
        const latestDepts = timelineSeries
          .filter((s) => !s.isBenchmark)
          .map((s) => ({ label: s.label, val: s.points[s.points.length - 1].value }))
          .sort((a, b) => b.val - a.val);
        if (latestDepts.length >= 2) {
          takeaways.push(
            lang === 'fr'
              ? `Parmi les ministères suivis, ${latestDepts[0].label} mène à ${latestDepts[0].val}% tandis que ${latestDepts[latestDepts.length - 1].label} se situe à ${latestDepts[latestDepts.length - 1].val}%.`
              : `Among tracked departments, ${latestDepts[0].label} leads at ${latestDepts[0].val}% while ${latestDepts[latestDepts.length - 1].label} sits at ${latestDepts[latestDepts.length - 1].val}%.`
          );
        }
      }
    }

    csvHeaders = ['Series', ...AVAILABLE_YEARS.map(String)];
    csvRows = timelineSeries.map((s) => {
      const byYr = new Map(s.points.map((p) => [p.year, p.value]));
      return [s.label, ...AVAILABLE_YEARS.map((yr) => byYr.get(yr) ?? null)];
    });
  } else if (config.chartType === 'groups') {
    const bench = snapshot.publicServiceBenchmark;
    const isPses = primary.id.startsWith('pses_');
    const psesQ = isPses ? primary.id.replace('pses_', '').toUpperCase() : '';

    const rawGroups: GroupCompareDatum[] = [];
    for (const g of IDENTITY_GROUPS) {
      let val: number | null = null;
      let orgCount = 0;

      // Use official public-service-wide PSES benchmark when available and all departments are in scope
      if (isPses && departments.length >= 60) {
        const src = g.key === 'all' ? bench.psesAll : bench.psesGroups?.[g.key];
        if (src && src[psesQ] != null) {
          val = src[psesQ];
          orgCount = departments.length;
        }
      }

      if (val === null) {
        const vals = departments
          .map((d) => extractDepartmentMetric(d, primary.id, g.key, config.year))
          .filter((v): v is number => v !== null);
        const m = mean(vals);
        if (m !== null) {
          val = Number(m.toFixed(1));
          orgCount = vals.length;
        }
      }

      if (val !== null) {
        rawGroups.push({
          group: g.key,
          label: lang === 'fr' ? g.shortFr : g.shortEn,
          value: val,
          orgCount,
          isBaseline: g.key === 'all',
          isStandout: false,
        });
      }
    }

    const baseVal = rawGroups.find((r) => r.isBaseline)?.value ?? mean(rawGroups.map((r) => r.value));
    averageValue = baseVal !== null ? Number(baseVal.toFixed(1)) : null;

    groupRows = rawGroups
      .map((r) => ({
        ...r,
        isStandout:
          !r.isBaseline &&
          averageValue !== null &&
          (primary.higherIsBarrier ? r.value >= averageValue + 3 : r.value <= averageValue - 4),
      }))
      .sort((a, b) => (primary.higherIsBarrier ? b.value - a.value : a.value - b.value));

    autoTitle =
      lang === 'fr'
        ? `${pLabel} par groupe d’identité (${config.year})`
        : `${pLabel} Across All Identity Groups (${config.year})`;
    autoSubtitle =
      isPses && departments.length >= 60
        ? lang === 'fr'
          ? 'Totaux officiels de la fonction publique fédérale (SAFF 2024)'
          : 'Official federal public service totals (2024 Public Service Employee Survey)'
        : lang === 'fr'
        ? `Moyenne des organismes fédéraux publiant des données pour chaque groupe (${config.year})`
        : `Average across federal organizations publishing data for each identity group (${config.year})`;

    if (groupRows.length >= 2) {
      const top = groupRows[0];
      const low = groupRows[groupRows.length - 1];
      const spread = Number(Math.abs(top.value - low.value).toFixed(1));
      takeaways.push(
        lang === 'fr'
          ? `Le résultat le plus préoccupant touche « ${top.label} » (${top.value}${uSuf}), contre ${low.value}${uSuf} pour « ${low.label} ».`
          : `Steepest barrier shown: ${top.label} at ${top.value}${uSuf}, compared with ${low.label} at ${low.value}${uSuf}.`
      );
      if (averageValue !== null) {
        takeaways.push(
          lang === 'fr'
            ? `Le repère général (« Tous ») s’établit à ${averageValue}${uSuf}, avec un écart total de ${spread}${uSuf} entre les groupes.`
            : `The overall baseline sits at ${averageValue}${uSuf}, with a ${spread}${uSuf} spread from highest to lowest group.`
        );
      }
      const flagged = groupRows.filter((r) => r.isStandout);
      if (flagged.length > 0) {
        takeaways.push(
          lang === 'fr'
            ? `Les groupes mis en rouge (${flagged.map((f) => f.label).join(', ')}) font face aux écarts les plus marqués par rapport au repère.`
            : `Groups highlighted in crimson (${flagged.map((f) => f.label).join(', ')}) face the sharpest gap relative to the federal baseline.`
        );
      }
    }

    csvHeaders = ['Identity_Group', 'Value', 'Unit', 'Organizations_Measured'];
    csvRows = groupRows.map((r) => [r.label, r.value, primary.unit, r.orgCount]);
  } else if (config.chartType === 'profile') {
    const targetDept =
      (config.profileDeptId && departments.find((d) => d.id === config.profileDeptId)) ||
      (config.selectedDeptIds[0] && departments.find((d) => d.id === config.selectedDeptIds[0])) ||
      departments.find((d) => d.name.includes('Correctional Service')) ||
      departments[0];

    if (targetDept) {
      profileDeptName = lang === 'fr' ? targetDept.nameFr : targetDept.name;
      const profileMetricIds = [
        'pses_q65',
        'pses_q58',
        'pses_q42',
        'pses_q45',
        'snps_sta14a',
        'snps_sta13',
        'branch_max_gap',
        'dta_sat_gap',
      ];

      for (const mId of profileMetricIds) {
        const mDef = metricById.get(mId);
        if (!mDef) continue;
        const dv = extractDepartmentMetric(targetDept, mId, config.identityGroup, config.year);
        if (dv === null) continue;
        const allVals = departments
          .map((d) => extractDepartmentMetric(d, mId, config.identityGroup, config.year))
          .filter((v): v is number => v !== null);
        const avg = mean(allVals);
        if (avg === null) continue;
        const fedAvg = Number(avg.toFixed(1));
        const isWorse = mDef.higherIsBarrier ? dv > fedAvg + 1 : dv < fedAvg - 1;
        profileRows.push({
          metricId: mId,
          label: lang === 'fr' ? mDef.shortLabelFr : mDef.shortLabel,
          deptVal: dv,
          federalAvg: fedAvg,
          unit: mDef.unit,
          higherIsBarrier: mDef.higherIsBarrier,
          isWorse,
        });
      }

      autoTitle =
        lang === 'fr'
          ? `Bilan multi-jeux : ${profileDeptName}`
          : `All-Dataset Report Card: ${profileDeptName}`;
      autoSubtitle =
        lang === 'fr'
          ? `Compare ce ministère (point plein) à la moyenne fédérale (trait pointillé) — ${grpShort}, ${config.year}`
          : `Compares this department (dot) against the federal average (dashed mark) — ${grpShort}, ${config.year}`;

      const worseRows = profileRows.filter((r) => r.isWorse);
      const betterRows = profileRows.filter((r) => !r.isWorse);
      if (profileRows.length > 0) {
        takeaways.push(
          lang === 'fr'
            ? `Sur ${profileRows.length} jeux de données mesurés, ${profileDeptName} affiche des obstacles plus marqués que la moyenne fédérale sur ${worseRows.length} indicateur(s).`
            : `Across ${profileRows.length} measured datasets, ${profileDeptName} shows steeper barriers than the federal average on ${worseRows.length} indicator(s) and meets or beats average on ${betterRows.length}.`
        );
        if (worseRows.length > 0) {
          const w0 = worseRows[0];
          takeaways.push(
            lang === 'fr'
              ? `Point d’attention principal : « ${w0.label} » à ${w0.deptVal}${unitSuffix(w0.unit)} contre une moyenne fédérale de ${w0.federalAvg}${unitSuffix(w0.unit)}.`
              : `Key watch area: ${w0.label} stands at ${w0.deptVal}${unitSuffix(w0.unit)} versus the federal average of ${w0.federalAvg}${unitSuffix(w0.unit)}.`
          );
        }
      }

      csvHeaders = ['Indicator', profileDeptName, 'Federal_Average', 'Unit', 'Status'];
      csvRows = profileRows.map((r) => [
        r.label,
        r.deptVal,
        r.federalAvg,
        r.unit,
        r.isWorse ? 'Steeper barrier' : 'At or better than avg',
      ]);
    }
  }

  return {
    title: config.customTitle.trim() || autoTitle,
    subtitle: config.customSubtitle.trim() || autoSubtitle,
    xLabel,
    yLabel,
    unit: config.chartType === 'timeline' ? '%' : primary.unit,
    secondaryUnit: secondary.unit,
    higherIsBarrier: primary.higherIsBarrier,
    averageValue,
    secondaryAverageValue,
    barRows,
    dumbbellRows,
    dumbbellGroupLabel,
    dumbbellPeerLabel,
    scatterRows,
    scatterSlope,
    scatterIntercept,
    scatterR,
    sectorRows,
    timelineSeries,
    wfaBenchmarkLine,
    groupRows,
    profileRows,
    profileDeptName,
    takeaways,
    csvHeaders,
    csvRows,
  };
}

export function serializeChartCsv(headers: string[], rows: Array<Array<string | number | null>>): string {
  const esc = (v: string | number | null) => {
    if (v === null || v === undefined) return '';
    const s = String(v);
    return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
}

/**
 * Translates a correlation coefficient into plain everyday English/French words.
 */
export function describeCorrelationPlain(r: number | null, lang: Language): string {
  if (r === null) return '—';
  const a = Math.abs(r);
  if (lang === 'fr') {
    if (a >= 0.7) return r > 0 ? 'Très fort +' : 'Très fort −';
    if (a >= 0.5) return r > 0 ? 'Fort +' : 'Fort −';
    if (a >= 0.3) return r > 0 ? 'Modéré +' : 'Modéré −';
    if (a >= 0.15) return r > 0 ? 'Léger +' : 'Léger −';
    return 'Faible';
  }
  if (a >= 0.7) return r > 0 ? 'Very strong +' : 'Very strong −';
  if (a >= 0.5) return r > 0 ? 'Strong +' : 'Strong −';
  if (a >= 0.3) return r > 0 ? 'Clear +' : 'Clear −';
  if (a >= 0.15) return r > 0 ? 'Mild +' : 'Mild −';
  return 'Weak';
}
