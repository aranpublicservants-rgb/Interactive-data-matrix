export type Language = 'en' | 'fr';

export type IdentityGroupKey =
  | 'all'
  | 'woman'
  | 'ind'
  | 'pwd'
  | 'rac'
  | 'black'
  | 'lgbt';

export type ViewTab =
  | 'overview'
  | 'datasets'
  | 'builder'
  | 'conclusions'
  | 'bias'
  | 'spatial'
  | 'predictive'
  | 'matrix'
  | 'barriers'
  | 'timelines'
  | 'branches';

export type SizeBand = 'All' | 'Large (10,000+)' | 'Medium (2,000–9,999)' | 'Small (<2,000)';

export interface RepSnapshot {
  w: number | null;
  i: number | null;
  d: number | null;
  v: number | null;
  b?: number | null;
}

export interface RepYearEntry {
  n?: number | null;
  w?: number | null;
  wWfa?: number | null;
  i?: number | null;
  iWfa?: number | null;
  d?: number | null;
  dWfa?: number | null;
  v?: number | null;
  vWfa?: number | null;
  b?: number | null;
}

export interface BranchGapRow {
  branchId: string;
  branchEn: string;
  branchFr: string;
  group: string;
  groupPct: number;
  otherPct: number;
  groupN: number;
  otherN: number;
  gapPP: number;
}

export interface BranchSummary {
  slug: string;
  branchesCount: number;
  comparisons: number;
  maxGapPP: number | null;
  maxGapBranch: string | null;
  maxGapGroup: string | null;
  meanGapPP: number | null;
  maxAbsGapPP: number | null;
  rows: BranchGapRow[];
}

export interface DepartmentCta {
  letterCommitments: number;
  surveyActions: number;
  totalActions: number;
  chgIndigenous2125: number | null;
  chgVisibleMin2125: number | null;
  chgDisability2125: number | null;
  chgBlack2125: number | null;
  yoyQ52: number | null;
  yoyQ65: number | null;
  pscChg: number | null;
  hasSelfIdAction: boolean;
  hasBiasTraining: boolean;
  hasSponsorship: boolean;
  hasRecourseAction: boolean;
}

export interface DepartmentPlan2026 {
  totalMentions: number;
  indicatorTargets: number;
  url: string;
  byTheme: number[];
}

export interface PsesTrendEntry {
  y2019: number | null;
  y2020: number | null;
  y2022: number | null;
  y2024: number | null;
  chg: number | null;
}

export interface DtaGroupSlice {
  requestedQ84: number | null;
  satisfiedQ85: number | null;
  implementedQ86: number | null;
  satisfiedMeasureQ87: number | null;
  comfortableQ88: number | null;
  n: number | null;
}

export interface DepartmentDta2024 {
  rac?: DtaGroupSlice;
  nonRac?: DtaGroupSlice;
  black?: DtaGroupSlice;
  notBlack?: DtaGroupSlice;
  racSatGapPP: number | null;
  blackSatGapPP: number | null;
}

export interface DepartmentFol2024 {
  angloQ65: number | null;
  francoQ65: number | null;
  q65GapPP: number | null;
  angloQ45: number | null;
  francoQ45: number | null;
  q45GapPP: number | null;
}

export interface DepartmentPride2024 {
  respondents: number | null;
  harassmentPct: number | null;
  harassmentGapPP: number | null;
  discriminationPct: number | null;
  discriminationGapPP: number | null;
  careerHurtPct: number | null;
  recourseSafePct: number | null;
  snps2023BiasPct: number | null;
}

