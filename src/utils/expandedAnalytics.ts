import rawExpanded from '../data/gcEquityExpanded.json';
import { GcEquitySnapshot, Language } from '../types/equity';

export type EverydayTopicId =
  | 'wellbeing'
  | 'hiring_barriers'
  | 'staffing_outcomes'
  | 'workforce_leadership'
  | 'official_languages'
  | 'data_transparency';

export interface WellbeingTimelineItem {
  code: string;
  labelEn: string;
  labelFr: string;
  category: string;
  byYear: Record<string, { pct: number; n: number | null }>;
}

export interface ManagementLevelItem {
  code: string;
  labelEn: string;
  labelFr: string;
  execPct: number;
  execN: number;
  managerPct: number | null;
  managerN: number;
  employeePct: number;
  employeeN: number;
  reportingOrgs: number;
  gapPP: number;
}

export interface DeptClimateExtra {
  Q22?: number;
  Q53?: number;
  Q47?: number;
  Q81?: number;
  Q77?: number;
  Q78?: number;
  Q79?: number;
  Q76?: number;
  Q45?: number;
  Q63?: number;
  Q70?: number;
  Q72?: number;
  Q87?: number;
  Q88?: number;
  Q52?: number;
  Q08_emp?: number;
  execGap_Q81?: number;
  execGap_Q42?: number;
  execGap_Q08?: number;
}

export interface WorkArrangementItem {
  code: string;
  labelEn: string;
  labelFr: string;
  discriminationPct: number;
  respondents: number | null;
}

export interface AgeGroupItem {
  code: string;
  labelEn: string;
  labelFr: string;
  harassmentPct: number | null;
  discriminationPct: number | null;
  respondents: number | null;
}

export interface OrgSizeItem {
  code: string;
  labelEn: string;
  labelFr: string;
  discriminationPct: number | null;
  harassmentPct: number | null;
  racismSafePct: number | null;
  respondents: number | null;
}

export interface OccupationBarrierItem {
  code: string;
  labelFr: string;
  harassmentPct: number | null;
  discriminationPct: number | null;
  respondents: number | null;
}

export interface ExecLevelPsesItem {
  question: string;
  indicatorEn: string;
  indicatorFr: string;
  questionEn: string;
  questionFr: string;
  ex01: number | null;
  ex02: number | null;
  ex03: number | null;
  ex04: number | null;
  ex05: number | null;
}

export interface SnpsGroundItem {
  code: string;
  groundEn: string;
  groundFr: string;
  pct: number;
  respondents: number;
  reportingOrgs: number;
}

export interface SnpsSubgroupItem {
  en: string;
  fr: string;
  sta14a: number | null;
  sta13: number | null;
  sta01e: number | null;
  sta01f: number | null;
  sta01a: number | null;
  sta04: number | null;
  respondents: number;
}

export interface SnpsReasonItem {
  code: string;
  reasonEn: string;
  reasonFr: string;
  pwdPct: number;
  nonPwdPct: number;
  pwdN?: number | null;
  nonPwdN?: number | null;
}

export interface Snps2023GroupItem {
  labelEn: string;
  labelFr: string;
  greatOrModPct: number;
  respondents: number;
}

export interface ActingAppointmentGroup {
  id: string;
  labelEn: string;
  labelFr: string;
  series: Array<{
    fiscalYear: string;
    actingPct: number | null;
    workforcePct: number | null;
  }>;
}

export interface AppointmentByTypeGroup {
  id: string;
  labelEn: string;
  labelFr: string;
  latestYear: string | null;
  latestNonAdvPct: number | null;
  latestAdvPct: number | null;
  latestGapPP: number | null;
  series: Array<{
    fiscalYear: string;
    nonAdvPct: number;
    advPct: number;
  }>;
}

export interface SeparationTrendItem {
  groupEn: string;
  groupFr: string;
  separationSharePct: number;
  workforceSharePct: number;
}

export interface WorkforceTenureYear {
  year: number;
  indeterminate: number;
  term: number;
  casual: number;
  student: number;
  total: number;
}

export interface WorkforceRegionItem {
  regionEn: string;
  regionFr: string;
  count: number;
}

export interface TenureByEquityItem {
  groupEn: string;
  groupFr: string;
  indeterminatePct: number;
  termPct: number;
  termShareOfWorkforce: number;
  indetShareOfWorkforce: number;
}

export interface ExecPopulationYear {
  year: number;
  ex01: number;
  ex02: number;
  ex03: number;
  ex04: number;
  ex05: number;
  totalEx: number;
  nonEx: number;
}

export interface LanguageRegionItem {
  regionEn: string;
  regionFr: string;
  bilingual: number;
  englishEssential: number;
  frenchEssential: number;
  either: number;
  total: number;
  bilingualPct: number;
}

