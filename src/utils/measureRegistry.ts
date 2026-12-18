import { CorrelationCell, DepartmentRecord, MetricDefinition } from '../types/equity';

export const GC_EQUITY_SOURCES_BASE =
  'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/sources.html';

/** Verified SHA-256 hashes from GC Equity data manifest (checked by measureRegistry.test.ts) */
const PARTITION_HASHES: Record<string, string> = {
  'pses-history.json': '7f37e9399a9699f24c595b02d6a092b7f8eb0912923fee1fbdd5d0b7f0e6bc54',
  'snps-complete.json': '80d791055f3460b904fb3a773c55e3cce9f2a40fa437bd8550a02eef5de92583',
  'workforce-leadership.json': '9435f6da7f13210f69ba186bb67b2b1bdc5dc2ad2ba6ee7b191b0fa51b4c5bd7',
};

function getHash(partitionFile: string): string {
  return PARTITION_HASHES[partitionFile] || '';
}

export function getShortHash(sha256: string): string {
  return sha256 ? sha256.slice(0, 12) : 'unverified';
}

export interface MeasureMetadata {
  id: string;
  family: MetricDefinition['family'];
  labelEn: string;
  labelFr: string;
  shortEn: string;
  shortFr: string;
  definitionEn: string;
  definitionFr: string;
  questionEn: string;
  questionFr: string;
  dataYear: string;
  universeEn: string;
  universeFr: string;
  denominatorEn: string;
  denominatorFr: string;
  publishedOverallPct: number | null;
  publishedRespondentsNoteEn: string;
  publishedRespondentsNoteFr: string;
  responseRatePct: number | null;
  weightingRuleEn: string;
  weightingRuleFr: string;
  suppressionRuleEn: string;
  suppressionRuleFr: string;
  sourceFile: string;
  sourceSha256: string;
  sourceUrl: string;
  higherIsBarrier: boolean;
  unit: '%' | 'pp' | 'count';
}

