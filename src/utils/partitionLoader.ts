/**
 * Lazy-loaded normalized partition client + pure analytical helpers for
 * GC Equity Interactive Data Matrix static GitHub Pages partitions.
 *
 * Rules enforced:
 *  - Missing / suppressed values NEVER become 0.
 *  - Employer regimes (CAF Military, DND Civilian, Separate Agencies, CPA) are strictly separated.
 *  - Filtered CSV downloads preserve RFC-4180 quoting and exact published values.
 */
import { Language } from '../types/equity';

export type PartitionFile =
  | 'manifest.json'
  | 'pses-history.json'
  | 'snps-complete.json'
  | 'staffing-outcomes.json'
  | 'workforce-leadership.json'
  | 'austerity-fte.json'
  | 'specialized-employers.json'
  | 'justice-accountability.json'
  | 'coverage-register.json'
  | 'additional-evidence.json'
  | 'gc-equity-complete.json'
  | 'recent-updates-2026.json'
  | 'historic-pses-bundle.json';

export interface PartitionManifest {
  schemaVersion: string;
  generatedAt: string;
  sourceRepo: string;
  beforeExpansion: {
    snapshotDate: string;
    collections: number;
    organizations: number;
    psesMainQuestions: number;
    snpsMainQuestions: number;
  };
  afterExpansion: {
    normalizedPartitions: number;
    totalSubstantiveDatasetsIntegrated: number;
    organizationsCoreMatrix: number;
    organizationsPboQuarterly: number;
    organizationsBranchCoverage: number;
    organizationsNetworkTracker: number;
    eligibleRegisterEntriesTracked: number;
    requirementsTracked: number;
    requirementsFull: number;
    requirementsPartial: number;
    requirementsHeld: number;
    requirementsAcquisitionRequired: number;
    totalNormalizedRecords: number;
  };
  partitions: Array<{
    file: string;
    bytes: number;
    sha256: string;
  }>;
  reconciliations: Array<{
    check: string;
    sourceId: string;
    period: string;
    value: number | null;
    status: string;
  }>;
}

export interface AusterityFtePartition {
  partitionId: string;
  version: string;
  populationScope: string;
  sourceIds: string[];
  pboOrgsCount: number;
  pboQuartersCount: number;
  pboLatestQuarter: string;
  pboNationalTimeline: Array<{
    quarter: string;
    indeterminate: number;
    term: number;
    casual: number;
    student: number;
    totalHeadcount: number;
    totalFte: number;
  }>;
  pboTopOrgChanges: Array<{
    orgEn: string;
    orgFr: string;
    latestQuarter: string;
    prevQuarter: string;
    latestTotal: number;
    prevYearTotal: number;
    changeCount: number;
    changePct: number | null;
    termChangeCount: number;
  }>;
  infobaseLatestYear: string;
  infobaseTotalProgramRows: number;
  infobaseDataSha256: string | null;
  infobaseAnnualFteTotals: Array<{
    fiscalYear: string;
    totalActualFte: number;
    programCount: number;
  }>;
  infobaseOrgForecasts: Array<{
    orgEn: string;
    orgFr: string;
    actualFte: number;
    plannedYr1: number;
    plannedYr2: number;
    plannedYr3: number;
    plannedDeltaFte: number;
    plannedDeltaPct: number | null;
    programs: number;
  }>;
  safeCutsRowCount: number;
}

export interface SpecializedEmployerRow {
  organizationEn: string;
  organizationFr: string;
  employerRegimeEn: string;
  employerRegimeFr: string;
  period: string;
  groupEn: string;
  groupFr: string;
  representationPct: number | null;
  wfaPct: number | null;
  gapPP: number | null;
  sourceId: string;
}