export interface PositionLanguageExperienceItem {
  code: string;
  labelEn: string;
  labelFr: string;
  meetingFreedomPct: number;
  recourseSafePct: number | null;
  respondents: number | null;
}

export interface CoverageFamilyItem {
  family: string;
  total: number;
  integrated: number;
  dedicated: number;
  citationOnly: number;
  held: number;
}

export interface CoverageRegisterData {
  registerAsOf: string;
  totalRegisterEntries: number;
  eligibleTotal: number;
  integratedCount: number;
  dedicatedCount: number;
  citationOnlyCount: number;
  heldCount: number;
  byFamily: CoverageFamilyItem[];
  occupationSuppression: {
    publishedCells: number;
    suppressedCells: number;
    suppressedPct: number;
  };
  workplaceClimateSuppressedCells: number;
}

export interface ExpandedGcEquityData {
  meta: {
    generatedAt: string;
    sourceRepo: string;
    deptClimateMatchedCount: number;
    priorityAreasCovered: number;
  };
  workplaceWellbeingTimeline: WellbeingTimelineItem[];
  byManagementLevel: ManagementLevelItem[];
  deptClimateExtra: Record<string, DeptClimateExtra>;
  byWorkArrangement: WorkArrangementItem[];
  byAgeGroup: AgeGroupItem[];
  byOrgSize: OrgSizeItem[];
  topOccupationsByDiscrimination: OccupationBarrierItem[];
  topOccupationsByHarassment: OccupationBarrierItem[];
  byExecutiveLevel: ExecLevelPsesItem[];
  snpsReportedGrounds: SnpsGroundItem[];
  snpsSubgroups: Record<string, SnpsSubgroupItem[]>;
  snpsWhyNotApply: SnpsReasonItem[];
  snpsWhyNotComplain: SnpsReasonItem[];
  snpsByReligion: Snps2023GroupItem[];
  snpsByDependants: Snps2023GroupItem[];
  actingAppointments: ActingAppointmentGroup[];
  appointmentsByType: AppointmentByTypeGroup[];
  separationTrends: SeparationTrendItem[];
  workforceTenureHistory: WorkforceTenureYear[];
  workforceRegions: WorkforceRegionItem[];
  ncrLatest: Array<{ labelEn: string; labelFr: string; count: number }>;
  tenureByEquityGroup: TenureByEquityItem[];
  executivePopulationTrend: ExecPopulationYear[];
  languageRequirementsByRegion: LanguageRegionItem[];
  positionLanguageExperiences: PositionLanguageExperienceItem[];
  coverageRegister: CoverageRegisterData;
}

export const expandedData = rawExpanded as unknown as ExpandedGcEquityData;

export function getDeptClimateExtra(deptId: string): DeptClimateExtra | null {
  return expandedData.deptClimateExtra[deptId] || null;
}

export function getWorkLocationAndShiftSplit() {
  const workLocation = expandedData.byWorkArrangement.filter(
    (r) => !/shift/i.test(r.labelEn)
  );
  const shiftWork = expandedData.byWorkArrangement.filter((r) =>
    /shift/i.test(r.labelEn)
  );
  return { workLocation, shiftWork };
}