export const MEASURE_REGISTRY: Record<string, MeasureMetadata> = {
  rep: {
    id: 'rep',
    family: 'tbs',
    labelEn: 'Workforce Representation Share (TBS EE 2025)',
    labelFr: 'Part de représentation dans l’effectif (SCT ÉE 2025)',
    shortEn: 'Workforce Share (2025)',
    shortFr: 'Représentation (2025)',
    definitionEn: 'Percentage of Core Public Administration (CPA) employees self-identifying in the selected equity group.',
    definitionFr: 'Pourcentage des employés de l’administration publique centrale (APC) s’identifiant au groupe d’équité sélectionné.',
    questionEn: 'TBS Employment Equity self-identification census as of March 31 (annual series 2017–2025).',
    questionFr: 'Recensement d’auto-identification en équité en matière d’emploi du SCT au 31 mars (série annuelle 2017–2025).',
    dataYear: '2025 (annual 2017–2025)',
    universeEn: 'Core Public Administration (71 CPA orgs, 266,935 staff; 4 separate agencies outside CPA)',
    universeFr: 'Administration publique centrale (71 org. de l’APC, 266 935 employés; 4 organismes distincts hors APC)',
    denominatorEn: 'Total active CPA indeterminate & term (>=3 months) employees',
    denominatorFr: 'Total des employés nommés pour une durée indéterminée ou déterminée (>=3 mois) dans l’APC',
    publishedOverallPct: null,
    publishedRespondentsNoteEn: 'Administrative headcount census (n = 266,935 CPA employees)',
    publishedRespondentsNoteFr: 'Recensement administratif de l’effectif (n = 266 935 employés de l’APC)',
    responseRatePct: null,
    weightingRuleEn: 'Overall CPA rates are employee-weighted; cross-org averages are unweighted unless labelled employee-weighted.',
    weightingRuleFr: 'Les taux globaux de l’APC sont pondérés selon l’effectif; les moyennes par organisme sont non pondérées sauf mention contraire.',
    suppressionRuleEn: 'Cells with fewer than 5 employees or separate agencies outside CPA are left blank (null), never converted to 0%.',
    suppressionRuleFr: 'Les cellules de moins de 5 employés ou hors APC restent vides (null) et ne sont jamais converties en 0 %.',
    sourceFile: 'workforce-leadership.json (TBS EE 2025)',
    sourceSha256: getHash('workforce-leadership.json'),
    sourceUrl: `${GC_EQUITY_SOURCES_BASE}#ee-workforce`,
    higherIsBarrier: false,
    unit: '%',
  },
  wfa_gap: {
    id: 'wfa_gap',
    family: 'tbs',
    labelEn: 'Representation vs. Workforce Availability Gap (TBS EE 2025)',
    labelFr: 'Écart par rapport à la disponibilité sur le marché (SCT ÉE 2025)',
    shortEn: 'Availability Gap (2025)',
    shortFr: 'Écart de disponibilité (2025)',
    definitionEn: 'Difference in percentage points between departmental representation and 2021 Census Workforce Availability (WFA).',
    definitionFr: 'Écart en points de pourcentage entre la représentation ministérielle et la disponibilité sur le marché du travail (Recensement 2021).',
    questionEn: 'TBS Employment Equity Representation minus Workforce Availability benchmark (March 31, 2025).',
    questionFr: 'Représentation en équité en matière d’emploi du SCT moins la disponibilité sur le marché du travail (31 mars 2025).',
    dataYear: '2025 (annual 2017–2025)',
    universeEn: 'Core Public Administration (71 CPA orgs, 266,935 staff)',
    universeFr: 'Administration publique centrale (71 org. de l’APC, 266 935 employés)',
    denominatorEn: 'Active CPA employees compared against occupational Census WFA benchmark',
    denominatorFr: 'Employés actifs de l’APC comparés au repère de disponibilité du Recensement',
    publishedOverallPct: null,
    publishedRespondentsNoteEn: 'Administrative census (n = 266,935 CPA employees)',
    publishedRespondentsNoteFr: 'Recensement administratif (n = 266 935 employés de l’APC)',
    responseRatePct: null,
    weightingRuleEn: 'Departmental gaps are weighted internally by occupational group; cross-org averages are unweighted unless noted.',
    weightingRuleFr: 'Les écarts ministériels sont pondérés par groupe professionnel; les moyennes entre organismes sont non pondérées sauf indication.',
    suppressionRuleEn: 'Suppressed or unavailable cells remain null.',
    suppressionRuleFr: 'Les cellules supprimées ou indisponibles restent null.',
    sourceFile: 'workforce-leadership.json (TBS EE 2025)',
    sourceSha256: getHash('workforce-leadership.json'),
    sourceUrl: `${GC_EQUITY_SOURCES_BASE}#ee-workforce`,
    higherIsBarrier: false,
    unit: 'pp',
  },
  pses_q65: {
    id: 'pses_q65',
    family: 'pses',
    labelEn: 'Experienced Workplace Discrimination (PSES 2024)',
    labelFr: 'Discrimination vécue au travail (SAFF 2024)',
    shortEn: 'Discrimination (PSES 2024)',
    shortFr: 'Discrimination (SAFF 2024)',
    definitionEn: 'Share of respondents reporting they were the victim of discrimination on the job in the past 12 months.',
    definitionFr: 'Part des répondants ayant déclaré avoir été victime de discrimination au travail au cours des 12 derniers mois.',
    questionEn: 'PSES 2024 (Q65): Having carefully read the definition of discrimination, have you been the victim of discrimination on the job in the past 12 months?',
    questionFr: 'SAFF 2024 (Q65) : Après avoir lu la définition de la discrimination, avez-vous été victime de discrimination au travail au cours des 12 derniers mois ?',
    dataYear: '2024 (PSES 2024)',
    universeEn: 'Federal Public Service participating organizations (68 of 75 orgs published)',
    universeFr: 'Organisations participantes de la fonction publique fédérale (68 des 75 org. publiées)',
    denominatorEn: 'Valid PSES 2024 survey respondents (excluding Don’t know / Not applicable)',
    denominatorFr: 'Répondants valides au SAFF 2024 (excluant Ne sait pas / Sans objet)',
    publishedOverallPct: 9.0,
    publishedRespondentsNoteEn: '186,635 respondents · 52.1% response rate (PSES 2024)',
    publishedRespondentsNoteFr: '186 635 répondants · taux de réponse de 52,1 % (SAFF 2024)',
    responseRatePct: 52.1,
    weightingRuleEn: 'Published PSES 2024 overall (9%) is population-weighted; department distributions shown here separate employee-weighted vs unweighted org means.',
    weightingRuleFr: 'Le résultat global publié du SAFF 2024 (9 %) est pondéré selon la population; les moyennes pondérées selon l’effectif et non pondérées sont distinguées ici.',
    suppressionRuleEn: 'TBS suppresses cells with n < 10 (kept as null). Five micro-agencies (<100 staff) report rounded 0% and are flagged separately from suppressed nulls.',
    suppressionRuleFr: 'Le SCT supprime les cellules avec n < 10 (conservées comme null). Cinq micro-organismes (<100 employés) affichent 0 % arrondi et sont distingués des valeurs supprimées.',
    sourceFile: 'pses-history.json (TBS PSES 2024)',
    sourceSha256: getHash('pses-history.json'),
    sourceUrl: `${GC_EQUITY_SOURCES_BASE}#pses`,
    higherIsBarrier: true,
    unit: '%',
  },
  pses_q58: {
    id: 'pses_q58',
    family: 'pses',
    labelEn: 'Experienced Workplace Harassment (PSES 2024)',
    labelFr: 'Harcèlement vécu au travail (SAFF 2024)',
    shortEn: 'Harassment (PSES 2024)',
    shortFr: 'Harcèlement (SAFF 2024)',
    definitionEn: 'Share of respondents reporting they were the victim of harassment on the job in the past 12 months.',
    definitionFr: 'Part des répondants ayant déclaré avoir été victime de harcèlement au travail au cours des 12 derniers mois.',
    questionEn: 'PSES 2024 (Q58): Having carefully read the definition of harassment, have you been the victim of harassment on the job in the past 12 months?',
    questionFr: 'SAFF 2024 (Q58) : Après avoir lu la définition du harcèlement, avez-vous été victime de harcèlement au travail au cours des 12 derniers mois ?',
    dataYear: '2024 (PSES 2024)',
    universeEn: 'Federal Public Service participating organizations (68 orgs published)',
    universeFr: 'Organisations participantes de la fonction publique fédérale (68 org. publiées)',
    denominatorEn: 'Valid PSES 2024 respondents',
    denominatorFr: 'Répondants valides au SAFF 2024',
    publishedOverallPct: 14.0,
    publishedRespondentsNoteEn: '186,635 respondents · 52.1% response rate (PSES 2024)',
    publishedRespondentsNoteFr: '186 635 répondants · taux de réponse de 52,1 % (SAFF 2024)',
    responseRatePct: 52.1,
    weightingRuleEn: 'Published PSES overall is population-weighted; department averages clearly distinguish employee-weighted vs unweighted org means.',
    weightingRuleFr: 'Le résultat global publié est pondéré; les moyennes ministérielles distinguent la moyenne pondérée de la moyenne non pondérée.',
    suppressionRuleEn: 'Cells with n < 10 suppressed by TBS (null); micro-org rounded 0% values flagged.',
    suppressionRuleFr: 'Cellules avec n < 10 supprimées par le SCT (null); valeurs 0 % des micro-organismes signalées.',
    sourceFile: 'pses-history.json (TBS PSES 2024)',
    sourceSha256: getHash('pses-history.json'),
    sourceUrl: `${GC_EQUITY_SOURCES_BASE}#pses`,
    higherIsBarrier: true,
    unit: '%',
  },
  pses_q42: {
    id: 'pses_q42',
    family: 'pses',
    labelEn: 'Feel Safe Initiating Formal Recourse (PSES 2024)',
    labelFr: 'Confiance pour entamer un recours officiel (SAFF 2024)',
    shortEn: 'Safe to Complain (PSES 2024)',
    shortFr: 'Recours sûr (SAFF 2024)',
    definitionEn: 'Share agreeing they can initiate a formal recourse process (grievance, complaint, appeal) without fear of reprisal.',
    definitionFr: 'Part en accord qu’il est possible d’entamer un processus officiel de recours sans crainte de représailles.',
    questionEn: 'PSES 2024 (Q42): I believe I can initiate a formal recourse process without fear of reprisal.',
    questionFr: 'SAFF 2024 (Q42) : Je crois pouvoir entamer un processus officiel de recours sans crainte de représailles.',
    dataYear: '2024 (PSES 2024)',
    universeEn: 'Federal Public Service participating organizations (68 orgs published)',
    universeFr: 'Organisations participantes de la fonction publique fédérale (68 org. publiées)',
    denominatorEn: 'Valid PSES 2024 respondents',
    denominatorFr: 'Répondants valides au SAFF 2024',
    publishedOverallPct: 53.0,
    publishedRespondentsNoteEn: '186,635 respondents · 52.1% response rate (PSES 2024)',
    publishedRespondentsNoteFr: '186 635 répondants · taux de réponse de 52,1 % (SAFF 2024)',
    responseRatePct: 52.1,
    weightingRuleEn: 'Published PSES overall is population-weighted; cross-org averages distinguish weighted vs unweighted means.',
    weightingRuleFr: 'Résultat global pondéré selon la population; moyennes pondérées et non pondérées distinguées.',
    suppressionRuleEn: 'Cells with n < 10 suppressed by TBS (null).',
    suppressionRuleFr: 'Cellules avec n < 10 supprimées par le SCT (null).',
    sourceFile: 'pses-history.json (TBS PSES 2024)',
    sourceSha256: getHash('pses-history.json'),
    sourceUrl: `${GC_EQUITY_SOURCES_BASE}#pses`,
    higherIsBarrier: false,
    unit: '%',
  },
  snps_sta14a: {
    id: 'snps_sta14a',
    family: 'snps',
    labelEn: 'Biases or Barriers in Hiring / Staffing (SNPS 2025)',
    labelFr: 'Préjugés ou obstacles en dotation (SDNP 2025)',
    shortEn: 'Hiring Bias (SNPS 2025)',
    shortFr: 'Préjugés dotation (SDNP 2025)',
    definitionEn: 'Percentage of employees reporting they experienced biases or barriers in staffing processes.',
    definitionFr: 'Pourcentage des employés déclarant avoir vécu des préjugés ou des obstacles dans les processus de dotation.',
    questionEn: 'PSC SNPS 2025: Have you experienced biases or barriers that hindered your career progression in staffing?',
    questionFr: 'CFP SDNP 2025 : Avez-vous vécu des préjugés ou des obstacles ayant nui à votre avancement en dotation ?',
    dataYear: '2025 (PSC SNPS 2025)',
    universeEn: 'Public Service Employment Act (PSEA) organizations (60 of 75 orgs published; non-PSEA agencies excluded)',
    universeFr: 'Organisations régies par la LEFP (60 des 75 org. publiées; organismes hors LEFP exclus)',
    denominatorEn: 'Valid PSEA respondents in PSC SNPS 2025',
    denominatorFr: 'Répondants valides des organismes régis par la LEFP au SDNP 2025 de la CFP',
    publishedOverallPct: 21.0,
    publishedRespondentsNoteEn: 'PSC SNPS 2025 PSEA universe (~26.8% survey response rate; 60 orgs)',
    publishedRespondentsNoteFr: 'Univers LEFP du SDNP 2025 de la CFP (taux de réponse ~26,8 %; 60 org.)',
    responseRatePct: 26.8,
    weightingRuleEn: 'PSC publishes weighted org estimates; cross-org averages clearly separate employee-weighted vs unweighted org means.',
    weightingRuleFr: 'La CFP publie des estimations pondérées par organisme; les moyennes pondérées et non pondérées sont distinguées.',
    suppressionRuleEn: 'PSC suppresses estimates with insufficient respondents or high CV > 33.3% (null); small-org rounded 0% flagged separately.',
    suppressionRuleFr: 'La CFP supprime les estimations insuffisantes ou à CV > 33,3 % (null); les 0 % des micro-organismes sont signalés séparément.',
    sourceFile: 'snps-complete.json (PSC SNPS 2025)',
    sourceSha256: getHash('snps-complete.json'),
    sourceUrl: `${GC_EQUITY_SOURCES_BASE}#snps`,
    higherIsBarrier: true,
    unit: '%',
  },
  snps_sta13: {
    id: 'snps_sta13',
    family: 'snps',
    labelEn: 'Believe Hiring Reduces Bias (SNPS 2025)',
    labelFr: 'La dotation réduit les préjugés (SDNP 2025)',
    shortEn: 'Fair Hiring Trust (2025)',
    shortFr: 'Confiance dotation (2025)',
    definitionEn: 'Percentage agreeing their organization takes steps to reduce bias and barriers in staffing.',
    definitionFr: 'Pourcentage en accord que leur organisation prend des mesures pour réduire les préjugés et obstacles en dotation.',
    questionEn: 'PSC SNPS 2025: Extent to which organizational staffing processes mitigate biases and barriers.',
    questionFr: 'CFP SDNP 2025 : Mesure dans laquelle les processus de dotation réduisent les préjugés et obstacles.',
    dataYear: '2025 (PSC SNPS 2025)',
    universeEn: 'Public Service Employment Act (PSEA) organizations (60 orgs)',
    universeFr: 'Organisations régies par la LEFP (60 org.)',
    denominatorEn: 'Valid PSEA respondents',
    denominatorFr: 'Répondants valides des organismes régis par la LEFP',
    publishedOverallPct: null,
    publishedRespondentsNoteEn: 'PSC SNPS 2025 PSEA universe (~26.8% survey response rate)',
    publishedRespondentsNoteFr: 'Univers LEFP du SDNP 2025 de la CFP (taux de réponse ~26,8 %)',
    responseRatePct: 26.8,
    weightingRuleEn: 'PSC weights individual org estimates; cross-org averages are unweighted unless explicitly employee-weighted.',
    weightingRuleFr: 'Estimations par organisme pondérées par la CFP; moyennes entre organismes non pondérées sauf indication explicite.',
    suppressionRuleEn: 'Suppressed PSC cells remain null.',
    suppressionRuleFr: 'Cellules supprimées par la CFP conservées comme null.',
    sourceFile: 'snps-complete.json (PSC SNPS 2025)',
    sourceSha256: getHash('snps-complete.json'),
    sourceUrl: `${GC_EQUITY_SOURCES_BASE}#snps`,
    higherIsBarrier: false,
    unit: '%',
  },
  branch_max_gap: {
    id: 'branch_max_gap',
    family: 'branch',
    labelEn: 'Branch Discrimination Gap vs. Other Branch Staff (PSES 2024)',
    labelFr: 'Écart de discrimination en direction c. autres collègues (SAFF 2024)',
    shortEn: 'Branch Peak Gap (PSES 2024)',
    shortFr: 'Écart max direction (SAFF 2024)',
    definitionEn: 'Percentage-point gap between the selected equity group’s discrimination rate and all other employees in the exact same operational branch.',
    definitionFr: 'Écart en points entre le taux de discrimination du groupe d’équité et celui des autres employés de la même direction opérationnelle.',
    questionEn: 'PSES 2024 organizational-unit micro-tables (Q65 discrimination by branch & equity group, n >= 10).',
    questionFr: 'Tableaux par unité organisationnelle du SAFF 2024 (Q65 par direction et groupe d’équité, n >= 10).',
    dataYear: '2024 (PSES 2024)',
    universeEn: '51 organizations publishing branch-level PSES 2024 equity splits (1,297 published unit comparisons)',
    universeFr: '51 organisations publiant des ventilations par direction au SAFF 2024 (1 297 comparaisons publiées)',
    denominatorEn: 'Published branch respondents in group vs. all other respondents in the same branch (NOT overall department average)',
    denominatorFr: 'Répondants du groupe dans la direction c. autres répondants de la même direction (et NON la moyenne ministérielle)',
    publishedOverallPct: null,
    publishedRespondentsNoteEn: 'Unit sample sizes range from n = 10 to n > 400; Wilson 95% CIs shown per row',
    publishedRespondentsNoteFr: 'Tailles d’échantillon par unité de n = 10 à n > 400; IC à 95 % de Wilson affiché par ligne',
    responseRatePct: 52.1,
    weightingRuleEn: 'Unweighted branch percentages as published by TBS; default filter requires n >= 20 to guard against extreme small-cell noise.',
    weightingRuleFr: 'Pourcentages publiés par le SCT; le filtre par défaut exige n >= 20 afin d’éviter le bruit des petits échantillons.',
    suppressionRuleEn: 'TBS suppresses branch cells with n < 10; cells with 10 <= n < 20 are flagged with wide Wilson confidence intervals.',
    suppressionRuleFr: 'Le SCT supprime n < 10; les cellules 10 <= n < 20 sont signalées avec un intervalle de confiance de Wilson élargi.',
    sourceFile: 'pses-history.json (TBS PSES 2024 Branch Splits)',
    sourceSha256: getHash('pses-history.json'),
    sourceUrl: `${GC_EQUITY_SOURCES_BASE}#pses`,
    higherIsBarrier: true,
    unit: 'pp',
  },
  dta_sat_gap: {
    id: 'dta_sat_gap',
    family: 'dta',
    labelEn: 'Workplace Accommodation Satisfaction Gap (PSES 2024)',
    labelFr: 'Écart de satisfaction en matière d’adaptation (SAFF 2024)',
    shortEn: 'Accomm. Gap (PSES 2024)',
    shortFr: 'Écart adaptation (SAFF 2024)',
    definitionEn: 'Percentage-point shortfall in satisfaction with workplace accommodation outcomes for the selected group vs. peers.',
    definitionFr: 'Écart en points de satisfaction envers les mesures d’adaptation en milieu de travail par rapport aux pairs.',
    questionEn: 'PSES 2024 Duty to Accommodate satisfaction items (Q87–Q88).',
    questionFr: 'Questions du SAFF 2024 sur la satisfaction envers l’obligation de prendre des mesures d’adaptation (Q87–Q88).',
    dataYear: '2024 (PSES 2024)',
    universeEn: 'Organizations publishing PSES 2024 accommodation items (n = 51–66 orgs)',
    universeFr: 'Organisations publiant les questions d’adaptation du SAFF 2024 (n = 51–66 org.)',
    denominatorEn: 'Respondents who requested a workplace accommodation in the past 2 years',
    denominatorFr: 'Répondants ayant demandé une mesure d’adaptation au cours des 2 dernières années',
    publishedOverallPct: null,
    publishedRespondentsNoteEn: 'PSES 2024 accommodation requesters subset (52.1% overall response rate)',
    publishedRespondentsNoteFr: 'Sous-ensemble des demandeurs d’adaptation du SAFF 2024 (taux de réponse global de 52,1 %)',
    responseRatePct: 52.1,
    weightingRuleEn: 'Unweighted across organizations unless explicitly employee-weighted.',
    weightingRuleFr: 'Non pondéré entre organisations sauf mention explicite.',
    suppressionRuleEn: 'Suppressed cells with n < 10 remain null.',
    suppressionRuleFr: 'Cellules supprimées (n < 10) conservées comme null.',
    sourceFile: 'pses-history.json (TBS PSES 2024)',
    sourceSha256: getHash('pses-history.json'),
    sourceUrl: `${GC_EQUITY_SOURCES_BASE}#pses`,
    higherIsBarrier: true,
    unit: 'pp',
  },
};