export interface SpecializedEmployersPartition {
  partitionId: string;
  version: string;
  populationScope: string;
  sourceIds: string[];
  records: SpecializedEmployerRow[];
  cseHistory: Array<{ period: string; groupEn: string; groupFr: string; pct: number; sourceId: string }>;
  csisHistory: Array<{ period: string; groupEn: string; groupFr: string; pct: number; sourceId: string }>;
  cspsHistory: Array<{ period: string; groupEn: string; groupFr: string; pct: number; sourceId: string }>;
  nrcHistory: Array<{
    year: number;
    workforceTotal: number | null;
    groupEn: string;
    groupFr: string;
    representationPct: number;
    lmaPct: number | null;
    diffPeople: number | null;
    benchmark: string;
    sourceUrl: string;
  }>;
  heldSourcesExcludedFromCharts: Array<{ sourceId: string; status: string; reason: string }>;
}

export interface StaffingOutcomesPartition {
  partitionId: string;
  version: string;
  populationScope: string;
  sourceIds: string[];
  specialStudies: Array<{
    sourceId: string;
    studyEn: string;
    studyFr: string;
    table: string;
    groupEn: string;
    groupFr: string;
    metric1Label: string;
    metric1Value: number | null;
    metricLastLabel: string;
    metricLastValue: number | null;
    unit: string;
  }>;
  equityFunnel: Array<{
    fiscalYear: string;
    stageEn: string;
    stageFr: string;
    groupEn: string;
    groupFr: string;
    pct: number;
  }>;
  internalMobility: Array<{
    fiscalYear: string;
    activity: string;
    scope: string;
    count: number;
    population: string;
  }>;
  regionalHiring: Array<{
    measureId: string;
    fiscalYear: string;
    regionId: string;
    regionEn: string;
    regionFr: string;
    value: number;
    unit: string;
  }>;
  jobAdsAndPriority: Array<{
    period: string;
    categoryEn: string;
    categoryFr: string;
    measureEn: string;
    measureFr: string;
    value: number;
    sourceId: string;
  }>;
  studentRecruitmentByProgram: Array<{
    fiscalYear: string;
    programEn: string;
    programFr: string;
    count: number;
  }>;
  appointmentsByGroupSex: Array<{
    fiscalYear: string;
    groupEn: string;
    groupFr: string;
    sexEn: string;
    sexFr: string;
    measureEn: string;
    pct: number;
  }>;
  staffingFlowsByYear: Array<{
    fiscalYear: string;
    flowEn: string;
    flowFr: string;
    total: number;
    orgCount: number;
  }>;
}

export interface PsesHistoryPartition {
  partitionId: string;
  version: string;
  populationScope: string;
  sourceIds: string[];
  legacyBaselines: Array<{
    sourceId: string;
    year: number;
    orgEn: string;
    orgFr: string;
    question: string;
    questionEn: string;
    questionFr: string;
    value: number;
    respondents: number | null;
  }>;
  legacyYearsCovered: number[];
  legacyTotalRows: number;
  branchCoverage: Array<{
    orgEn: string;
    orgFr: string;
    branchesCount: number;
    publishedComparisons: number;
    possibleComparisons: number;
    coveragePct: number;
  }>;
  branchTotalOrganizations: number;
  branchTotalUnits: number;
  suppressionSummary: {
    occupationPublishedCells: number;
    occupationSuppressedCells: number;
    occupationSuppressedPct: number;
    workplaceClimateSuppressedCells: number;
    branchPublishedComparisons: number;
    branchPossibleComparisons: number;
  };
}

export interface SnpsCompletePartition {
  partitionId: string;
  version: string;
  populationScope: string;
  sourceIds: string[];
  historicalCycles: Array<{
    year: number;
    datasetEn: string;
    datasetFr: string;
    sourceId: string;
    orgCount: number;
    totalResponses: number;
    rows: number;
  }>;
  historicalTotalRows: number;
  contextualDemographics2025: Array<{
    sourceId: string;
    year: number;
    dimensionEn: string;
    dimensionFr: string;
    groupEn: string;
    groupFr: string;
    question: string;
    measureEn: string;
    measureFr: string;
    value: number;
    weightedN: number | null;
  }>;
  occupationalBarriers2025: Array<{
    sourceId: string;
    dimensionEn: string;
    dimensionFr: string;
    groupEn: string;
    groupFr: string;
    question: string;
    measureEn: string;
    measureFr: string;
    value: number;
    weightedN: number | null;
  }>;
  staffingStages2025: Array<{
    groupEn: string;
    code: string;
    stageEn: string;
    stageFr: string;
    pct: number;
    respondents: number;
  }>;
}