export interface DepartmentRecord {
  id: string;
  name: string;
  nameFr: string;
  acronym: string;
  sector: string;
  sizeBand: string;
  employees: number | null;
  note: string;
  rep2025: RepSnapshot;
  wfa2025: Omit<RepSnapshot, 'b'> | null;
  wfaGap2025: Omit<RepSnapshot, 'b'> | null;
  repHistory: Record<string, RepYearEntry>;
  psesAll: Record<string, number> | null;
  psesGroups: Record<string, Record<string, number>> | null;
  psesYoy: Record<string, { a?: number; b?: number }> | null;
  snps2025: Record<string, Record<string, number> | string> | null;
  indSubgroups2025: {
    firstNationsPct: number | null;
    metisPct: number | null;
    inuitPct: number | null;
    totalPct: number | null;
  } | null;
  disSubgroups2024: {
    coordinationPct: number | null;
    mobilityPct: number | null;
    speechPct: number | null;
    visualPct: number | null;
    hearingPct: number | null;
    otherPct: number | null;
    totalPct: number | null;
  } | null;
  branchSummary: BranchSummary | null;
  cta?: DepartmentCta | null;
  plan2026?: DepartmentPlan2026 | null;
  psesTrend?: Record<string, PsesTrendEntry> | null;
  dta2024?: DepartmentDta2024 | null;
  fol2024?: DepartmentFol2024 | null;
  pride2024?: DepartmentPride2024 | null;
}

export interface SalaryMedianRow {
  year: number;
  all: number | null;
  nonVm: number | null;
  vm: number | null;
  black: number | null;
  indigenous: number | null;
  pwd: number | null;
}

export interface SalaryDIRow {
  year: number;
  quintile: string;
  rangeLabel: string;
  quintileLabel: string;
  diAll: number | null;
  diBlack: number | null;
  diVm: number | null;
  diNonVm: number | null;
  diIndigenous: number | null;
  diPwd: number | null;
  perBlack: number | null;
  perVm: number | null;
  perIndigenous: number | null;
  perPwd: number | null;
  perNonVm: number | null;
}

export interface PscTimelineRow {
  fiscalYear: string;
  applicants: Record<string, number | null> | null;
  appointments: Record<string, number | null> | null;
  students: Record<string, number | null> | null;
}

export interface DatasetCatalogueItem {
  id: string;
  domain: string;
  titleEn: string;
  titleFr: string;
  records: string;
  period: string;
  url: string;
}

export interface CtaComparisonRow {
  feature: string;
  outcome: string;
  nWith: number;
  nWithout: number;
  meanWith: number;
  meanWithout: number;
  difference: number;
  withinSizeGroups: number;
  p: number;
  holdsInAllSizes: boolean;
  level: string;
}

export interface IntersectionalSubgroupRow {
  groupEn: string;
  groupFr: string;
  metrics: Record<string, { pct: number | null; otherPct: number | null; gapPP: number | null }>;
}

export interface DisabilityTypeRow {
  code: string;
  labelEn: string;
  labelFr: string;
  respondents: number | null;
  q65Discrimination: number | null;
  q58Harassment: number | null;
  q42RecourseSafe: number | null;
  q24RacismSafe: number | null;
}

export interface RacializedSubgroupPsesRow {
  groupEn: string;
  q65Discrimination: number | null;
  q58Harassment: number | null;
  q42RecourseSafe: number | null;
  q45Promotion: number | null;
  q24RacismSafe: number | null;
}

export interface PrideIdentityRow {
  groupEn: string;
  q65Discrimination: number | null;
  q58Harassment: number | null;
  q42RecourseSafe: number | null;
  q45Promotion: number | null;
}

export interface ReasonNotFilingRow {
  code: string;
  reasonEn: string;
  reasonFr: string;
  racializedPct: number | null;
  blackPct: number | null;
  nonRacializedPct: number | null;
  lgbtPct: number | null;
  transPct: number | null;
}

export interface StaffingBiasStageRow {
  groupEn: string;
  groupFr: string;
  jobApplication: number | null;
  automatedScreening: number | null;
  orgScreening: number | null;
  writtenExam: number | null;
  interviews: number | null;
  referenceChecks: number | null;
  appointments: number | null;
  secondLanguage: number | null;
  securityClearance: number | null;
}