export function getMeasureMeta(metricId: string): MeasureMetadata {
  if (MEASURE_REGISTRY[metricId]) return MEASURE_REGISTRY[metricId];
  if (metricId.startsWith('pses_') || metricId.startsWith('exec_gap') || metricId.startsWith('fol_')) {
    return {
      ...MEASURE_REGISTRY.pses_q65,
      id: metricId,
    };
  }
  if (metricId.startsWith('snps_')) {
    return {
      ...MEASURE_REGISTRY.snps_sta14a,
      id: metricId,
    };
  }
  return {
    ...MEASURE_REGISTRY.rep,
    id: metricId,
  };
}

export interface OrgDistributionSummary {
  orgCount: number;
  unweightedMean: number | null;
  unweightedMedian: number | null;
  iqrLow: number | null;
  iqrHigh: number | null;
  ci95HalfWidth: number | null;
  weightedMean: number | null;
  weightedOrgCount: number;
  weightedEmployeesN: number;
  smallOrgZeroCount: number;
  suppressedCount: number;
}

/**
 * Separates employee-weighted overall averages from unweighted organization distributions
 * (mean, median, IQR, 95% CI) and explicitly counts micro-agency rounded zeros vs suppressed nulls.
 */
export function summarizeOrganizationDistribution(
  departments: DepartmentRecord[],
  getter: (d: DepartmentRecord) => number | null | undefined
): OrgDistributionSummary {
  const vals: number[] = [];
  let weightedSum = 0;
  let weightedEmp = 0;
  let weightedOrgCount = 0;
  let smallOrgZeroCount = 0;
  let suppressedCount = 0;

  for (const d of departments) {
    const v = getter(d);
    if (v === null || v === undefined || !Number.isFinite(v)) {
      suppressedCount++;
      continue;
    }
    vals.push(v);
    if (v === 0 && (d.employees ?? 0) > 0 && (d.employees ?? 0) < 100) {
      smallOrgZeroCount++;
    }
    if (typeof d.employees === 'number' && d.employees > 0) {
      weightedSum += v * d.employees;
      weightedEmp += d.employees;
      weightedOrgCount++;
    }
  }

  if (vals.length === 0) {
    return {
      orgCount: 0,
      unweightedMean: null,
      unweightedMedian: null,
      iqrLow: null,
      iqrHigh: null,
      ci95HalfWidth: null,
      weightedMean: null,
      weightedOrgCount: 0,
      weightedEmployeesN: 0,
      smallOrgZeroCount,
      suppressedCount,
    };
  }

  const sorted = [...vals].sort((a, b) => a - b);
  const quantile = (p: number) => {
    const idx = (sorted.length - 1) * p;
    const lo = Math.floor(idx);
    const hi = Math.ceil(idx);
    if (lo === hi) return sorted[lo];
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
  };

  const meanVal = vals.reduce((s, v) => s + v, 0) / vals.length;
  const variance =
    vals.length >= 2
      ? vals.reduce((s, v) => s + (v - meanVal) ** 2, 0) / (vals.length - 1)
      : 0;
  const sd = Math.sqrt(variance);
  const ci95HalfWidth = vals.length >= 2 ? (1.96 * sd) / Math.sqrt(vals.length) : null;

  return {
    orgCount: vals.length,
    unweightedMean: Number(meanVal.toFixed(1)),
    unweightedMedian: Number(quantile(0.5).toFixed(1)),
    iqrLow: Number(quantile(0.25).toFixed(1)),
    iqrHigh: Number(quantile(0.75).toFixed(1)),
    ci95HalfWidth: ci95HalfWidth !== null ? Number(ci95HalfWidth.toFixed(1)) : null,
    weightedMean: weightedEmp > 0 ? Number((weightedSum / weightedEmp).toFixed(1)) : null,
    weightedOrgCount,
    weightedEmployeesN: weightedEmp,
    smallOrgZeroCount,
    suppressedCount,
  };
}