export interface WorkforceLeadershipPartition {
  partitionId: string;
  version: string;
  populationScope: string;
  sourceIds: string[];
  eeSnapshot2024to2025RowCount: number;
  executiveByLevelRep: Array<{ group: string; level: string; pct: number }>;
  salaryDistributions: Array<{ table: string; groupOrBand: string; column: string; pct: number }>;
  subgroupRepresentation: Array<{ table: string; subgroup: string; metric: string; value: number }>;
  occupationalGroupRep: Array<{ occupation: string; metric: string; value: number }>;
  youthAgeProfile: Array<{ universe: string; ageBand: string; year: number; employees: number; sourceId: string }>;
}

export interface JusticeAccountabilityPartition {
  partitionId: string;
  version: string;
  populationScope: string;
  sourceIds: string[];
  dtaIntersectionalPublicService: Array<{
    orgEn: string;
    orgFr: string;
    groupEn: string;
    groupFr: string;
    requestedPct: number | null;
    responses: number | null;
    implementedPct: number | null;
    satisfiedPct: number | null;
    comfortablePct: number | null;
  }>;
  dtaIntersectionalDeptCount: number;
  dtaIntersectionalTotalRows: number;
  recourseMeta: {
    sourcePage: string;
    lastReviewed: string;
    totalCases: number;
  };
  recourseCases: Array<{
    id: string;
    citation: string;
    forum: string;
    year: string;
    grounds: string[];
    outcome: string;
    summaryEn: string;
    url: string;
  }>;
  auditFindings: Array<{
    sourceId: string;
    reportEn: string;
    reportFr: string;
    section: string;
    excerpt: string;
  }>;
  htmlReportIndicators: Array<{
    sourceId: string;
    reportEn: string;
    reportFr: string;
    table: string;
    rowLabel: string;
    firstMetric: string;
    latestMetric: string;
  }>;
  callToActionOrgCount: number;
  employeeNetworkTracker: {
    sourceUrl: string;
    totals: {
      organizationsAudited: number;
      withFundingDocumented: number;
      withConsultationDocumented: number;
      withDocumentedSupport: number;
      withPartialOnly: number;
      insufficientPublicEvidenceOnly: number;
    };
    organizations: Array<{
      organizationEn: string;
      organizationFr: string;
      hasFunding: boolean;
      hasConsultation: boolean;
      hasBaseline: boolean;
      hasLaterReport: boolean;
      documentedCount: number;
      partialCount: number;
      insufficientCount: number;
      totalIndicators: number;
    }>;
  };
  heldSources: Array<{ sourceId: string; status: string; reason: string }>;
}

export interface CoverageSourceEntry {
  id: string;
  name: string;
  family: string;
  period: string | null;
  publisher: string | null;
  sourceUrl: string | null;
  hostedPaths: string[];
  verified: string | null;
  gcEquityStatus: string;
  matrixStatus: 'loaded' | 'partial' | 'citation_only' | 'held' | 'not_published';
  partition: string | null;
  holdReason: string | null;
}

export interface RequirementCoverageEntry {
  id: string;
  domain: string;
  topPriority: boolean;
  title: string;
  candidateSourceIds: string[];
  loadedSourceIds: string[];
  heldSourceIds: string[];
  partition: string | null;
  status: 'full' | 'partial' | 'held' | 'acquisition_required' | 'absent';
  note: string;
}

export interface CoverageRegisterPartition {
  partitionId: string;
  version: string;
  registerAsOf: string;
  sourceCounts: {
    eligibleTotal: number;
    loaded: number;
    partial: number;
    citation_only: number;
    held: number;
    not_published: number;
  };
  requirementCounts: {
    total: number;
    full: number;
    partial: number;
    held: number;
    acquisition_required: number;
    absent: number;
  };
  eligibleSources: CoverageSourceEntry[];
  requirements178: RequirementCoverageEntry[];
  holdsCount: number;
}