export interface RacializedExecSubgroupRow {
  groupEn: string;
  groupFr: string;
  workforceCount: number | null;
  workforceShare: number | null;
  execCount: number | null;
  execShare: number | null;
  ratio: number | null;
}

export interface PscPromotionRateRow {
  groupEn: string;
  groupFr: string;
  p2005_18: number | null;
  p2008_21: number | null;
  p2010_23: number | null;
}

export interface DtaGroupSummaryRow {
  groupEn: string;
  groupFr: string;
  requestedQ84: number | null;
  satisfiedQ85: number | null;
  implementedQ86: number | null;
  satisfiedMeasureQ87: number | null;
  comfortableQ88: number | null;
  n: number | null;
}

export interface FolFederalRow {
  regionEn: string;
  regionFr: string;
  metrics: Record<string, number | null>;
}

export interface WomenIntentionRow {
  groupEn: string;
  yesPct: number | null;
  respondents: number | null;
}

export interface FswepRow {
  fiscalYear: string;
  groupEn: string;
  appointments: number | null;
  sharePct: number | null;
}

export interface HazardOccurrencesData {
  timeline: Array<{
    year: number;
    totalOccurrences: number | null;
    discriminationLinked: number | null;
  }>;
  grounds2024: Array<{
    groundEn: string;
    groundFr: string;
    count: number | null;
  }>;
}

export interface RecourseSummaryData {
  totalCases: number;
  byBody: Array<{ body: string; count: number }>;
  byIssue: Array<{ issue: string; count: number }>;
  costs: Array<{
    typeEn: string;
    typeFr: string;
    fiscalYear: string;
    amountCad: number;
    recordType: string;
  }>;
  contractsTotalCad: number;
  contractsCount: number;
}

export interface AusterityYearRow {
  year: number;
  allEmployees?: number | null;
  womenN?: number | null;
  womenPct?: number | null;
  indN?: number | null;
  indPct?: number | null;
  pwdN?: number | null;
  pwdPct?: number | null;
  vmN?: number | null;
  vmPct?: number | null;
}

export interface GcEquitySnapshot {
  meta: {
    sourceSite: string;
    assembledFromLive: string;
    snapshotDate: string;
    periods: {
      workforce: string;
      survey: string;
      plans: string;
    };
    datasetCount?: number;
    departmentCount: number;
    departmentsWithPses: number;
    departmentsWithSnps: number;
    departmentsWithBranches: number;
    departmentsWithHistory: number;
    departmentsWithCta?: number;
    departmentsWithPlans?: number;
    departmentsWithDta?: number;
    departmentsWithFol?: number;
    departmentsWithPride?: number;
    departmentsWithPsesTrend?: number;
  };
  psesMeta: Record<string, [string, string]>;
  psesMetaFr: Record<string, string>;
  snpsMeta: Record<
    string,
    { dir: string; en: string; fr: string; base: string; base_fr: string }
  >;
  publicServiceBenchmark: {
    cpa: Record<string, number>;
    wfa: Record<string, number>;
    ex: Record<string, number | Record<string, number>>;
    exLevels: Record<string, (number | null)[]>;
    flow25: Record<string, { rep: number; h: number; p: number; s: number }>;
    hist: {
      years: number[];
      w: number[];
      i: number[];
      d: number[];
      v: number[];
    };
    psesAll: Record<string, number> | null;
    psesGroups: Record<string, Record<string, number>> | null;
    psesYoy: Record<string, { a?: number; b?: number }> | null;
    subgroups: Record<string, unknown>;
    salaryBands: (string | number)[][];
  };
  salaryMedians: SalaryMedianRow[];
  salaryDI: SalaryDIRow[];
  pscTimeline: PscTimelineRow[];
  sources: Array<{ n: string; nf: string; u: string; d: string }>;
  departments: DepartmentRecord[];
  datasetCatalogue?: DatasetCatalogueItem[];
  ctaComparisons?: CtaComparisonRow[];
  intersectionalSubgroups?: IntersectionalSubgroupRow[];
  disabilityTypes?: DisabilityTypeRow[];
  racializedSubgroupPses?: RacializedSubgroupPsesRow[];
  prideIdentities?: PrideIdentityRow[];
  reasonsNotFiling?: ReasonNotFilingRow[];
  staffingBiasStages?: StaffingBiasStageRow[];
  racializedExecSubgroups?: RacializedExecSubgroupRow[];
  pscPromotionRates?: PscPromotionRateRow[];
  dtaGroupSummary?: DtaGroupSummaryRow[];
  folFederal?: FolFederalRow[];
  womenIntentionToLeave?: WomenIntentionRow[];
  fswep?: FswepRow[];
  hazardOccurrences?: HazardOccurrencesData;
  recourseSummary?: RecourseSummaryData;
  equityUnderAusterity?: AusterityYearRow[];
}

