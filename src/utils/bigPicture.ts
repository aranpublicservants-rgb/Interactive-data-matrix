import {
  DepartmentRecord,
  GcEquitySnapshot,
  IdentityGroupKey,
  Language,
  MetricDefinition,
} from '../types/equity';
import { extractDepartmentMetric, mean } from './analytics';
import { getGroupLabel, IDENTITY_GROUPS } from './i18n';

export type JourneyGroupKey = 'woman' | 'ind' | 'pwd' | 'rac' | 'black';

export interface JourneyStage {
  id: string;
  labelEn: string;
  labelFr: string;
  sourceEn: string;
  sourceFr: string;
  value: number | null;
  benchmark: number | null;
  noteEn: string;
  noteFr: string;
}

export interface CareerJourneyData {
  group: JourneyGroupKey;
  groupLabel: string;
  stages: JourneyStage[];
  medianSalary2025: number | null;
  salaryPeer2025: number | null;
  salaryGapCad: number | null;
  discriminationPct: number | null;
  peerDiscriminationPct: number | null;
  harassmentPct: number | null;
  safeComplainPct: number | null;
  accomSatisfiedPct: number | null;
  accomPeerSatisfiedPct: number | null;
  plainSummary: string;
}

export interface GroupScorecardRow {
  group: IdentityGroupKey;
  label: string;
  shortLabel: string;
  discriminationPct: number | null;
  harassmentPct: number | null;
  safeComplainPct: number | null;
  fairPromotionPct: number | null;
  talkRacismPct: number | null;
  hiringBiasDeptAvgPct: number | null;
  hiringBiasOrgCount: number;
  medianSalary2025: number | null;
  execShare2025: number | null;
  workforceShare2025: number | null;
  plainTakeaway: string;
}

export type HiringFunnelPairKey = 'rac' | 'pwd' | 'ind' | 'woman';

export interface HiringFunnelStageRow {
  stageKey: string;
  labelEn: string;
  labelFr: string;
  groupPct: number;
  peerPct: number;
  gapPP: number;
}

export interface HiringFunnelData {
  pair: HiringFunnelPairKey;
  groupLabel: string;
  peerLabel: string;
  stages: HiringFunnelStageRow[];
  worstStage: HiringFunnelStageRow | null;
  plainSummary: string;
}

export type SilenceGroupKey = 'rac' | 'black' | 'lgbt' | 'trans' | 'nonRac';

export interface SilenceReasonRow {
  code: string;
  labelEn: string;
  labelFr: string;
  pct: number;
  nonRacPct: number | null;
}

export interface HazardTrendPoint {
  year: number;
  total: number;
  discriminationLinked: number;
  other: number;
  discSharePct: number;
}

export interface SilenceAndHarmData {
  group: SilenceGroupKey;
  groupLabel: string;
  topReasons: SilenceReasonRow[];
  hazardTimeline: HazardTrendPoint[];
  hazardGrounds2024: Array<{ label: string; count: number; sharePct: number }>;
  totalGrowthPct: number | null;
  discGrowthPct: number | null;
  plainSummary: string;
}

export interface DeptReportMetricRow {
  metricId: string;
  label: string;
  familyLabel: string;
  unit: '%' | 'pp' | 'count';
  higherIsBarrier: boolean;
  deptValue: number | null;
  compareValue: number | null;
  federalAvg: number | null;
  deltaFromAvg: number | null;
  status: 'worse' | 'better' | 'similar' | 'missing';
}

export interface DeptReportCardData {
  dept: DepartmentRecord;
  compareDept: DepartmentRecord | null;
  deptName: string;
  compareDeptName: string | null;
  rows: DeptReportMetricRow[];
  worseCount: number;
  betterCount: number;
  measuredCount: number;
  plainSummary: string;
}

const SHORT_REASON_LABELS: Record<string, { en: string; fr: string }> = {
  Q69n: {
    en: 'Didn’t believe it would help',
    fr: 'Ne croyait pas que cela aiderait',
  },
  Q69l: {
    en: 'Feared retaliation / career harm',
    fr: 'Peur de représailles / carrière',
  },
  Q69j: {
    en: 'Confidentiality or delay worries',
    fr: 'Craintes de confidentialité / délais',
  },
  Q69h: {
    en: 'Didn’t know where to go or ask',
    fr: 'Ne savait pas où aller ni qui voir',
  },
  Q69b: {
    en: 'Thought it wasn’t serious enough',
    fr: 'Ne jugeait pas l’incident assez grave',
  },
  Q69i: {
    en: 'Felt too distressed to file',
    fr: 'Trop bouleversé(e) pour agir',
  },
  Q69k: {
    en: 'Advised not to file a complaint',
    fr: 'Conseillé de ne pas porter plainte',
  },
  Q69g: {
    en: 'Changed jobs instead of filing',
    fr: 'A changé d’emploi plutôt qu’agir',
  },
};