export interface AdditionalEvidencePartition {
  partitionId: string;
  version: string;
  generatedAt: string;
  populationScope: string;
  sourceIds: string[];
  disabilityMultiMeasure: Array<{
    code: string;
    groupEn: string;
    groupFr: string;
    discriminationQ65Pct: number | null;
    harassmentQ58Pct: number | null;
    safeComplainQ42Pct: number | null;
    speakRacismQ24Pct: number | null;
    responses: number | null;
    sourceId: string;
  }>;
  racializedOriginSubgroups: Array<{
    code: string;
    groupEn: string;
    groupFr: string;
    discriminationQ65Pct: number | null;
    responses: number | null;
    rateStatus: string;
    sourceId: string;
  }>;
  officialLanguageByPosition: Array<{
    code: string;
    positionEn: string;
    positionFr: string;
    freeInMeetingsQ02Pct: number | null;
    safeComplainQ42Pct: number | null;
    responses: number | null;
    sourceId: string;
  }>;
  occupationDiscrim2022: {
    totalGroups: number;
    publishedCount: number;
    suppressedCount: number;
    rows: Array<{
      code: string;
      occupationEn: string;
      occupationFr: string;
      discriminationPct: number | null;
      responses: number | null;
      status: string;
      sourceId: string;
    }>;
  };
  youthHiring2025: Array<{
    fiscalYear: string;
    hireTypeEn: string;
    hireTypeFr: string;
    ageGroupEn: string;
    ageGroupFr: string;
    count: number;
    sourceId: string;
  }>;
  nrcSeparateAgency: {
    employerRegimeEn: string;
    employerRegimeFr: string;
    representation: Array<{
      year: number;
      workforceTotal: number | null;
      groupEn: string;
      groupFr: string;
      representationPct: number | null;
      lmaPct: number | null;
      diffPeople: number | null;
      benchmark: string;
      sourceUrl: string;
    }>;
    staffing: Array<{
      fiscalYear: string;
      groupEn: string;
      groupFr: string;
      actionEn: string;
      actionFr: string;
      totalActions: number | null;
      groupCount: number | null;
      groupSharePct: number | null;
      lmaPct: number | null;
      diffPeople: number | null;
      sourceUrl: string;
    }>;
  };
  ageTenureHistory: {
    edition: string;
    withheldYears: string[];
    snapshots: Array<{
      snapshotDate: string;
      year: number;
      totalEmployees: number | null;
      womenPct: number | null;
      indigenousPct: number | null;
      disabilityPct: number | null;
      racializedPct: number | null;
      rows: Array<{
        tenureId: string;
        tenureEn: string;
        tenureFr: string;
        ageBandEn: string;
        ageBandFr: string;
        allCount: number | null;
        womenSharePct: number | null;
        indigenousSharePct: number | null;
        disabilitySharePct: number | null;
        racializedSharePct: number | null;
      }>;
    }>;
  };
  convergingEvidence: {
    totalTests: number;
    significantAtP05: number;
    expectedByChance: number;
    statisticallyClearCount: number;
    clearQThreshold: number;
    minOrgsRule: number;
    surveyAgreementByGroup: Record<string, { n: number; r: number; p: number }>;
    topClearPairs: Array<{
      metricA: string;
      metricAEn: string;
      metricAFr: string;
      sourceA: string;
      metricB: string;
      metricBEn: string;
      metricBFr: string;
      sourceB: string;
      orgCount: number;
      r: number;
      pValue: number;
      qValue: number;
    }>;
    groupAgreements: Array<{
      groupKey: string;
      orgsWithBoth: number;
      psesThresholdPct: number | null;
      snpsThresholdPct: number | null;
      highAgreementOrgs: Array<{
        id: string;
        nameEn: string;
        nameFr: string;
        psesPct: number | null;
        snpsPct: number | null;
        repChangePP: number | null;
      }>;
    }>;
  };
}