/**
 * Classifies a department metric cell so true zeros, small-agency rounded zeros,
 * and suppressed/unavailable values are never conflated.
 */
export function classifyZeroOrSuppressed(
  value: number | null | undefined,
  employees: number | null | undefined
): 'suppressed' | 'small_org_rounded_zero' | 'true_zero' | 'value' {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'suppressed';
  if (value === 0) {
    if (typeof employees === 'number' && employees > 0 && employees < 100) {
      return 'small_org_rounded_zero';
    }
    return 'true_zero';
  }
  return 'value';
}

export interface BranchIntervalResult {
  lowPct: number;
  highPct: number;
  moePP: number;
  reliabilityTier: 'caution_small' | 'moderate' | 'stable';
}

/**
 * Wilson-score 95% confidence interval for a branch survey percentage given group respondent count n.
 */
export function computeBranchProportionInterval(pct: number, n: number): BranchIntervalResult {
  const safeN = Math.max(1, n);
  const p = Math.max(0, Math.min(1, pct / 100));
  const z = 1.96;
  const z2 = z * z;
  const denom = 1 + z2 / safeN;
  const center = (p + z2 / (2 * safeN)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / safeN + z2 / (4 * safeN * safeN))) / denom;
  const lowPct = Number((Math.max(0, center - half) * 100).toFixed(1));
  const highPct = Number((Math.min(1, center + half) * 100).toFixed(1));
  const moePP = Number(((highPct - lowPct) / 2).toFixed(1));
  const reliabilityTier =
    safeN < 20 ? 'caution_small' : safeN < 50 ? 'moderate' : 'stable';
  return { lowPct, highPct, moePP, reliabilityTier };
}