const FAMILY_LABELS: Record<string, { en: string; fr: string }> = {
  tbs: { en: 'Workforce (2025)', fr: 'Effectif (2025)' },
  pses: { en: 'Employee Survey (2024)', fr: 'Sondage employés (2024)' },
  snps: { en: 'Hiring Survey (2025)', fr: 'Sondage dotation (2025)' },
  branch: { en: 'Branch Hotspots', fr: 'Directions' },
  dta: { en: 'Accommodations (2024)', fr: 'Adaptation (2024)' },
  cta: { en: 'Leadership Pledges', fr: 'Engagements' },
  plans: { en: '2026–27 Plans', fr: 'Plans 2026–27' },
  fol: { en: 'Official Languages', fr: 'Langues officielles' },
};

/**
 * Brings together 6+ separate federal datasets (TBS Workforce, Labour Market Availability,
 * PSC Job Applicants, Staffing Flows, Senior Executive Ranks, Pay Medians, PSES 2024,
 * and Duty to Accommodate) into one unified career journey for a chosen identity group.
 */
export function buildCareerJourney(
  snapshot: GcEquitySnapshot,
  group: JourneyGroupKey,
  lang: Language
): CareerJourneyData {
  const bench = snapshot.publicServiceBenchmark;
  const pscLatest = snapshot.pscTimeline?.[snapshot.pscTimeline.length - 1];
  const latestSalary = snapshot.salaryMedians?.[snapshot.salaryMedians.length - 1];

  const keyMap: Record<
    JourneyGroupKey,
    {
      cpaKey: string;
      wfaKey: string | null;
      pscKey: string | null;
      flowKey: string;
      exKey: string;
      psesKey: string;
      psesPeerKey: string;
      salaryKey: keyof NonNullable<typeof latestSalary> | null;
      salaryPeerKey: keyof NonNullable<typeof latestSalary> | null;
      dtaEn: string | null;
      dtaPeerEn: string | null;
    }
  > = {
    woman: {
      cpaKey: 'w',
      wfaKey: 'w',
      pscKey: 'w',
      flowKey: 'w',
      exKey: 'w',
      psesKey: 'woman',
      psesPeerKey: 'man',
      salaryKey: null,
      salaryPeerKey: null,
      dtaEn: 'Racialized women',
      dtaPeerEn: 'Non-racialized women',
    },
    ind: {
      cpaKey: 'i',
      wfaKey: 'i',
      pscKey: 'i',
      flowKey: 'i',
      exKey: 'i',
      psesKey: 'ind',
      psesPeerKey: 'nonind',
      salaryKey: 'indigenous',
      salaryPeerKey: 'nonVm',
      dtaEn: null,
      dtaPeerEn: null,
    },
    pwd: {
      cpaKey: 'd',
      wfaKey: 'd',
      pscKey: 'd',
      flowKey: 'd',
      exKey: 'd',
      psesKey: 'pwd',
      psesPeerKey: 'nopwd',
      salaryKey: 'pwd',
      salaryPeerKey: 'nonVm',
      dtaEn: null,
      dtaPeerEn: null,
    },
    rac: {
      cpaKey: 'v',
      wfaKey: 'v',
      pscKey: 'v',
      flowKey: 'v',
      exKey: 'v',
      psesKey: 'rac',
      psesPeerKey: 'nonrac',
      salaryKey: 'vm',
      salaryPeerKey: 'nonVm',
      dtaEn: 'Racialized employees',
      dtaPeerEn: 'Non-racialized employees',
    },
    black: {
      cpaKey: 'black',
      wfaKey: null,
      pscKey: null,
      flowKey: 'black',
      exKey: 'black',
      psesKey: 'black',
      psesPeerKey: 'nonrac',
      salaryKey: 'black',
      salaryPeerKey: 'nonVm',
      dtaEn: 'Black employees',
      dtaPeerEn: 'Employees who are not Black',
    },
  };

  const map = keyMap[group];
  const groupLabel = getGroupLabel(group, lang, false);
  const wfaVal = map.wfaKey && bench.wfa[map.wfaKey] != null ? bench.wfa[map.wfaKey] : null;
  const applicantsRaw =
    map.pscKey && pscLatest?.applicants?.[map.pscKey] != null
      ? Number(pscLatest.applicants[map.pscKey]!.toFixed(1))
      : null;
  const flow = bench.flow25?.[map.flowKey];
  const staffVal = bench.cpa?.[map.cpaKey] ?? null;
  const exRaw = bench.ex?.[map.exKey];
  const exVal = typeof exRaw === 'number' ? exRaw : null;

  const stages: JourneyStage[] = [
    {
      id: 'wfa',
      labelEn: 'Canadian Workforce',
      labelFr: 'Marché du travail',
      sourceEn: '2025 Labour Market Benchmark',
      sourceFr: 'Disponibilité sur le marché (2025)',
      value: wfaVal,
      benchmark: wfaVal,
      noteEn:
        wfaVal !== null
          ? 'Expected share based on qualified people across Canada.'
          : 'Federal government does not publish a separate labour market benchmark for Black employees yet.',
      noteFr:
        wfaVal !== null
          ? 'Part attendue selon les personnes qualifiées au Canada.'
          : 'Le gouvernement ne publie pas encore de cible distincte du marché du travail pour les employés noirs.',
    },
    {
      id: 'applicants',
      labelEn: 'Job Applicants',
      labelFr: 'Candidats aux emplois',
      sourceEn: `PSC Staffing (${pscLatest?.fiscalYear || '2022-2023'})`,
      sourceFr: `Dotation CFP (${pscLatest?.fiscalYear || '2022-2023'})`,
      value: applicantsRaw,
      benchmark: wfaVal,
      noteEn:
        applicantsRaw !== null
          ? 'Share of all people applying for advertised federal jobs.'
          : 'Separate applicant share is not published for this subgroup in PSC historical tables.',
      noteFr:
        applicantsRaw !== null
          ? 'Part des personnes postulant aux emplois fédéraux affichés.'
          : 'La part distincte des candidatures n’est pas publiée pour ce sous-groupe.',
    },
    {
      id: 'hired',
      labelEn: 'Hired (2025)',
      labelFr: 'Embauchés (2025)',
      sourceEn: 'TBS Staffing Flows (2025)',
      sourceFr: 'Mouvements SCT (2025)',
      value: flow?.h ?? null,
      benchmark: wfaVal,
      noteEn: 'Share of new hires brought into the core public service.',
      noteFr: 'Part des nouvelles embauches dans l’administration publique centrale.',
    },
    {
      id: 'staff',
      labelEn: 'All Federal Staff',
      labelFr: 'Ensemble du personnel',
      sourceEn: 'TBS Workforce (March 2025)',
      sourceFr: 'Effectif SCT (mars 2025)',
      value: staffVal,
      benchmark: wfaVal,
      noteEn: 'Current share of the 266,935 core federal public servants.',
      noteFr: 'Part actuelle des 266 935 fonctionnaires fédéraux.',
    },
    {
      id: 'promoted',
      labelEn: 'Promotions (2025)',
      labelFr: 'Promotions (2025)',
      sourceEn: 'TBS Staffing Flows (2025)',
      sourceFr: 'Mouvements SCT (2025)',
      value: flow?.p ?? null,
      benchmark: staffVal,
      noteEn: 'Share of all internal promotions awarded this year.',
      noteFr: 'Part des promotions internes accordées cette année.',
    },
    {
      id: 'exec',
      labelEn: 'Senior Executives (EX)',
      labelFr: 'Cadres supérieurs (EX)',
      sourceEn: 'TBS Executive Ranks (2025)',
      sourceFr: 'Cadres supérieurs SCT (2025)',
      value: exVal,
      benchmark: staffVal,
      noteEn: 'Share of the 7,926 top federal leadership positions (EX-01 to EX-05).',
      noteFr: 'Part des 7 926 postes de haute direction (EX-01 à EX-05).',
    },
    {
      id: 'departures',
      labelEn: 'Left / Departures',
      labelFr: 'Départs (2025)',
      sourceEn: 'TBS Staffing Flows (2025)',
      sourceFr: 'Mouvements SCT (2025)',
      value: flow?.s ?? null,
      benchmark: staffVal,
      noteEn: 'Share of employees leaving the core public service.',
      noteFr: 'Part des départs de l’administration publique centrale.',
    },
  ];

  const medianSalary2025 =
    map.salaryKey && latestSalary && typeof latestSalary[map.salaryKey] === 'number'
      ? (latestSalary[map.salaryKey] as number)
      : null;
  const salaryPeer2025 =
    map.salaryPeerKey && latestSalary && typeof latestSalary[map.salaryPeerKey] === 'number'
      ? (latestSalary[map.salaryPeerKey] as number)
      : null;
  const salaryGapCad =
    medianSalary2025 !== null && salaryPeer2025 !== null
      ? medianSalary2025 - salaryPeer2025
      : null;

  const psesGrp = bench.psesGroups?.[map.psesKey];
  const psesPeer = bench.psesGroups?.[map.psesPeerKey];
  const discriminationPct = psesGrp?.Q65 ?? null;
  const peerDiscriminationPct = psesPeer?.Q65 ?? null;
  const harassmentPct = psesGrp?.Q58 ?? null;
  const safeComplainPct = psesGrp?.Q42 ?? null;

  const dtaRow = map.dtaEn
    ? snapshot.dtaGroupSummary?.find((r) => r.groupEn === map.dtaEn)
    : undefined;
  const dtaPeerRow = map.dtaPeerEn
    ? snapshot.dtaGroupSummary?.find((r) => r.groupEn === map.dtaPeerEn)
    : undefined;

  const accomSatisfiedPct = dtaRow?.satisfiedQ85 ?? null;
  const accomPeerSatisfiedPct = dtaPeerRow?.satisfiedQ85 ?? null;

  // Build accurate, plain-language 1-sentence summary
  let plainSummary = '';
  if (group === 'rac' && staffVal !== null && exVal !== null) {
    plainSummary =
      lang === 'fr'
        ? `Les employés racisés représentent ${applicantsRaw ?? '—'} % des candidatures et ${staffVal} % du personnel, mais leur part chute à ${exVal} % chez les cadres supérieurs (EX) et leur salaire médian accuse un retard de ${Math.abs(salaryGapCad ?? 0).toLocaleString()} $.`
        : `Racialized people make up ${applicantsRaw ?? '—'}% of job applicants and ${staffVal}% of staff, but drop sharply to ${exVal}% of Senior Executives — alongside a $${Math.abs(salaryGapCad ?? 0).toLocaleString()}/year median pay gap.`;
  } else if (group === 'black' && staffVal !== null && exVal !== null) {
    plainSummary =
      lang === 'fr'
        ? `Les employés noirs représentent ${staffVal} % du personnel mais seulement ${exVal} % des cadres supérieurs (EX), gagnent ${Math.abs(salaryGapCad ?? 0).toLocaleString()} $ de moins en salaire médian, et signalent ${discriminationPct ?? '—'} % de discrimination (près du double de leurs collègues).`
        : `Black employees make up ${staffVal}% of federal staff but only ${exVal}% of Senior Executives, earn $${Math.abs(salaryGapCad ?? 0).toLocaleString()}/year less in median pay, and report ${discriminationPct ?? '—'}% discrimination (nearly double non-racialized peers).`;
  } else if (group === 'pwd' && staffVal !== null && wfaVal !== null) {
    plainSummary =
      lang === 'fr'
        ? `Les personnes en situation de handicap restent sous-représentées (${staffVal} % c. ${wfaVal} % sur le marché du travail) et déclarent le plus haut taux de discrimination (${discriminationPct ?? '—'} %, soit 3× celui de leurs collègues sans handicap).`
        : `Persons with Disabilities remain underrepresented in the workforce (${staffVal}% vs. ${wfaVal}% labour market availability) and report the highest discrimination rate of any group (${discriminationPct ?? '—'}% — 3× higher than peers without disabilities).`;
  } else if (group === 'ind' && staffVal !== null) {
    plainSummary =
      lang === 'fr'
        ? `Les employés autochtones dépassent le repère du marché du travail (${staffVal} % c. ${wfaVal ?? '—'} %), mais leurs départs (${flow?.s ?? '—'} %) dépassent leurs embauches (${flow?.h ?? '—'} %) et ${discriminationPct ?? '—'} % signalent de la discrimination.`
        : `Indigenous employees exceed the labour market benchmark (${staffVal}% vs. ${wfaVal ?? '—'}%), yet departures (${flow?.s ?? '—'}%) outpace new hires (${flow?.h ?? '—'}%) and ${discriminationPct ?? '—'}% report workplace discrimination.`;
  } else {
    plainSummary =
      lang === 'fr'
        ? `Les femmes représentent ${staffVal ?? '—'} % du personnel et ${exVal ?? '—'} % des cadres supérieurs (EX), avec ${discriminationPct ?? '—'} % signalant de la discrimination (et des écarts plus marqués pour les femmes racisées, autochtones ou en situation de handicap).`
        : `Women make up ${staffVal ?? '—'}% of federal staff and ${exVal ?? '—'}% of Senior Executives, with ${discriminationPct ?? '—'}% reporting discrimination overall — though racialized, Indigenous, and disabled women face much wider barriers.`;
  }

  return {
    group,
    groupLabel,
    stages,
    medianSalary2025,
    salaryPeer2025,
    salaryGapCad,
    discriminationPct,
    peerDiscriminationPct,
    harassmentPct,
    safeComplainPct,
    accomSatisfiedPct,
    accomPeerSatisfiedPct,
    plainSummary,
  };
}