export interface GcEquityCompletePartition {
  partitionId: string;
  version: string;
  generatedAt: string;
  bilingualByRegion: Array<{
    regionEn: string;
    regionFr: string;
    bilingualCount: number | null;
    bilingualPct: number | null;
    englishEssentialPct: number | null;
    frenchEssentialPct: number | null;
    eitherEssentialPct: number | null;
    totalPositions: number | null;
  }>;
  bilingualByGroup: Array<{
    groupEn: string;
    groupFr: string;
    bilingualCount: number | null;
    bilingualPct: number | null;
    englishEssentialPct: number | null;
    frenchEssentialPct: number | null;
    eitherEssentialPct: number | null;
    totalPositions: number | null;
  }>;
  regionalWorkforce: {
    year: string;
    totalEmployees: number;
    regions: Array<{
      regionEn: string;
      regionFr: string;
      employees: number;
      sharePct: number;
    }>;
  };
  departmentAverageAges: {
    year: string;
    count: number;
    departments: Array<{
      orgEn: string;
      orgFr: string;
      avgAge: number;
      year: string;
    }>;
  };
  orgSizeClimate: Array<{
    sizeEn: string;
    sizeFr: string;
    safeSpeakRacismPct: number | null;
    harassmentPct: number | null;
    discriminationPct: number | null;
    responses: number | null;
  }>;
  generationalTimeline: Array<{
    year: number;
    total: number;
    under35Pct: number | null;
    age35to54Pct: number | null;
    age55plusPct: number | null;
    under35Count: number;
  }>;
  ageTenure2024: Array<{
    bandEn: string;
    bandFr: string;
    indeterminateAll: number | null;
    termAll: number | null;
    indeterminateRacializedPct: number | null;
    termRacializedPct: number | null;
    indeterminateIndigenousPct: number | null;
    termIndigenousPct: number | null;
    indeterminateDisabilityPct: number | null;
    termDisabilityPct: number | null;
    termShareAllPct: number | null;
  }>;
  staffingByCommunity2025: {
    racializedSubgroups: Array<{
      groupEn: string;
      groupFr: string;
      experiencedBiasPct: number | null;
      processesReduceBiasPct: number | null;
      fairMeritPct: number | null;
      transparentPct: number | null;
      responses: number | null;
    }>;
    indigenousSubgroups: Array<{
      groupEn: string;
      groupFr: string;
      experiencedBiasPct: number | null;
      processesReduceBiasPct: number | null;
      fairMeritPct: number | null;
      transparentPct: number | null;
      responses: number | null;
    }>;
    disabilityTypes: Array<{
      groupEn: string;
      groupFr: string;
      experiencedBiasPct: number | null;
      processesReduceBiasPct: number | null;
      fairMeritPct: number | null;
      transparentPct: number | null;
      responses: number | null;
    }>;
    sexualOrientation: Array<{
      groupEn: string;
      groupFr: string;
      experiencedBiasPct: number | null;
      processesReduceBiasPct: number | null;
      fairMeritPct: number | null;
      transparentPct: number | null;
      responses: number | null;
    }>;
    genderIdentity: Array<{
      groupEn: string;
      groupFr: string;
      experiencedBiasPct: number | null;
      processesReduceBiasPct: number | null;
      fairMeritPct: number | null;
      transparentPct: number | null;
      responses: number | null;
    }>;
  };
  executivePopulationTimeline: Array<{
    year: number;
    ex01: number;
    ex02: number;
    ex03: number;
    ex04: number;
    ex05: number;
    total: number;
  }>;
  executiveLevels2025?: {
    asOf: string;
    overallExecutiveAvailability: {
      women: number | null;
      indigenous: number | null;
      disability: number | null;
      racialized: number | null;
    };
    levels: Array<{
      level: string;
      total: number | null;
      womenCount: number | null;
      womenPct: number | null;
      indigenousCount: number | null;
      indigenousPct: number | null;
      disabilityCount: number | null;
      disabilityPct: number | null;
      racializedCount: number | null;
      racializedPct: number | null;
    }>;
  };
  careerJourney2025?: Array<{
    groupEn: string;
    groupFr: string;
    availabilityPct: number | null;
    representationPct: number | null;
    hiresSharePct: number | null;
    promotionsSharePct: number | null;
    separationsSharePct: number | null;
    executiveRepPct: number | null;
    executiveAvailabilityPct: number | null;
    timeline: Array<{
      period: string;
      hiresPct: number | null;
      promotionsPct: number | null;
      separationsPct: number | null;
    }>;
  }>;
  staffingBarrierStages2025?: {
    stages: Array<{
      code: string;
      stageEn: string;
      stageFr: string;
      overallPct: number | null;
      respondents: number | null;
    }>;
    byGroup: Array<{
      dimensionEn: string;
      dimensionFr: string;
      groupEn: string;
      groupFr: string;
      respondents: number | null;
      stages: Record<string, number | null>;
    }>;
  };
  staffingGrounds2025?: {
    organizationsCount: number;
    nationalSummary: Array<{
      code: string;
      groundEn: string;
      groundFr: string;
      weightedPct: number | null;
      organizationsReported: number;
      respondents: number | null;
    }>;
    byOrganization: Array<{
      orgEn: string;
      orgFr: string;
      respondents: number | null;
      grounds: Array<{
        code: string;
        groundEn: string;
        groundFr: string;
        pct: number;
      }>;
    }>;
  };
  callToActionComparisons?: {
    documents: {
      letters2021: number;
      selfAssessments2024: number;
      both: number;
    };
    reporting: Array<{
      key: string;
      labelEn: string;
      labelFr: string;
      letters2021: number;
      selfAssessments2024: number;
      bothDocuments: number;
    }>;
    comparisons: Array<{
      featureKey: string;
      actionEn: string;
      actionFr: string;
      outcomeKey: string;
      outcomeEn: string;
      outcomeFr: string;
      orgsWithAction: number;
      orgsWithoutAction: number;
      avgWithAction: number | null;
      avgWithoutAction: number | null;
      differencePts: number | null;
      pValue: number | null;
      consistentAcrossSizes: boolean;
      evidenceLevel: string;
    }>;
  };
}

