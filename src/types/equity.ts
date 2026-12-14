export type Language = 'en' | 'fr';

export type IdentityGroupKey =
  | 'all'
  | 'woman'
  | 'ind'
  | 'pwd'
  | 'rac'
  | 'black'
  | 'lgbt';

export type ViewTab = 'matrix' | 'barriers' | 'timelines' | 'branches';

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
    departmentCount: number;
    departmentsWithPses: number;
    departmentsWithSnps: number;
    departmentsWithBranches: number;
    departmentsWithHistory: number;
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
}

export interface DashboardFilters {
  identityGroup: IdentityGroupKey;
  sector: string;
  sizeBand: SizeBand;
  year: number;
  search: string;
}

export type DatasetFamily = 'tbs' | 'pses' | 'snps' | 'branch';

export interface MetricDefinition {
  id: string;
  shortLabel: string;
  shortLabelFr: string;
  label: string;
  labelFr: string;
  family: DatasetFamily;
  unit: '%' | 'pp';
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