export interface DashboardFilters {
  identityGroup: IdentityGroupKey;
  sector: string;
  sizeBand: SizeBand;
  year: number;
  search: string;
}

export type DatasetFamily = 'tbs' | 'pses' | 'snps' | 'branch' | 'cta' | 'dta' | 'fol' | 'plans';

export interface MetricDefinition {
  id: string;
  shortLabel: string;
  shortLabelFr: string;
  label: string;
  labelFr: string;
  family: DatasetFamily;
  unit: '%' | 'pp' | 'count';
  higherIsBarrier: boolean;
  description: string;
  descriptionFr: string;
}

export interface ScatterPoint {
  deptId: string;
  name: string;
  nameFr: string;
  acronym: string;
  sector: string;
  employees: number | null;
  x: number;
  y: number;
  zX: number;
  zY: number;
  isOutlier: boolean;
}

export interface CorrelationCell {
  xId: string;
  yId: string;
  r: number | null;
  rSquared: number | null;
  slope: number | null;
  intercept: number | null;
  n: number;
  pBand: 'p < 0.001' | 'p < 0.01' | 'p < 0.05' | 'n.s.' | 'insufficient';
  points: ScatterPoint[];
}

export interface IdentityBarrierRow {
  deptId: string;
  name: string;
  nameFr: string;
  acronym: string;
  sector: string;
  employees: number | null;
  allVal: number | null;
  values: Record<Exclude<IdentityGroupKey, 'all'>, number | null>;
  gaps: Record<Exclude<IdentityGroupKey, 'all'>, number | null>;
  worstGap: number | null;
  worstGroup: Exclude<IdentityGroupKey, 'all'> | null;
}

export interface SectorRollup {
  sector: string;
  deptCount: number;
  totalEmployees: number;
  avgDiscriminationQ65: number | null;
  avgHarassmentQ58: number | null;
  avgRecourseQ42: number | null;
  avgPromotionQ45: number | null;
  avgStaffingBiasSta14a: number | null;
  avgWfaGap: number | null;
  avgBranchPeakGap: number | null;
}

export type InsightCategory = 'correlation' | 'anomaly' | 'sector' | 'branch' | 'timeline';

export interface SmartInsight {
  id: string;
  category: InsightCategory;
  severity: 'critical' | 'elevated' | 'notable';
  headline: string;
  headlineFr: string;
  summary: string;
  summaryFr: string;
  statLabel: string;
  contextTag: string;
  contextTagFr: string;
  action?: {
    type: 'select_pair' | 'open_dept' | 'switch_view';
    label: string;
    labelFr: string;
    xMetricId?: string;
    yMetricId?: string;
    deptId?: string;
    view?: ViewTab;
  };
}

export interface PlainConclusion {
  id: string;
  number: number;
  domain: string;
  domainFr: string;
  severity: 'critical' | 'elevated' | 'notable';
  title: string;
  titleFr: string;
  whatItShows: string;
  whatItShowsFr: string;
  whyItMatters: string;
  whyItMattersFr: string;
  rootCause?: string;
  rootCauseFr?: string;
  forecast2030?: string;
  forecast2030Fr?: string;
  whatWorks?: string;
  whatWorksFr?: string;
  affectedDepts?: Array<{ id: string; label: string; stat: string }>;
  keyNumber: string;
  datasetSource: string;
  datasetSourceFr: string;
  action?: SmartInsight['action'];
}