export interface RecentUpdates2026Partition {
  partitionId: string;
  version: string;
  generatedAt: string;
  careerByService2024: {
    sourceLabelEn: string;
    sourceLabelFr: string;
    sourceUrl: string;
    noteEn: string;
    noteFr: string;
    questions: Array<{ en: string; fr: string }>;
    serviceBands: Array<{ en: string; fr: string }>;
    organizations: Array<{ en: string; fr: string }>;
    rows: Array<{
      questionEn: string;
      questionFr: string;
      orgEn: string;
      orgFr: string;
      serviceBandEn: string;
      serviceBandFr: string;
      agreedPct: number | null;
      responses: number | null;
    }>;
  };
  workArrangementDiscrimination2024: {
    sourceLabelEn: string;
    sourceLabelFr: string;
    sourceUrl: string;
    rows: Array<{
      dimension: 'work_arrangement' | 'shift_work';
      categoryEn: string;
      categoryFr: string;
      discriminationPct: number | null;
      responses: number | null;
    }>;
  };
  ageExperiences2024: {
    sourceLabelEn: string;
    sourceLabelFr: string;
    sourceUrl: string;
    rows: Array<{
      order: number;
      ageGroupEn: string;
      ageGroupFr: string;
      harassmentPct: number | null;
      discriminationPct: number | null;
      responses: number | null;
    }>;
  };
  cafMilitaryMetrics: {
    employerRegimeEn: string;
    employerRegimeFr: string;
    attritionPeriod: string;
    attritionSourceUrl: string;
    womenSnapshotDate: string;
    womenSourceUrl: string;
    regularForceDepartureByService: Array<{
      yearsOfServiceEn: string;
      yearsOfServiceFr: string;
      womenCount2019_20: number | null;
      womenDeparturePct: number | null;
      menCount2019_20: number | null;
      menDeparturePct: number | null;
    }>;
    primaryReserveDepartureByService: Array<{
      yearsOfServiceEn: string;
      yearsOfServiceFr: string;
      womenCount2019_20: number | null;
      womenDeparturePct: number | null;
      menCount2019_20: number | null;
      menDeparturePct: number | null;
    }>;
    womenByComponent: Array<{
      groupEn: string;
      groupFr: string;
      womenPct: number | null;
    }>;
    womenByEnvironment: Array<{
      groupEn: string;
      groupFr: string;
      womenPct: number | null;
    }>;
  };
}