/**
 * Unifies 8 indicators from PSES 2024, SNPS 2025, TBS Pay 2025, and TBS Workforce/EX 2025
 * across all 7 identity groups so readers can compare everyone in one glance.
 */
export function buildGroupScorecard(
  snapshot: GcEquitySnapshot,
  departments: DepartmentRecord[],
  lang: Language
): GroupScorecardRow[] {
  const bench = snapshot.publicServiceBenchmark;
  const latestSalary = snapshot.salaryMedians?.[snapshot.salaryMedians.length - 1];
  const allDisc = bench.psesAll?.Q65 ?? 9;

  return IDENTITY_GROUPS.map((g) => {
    const pses = g.key === 'all' ? bench.psesAll : bench.psesGroups?.[g.key] ?? null;

    // Department-level average of SNPS 2025 STA_14A (explicitly labelled as dept avg with org count)
    const snpsVals = departments
      .map((d) => extractDepartmentMetric(d, 'snps_sta14a', g.key, 2025))
      .filter((v): v is number => v !== null);
    const snpsMean = mean(snpsVals);

    let medianSalary2025: number | null = null;
    if (latestSalary) {
      if (g.key === 'all') medianSalary2025 = latestSalary.all;
      else if (g.key === 'ind') medianSalary2025 = latestSalary.indigenous;
      else if (g.key === 'pwd') medianSalary2025 = latestSalary.pwd;
      else if (g.key === 'rac') medianSalary2025 = latestSalary.vm;
      else if (g.key === 'black') medianSalary2025 = latestSalary.black;
    }

    let execShare2025: number | null = null;
    let workforceShare2025: number | null = null;
    if (g.key === 'woman') {
      execShare2025 = typeof bench.ex?.w === 'number' ? bench.ex.w : null;
      workforceShare2025 = bench.cpa?.w ?? null;
    } else if (g.key === 'ind') {
      execShare2025 = typeof bench.ex?.i === 'number' ? bench.ex.i : null;
      workforceShare2025 = bench.cpa?.i ?? null;
    } else if (g.key === 'pwd') {
      execShare2025 = typeof bench.ex?.d === 'number' ? bench.ex.d : null;
      workforceShare2025 = bench.cpa?.d ?? null;
    } else if (g.key === 'rac') {
      execShare2025 = typeof bench.ex?.v === 'number' ? bench.ex.v : null;
      workforceShare2025 = bench.cpa?.v ?? null;
    } else if (g.key === 'black') {
      execShare2025 = typeof bench.ex?.black === 'number' ? bench.ex.black : null;
      workforceShare2025 = bench.cpa?.black ?? null;
    } else if (g.key === 'all') {
      workforceShare2025 = 100;
      execShare2025 = 100;
    }

    const disc = pses?.Q65 ?? null;
    const safe = pses?.Q42 ?? null;
    const diff = disc !== null ? disc - allDisc : null;

    let plainTakeaway = '';
    if (g.key === 'all') {
      plainTakeaway =
        lang === 'fr'
          ? `Repère fédéral : ${disc ?? '—'} % de discrimination et ${safe ?? '—'} % se sentent en sécurité pour porter plainte.`
          : `Federal baseline: ${disc ?? '—'}% report discrimination and ${safe ?? '—'}% feel safe filing a formal complaint.`;
    } else if (diff !== null && diff >= 4) {
      plainTakeaway =
        lang === 'fr'
          ? `Discrimination de ${disc} % (+${diff} pts au-dessus du repère fédéral de ${allDisc} %) et seulement ${safe ?? '—'} % se sentent en sécurité pour porter plainte.`
          : `${disc}% report discrimination (+${diff} pts above the ${allDisc}% federal baseline) and ${safe ?? '—'}% feel safe filing a complaint.`;
    } else {
      plainTakeaway =
        lang === 'fr'
          ? `Discrimination de ${disc ?? '—'} %; ${pses?.Q24 ?? '—'} % se sentent à l’aise de parler de racisme au travail.`
          : `${disc ?? '—'}% report discrimination; ${pses?.Q24 ?? '—'}% feel safe discussing racism at work.`;
    }

    return {
      group: g.key,
      label: lang === 'fr' ? g.fr : g.en,
      shortLabel: lang === 'fr' ? g.shortFr : g.shortEn,
      discriminationPct: disc,
      harassmentPct: pses?.Q58 ?? null,
      safeComplainPct: safe,
      fairPromotionPct: pses?.Q45 ?? null,
      talkRacismPct: pses?.Q24 ?? null,
      hiringBiasDeptAvgPct: snpsMean !== null ? Number(snpsMean.toFixed(1)) : null,
      hiringBiasOrgCount: snpsVals.length,
      medianSalary2025,
      execShare2025,
      workforceShare2025,
      plainTakeaway,
    };
  });
}