/**
 * Employee-weighted Pearson correlation across departments.
 */
export function computeWeightedPearson(
  xs: number[],
  ys: number[],
  weights: number[]
): number | null {
  const n = Math.min(xs.length, ys.length, weights.length);
  if (n < 4) return null;
  let wSum = 0;
  for (let i = 0; i < n; i++) {
    if (weights[i] > 0) wSum += weights[i];
  }
  if (wSum <= 0) return null;

  let mx = 0;
  let my = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.max(0, weights[i]);
    mx += w * xs[i];
    my += w * ys[i];
  }
  mx /= wSum;
  my /= wSum;

  let cov = 0;
  let vx = 0;
  let vy = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.max(0, weights[i]);
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    cov += w * dx * dy;
    vx += w * dx * dx;
    vy += w * dy * dy;
  }
  const denom = Math.sqrt(vx * vy);
  if (denom === 0) return null;
  return Number(Math.max(-1, Math.min(1, cov / denom)).toFixed(3));
}

function erfApprox(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t) *
      Math.exp(-ax * ax);
  return sign * y;
}

/**
 * Two-sided approximate p-value for correlation r with n observations via Fisher z-transform.
 */
export function approximateTwoSidedPValue(r: number | null, n: number): number | null {
  if (r === null || !Number.isFinite(r) || n < 5) return null;
  const clamped = Math.max(-0.9999, Math.min(0.9999, r));
  const fisherZ = 0.5 * Math.log((1 + clamped) / (1 - clamped));
  const se = 1 / Math.sqrt(Math.max(1, n - 3));
  const z = Math.abs(fisherZ / se);
  const p = Math.max(1e-12, 1 - erfApprox(z / Math.SQRT2));
  return p;
}