export interface HistoricFederalMetric {
  id: string;
  code: string;
  category: 'safety' | 'trust' | 'career' | 'culture' | 'wellbeing';
  direction: 'higher_better' | 'lower_better';
  labelEn: string;
  labelFr: string;
  shortEn: string;
  shortFr: string;
  noteEn: string;
  noteFr: string;
  values: Record<string, number | null>;
  earlierBaseline?: {
    year: number;
    value: number | null;
    windowEn: string;
    windowFr: string;
  };
}

export interface HistoricEquityTopic {
  id: string;
  direction: 'higher_better' | 'lower_better';
  labelEn: string;
  labelFr: string;
  noteEn: string;
  noteFr: string;
  series: Array<{
    groupId: string;
    labelEn: string;
    labelFr: string;
    values: Record<string, number | null>;
  }>;
}

export interface HistoricOrgTrendRow {
  deptId: string | null;
  orgEn: string;
  orgFr: string;
  employees: number | null;
  metrics: Record<string, Record<string, number | null>>;
}

export interface HistoricPsesBundlePartition {
  partitionId: string;
  version: string;
  generatedAt: string;
  yearsCovered: number[];
  orgCount: number;
  federalLongSpan: HistoricFederalMetric[];
  equityGroupHistory: HistoricEquityTopic[];
  orgTrends2019to2024: HistoricOrgTrendRow[];
  leadershipPerceptionGap: Array<{
    labelEn: string;
    labelFr: string;
    execPct: number | null;
    managerPct: number | null;
    employeePct: number | null;
    gapPP: number | null;
    reportingOrgs: number | null;
  }>;
  frontlineOccupations: Array<{
    code: string;
    labelEn: string;
    labelFr: string;
    discriminationPct: number | null;
    harassmentPct: number | null;
    respondents: number | null;
  }>;
  earlierAnchors: Array<{
    id: string;
    labelEn: string;
    labelFr: string;
    y2011: number | null;
    y2019: number | null;
    y2022: number | null;
    y2024: number | null;
    direction: 'higher_better' | 'lower_better';
  }>;
}

const partitionCache = new Map<string, Promise<unknown>>();

const PARTITION_IMPORTERS: Partial<Record<PartitionFile, () => Promise<{ default: unknown }>>> = {
  'recent-updates-2026.json': () => import('../data/partitions/recent-updates-2026.json'),
  'historic-pses-bundle.json': () => import('../data/partitions/historic-pses-bundle.json'),
};

export function getPartitionUrl(file: PartitionFile): string {
  const base =
    typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL
      ? import.meta.env.BASE_URL
      : '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}data/partitions/${file}`;
}

export function fetchPartition<T>(file: PartitionFile): Promise<T> {
  if (!partitionCache.has(file)) {
    const importer = PARTITION_IMPORTERS[file];
    const req = importer
      ? importer().then((mod) => mod.default as T)
      : fetch(getPartitionUrl(file)).then((res) => {
          const contentType = res.headers.get('content-type') || '';
          if (!res.ok || !contentType.includes('application/json')) {
            throw new Error(`PARTITION_UNAVAILABLE:${file}`);
          }
          return res.json() as Promise<T>;
        });
    partitionCache.set(file, req);
  }
  return partitionCache.get(file) as Promise<T>;
}

/**
 * Suppression-safe formatter: NEVER treats missing/null/undefined as zero.
 */