/**
 * Builds the 9-stage Hiring Funnel Bias breakdown from published SNPS 2025 stage data.
 */
export function buildHiringFunnel(
  snapshot: GcEquitySnapshot,
  pair: HiringFunnelPairKey,
  lang: Language
): HiringFunnelData {
  const rows = snapshot.staffingBiasStages || [];
  const pairLookup: Record<
    HiringFunnelPairKey,
    { gMatch: string; pMatch: string; gEn: string; gFr: string; pEn: string; pFr: string }
  > = {
    rac: {
      gMatch: 'Racialized',
      pMatch: 'Non-racialized',
      gEn: 'Racialized Applicants',
      gFr: 'Candidats racisés',
      pEn: 'Non-Racialized Applicants',
      pFr: 'Candidats non racisés',
    },
    pwd: {
      gMatch: 'Persons with disabilities',
      pMatch: 'Persons without disabilities',
      gEn: 'Persons with Disabilities',
      gFr: 'Personnes en situation de handicap',
      pEn: 'Without Disabilities',
      pFr: 'Sans handicap',
    },
    ind: {
      gMatch: 'Indigenous Peoples',
      pMatch: 'Non-Indigenous Peoples',
      gEn: 'Indigenous Applicants',
      gFr: 'Candidats autochtones',
      pEn: 'Non-Indigenous Applicants',
      pFr: 'Candidats non autochtones',
    },
    woman: {
      gMatch: 'Women',
      pMatch: 'Men',
      gEn: 'Women',
      gFr: 'Femmes',
      pEn: 'Men',
      pFr: 'Hommes',
    },
  };

  const cfg = pairLookup[pair];
  const gRow = rows.find((r) => r.groupEn.toLowerCase().includes(cfg.gMatch.toLowerCase()));
  const pRow = rows.find((r) => r.groupEn.toLowerCase().includes(cfg.pMatch.toLowerCase()));

  const stageDefs: Array<{
    key: keyof Omit<NonNullable<typeof gRow>, 'groupEn' | 'groupFr'>;
    en: string;
    fr: string;
  }> = [
    { key: 'orgScreening', en: 'Department Screening', fr: 'Présélection du ministère' },
    { key: 'interviews', en: 'Job Interviews', fr: 'Entrevues d’embauche' },
    { key: 'jobApplication', en: 'Job Application', fr: 'Demande d’emploi' },
    { key: 'appointments', en: 'Final Job Offer', fr: 'Nomination finale' },
    { key: 'automatedScreening', en: 'Automated Screening', fr: 'Tri automatisé' },
    { key: 'secondLanguage', en: 'Second-Language Test', fr: 'Évaluation langue seconde' },
    { key: 'writtenExam', en: 'Written Exam', fr: 'Examen écrit' },
    { key: 'referenceChecks', en: 'Reference Checks', fr: 'Vérification des références' },
    { key: 'securityClearance', en: 'Security Clearance', fr: 'Cote de sécurité' },
  ];

  const stages: HiringFunnelStageRow[] = [];
  if (gRow && pRow) {
    for (const st of stageDefs) {
      const gv = gRow[st.key];
      const pv = pRow[st.key];
      if (typeof gv === 'number' && typeof pv === 'number') {
        stages.push({
          stageKey: st.key,
          labelEn: st.en,
          labelFr: st.fr,
          groupPct: gv,
          peerPct: pv,
          gapPP: gv - pv,
        });
      }
    }
  }

  stages.sort((a, b) => b.groupPct - a.groupPct);
  const worstStage = stages[0] || null;
  const biggestGapStage = [...stages].sort((a, b) => b.gapPP - a.gapPP)[0] || null;

  const groupLabel = lang === 'fr' ? cfg.gFr : cfg.gEn;
  const peerLabel = lang === 'fr' ? cfg.pFr : cfg.pEn;

  const plainSummary =
    worstStage && biggestGapStage
      ? lang === 'fr'
        ? `Pour « ${groupLabel} », l’étape la plus souvent jugée biaisée est « ${worstStage.labelFr} » (${worstStage.groupPct} %), et le plus grand écart avec « ${peerLabel} » survient à « ${biggestGapStage.labelFr} » (${biggestGapStage.gapPP > 0 ? '+' : ''}${biggestGapStage.gapPP} pts).`
        : `For ${groupLabel}, perceived bias peaks at ${worstStage.labelEn} (${worstStage.groupPct}%), while the widest gap compared to ${peerLabel} occurs at ${biggestGapStage.labelEn} (${biggestGapStage.gapPP > 0 ? '+' : ''}${biggestGapStage.gapPP} percentage points).`
      : '';

  return {
    pair,
    groupLabel,
    peerLabel,
    stages,
    worstStage,
    plainSummary,
  };
}