export function getWellbeingKeyMetrics() {
  const wanted = ['Q81', 'Q77', 'Q53', 'Q78', 'Q76', 'Q88', 'Q70', 'Q72'];
  const byCode = new Map(expandedData.workplaceWellbeingTimeline.map((q) => [q.code, q]));
  return wanted
    .map((code) => {
      const item = byCode.get(code);
      if (!item) return null;
      const y2019 = item.byYear['2019']?.pct ?? null;
      const y2020 = item.byYear['2020']?.pct ?? null;
      const y2022 = item.byYear['2022']?.pct ?? null;
      const y2024 = item.byYear['2024']?.pct ?? null;
      const n2024 = item.byYear['2024']?.n ?? null;
      const delta2224 = y2024 !== null && y2022 !== null ? Number((y2024 - y2022).toFixed(1)) : null;
      return {
        code: item.code,
        labelEn: item.code === 'Q77' ? 'Very good or excellent mental health' : item.labelEn,
        labelFr: item.code === 'Q77' ? 'Très bonne ou excellente santé mentale' : item.labelFr,
        y2019,
        y2020,
        y2022,
        y2024,
        n2024,
        delta2224,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
}

export function getTopPromotionBarriers(lang: Language) {
  // Highlight actionable systemic barriers (excluding pure "satisfied with current level" / "retiring shortly")
  const barrierCodes = new Set([
    'STA_06_1',
    'STA_06_16',
    'STA_06_17',
    'STA_06_3',
    'STA_06_2',
    'STA_06_13',
    'STA_06_10',
    'STA_06_12',
    'STA_06_18',
    'STA_06_15',
  ]);
  const shortMapEn: Record<string, string> = {
    STA_06_1: 'No promotion opportunities available',
    STA_06_16: 'Application process is too burdensome',
    STA_06_17: 'Staffing processes take too long',
    STA_06_3: 'Believed jobs were meant for specific people',
    STA_06_2: 'Did not believe staffing is fair',
    STA_06_13: 'Did not meet official language requirements',
    STA_06_10: 'Feared accommodations would not transfer',
    STA_06_12: 'Feared Phoenix pay system problems',
    STA_06_18: 'Accessibility barriers in applying',
    STA_06_15: 'Operational demands (overtime/travel)',
  };
  const shortMapFr: Record<string, string> = {
    STA_06_1: 'Aucune possibilité de promotion',
    STA_06_16: 'Processus de demande trop lourd',
    STA_06_17: 'Processus de dotation trop longs',
    STA_06_3: 'Postes perçus comme réservés d’avance',
    STA_06_2: 'Manque de confiance envers l’équité',
    STA_06_13: 'Exigences linguistiques non satisfaites',
    STA_06_10: 'Crainte de perdre ses mesures d’adaptation',
    STA_06_12: 'Crainte des problèmes de paye Phénix',
    STA_06_18: 'Obstacles liés à l’accessibilité',
    STA_06_15: 'Exigences opérationnelles (heures sup./voyages)',
  };

  return expandedData.snpsWhyNotApply
    .filter((r) => barrierCodes.has(r.code))
    .map((r) => ({
      code: r.code,
      label: lang === 'fr' ? shortMapFr[r.code] || r.reasonFr : shortMapEn[r.code] || r.reasonEn,
      fullLabel: lang === 'fr' ? r.reasonFr : r.reasonEn,
      pwdPct: r.pwdPct,
      nonPwdPct: r.nonPwdPct,
      gapPP: Number((r.pwdPct - r.nonPwdPct).toFixed(1)),
    }))
    .sort((a, b) => b.pwdPct - a.pwdPct);
}

export function getNcrConcentration() {
  const total = expandedData.workforceRegions.reduce((acc, r) => acc + r.count, 0);
  const ncrRow = expandedData.workforceRegions.find((r) => /National Capital Region/i.test(r.regionEn));
  const ncrCount = ncrRow?.count ?? 0;
  const ncrPct = total > 0 ? Number(((ncrCount / total) * 100).toFixed(1)) : 0;
  return { total, ncrCount, ncrPct, outsideNcrCount: Math.max(0, total - ncrCount) };
}

export function getSurveyVsFormalReality(snapshot: GcEquitySnapshot, lang: Language) {
  const totalStaff = expandedData.workforceTenureHistory.at(-1)?.total ?? 345282;
  const discPct = snapshot.publicServiceBenchmark.psesAll?.Q65 ?? 9;
  const harPct = snapshot.publicServiceBenchmark.psesAll?.Q58 ?? 12;
  const estDiscEmployees = Math.round((totalStaff * discPct) / 100);
  const estHarEmployees = Math.round((totalStaff * harPct) / 100);
  const latestHazard = snapshot.hazardOccurrences?.timeline?.at(-1);
  const formalOccurrences2024 = latestHazard?.totalOccurrences ?? 2436;
  const formalDiscLinked2024 = latestHazard?.discriminationLinked ?? 449;
  const recourseIndexCases = snapshot.recourseSummary?.totalCases ?? 182;

  return {
    totalStaff,
    discPct,
    harPct,
    estDiscEmployees,
    estHarEmployees,
    formalOccurrences2024,
    formalDiscLinked2024,
    recourseIndexCases,
    ratioDiscSurveyToFormal: formalDiscLinked2024 > 0 ? Math.round(estDiscEmployees / formalDiscLinked2024) : 0,
    plainSummary:
      lang === 'fr'
        ? `Dans le sondage 2024, ${discPct} % du personnel (environ ${estDiscEmployees.toLocaleString('fr-CA')} personnes) déclare avoir vécu de la discrimination — mais seuls ${formalDiscLinked2024.toLocaleString('fr-CA')} incidents officiels liés à la discrimination ont été consignés par les employeurs (un rapport d’environ ${Math.round(estDiscEmployees / Math.max(1, formalDiscLinked2024))} pour 1).`
        : `In the 2024 employee survey, ${discPct}% of staff (roughly ${estDiscEmployees.toLocaleString()} employees) reported experiencing discrimination — yet employers recorded only ${formalDiscLinked2024.toLocaleString()} formal discrimination-linked workplace occurrences (roughly ${Math.round(estDiscEmployees / Math.max(1, formalDiscLinked2024))} survey reports for every 1 formal employer record).`,
  };
}