export type SpatialMode = 'topography' | 'cube' | 'layers' | 'futures';

export interface SpatialNode4D {
  deptId: string;
  name: string;
  nameFr: string;
  shortLabel: string;
  sector: string;
  sectorIdx: number;
  employees: number;
  xVal: number;
  yVal: number;
  zVal: number;
  /** Normalized world coordinates in [-10, 10] x [0, 10] x [-10, 10] */
  wx: number;
  wy: number;
  wz: number;
  /** Barrier severity score in [0, 1] for visual emphasis */
  barrierIntensity: number;
  /** Layer-specific values for the Exploded 5-Layer Stack (0..1 normalized) */
  layers: {
    workforce: number;
    hiring: number;
    workplace: number;
    accommodations: number;
    branchSpike: number;
  };
  /** 4D historical trail across years (2017..2025) */
  trail: Array<{ year: number; rep: number | null; wfaGap: number | null }>;
  /** 2030 predicted values for 4D Futures mode */
  projected2030Rep: number | null;
  projected2030Disc: number | null;
  activeBarrierLayers: number;
}

export interface PolicyLevers {
  /** Hiring pace adjustment vs. 2025 baseline (-40% austerity freeze to +30% growth) */
  hiringPacePct: number;
  /** Adoption of structured interviews & bias training (0..100%) */
  biasTrainingPct: number;
  /** Duty to Accommodate & Self-ID barrier removal reform (0..100%) */
  accommodationReformPct: number;
  /** Independent, retaliation-safe complaint recourse reform (0..100%) */
  safeRecourseReformPct: number;
  /** Targeted executive sponsorship & promotion equity (0..100%) */
  execSponsorshipPct: number;
}

export interface ForecastPoint {
  year: number;
  isForecast: boolean;
  baselineRep: number;
  scenarioRep: number;
  lower95: number;
  upper95: number;
  lower80: number;
  upper80: number;
  wfaBenchmark: number | null;
  baselineDisc: number;
  scenarioDisc: number;
  baselineBias: number;
  scenarioBias: number;
  baselineRecourse: number;
  scenarioRecourse: number;
  baselineExecShare: number | null;
  scenarioExecShare: number | null;
}

export interface ScenarioSimulationResult {
  scopeLabel: string;
  scopeLabelFr: string;
  group: IdentityGroupKey;
  points: ForecastPoint[];
  historicalSlopePerYear: number;
  rSquaredFit: number;
  residualStdErr: number;
  baselineParityYear: number | 'achieved' | 'beyond_2050' | null;
  scenarioParityYear: number | 'achieved' | 'beyond_2050' | null;
  summary2030: {
    repDeltaPP: number;
    discDeltaPP: number;
    biasDeltaPP: number;
    recourseDeltaPP: number;
    execGapClosedPct: number;
    estimatedClaimsAvoidedM: number;
    estimatedSalaryGapReducedCad: number;
  };
  verdictEn: string;
  verdictFr: string;
  plainBulletsEn: string[];
  plainBulletsFr: string[];
}

export interface DepartmentBarrierProfile {
  deptId: string;
  name: string;
  nameFr: string;
  shortLabel: string;
  sector: string;
  employees: number;
  activeLayersCount: number;
  totalMeasuredLayers: number;
  flags: {
    highDiscrimination: boolean;
    highHiringBias: boolean;
    lowRecourseSafety: boolean;
    severeBranchSpike: boolean;
    steepAccommodationGap: boolean;
    underrepresentedWfa: boolean;
  };
  values: {
    q65: number | null;
    sta14a: number | null;
    q42: number | null;
    branchMaxGap: number | null;
    dtaGap: number | null;
    wfaGap: number | null;
    rep2025: number | null;
    ctaActions: number | null;
  };
  /** 2030 baseline projected discrimination if no intervention */
  projected2030Q65: number | null;
}