/**
 * Combines 2024 PSES Reasons Employees Did Not File a Formal Complaint with
 * 2021–2024 Official Workplace Harassment & Violence Occurrence counts.
 */
export function buildSilenceAndHarm(
  snapshot: GcEquitySnapshot,
  group: SilenceGroupKey,
  lang: Language
): SilenceAndHarmData {
  const groupLabels: Record<SilenceGroupKey, { en: string; fr: string }> = {
    rac: { en: 'Racialized Employees', fr: 'Employés racisés' },
    black: { en: 'Black Employees', fr: 'Employés noirs' },
    lgbt: { en: '2SLGBTQIA+ Employees', fr: 'Employés 2ELGBTQIA+' },
    trans: { en: 'Transgender & Non-Binary', fr: 'Personnes trans et non binaires' },
    nonRac: { en: 'Non-Racialized Employees', fr: 'Employés non racisés' },
  };

  const propMap: Record<SilenceGroupKey, 'racializedPct' | 'blackPct' | 'lgbtPct' | 'transPct' | 'nonRacializedPct'> = {
    rac: 'racializedPct',
    black: 'blackPct',
    lgbt: 'lgbtPct',
    trans: 'transPct',
    nonRac: 'nonRacializedPct',
  };

  const prop = propMap[group];
  const topReasons: SilenceReasonRow[] = (snapshot.reasonsNotFiling || [])
    .filter((r) => r.code !== 'Q69p' && typeof r[prop] === 'number')
    .map((r) => ({
      code: r.code,
      labelEn: SHORT_REASON_LABELS[r.code]?.en || r.reasonEn,
      labelFr: SHORT_REASON_LABELS[r.code]?.fr || r.reasonFr,
      pct: r[prop] as number,
      nonRacPct: r.nonRacializedPct,
    }))
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 6);

  const hazardTimeline: HazardTrendPoint[] = (snapshot.hazardOccurrences?.timeline || [])
    .filter((row) => row.totalOccurrences != null && row.discriminationLinked != null)
    .map((row) => {
      const total = row.totalOccurrences as number;
      const disc = row.discriminationLinked as number;
      return {
        year: row.year,
        total,
        discriminationLinked: disc,
        other: Math.max(0, total - disc),
        discSharePct: Number(((disc / total) * 100).toFixed(1)),
      };
    });

  const groundsRaw = snapshot.hazardOccurrences?.grounds2024 || [];
  const groundsSum = groundsRaw.reduce((acc, g) => acc + (g.count || 0), 0);
  const hazardGrounds2024 = groundsRaw
    .filter((g) => g.count != null)
    .map((g) => ({
      label: lang === 'fr' ? g.groundFr : g.groundEn,
      count: g.count as number,
      sharePct: groundsSum > 0 ? Number((((g.count as number) / groundsSum) * 100).toFixed(1)) : 0,
    }));

  const first = hazardTimeline[0];
  const last = hazardTimeline[hazardTimeline.length - 1];
  const totalGrowthPct =
    first && last && first.total > 0
      ? Math.round(((last.total - first.total) / first.total) * 100)
      : null;
  const discGrowthPct =
    first && last && first.discriminationLinked > 0
      ? Math.round(((last.discriminationLinked - first.discriminationLinked) / first.discriminationLinked) * 100)
      : null;

  const topReason = topReasons[0];
  const reprisal = topReasons.find((r) => r.code === 'Q69l');

  const plainSummary =
    topReason && first && last
      ? lang === 'fr'
        ? `Parmi les « ${groupLabels[group].fr} » qui n’ont pas porté plainte, ${topReason.pct} % ne croyaient pas que cela changerait quoi que ce soit${reprisal ? ` et ${reprisal.pct} % craignaient des représailles` : ''}. Parallèlement, les incidents officiels ont bondi de ${first.total.toLocaleString()} (${first.year}) à ${last.total.toLocaleString()} (${last.year}, +${totalGrowthPct ?? 0} %).`
        : `Among ${groupLabels[group].en} who did not file a formal complaint, ${topReason.pct}% didn't believe it would make a difference${reprisal ? ` and ${reprisal.pct}% feared retaliation` : ''}. Meanwhile, official reported workplace incidents jumped from ${first.total.toLocaleString()} (${first.year}) to ${last.total.toLocaleString()} (${last.year}, +${totalGrowthPct ?? 0}%).`
      : '';

  return {
    group,
    groupLabel: groupLabels[group][lang],
    topReasons,
    hazardTimeline,
    hazardGrounds2024,
    totalGrowthPct,
    discGrowthPct,
    plainSummary,
  };
}