export function formatCellValue(
  value: number | null | undefined,
  unit: '%' | 'pp' | 'count' = '%',
  lang: Language = 'en'
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return lang === 'fr' ? 'Supprimé / Non publié' : 'Suppressed / Not published';
  }
  if (unit === '%') return `${value.toFixed(1)}%`;
  if (unit === 'pp') return `${value > 0 ? '+' : ''}${value.toFixed(1)} pts`;
  return Math.round(value).toLocaleString(lang === 'fr' ? 'fr-CA' : 'en-CA');
}

export type EmployerRegimeKey = 'caf_military' | 'dnd_civilian' | 'separate_agencies' | 'cpa_departmental';

/**
 * Strictly separates employer populations so military, civilian DND,
 * separate agencies (CSE, CSIS, NRC), and CPA employers are never mixed.
 */
export function filterEmployerRegime(
  records: SpecializedEmployerRow[],
  regime: EmployerRegimeKey
): SpecializedEmployerRow[] {
  return records.filter((r) => {
    const scope = (r.employerRegimeEn || '').toLowerCase();
    const org = (r.organizationEn || '').toLowerCase();
    if (regime === 'caf_military') {
      return scope.includes('military') || org.includes('canadian armed forces');
    }
    if (regime === 'dnd_civilian') {
      return org.includes('national defence') && !scope.includes('military');
    }
    if (regime === 'separate_agencies') {
      return scope.includes('separate agency');
    }
    return (
      !scope.includes('military') &&
      !scope.includes('separate agency') &&
      !org.includes('national defence')
    );
  });
}

export function summarizePboContraction(
  timeline: AusterityFtePartition['pboNationalTimeline']
): {
  peakQuarter: string;
  peakHeadcount: number;
  latestQuarter: string;
  latestHeadcount: number;
  deltaFromPeak: number;
  deltaPctFromPeak: number;
  termPeak: number;
  termLatest: number;
  termDeltaFromPeak: number;
} | null {
  if (!timeline || timeline.length === 0) return null;
  let peak = timeline[0];
  let termPeak = timeline[0].term;
  for (const pt of timeline) {
    if (pt.totalHeadcount > peak.totalHeadcount) peak = pt;
    if (pt.term > termPeak) termPeak = pt.term;
  }
  const latest = timeline[timeline.length - 1];
  const deltaFromPeak = latest.totalHeadcount - peak.totalHeadcount;
  const deltaPctFromPeak =
    peak.totalHeadcount > 0 ? Number(((deltaFromPeak / peak.totalHeadcount) * 100).toFixed(1)) : 0;
  return {
    peakQuarter: peak.quarter,
    peakHeadcount: peak.totalHeadcount,
    latestQuarter: latest.quarter,
    latestHeadcount: latest.totalHeadcount,
    deltaFromPeak,
    deltaPctFromPeak,
    termPeak,
    termLatest: latest.term,
    termDeltaFromPeak: latest.term - termPeak,
  };
}

export function filterRequirements(
  reqs: RequirementCoverageEntry[],
  opts: {
    status?: string;
    domain?: string;
    search?: string;
    topPriorityOnly?: boolean;
  }
): RequirementCoverageEntry[] {
  const q = (opts.search || '').trim().toLowerCase();
  return reqs.filter((r) => {
    if (opts.status && opts.status !== 'all' && r.status !== opts.status) return false;
    if (opts.domain && opts.domain !== 'all' && r.domain !== opts.domain) return false;
    if (opts.topPriorityOnly && !r.topPriority) return false;
    if (q) {
      const hay = `${r.id} ${r.title} ${r.domain} ${r.candidateSourceIds.join(' ')} ${r.note}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function filterEligibleSources(
  sources: CoverageSourceEntry[],
  opts: {
    status?: string;
    family?: string;
    search?: string;
  }
): CoverageSourceEntry[] {
  const q = (opts.search || '').trim().toLowerCase();
  return sources.filter((s) => {
    if (opts.status && opts.status !== 'all' && s.matrixStatus !== opts.status) return false;
    if (opts.family && opts.family !== 'all' && s.family !== opts.family) return false;
    if (q) {
      const hay = `${s.id} ${s.name} ${s.family} ${s.publisher || ''} ${s.holdReason || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export { buildCsvFromRows, triggerCsvDownload } from './csvDownload';