export type HiddenBiasCohortMode = 'ge250' | 'ge2000' | 'all';
export type HiddenBiasCorrMethod = 'pearson' | 'weighted' | 'spearman';

export type BiasTypologyKey =
  | 'Representation Illusion'
  | 'Compounded Deficit'
  | 'Pipeline Gap Only'
  | 'Aligned Baseline'
  | 'Incomplete Data';

export type InterventionTierKey = 'tier1' | 'tier2' | 'tier3' | 'tier4';

export type HiddenBiasMetricKey =
  | 'employees'
  | 'representationPct'
  | 'labourMarketGap'
  | 'discriminationPct'
  | 'harassmentPct'
  | 'recourseSafetyPct'
  | 'fairPromotionPct'
  | 'hiringBiasPct'
  | 'biasReductionTrustPct'
  | 'branchPeakGap'
  | 'accommodationGap'
  | 'officialLangGap'
  | 'ctaActionsCount'
  | 'ctaRepChange'
  | 'plan2026Targets'
  | 'silencingIndex'
  | 'unreportedHarmBurdenPct'
  | 'pocketDisparityRatio'
  | 'sizeAdjustedDiscResidual'
  | 'sectorAdjustedDiscResidual'
  | 'actionOutcomeGapScore'
  | 'staffingTrustDeficit'
  | 'systemicFrictionScore';

export interface HiddenBiasOrgRow {
  deptId: string;
  acronym: string;
  acronymFr: string;
  name: string;
  nameFr: string;
  sector: string;
  sectorFr: string;
  sizeTier: string;
  includeInMainCorr: boolean;
  employmentSharePct: number;
  employees: number | null;
  representationPct: number | null;
  labourMarketGap: number | null;
  discriminationPct: number | null;
  harassmentPct: number | null;
  recourseSafetyPct: number | null;
  fairPromotionPct: number | null;
  hiringBiasPct: number | null;
  biasReductionTrustPct: number | null;
  branchPeakGap: number | null;
  accommodationGap: number | null;
  officialLangGap: number | null;
  ctaActionsCount: number | null;
  ctaRepChange: number | null;
  plan2026Targets: number | null;
  silencingIndex: number | null;
  unreportedHarmBurdenPct: number | null;
  estAffectedEmployees: number | null;
  pocketDisparityRatio: number | null;
  actionOutcomeGapScore: number | null;
  staffingTrustDeficit: number | null;
  systemicFrictionScore: number | null;
  sizeAdjustedDiscResidual: number | null;
  sectorMeanDiscPct: number | null;
  sectorAdjustedDiscResidual: number | null;
  biasTypology: BiasTypologyKey;
  interventionTier: InterventionTierKey;
}

export interface HiddenBiasCorrResult {
  r: number | null;
  n: number;
  slope: number;
  intercept: number;
}

export interface DenominatorShiftComparison {
  xKey: HiddenBiasMetricKey;
  yKey: HiddenBiasMetricKey;
  allOrgs: HiddenBiasCorrResult;
  coreCohort: HiddenBiasCorrResult;
  workforceWeighted: HiddenBiasCorrResult;
  spearmanRank: HiddenBiasCorrResult;
  shiftDelta: number | null;
}

export type DriverOutcomeKey =
  | 'discriminationPct'
  | 'harassmentPct'
  | 'fairPromotionPct'
  | 'ctaRepChange';

export type DriverPredictorKey =
  | 'logEmployees'
  | 'representationPct'
  | 'recourseSafetyPct'
  | 'hiringBiasPct'
  | 'biasReductionTrustPct'
  | 'accommodationGap';

export interface MultivariableDriverResult {
  outcomeKey: DriverOutcomeKey;
  n: number;
  rSquared: number | null;
  sufficient: boolean;
  coefficients: Array<{
    key: DriverPredictorKey;
    beta: number;
  }>;
}