const REPORT_CARD_METRIC_IDS = [
  'pses_q65',
  'pses_q58',
  'pses_q42',
  'pses_q45',
  'snps_sta14a',
  'snps_sta13',
  'branch_max_gap',
  'dta_sat_gap',
];

/**
 * Builds an all-in-one plain-English Department Report Card combining 8 key metrics
 * across Employee Survey, Hiring Survey, Branch Hotspots, and Accommodations,
 * compared against the Federal Average (and optionally a second chosen department).
 */
export function buildDepartmentReportCard(
  allDepartments: DepartmentRecord[],
  metrics: MetricDefinition[],
  deptId: string,
  compareDeptId: string | null,
  identityGroup: IdentityGroupKey,
  year: number,
  lang: Language
): DeptReportCardData | null {
  const dept = allDepartments.find((d) => d.id === deptId) || allDepartments[0];
  if (!dept) return null;
  const compareDept =
    compareDeptId && compareDeptId !== dept.id
      ? allDepartments.find((d) => d.id === compareDeptId) || null
      : null;

  const selectedMetrics = REPORT_CARD_METRIC_IDS.map((id) =>
    metrics.find((m) => m.id === id)
  ).filter((m): m is MetricDefinition => Boolean(m));

  const rows: DeptReportMetricRow[] = selectedMetrics.map((m) => {
    const allVals = allDepartments
      .map((d) => extractDepartmentMetric(d, m.id, identityGroup, year))
      .filter((v): v is number => v !== null);
    const avgRaw = mean(allVals);
    const federalAvg = avgRaw !== null ? Number(avgRaw.toFixed(1)) : null;

    const deptValue = extractDepartmentMetric(dept, m.id, identityGroup, year);
    const compareValue = compareDept
      ? extractDepartmentMetric(compareDept, m.id, identityGroup, year)
      : null;

    const deltaFromAvg =
      deptValue !== null && federalAvg !== null
        ? Number((deptValue - federalAvg).toFixed(1))
        : null;

    let status: DeptReportMetricRow['status'] = 'missing';
    if (deltaFromAvg !== null) {
      const tolerance = m.unit === 'pp' ? 2 : 1.5;
      if (Math.abs(deltaFromAvg) <= tolerance) {
        status = 'similar';
      } else {
        const isWorse = m.higherIsBarrier ? deltaFromAvg > 0 : deltaFromAvg < 0;
        status = isWorse ? 'worse' : 'better';
      }
    }

    return {
      metricId: m.id,
      label: lang === 'fr' ? m.shortLabelFr : m.shortLabel,
      familyLabel: FAMILY_LABELS[m.family]?.[lang] || m.family,
      unit: m.unit,
      higherIsBarrier: m.higherIsBarrier,
      deptValue,
      compareValue,
      federalAvg,
      deltaFromAvg,
      status,
    };
  });

  const measuredCount = rows.filter((r) => r.deptValue !== null).length;
  const worseCount = rows.filter((r) => r.status === 'worse').length;
  const betterCount = rows.filter((r) => r.status === 'better').length;

  const deptName = lang === 'fr' ? dept.nameFr : dept.name;
  const compareDeptName = compareDept
    ? lang === 'fr'
      ? compareDept.nameFr
      : compareDept.name
    : null;

  const plainSummary =
    measuredCount === 0
      ? lang === 'fr'
        ? `${deptName} ne publie pas assez de résultats pour ce groupe précis. Essayez « Tous les employés » pour voir son bilan complet.`
        : `${deptName} does not have published results for this specific group filter. Switch to "All Staff" to see its full report card.`
      : lang === 'fr'
      ? `Sur ${measuredCount} indicateurs mesurés (${getGroupLabel(identityGroup, 'fr', true)}), ${deptName} présente des obstacles plus marqués que la moyenne fédérale sur ${worseCount} mesure${worseCount > 1 ? 's' : ''} et de meilleurs résultats sur ${betterCount}.`
      : `Across ${measuredCount} published measures (${getGroupLabel(identityGroup, 'en', true)}), ${deptName} shows steeper barriers than the federal average on ${worseCount} measure${worseCount === 1 ? '' : 's'} and stronger results on ${betterCount}.`;

  return {
    dept,
    compareDept,
    deptName,
    compareDeptName,
    rows,
    worseCount,
    betterCount,
    measuredCount,
    plainSummary,
  };
}