export interface PairDiagnostics {
  r: number | null;
  n: number;
  pValue: number | null;
  fdrQValue: number | null;
  totalTestedPairs: number;
  weightedR: number | null;
  weightedN: number;
  outlierFreeR: number | null;
  outlierCount: number;
  passesFdr05: boolean;
  honestBadgeEn: string;
  honestBadgeFr: string;
}

/**
 * Computes Benjamini–Hochberg FDR q-value, employee-weighted sensitivity r,
 * outlier-excluded sensitivity r, and honest ecological-level reliability badge.
 */
export function computePairDiagnostics(
  cell: CorrelationCell,
  matrix: Record<string, CorrelationCell>,
  metrics: MetricDefinition[]
): PairDiagnostics {
  const pairs: Array<{ key: string; p: number }> = [];
  for (let i = 0; i < metrics.length; i++) {
    for (let j = i + 1; j < metrics.length; j++) {
      const k = `${metrics[i].id}__${metrics[j].id}`;
      const c = matrix[k];
      if (!c || c.r === null || c.n < 5) continue;
      const p = approximateTwoSidedPValue(c.r, c.n);
      if (p !== null) pairs.push({ key: k, p });
    }
  }
  pairs.sort((a, b) => a.p - b.p);
  const m = Math.max(1, pairs.length);
  const qMap = new Map<string, number>();
  let runningMin = 1;
  for (let idx = pairs.length - 1; idx >= 0; idx--) {
    const rank = idx + 1;
    const rawQ = (pairs[idx].p * m) / rank;
    runningMin = Math.min(runningMin, Math.min(1, rawQ));
    qMap.set(pairs[idx].key, runningMin);
  }

  const fwdKey = `${cell.xId}__${cell.yId}`;
  const revKey = `${cell.yId}__${cell.xId}`;
  const pValue = approximateTwoSidedPValue(cell.r, cell.n);
  const fdrQValue = qMap.get(fwdKey) ?? qMap.get(revKey) ?? pValue;

  // Employee-weighted r
  const weightedPts = cell.points.filter(
    (pt) => typeof pt.employees === 'number' && pt.employees > 0
  );
  const weightedR = computeWeightedPearson(
    weightedPts.map((pt) => pt.x),
    weightedPts.map((pt) => pt.y),
    weightedPts.map((pt) => pt.employees as number)
  );

  // Outlier-excluded r
  const nonOutliers = cell.points.filter((pt) => !pt.isOutlier);
  const outlierCount = cell.points.length - nonOutliers.length;
  const outlierFreeR = computeWeightedPearson(
    nonOutliers.map((pt) => pt.x),
    nonOutliers.map((pt) => pt.y),
    nonOutliers.map(() => 1)
  );

  const passesFdr05 = fdrQValue !== null && fdrQValue <= 0.05 && cell.n >= 10;
  const weightingShift =
    cell.r !== null && weightedR !== null && Math.abs(cell.r - weightedR) >= 0.22;
  const outlierShift =
    cell.r !== null && outlierFreeR !== null && Math.abs(cell.r - outlierFreeR) >= 0.2;

  let honestBadgeEn = 'Exploratory (unadjusted / weak)';
  let honestBadgeFr = 'Exploratoire (non ajusté / faible)';

  if (cell.r === null || cell.n < 8) {
    honestBadgeEn = 'Insufficient organizations (n < 8)';
    honestBadgeFr = 'Trop peu d’organismes (n < 8)';
  } else if (passesFdr05 && !weightingShift && !outlierShift) {
    honestBadgeEn = 'Org-level link · survives FDR (q ≤ 0.05)';
    honestBadgeFr = 'Lien entre organismes · résiste au FDR (q ≤ 0,05)';
  } else if (passesFdr05) {
    honestBadgeEn = 'Survives FDR · sensitive to org size / outliers';
    honestBadgeFr = 'Résiste au FDR · sensible à la taille / aux valeurs extrêmes';
  } else if (pValue !== null && pValue < 0.05) {
    honestBadgeEn = 'Nominal p < 0.05 only (does not survive FDR)';
    honestBadgeFr = 'Nominal p < 0,05 seulement (ne résiste pas au FDR)';
  }

  return {
    r: cell.r,
    n: cell.n,
    pValue,
    fdrQValue,
    totalTestedPairs: pairs.length,
    weightedR,
    weightedN: weightedPts.length,
    outlierFreeR,
    outlierCount,
    passesFdr05,
    honestBadgeEn,
    honestBadgeFr,
  };
}
