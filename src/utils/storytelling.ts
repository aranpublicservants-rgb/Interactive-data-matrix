import {
  DepartmentRecord,
  GcEquitySnapshot,
  IdentityGroupKey,
  Language,
  ViewTab,
} from '../types/equity';
import { computePearson, extractDepartmentMetric, mean } from './analytics';
import {
  HistoricPsesBundlePartition,
  RecentUpdates2026Partition,
} from './partitionLoader';
import { EvidenceTabId } from './userFriendlyTools';
import rawHistoricBundle from '../data/partitions/historic-pses-bundle.json';

const historicBundle = rawHistoricBundle as unknown as HistoricPsesBundlePartition;

export type StoryVisualKind =
  | 'correlation_scatter'
  | 'quadrant_spotlight'
  | 'comparison_bars'
  | 'multi_series_curve';

export interface StoryKeyStat {
  value: string;
  labelEn: string;
  labelFr: string;
  tone?: 'primary' | 'alert' | 'neutral';
}

export interface StoryScatterPoint {
  id: string;
  labelEn: string;
  labelFr: string;
  shortLabel: string;
  x: number;
  y: number;
  employees: number | null;
  highlight?: boolean;
  deptId?: string;
}

export interface StoryBarItem {
  id: string;
  labelEn: string;
  labelFr: string;
  value: number;
  secondaryValue?: number | null;
  secondaryLabelEn?: string;
  secondaryLabelFr?: string;
  noteEn?: string;
  noteFr?: string;
  tone?: 'primary' | 'alert' | 'muted';
  deptId?: string;
}

export interface StoryCurveSeries {
  id: string;
  labelEn: string;
  labelFr: string;
  color: string;
  dashed?: boolean;
  points: Array<{
    xLabelEn: string;
    xLabelFr: string;
    y: number | null;
    count?: number | null;
  }>;
}

export interface StoryExploreLink {
  labelEn: string;
  labelFr: string;
  targetView: ViewTab;
  targetEvidenceTab?: EvidenceTabId;
  targetGroup?: IdentityGroupKey;
  targetPair?: { xId: string; yId: string };
  deptId?: string;
}

export interface StoryChapter {
  id: string;
  kickerEn: string;
  kickerFr: string;
  headlineEn: string;
  headlineFr: string;
  narrativeEn: string[];
  narrativeFr: string[];
  takeawayEn: string;
  takeawayFr: string;
  sourceEn: string;
  sourceFr: string;
  regimeNoticeEn?: string;
  regimeNoticeFr?: string;
  keyStats: StoryKeyStat[];
  visualKind: StoryVisualKind;
  visualTitleEn: string;
  visualTitleFr: string;
  visualSubtitleEn: string;
  visualSubtitleFr: string;
  /** For correlation_scatter & quadrant_spotlight */
  scatter?: {
    xLabelEn: string;
    xLabelFr: string;
    yLabelEn: string;
    yLabelFr: string;
    xUnit: '%' | 'pp';
    yUnit: '%' | 'pp';
    r: number | null;
    n: number;
    slope: number | null;
    intercept: number | null;
    xMean: number | null;
    yMean: number | null;
    plainCorrelationEn: string;
    plainCorrelationFr: string;
    quadrantLabels?: {
      topLeftEn: string;
      topLeftFr: string;
      topRightEn: string;
      topRightFr: string;
      bottomLeftEn: string;
      bottomLeftFr: string;
      bottomRightEn: string;
      bottomRightFr: string;
    };
    points: StoryScatterPoint[];
  };
  /** For comparison_bars */
  bars?: {
    unit: '%' | 'pp';
    primaryLegendEn?: string;
    primaryLegendFr?: string;
    secondaryLegendEn?: string;
    secondaryLegendFr?: string;
    benchmarkValue?: number | null;
    benchmarkLabelEn?: string;
    benchmarkLabelFr?: string;
    items: StoryBarItem[];
  };
  /** For multi_series_curve */
  curve?: {
    yLabelEn: string;
    yLabelFr: string;
    unit: '%';
    yMin?: number;
    yMax?: number;
    /** Optional interactive career-by-service org switcher metadata */
    supportsCareerOrgSwitch?: boolean;
    /** Optional interactive CAF component toggle (Regular Force vs Primary Reserve) */
    supportsCafComponentSwitch?: boolean;
    series: StoryCurveSeries[];
  };
  exploreLink: StoryExploreLink;
}

export interface GuidedStory {
  id: string;
  shortTitleEn: string;
  shortTitleFr: string;
  titleEn: string;
  titleFr: string;
  subtitleEn: string;
  subtitleFr: string;
  audienceEn: string;
  audienceFr: string;
  readMinutes: number;
  hasNewData?: boolean;
  chapters: StoryChapter[];
}

const KNOWN_DEPT_SHORT: Record<string, string> = {
  'correctional-service-canada': 'CSC',
  'canada-border-services-agency': 'CBSA',
  'employment-and-social-development-canada': 'ESDC',
  'national-defence': 'DND',
  'global-affairs-canada': 'GAC',
  'public-services-and-procurement-canada': 'PSPC',
  'canada-revenue-agency': 'CRA',
  'immigration-refugees-and-citizenship-canada': 'IRCC',
  'fisheries-and-oceans-canada': 'DFO',
  'health-canada': 'HC',
  'shared-services-canada': 'SSC',
  'indigenous-services-canada': 'ISC',
  'environment-and-climate-change-canada': 'ECCC',
  'treasury-board-of-canada-secretariat': 'TBS',
  'privy-council-office': 'PCO',
  'department-of-justice-canada': 'DOJ',
  'department-of-justice': 'DOJ',
  'public-prosecution-service-of-canada': 'PPSC',
  'canadian-intergovernmental-conference-secretariat': 'CICS',
  'canadian-human-rights-commission': 'CHRC',
  'canadian-radio-television-and-telecommunications-commission': 'CRTC',
  'administrative-tribunals-support-service-of-canada': 'ATSSC',
  'public-safety-canada': 'PS',
  'office-of-the-commissioner-of-lobbying-of-canada': 'OCL',
  'international-joint-commission': 'IJC',
  'military-grievances-external-review-committee': 'MGERC',
  'office-of-the-commissioner-for-federal-judicial-affairs-canada': 'FJA',
};

function shortDeptLabel(dept: DepartmentRecord): string {
  if (KNOWN_DEPT_SHORT[dept.id]) return KNOWN_DEPT_SHORT[dept.id];
  if (dept.acronym && dept.acronym.length >= 2 && dept.acronym.length <= 7) return dept.acronym;
  return (
    dept.name
      .split(/[\s-]+/)
      .filter((w) => !['of', 'and', 'the', 'for', 'in'].includes(w.toLowerCase()))
      .slice(0, 4)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || dept.name.slice(0, 6)
  );
}

function buildScatterChapterData(
  departments: DepartmentRecord[],
  xMetricId: string,
  yMetricId: string,
  opts: {
    xLabelEn: string;
    xLabelFr: string;
    yLabelEn: string;
    yLabelFr: string;
    xUnit?: '%' | 'pp';
    yUnit?: '%' | 'pp';
    highlightCount?: number;
    highlightMode?: 'extremes' | 'high_both';
  }
) {
  const rawPts: Array<{ dept: DepartmentRecord; x: number; y: number }> = [];
  for (const dept of departments) {
    const x = extractDepartmentMetric(dept, xMetricId, 'all', 2025);
    const y = extractDepartmentMetric(dept, yMetricId, 'all', 2025);
    if (x !== null && y !== null && Number.isFinite(x) && Number.isFinite(y)) {
      rawPts.push({ dept, x, y });
    }
  }

  const xs = rawPts.map((p) => p.x);
  const ys = rawPts.map((p) => p.y);
  const corr = computePearson(xs, ys);
  const xMean = mean(xs);
  const yMean = mean(ys);

  // Pick standout organizations to label cleanly without clutter
  const highlightSet = new Set<string>();
  const count = opts.highlightCount ?? 6;
  if (opts.highlightMode === 'high_both') {
    const sorted = [...rawPts].sort((a, b) => b.x + b.y - (a.x + a.y));
    sorted.slice(0, Math.min(4, count)).forEach((p) => highlightSet.add(p.dept.id));
    sorted.slice(-2).forEach((p) => highlightSet.add(p.dept.id));
  } else {
    const byYDesc = [...rawPts].sort((a, b) => b.y - a.y);
    const byYAsc = [...rawPts].sort((a, b) => a.y - b.y);
    byYDesc.slice(0, 3).forEach((p) => highlightSet.add(p.dept.id));
    byYAsc.slice(0, 2).forEach((p) => highlightSet.add(p.dept.id));
    const largest = [...rawPts].sort((a, b) => (b.dept.employees ?? 0) - (a.dept.employees ?? 0));
    if (largest[0]) highlightSet.add(largest[0].dept.id);
  }

  const rVal = corr.r;
  const rAbs = rVal !== null ? Math.abs(rVal) : 0;
  const strengthEn =
    rAbs >= 0.7 ? 'very strong' : rAbs >= 0.5 ? 'strong' : rAbs >= 0.3 ? 'clear' : 'mild';
  const strengthFr =
    rAbs >= 0.7 ? 'très fort' : rAbs >= 0.5 ? 'fort' : rAbs >= 0.3 ? 'clair' : 'modéré';

  const plainCorrelationEn =
    rVal === null
      ? 'Not enough organizations with both measures.'
      : rVal < 0
      ? `A ${strengthEn} inverse link (r = ${rVal.toFixed(2)} across ${corr.n} organizations): where ${opts.xLabelEn.toLowerCase()} is higher, ${opts.yLabelEn.toLowerCase()} is consistently lower.`
      : `A ${strengthEn} positive link (r = +${rVal.toFixed(2)} across ${corr.n} organizations): organizations scoring higher on ${opts.xLabelEn.toLowerCase()} also tend to score higher on ${opts.yLabelEn.toLowerCase()}.`;

  const plainCorrelationFr =
    rVal === null
      ? 'Données insuffisantes pour comparer ces deux mesures.'
      : rVal < 0
      ? `Un lien inverse ${strengthFr} (r = ${rVal.toFixed(2).replace('.', ',')} sur ${corr.n} organisations) : là où « ${opts.xLabelFr.toLowerCase()} » est plus élevé, « ${opts.yLabelFr.toLowerCase()} » est nettement plus bas.`
      : `Un lien positif ${strengthFr} (r = +${rVal.toFixed(2).replace('.', ',')} sur ${corr.n} organisations) : les organisations plus élevées sur « ${opts.xLabelFr.toLowerCase()} » tendent aussi à l’être sur « ${opts.yLabelFr.toLowerCase()} ».`;

  const points: StoryScatterPoint[] = rawPts.map(({ dept, x, y }) => ({
    id: dept.id,
    labelEn: dept.name,
    labelFr: dept.nameFr,
    shortLabel: shortDeptLabel(dept),
    x,
    y,
    employees: dept.employees,
    highlight: highlightSet.has(dept.id),
    deptId: dept.id,
  }));

  return {
    xLabelEn: opts.xLabelEn,
    xLabelFr: opts.xLabelFr,
    yLabelEn: opts.yLabelEn,
    yLabelFr: opts.yLabelFr,
    xUnit: opts.xUnit ?? '%',
    yUnit: opts.yUnit ?? '%',
    r: corr.r,
    n: corr.n,
    slope: corr.slope,
    intercept: corr.intercept,
    xMean,
    yMean,
    plainCorrelationEn,
    plainCorrelationFr,
    points,
  };
}

/**
 * Helper to extract career-by-service curve series for any organization
 * (defaults to "Public Service") from the newly integrated 2024 dataset.
 */
export function buildCareerServiceSeriesForOrg(
  recentUpdates: RecentUpdates2026Partition | null | undefined,
  orgEn = 'Public Service'
): StoryCurveSeries[] {
  if (!recentUpdates) return [];
  const { questions, serviceBands, rows } = recentUpdates.careerByService2024;
  const shortBandEn = (s: string) =>
    s
      .replace(' in the federal public service', '')
      .replace('Less than 3 years', 'Under 3 yrs')
      .replace('More than 20 years', '20+ yrs');
  const shortBandFr = (s: string) =>
    s
      .replace(' à la fonction publique fédérale', '')
      .replace(' dans la fonction publique fédérale', '')
      .replace('Moins de trois ans', 'Moins de 3 ans')
      .replace('Plus de 20 ans', '20 ans et +');

  const colors = ['#083c6b', '#B23844'];
  return questions.map((q, idx) => {
    const pts = serviceBands.map((band) => {
      const match = rows.find(
        (r) => r.questionEn === q.en && r.orgEn === orgEn && r.serviceBandEn === band.en
      );
      return {
        xLabelEn: shortBandEn(band.en),
        xLabelFr: shortBandFr(band.fr),
        y: match?.agreedPct ?? null,
        count: match?.responses ?? null,
      };
    });
    return {
      id: `career-q-${idx}`,
      labelEn: q.en,
      labelFr: q.fr,
      color: colors[idx % colors.length],
      dashed: idx === 1,
      points: pts,
    };
  });
}

/**
 * Helper to build CAF military departure rate curve series (strictly military —
 * never mixed with DND civilian public service).
 */
export function buildCafDepartureSeries(
  recentUpdates: RecentUpdates2026Partition | null | undefined,
  component: 'regular' | 'reserve' = 'regular'
): StoryCurveSeries[] {
  if (!recentUpdates) return [];
  const source =
    component === 'regular'
      ? recentUpdates.cafMilitaryMetrics.regularForceDepartureByService
      : recentUpdates.cafMilitaryMetrics.primaryReserveDepartureByService;
  // Select clean milestone years 0..30 (every 2 years + key milestones 1, 3, 5, 10, 15, 20, 25, 30) so chart stays legible
  const keepSet = new Set(['0', '1', '2', '3', '5', '8', '10', '12', '15', '18', '20', '22', '25', '28', '30']);
  const filtered = source.filter((row) => keepSet.has(row.yearsOfServiceEn));
  return [
    {
      id: 'caf-women',
      labelEn: 'Women (Military)',
      labelFr: 'Femmes (Militaires)',
      color: '#B23844',
      points: filtered.map((r) => ({
        xLabelEn: `${r.yearsOfServiceEn}y`,
        xLabelFr: `${r.yearsOfServiceEn} a`,
        y: r.womenDeparturePct,
        count: r.womenCount2019_20,
      })),
    },
    {
      id: 'caf-men',
      labelEn: 'Men (Military)',
      labelFr: 'Hommes (Militaires)',
      color: '#2D6099',
      dashed: true,
      points: filtered.map((r) => ({
        xLabelEn: `${r.yearsOfServiceEn}y`,
        xLabelFr: `${r.yearsOfServiceEn} a`,
        y: r.menDeparturePct,
        count: r.menCount2019_20,
      })),
    },
  ];
}

/**
 * Builds all 5 curated bilingual Guided Stories from live federal snapshot data
 * plus the newly published 2026 GC Equity datasets.
 */
export function buildGuidedStories(
  snapshot: GcEquitySnapshot,
  recentUpdates?: RecentUpdates2026Partition | null
): GuidedStory[] {
  const depts = snapshot.departments;

  // --- STORY 1 COMPUTATIONS: Complaint Safety, Psychological Health & Silence ---
  const safetyVsDisc = buildScatterChapterData(depts, 'pses_q42', 'pses_q65', {
    xLabelEn: 'Feel safe filing a complaint (%)',
    xLabelFr: 'Se sentent en sécurité pour porter plainte (%)',
    yLabelEn: 'Experienced discrimination (%)',
    yLabelFr: 'Ont vécu de la discrimination (%)',
    highlightCount: 6,
  });

  const psychVsDisc = buildScatterChapterData(depts, 'pses_q81', 'pses_q65', {
    xLabelEn: 'Psychologically healthy workplace (%)',
    xLabelFr: 'Milieu psychologiquement sain (%)',
    yLabelEn: 'Experienced discrimination (%)',
    yLabelFr: 'Ont vécu de la discrimination (%)',
    highlightCount: 6,
  });

  const silenceBars: StoryBarItem[] = (snapshot.reasonsNotFiling || [])
    .slice(0, 6)
    .map((r, idx) => ({
      id: `silence-${idx}`,
      labelEn: r.reasonEn.replace(/\s*\(.*?\)/g, ''),
      labelFr: r.reasonFr.replace(/\s*\(.*?\)/g, ''),
      value: r.racializedPct ?? 0,
      secondaryValue: r.nonRacializedPct ?? null,
      secondaryLabelEn: 'Non-racialized staff',
      secondaryLabelFr: 'Personnel non racisé',
      tone: idx < 2 ? 'alert' : 'primary',
    }));

  const topSilencePct = silenceBars[0]?.value ?? 62;
  const reprisalPct = silenceBars[1]?.value ?? 45;

  const story1: GuidedStory = {
    id: 'safety-and-silence',
    shortTitleEn: 'Speaking up & safety',
    shortTitleFr: 'Sécurité et silence',
    titleEn: 'Why feeling safe to speak up predicts lower discrimination',
    titleFr: 'Pourquoi se sentir en sécurité pour parler va de pair avec moins de discrimination',
    subtitleEn:
      'Across federal departments, complaint safety and psychological health move tightly with lower workplace discrimination — yet most affected employees never file formally.',
    subtitleFr:
      'Dans les ministères fédéraux, la sécurité pour porter plainte et la santé psychologique suivent étroitement la baisse de la discrimination — pourtant la majorité des personnes touchées ne portent pas plainte.',
    audienceEn: 'All stakeholders · Leaders · Employee networks',
    audienceFr: 'Tous les publics · Direction · Réseaux d’employés',
    readMinutes: 3,
    chapters: [
      {
        id: 'safety-vs-disc',
        kickerEn: 'Chapter 1 of 3 · Core correlation',
        kickerFr: 'Chapitre 1 sur 3 · Corrélation clé',
        headlineEn: 'Where employees feel safe filing a complaint, discrimination is sharply lower',
        headlineFr: 'Là où les employés se sentent en sécurité pour porter plainte, la discrimination chute',
        narrativeEn: [
          `Compare ${safetyVsDisc.n} federal organizations side by side: each dot on the right is a real department or agency. Organizations on the right side have higher trust that a formal complaint will not trigger retaliation; organizations near the top report higher discrimination.`,
          `The downward slope is unmistakable (r = ${safetyVsDisc.r?.toFixed(2) ?? '-0.83'}). Rather than being separate HR issues, fear of speaking up and everyday workplace discrimination reinforce one another across the public service.`,
        ],
        narrativeFr: [
          `Comparez ${safetyVsDisc.n} organisations fédérales côte à côte : chaque point à droite représente un ministère ou un organisme réel. Plus un point est à droite, plus le personnel a confiance de pouvoir porter plainte sans représailles.`,
          `La pente descendante est nette (r = ${(safetyVsDisc.r ?? -0.83).toFixed(2).replace('.', ',')}). La crainte de parler et la discrimination quotidienne ne sont pas des enjeux isolés : ils se renforcent mutuellement.`,
        ],
        takeawayEn:
          'Making complaint processes genuinely safe and independent is not just an administrative fix — it is one of the strongest measurable predictors of a lower-discrimination workplace.',
        takeawayFr:
          'Rendre les mécanismes de plainte réellement sûrs et indépendants n’est pas un simple détail administratif : c’est l’un des meilleurs indicateurs d’un milieu de travail moins discriminatoire.',
        sourceEn: '2024 Public Service Employee Survey across federal organizations',
        sourceFr: 'Sondage auprès des fonctionnaires fédéraux 2024',
        keyStats: [
          {
            value: safetyVsDisc.r !== null ? `r = ${safetyVsDisc.r.toFixed(2)}` : '—',
            labelEn: 'Inverse correlation',
            labelFr: 'Corrélation inverse',
            tone: 'alert',
          },
          {
            value: String(safetyVsDisc.n),
            labelEn: 'Organizations compared',
            labelFr: 'Organisations comparées',
            tone: 'primary',
          },
          {
            value: safetyVsDisc.xMean !== null ? `${safetyVsDisc.xMean.toFixed(0)}%` : '—',
            labelEn: 'Avg. feel safe complaining',
            labelFr: 'Moy. sécurité des plaintes',
            tone: 'neutral',
          },
        ],
        visualKind: 'correlation_scatter',
        visualTitleEn: 'Complaint Safety vs. Workplace Discrimination (2024)',
        visualTitleFr: 'Sécurité des plaintes c. discrimination au travail (2024)',
        visualSubtitleEn: 'Click any organization dot to inspect its full workplace profile',
        visualSubtitleFr: 'Cliquez sur un point pour ouvrir le profil complet de l’organisation',
        scatter: safetyVsDisc,
        exploreLink: {
          labelEn: 'Open full Correlation Matrix',
          labelFr: 'Ouvrir la matrice de corrélation',
          targetView: 'matrix',
          targetPair: { xId: 'pses_q42', yId: 'pses_q65' },
        },
      },
      {
        id: 'psych-vs-disc',
        kickerEn: 'Chapter 2 of 3 · Workplace climate',
        kickerFr: 'Chapitre 2 sur 3 · Climat de travail',
        headlineEn: 'Psychological health and discrimination move in near lockstep',
        headlineFr: 'Santé psychologique et discrimination évoluent presque en miroir',
        narrativeEn: [
          `When we test psychological workplace health against reported discrimination across ${psychVsDisc.n} organizations, the correlation is just as striking (r = ${psychVsDisc.r?.toFixed(2) ?? '-0.80'}).`,
          `Departments where employees describe their workplace as psychologically healthy almost never appear in the highest discrimination tier — showing that inclusion and everyday mental health are two sides of the same management culture.`,
        ],
        narrativeFr: [
          `En croisant la santé psychologique au travail avec la discrimination déclarée dans ${psychVsDisc.n} organisations, le lien est tout aussi frappant (r = ${(psychVsDisc.r ?? -0.80).toFixed(2).replace('.', ',')}).`,
          `Les ministères où le personnel décrit un milieu psychologiquement sain figurent rarement parmi les taux élevés de discrimination : inclusion et santé mentale relèvent de la même culture de gestion.`,
        ],
        takeawayEn:
          'Teams working on workplace wellness and teams working on anti-racism or accessibility should share goals and accountability — improving one directly strengthens the other.',
        takeawayFr:
          'Les équipes de mieux-être au travail et celles chargées de l’inclusion devraient partager leurs objectifs : améliorer l’un renforce directement l’autre.',
        sourceEn: '2024 Public Service Employee Survey — Workplace health & discrimination',
        sourceFr: 'Sondage auprès des fonctionnaires fédéraux 2024 — Santé et discrimination',
        keyStats: [
          {
            value: psychVsDisc.r !== null ? `r = ${psychVsDisc.r.toFixed(2)}` : '—',
            labelEn: 'Inverse correlation',
            labelFr: 'Corrélation inverse',
            tone: 'alert',
          },
          {
            value: psychVsDisc.xMean !== null ? `${psychVsDisc.xMean.toFixed(0)}%` : '—',
            labelEn: 'Avg. psychologically healthy',
            labelFr: 'Moy. milieu sain',
            tone: 'primary',
          },
          {
            value: psychVsDisc.yMean !== null ? `${psychVsDisc.yMean.toFixed(1)}%` : '—',
            labelEn: 'Avg. discrimination rate',
            labelFr: 'Taux moyen de discrimination',
            tone: 'neutral',
          },
        ],
        visualKind: 'correlation_scatter',
        visualTitleEn: 'Psychological Workplace Health vs. Discrimination (2024)',
        visualTitleFr: 'Santé psychologique au travail c. discrimination (2024)',
        visualSubtitleEn: 'Hover or click any dot to compare organizations',
        visualSubtitleFr: 'Survolez ou cliquez sur un point pour comparer les organisations',
        scatter: psychVsDisc,
        exploreLink: {
          labelEn: 'Explore Hidden Barriers & Complaint Safety',
          labelFr: 'Explorer les obstacles cachés et plaintes',
          targetView: 'bias',
        },
      },
      {
        id: 'why-people-stay-silent',
        kickerEn: 'Chapter 3 of 3 · Unreported harm',
        kickerFr: 'Chapitre 3 sur 3 · Préjudices non signalés',
        headlineEn: 'Low formal complaint counts do not mean low discrimination',
        headlineFr: 'Peu de plaintes officielles ne signifie pas peu de discrimination',
        narrativeEn: [
          `Among racialized public servants who experienced discrimination and chose not to file a formal complaint, ${topSilencePct}% said they did not believe it would make a difference, and ${reprisalPct}% feared reprisal or harm to their career.`,
          `Because most incidents never enter a formal HR file, leaders who judge workplace health solely by formal grievance counts miss the largest share of lived workplace barriers.`,
        ],
        narrativeFr: [
          `Parmi les fonctionnaires racisés ayant subi de la discrimination sans déposer de plainte officielle, ${topSilencePct} % estimaient que cela ne changerait rien et ${reprisalPct} % craignaient des représailles ou un frein à leur carrière.`,
          `Comme la majorité des incidents n’atteignent jamais un dossier officiel, évaluer le climat de travail uniquement selon le nombre de griefs masque la majeure partie du vécu réel.`,
        ],
        takeawayEn:
          'Track anonymous survey climate alongside complaint outcomes — and publish transparent proof that speaking up leads to real, retaliation-free follow-up.',
        takeawayFr:
          'Suivez les résultats anonymes en parallèle des plaintes officielles, et démontrez de façon transparente que signaler un problème mène à des mesures concrètes sans représailles.',
        sourceEn: '2024 Public Service Employee Survey — Reasons for not filing a complaint',
        sourceFr: 'Sondage auprès des fonctionnaires fédéraux 2024 — Raisons de ne pas porter plainte',
        keyStats: [
          {
            value: `${topSilencePct}%`,
            labelEn: 'Thought it would not help',
            labelFr: 'Croyaient que rien ne changerait',
            tone: 'alert',
          },
          {
            value: `${reprisalPct}%`,
            labelEn: 'Feared career reprisal',
            labelFr: 'Craignaient des représailles',
            tone: 'alert',
          },
          {
            value: '29%',
            labelEn: 'Doubted process fairness',
            labelFr: 'Doutaient du processus',
            tone: 'primary',
          },
        ],
        visualKind: 'comparison_bars',
        visualTitleEn: 'Top Reasons Employees Did Not File a Discrimination Complaint',
        visualTitleFr: 'Principales raisons de ne pas déposer de plainte pour discrimination',
        visualSubtitleEn: 'Racialized employees (solid) compared with non-racialized employees (outline)',
        visualSubtitleFr: 'Employés racisés (plein) comparés aux employés non racisés (contour)',
        bars: {
          unit: '%',
          primaryLegendEn: 'Racialized employees',
          primaryLegendFr: 'Employés racisés',
          secondaryLegendEn: 'Non-racialized employees',
          secondaryLegendFr: 'Employés non racisés',
          items: silenceBars,
        },
        exploreLink: {
          labelEn: 'View Compare Organizations & Silence Breakdown',
          labelFr: 'Voir l’analyse complète du silence',
          targetView: 'overview',
        },
      },
    ],
  };

  // --- STORY 2 COMPUTATIONS: Hidden Inside Department Averages & Work Conditions ---
  const branchDepts = depts.filter(
    (d) =>
      d.branchSummary &&
      d.branchSummary.maxGapPP !== null &&
      d.psesAll?.Q65 !== null &&
      d.psesAll?.Q65 !== undefined
  );
  const branchAvgQ65 = mean(branchDepts.map((d) => d.psesAll!.Q65)) ?? 9.5;
  const branchAvgMaxGap = mean(branchDepts.map((d) => d.branchSummary!.maxGapPP!)) ?? 25;
  const topBranchDepts = [...branchDepts]
    .sort((a, b) => (b.branchSummary!.maxGapPP ?? 0) - (a.branchSummary!.maxGapPP ?? 0));

  const branchQuadPoints: StoryScatterPoint[] = branchDepts.map((d) => {
    const isTop = topBranchDepts.slice(0, 5).some((x) => x.id === d.id);
    return {
      id: d.id,
      labelEn: d.name,
      labelFr: d.nameFr,
      shortLabel: shortDeptLabel(d),
      x: d.psesAll!.Q65,
      y: d.branchSummary!.maxGapPP!,
      employees: d.employees,
      highlight: isTop || d.id === 'global-affairs-canada',
      deptId: d.id,
    };
  });

  const topBranchBars: StoryBarItem[] = topBranchDepts.slice(0, 7).map((d, idx) => ({
    id: `br-${d.id}`,
    labelEn: `${shortDeptLabel(d)} · ${d.branchSummary!.maxGapBranch || 'Branch'}`,
    labelFr: `${shortDeptLabel(d)} · ${d.branchSummary!.maxGapBranch || 'Direction'}`,
    value: d.branchSummary!.maxGapPP!,
    noteEn: `${d.branchSummary!.maxGapGroup || 'Equity group'} · Dept overall avg: ${d.psesAll!.Q65}%`,
    noteFr: `${d.branchSummary!.maxGapGroup || 'Groupe d’équité'} · Moyenne ministérielle : ${d.psesAll!.Q65} %`,
    tone: idx < 3 ? 'alert' : 'primary',
    deptId: d.id,
  }));

  const workCondBars: StoryBarItem[] = (recentUpdates?.workArrangementDiscrimination2024.rows || [])
    .filter((r) => r.discriminationPct !== null)
    .sort((a, b) => (b.discriminationPct ?? 0) - (a.discriminationPct ?? 0))
    .map((r, idx) => ({
      id: `wa-${idx}`,
      labelEn: r.categoryEn
        .replace(' at a Government of Canada location all of the time', ' (all the time)')
        .replace(' (i.e. any combination of telework and on-site work)', ''),
      labelFr: r.categoryFr
        .replace(' à un site du gouvernement du Canada', '')
        .replace(' (c.-à-d. toute combinaison de télétravail et de travail sur site)', ''),
      value: r.discriminationPct!,
      noteEn: r.responses ? `${r.responses.toLocaleString('en-CA')} survey responses` : undefined,
      noteFr: r.responses ? `${r.responses.toLocaleString('fr-CA')} réponses au sondage` : undefined,
      tone: r.discriminationPct! >= 13 ? 'alert' : 'primary',
    }));

  const story2: GuidedStory = {
    id: 'hidden-inside-averages',
    shortTitleEn: 'Hidden branch gaps',
    shortTitleFr: 'Écarts dans les directions',
    titleEn: 'Why calm department averages hide wide branch and workplace gaps',
    titleFr: 'Pourquoi des moyennes ministérielles calmes masquent de grands écarts internes',
    subtitleEn:
      'An organization with an average 8%–10% discrimination score can still contain specific branches or on-site shift teams facing gaps up to +49 percentage points.',
    subtitleFr:
      'Une organisation affichant une moyenne de 8 % à 10 % peut néanmoins abriter des directions ou des équipes sur place et par quarts où les écarts atteignent +49 points.',
    audienceEn: 'Deputy heads · Branch directors · Union & network reps',
    audienceFr: 'Sous-ministres · Directions · Représentants syndicaux et réseaux',
    readMinutes: 3,
    hasNewData: Boolean(workCondBars.length > 0),
    chapters: [
      {
        id: 'avg-vs-branch-quadrant',
        kickerEn: 'Chapter 1 of 3 · Looking below the headline',
        kickerFr: 'Chapitre 1 sur 3 · Regarder sous la moyenne',
        headlineEn: 'A calm overall average does not guarantee every branch feels safe',
        headlineFr: 'Une moyenne globale calme ne garantit pas que chaque direction se sente en sécurité',
        narrativeEn: [
          `Look at the upper-left corner of the quadrant map: several departments sit right at or below the federal average (${branchAvgQ65.toFixed(1)}%) overall, yet contain at least one branch where an equity group faces a +35 to +49 percentage-point discrimination spike.`,
          `Because large departments bundle dozens of very different teams into one number, relying only on department-wide scorecards hides localized hotspots where immediate support is needed.`,
        ],
        narrativeFr: [
          `Observez le coin supérieur gauche du graphique : plusieurs ministères se situent à la moyenne fédérale (${branchAvgQ65.toFixed(1).replace('.', ',')} %) ou en dessous, mais comportent une direction où un groupe subit un écart de +35 à +49 points.`,
          `Comme les grands ministères regroupent des dizaines d’équipes distinctes en un seul chiffre, ne regarder que la moyenne globale dissimule les secteurs qui nécessitent une attention immédiate.`,
        ],
        takeawayEn:
          'Always check branch-level results alongside your department headline — targeted branch action works faster than generic all-staff announcements.',
        takeawayFr:
          'Consultez toujours les résultats par direction en parallèle de la moyenne ministérielle : des interventions ciblées agissent plus vite que des messages généraux.',
        sourceEn: `2024 Public Service Employee Survey — Branch comparisons across ${branchDepts.length} departments`,
        sourceFr: `Sondage auprès des fonctionnaires fédéraux 2024 — Comparaisons de directions (${branchDepts.length} ministères)`,
        keyStats: [
          {
            value: String(branchDepts.length),
            labelEn: 'Depts with branch data',
            labelFr: 'Ministères détaillés',
            tone: 'primary',
          },
          {
            value: `+${topBranchDepts[0]?.branchSummary?.maxGapPP ?? 49} pts`,
            labelEn: 'Widest published branch gap',
            labelFr: 'Plus grand écart publié',
            tone: 'alert',
          },
          {
            value: `+${branchAvgMaxGap.toFixed(0)} pts`,
            labelEn: 'Avg. widest branch gap',
            labelFr: 'Moy. du plus grand écart',
            tone: 'neutral',
          },
        ],
        visualKind: 'quadrant_spotlight',
        visualTitleEn: 'Department Overall Discrimination vs. Widest Internal Branch Gap',
        visualTitleFr: 'Discrimination globale du ministère c. plus grand écart interne',
        visualSubtitleEn: 'Upper-left organizations look calm overall but hide steep branch gaps',
        visualSubtitleFr: 'Le coin supérieur gauche masque des écarts prononcés sous une moyenne calme',
        scatter: {
          xLabelEn: 'Department overall discrimination (%)',
          xLabelFr: 'Discrimination globale du ministère (%)',
          yLabelEn: 'Widest internal branch gap (+pts)',
          yLabelFr: 'Plus grand écart interne (+pts)',
          xUnit: '%',
          yUnit: 'pp',
          r: null,
          n: branchDepts.length,
          slope: null,
          intercept: null,
          xMean: branchAvgQ65,
          yMean: branchAvgMaxGap,
          plainCorrelationEn:
            'Dashed lines mark federal averages. Dots above the horizontal line have wider-than-typical branch spikes.',
          plainCorrelationFr:
            'Les lignes pointillées indiquent les moyennes fédérales. Les points au-dessus signalent des écarts internes marqués.',
          quadrantLabels: {
            topLeftEn: 'Calm average · Steep branch gap',
            topLeftFr: 'Moyenne calme · Fort écart interne',
            topRightEn: 'High overall · Steep branch gap',
            topRightFr: 'Élevé partout · Fort écart interne',
            bottomLeftEn: 'Lower overall · Smaller branch gap',
            bottomLeftFr: 'Plus bas · Écart interne limité',
            bottomRightEn: 'Higher overall · Even across branches',
            bottomRightFr: 'Plus élevé · Uniforme entre directions',
          },
          points: branchQuadPoints,
        },
        exploreLink: {
          labelEn: 'Inspect all branches inside your organization',
          labelFr: 'Explorer les directions de votre organisation',
          targetView: 'branches',
        },
      },
      {
        id: 'widest-branch-gaps',
        kickerEn: 'Chapter 2 of 3 · Specific branch spotlights',
        kickerFr: 'Chapitre 2 sur 3 · Directions à surveiller',
        headlineEn: 'Inside central agencies and major departments, gaps exceed +40 points',
        headlineFr: 'Dans des organismes centraux et grands ministères, des écarts dépassent +40 points',
        narrativeEn: [
          `Across published branch comparisons, the steepest gaps show up in specific branches for persons with disabilities, racialized staff, and Indigenous staff — even inside organizations with overall rates of 8% to 10%.`,
          `Click any bar to jump straight to that organization’s full profile and see how its branches compare.`,
        ],
        narrativeFr: [
          `Parmi les comparaisons publiées, les écarts les plus forts touchent des directions précises pour les personnes en situation de handicap, les employés racisés et les employés autochtones — même là où la moyenne globale est de 8 % à 10 %.`,
          `Cliquez sur une barre pour ouvrir le profil complet de l’organisation correspondante.`,
        ],
        takeawayEn:
          'Disaggregated branch data turns vague equity goals into concrete, accountable conversations with the exact leaders who can change daily team norms.',
        takeawayFr:
          'Les données par direction transforment des objectifs généraux en discussions concrètes avec les gestionnaires capables de changer le quotidien des équipes.',
        sourceEn: '2024 Public Service Employee Survey — Branch-level group comparisons',
        sourceFr: 'Sondage auprès des fonctionnaires fédéraux 2024 — Comparaisons par direction',
        keyStats: [
          {
            value: `+${topBranchBars[0]?.value ?? 49} pts`,
            labelEn: 'Peak published gap',
            labelFr: 'Écart maximal publié',
            tone: 'alert',
          },
          {
            value: '8–10%',
            labelEn: 'Overall avg. of top 5',
            labelFr: 'Moy. globale du top 5',
            tone: 'primary',
          },
        ],
        visualKind: 'comparison_bars',
        visualTitleEn: 'Widest Published Branch-Level Discrimination Gaps (+ percentage points)',
        visualTitleFr: 'Plus grands écarts publiés de discrimination par direction (+ points)',
        visualSubtitleEn: 'Comparing the affected group against colleagues in the exact same branch',
        visualSubtitleFr: 'Écart entre le groupe touché et les collègues de la même direction',
        bars: {
          unit: 'pp',
          items: topBranchBars,
        },
        exploreLink: {
          labelEn: 'Open Branches & Groups Explorer',
          labelFr: 'Ouvrir l’explorateur des directions',
          targetView: 'branches',
        },
      },
      {
        id: 'work-location-shift-work',
        kickerEn: 'Chapter 3 of 3 · Newly integrated 2024 data',
        kickerFr: 'Chapitre 3 sur 3 · Nouvelles données 2024 intégrées',
        headlineEn: 'Shift workers and fully on-site staff face the highest discrimination rates',
        headlineFr: 'Les travailleurs par quarts et entièrement sur place subissent le plus de discrimination',
        narrativeEn: [
          `Newly integrated 2024 survey breakdowns reveal a clear divide by how and where people work: shift workers report 15% discrimination compared with 9% for non-shift workers — a 6 percentage-point gap.`,
          `Similarly, employees working on-site all the time report 13% discrimination, compared with 10% for full-time teleworkers and 8% for hybrid employees.`,
        ],
        narrativeFr: [
          `Les nouvelles ventilations du sondage 2024 révèlent un écart net selon les conditions de travail : les travailleurs par quarts signalent 15 % de discrimination contre 9 % pour les autres (+6 points).`,
          `De même, le personnel entièrement sur place rapporte 13 % de discrimination, contre 10 % en télétravail complet et 8 % en mode hybride.`,
        ],
        takeawayEn:
          'Frontline operational sites and shift-based workplaces require dedicated anti-discrimination safeguards — policies designed only for office-based teams miss the highest-risk settings.',
        takeawayFr:
          'Les milieux opérationnels sur place et le travail par quarts exigent des mesures dédiées : les politiques conçues uniquement pour les bureaux manquent les milieux les plus exposés.',
        sourceEn: 'Treasury Board Secretariat — 2024 Employee Survey (work arrangement & shift work)',
        sourceFr: 'Secrétariat du Conseil du Trésor — Sondage 2024 (lieu de travail et quarts)',
        keyStats: [
          {
            value: '15% vs 9%',
            labelEn: 'Shift vs. non-shift workers',
            labelFr: 'Par quarts c. horaire régulier',
            tone: 'alert',
          },
          {
            value: '13% vs 8%',
            labelEn: 'On-site vs. hybrid staff',
            labelFr: 'Sur place c. hybride',
            tone: 'primary',
          },
        ],
        visualKind: 'comparison_bars',
        visualTitleEn: 'Workplace Discrimination by Work Location & Shift Schedule (2024)',
        visualTitleFr: 'Discrimination au travail selon le lieu et l’horaire par quarts (2024)',
        visualSubtitleEn: 'Percentage of employees reporting discrimination in the past 12 months',
        visualSubtitleFr: 'Pourcentage d’employés ayant subi de la discrimination au cours des 12 derniers mois',
        bars: {
          unit: '%',
          benchmarkValue: 9,
          benchmarkLabelEn: 'Non-shift average (9%)',
          benchmarkLabelFr: 'Moyenne hors quarts (9 %)',
          items: workCondBars.length
            ? workCondBars
            : [
                { id: 'shift', labelEn: 'Shift worker', labelFr: 'Travaille par quarts', value: 15, tone: 'alert' },
                { id: 'onsite', labelEn: 'Working on-site (all the time)', labelFr: 'Uniquement sur place', value: 13, tone: 'alert' },
                { id: 'telework', labelEn: 'Teleworking all of the time', labelFr: 'Uniquement en télétravail', value: 10, tone: 'primary' },
                { id: 'nonshift', labelEn: 'Non-shift worker', labelFr: 'Ne travaille pas par quarts', value: 9, tone: 'primary' },
                { id: 'hybrid', labelEn: 'Hybrid', labelFr: 'Hybride', value: 8, tone: 'muted' },
              ],
        },
        exploreLink: {
          labelEn: 'Explore Regions, Age & Work Conditions',
          labelFr: 'Explorer régions, âge et conditions',
          targetView: 'datasets',
          targetEvidenceTab: 'canada',
        },
      },
    ],
  };

  // --- STORY 3 COMPUTATIONS: NEW 2026-12-16 Career by Years of Service, Age & CAF Military ---
  const careerSeriesPS = buildCareerServiceSeriesForOrg(recentUpdates, 'Public Service');
  const ageRows = recentUpdates?.ageExperiences2024.rows || [];
  const ageBars: StoryBarItem[] = ageRows
    .filter((r) => r.harassmentPct !== null || r.discriminationPct !== null)
    .map((r) => ({
      id: `age-${r.order}`,
      labelEn: r.ageGroupEn,
      labelFr: r.ageGroupFr,
      value: r.harassmentPct ?? 0,
      secondaryValue: r.discriminationPct ?? null,
      secondaryLabelEn: 'Discrimination (%)',
      secondaryLabelFr: 'Discrimination (%)',
      tone: (r.harassmentPct ?? 0) >= 13 ? 'alert' : 'primary',
    }));

  const cafRegularSeries = buildCafDepartureSeries(recentUpdates, 'regular');
  const cafWomenBars: StoryBarItem[] = [
    ...(recentUpdates?.cafMilitaryMetrics.womenByComponent || []),
    ...(recentUpdates?.cafMilitaryMetrics.womenByEnvironment || []).filter((x) =>
      x.groupEn.startsWith('Total')
    ),
  ]
    .filter((x) => x.womenPct !== null)
    .map((x, idx) => ({
      id: `caf-w-${idx}`,
      labelEn: x.groupEn,
      labelFr: x.groupFr,
      value: x.womenPct!,
      tone: x.womenPct! < 16 ? 'alert' : 'primary',
    }));

  const story3: GuidedStory = {
    id: 'career-across-years',
    shortTitleEn: 'Careers & years of service',
    shortTitleFr: 'Carrières et années de service',
    titleEn: 'How career support, fairness & departure risk shift across a career',
    titleFr: 'Comment le soutien de carrière, l’équité et les départs évoluent au fil du temps',
    subtitleEn:
      'Featuring newly published GC Equity datasets: civilian career support drops 22 points by mid-career, harassment climbs after age 30, and military departure rates diverge sharply at 20 years.',
    subtitleFr:
      'Intégrant les nouveaux jeux de données d’Équité-GC : le soutien de carrière civil chute de 22 points à mi-carrière, le harcèlement augmente après 30 ans et les départs militaires divergent à 20 ans de service.',
    audienceEn: 'HR leaders · Career planners · Military & civilian stakeholders',
    audienceFr: 'RH · Planification de carrière · Milieux civil et militaire',
    readMinutes: 4,
    hasNewData: true,
    chapters: [
      {
        id: 'career-support-by-service',
        kickerEn: 'Chapter 1 of 4 · Career support (New)',
        kickerFr: 'Chapitre 1 sur 4 · Soutien carrière (Nouveau)',
        headlineEn: 'Career development support drops 22 points once employees pass early career',
        headlineFr: 'Le soutien au développement de carrière chute de 22 points après le début de carrière',
        narrativeEn: [
          `Among federal public servants with under 3 years of service, 70% feel supported in their career development and 61% see fair promotion opportunities. By 11 to 20 years of service, those numbers fall to 48% and 46%.`,
          `Use the organization picker above the chart to compare the federal public service against any of the 71 individual departments and agencies published in this new dataset.`,
        ],
        narrativeFr: [
          `Chez les fonctionnaires comptant moins de 3 ans de service, 70 % se sentent soutenus dans leur développement de carrière et 61 % perçoivent des possibilités de promotion équitables. Entre 11 et 20 ans de service, ces taux tombent à 48 % et 46 %.`,
          `Utilisez le sélecteur d’organisation au-dessus du graphique pour comparer la fonction publique aux 71 organisations publiées dans ce nouveau jeu de données.`,
        ],
        takeawayEn:
          'Mid-career stagnation (years 11–20) is where federal career optimism bottoms out — sponsorship, mobility assignments, and transparent promotion criteria matter most right here.',
        takeawayFr:
          'C’est à mi-carrière (11 à 20 ans) que la confiance envers l’avancement atteint son creux : le parrainage, la mobilité et des promotions transparentes y ont le plus d’impact.',
        sourceEn: 'Treasury Board Secretariat — 2024 Employee Survey (by years of federal service, 71 organizations)',
        sourceFr: 'Secrétariat du Conseil du Trésor — Sondage 2024 (par années de service fédéral, 71 organisations)',
        keyStats: [
          {
            value: '70% → 48%',
            labelEn: 'Career support drop',
            labelFr: 'Baisse du soutien carrière',
            tone: 'alert',
          },
          {
            value: '61% → 45%',
            labelEn: 'Promotion fairness drop',
            labelFr: 'Baisse des promotions perçues',
            tone: 'alert',
          },
          {
            value: '71',
            labelEn: 'Organizations available',
            labelFr: 'Organisations disponibles',
            tone: 'primary',
          },
        ],
        visualKind: 'multi_series_curve',
        visualTitleEn: 'Career Support & Perceived Promotion Fairness by Years of Service (2024)',
        visualTitleFr: 'Soutien de carrière et possibilités de promotion selon les années de service (2024)',
        visualSubtitleEn: 'Percentage of employees agreeing · Switch organizations below to compare',
        visualSubtitleFr: 'Pourcentage d’employés en accord · Changez d’organisation ci-dessous pour comparer',
        curve: {
          yLabelEn: 'Agreed (%)',
          yLabelFr: 'En accord (%)',
          unit: '%',
          yMin: 25,
          yMax: 85,
          supportsCareerOrgSwitch: true,
          series: careerSeriesPS,
        },
        exploreLink: {
          labelEn: 'Explore Career, Age & Regions in full detail',
          labelFr: 'Explorer carrière, âge et régions en détail',
          targetView: 'datasets',
          targetEvidenceTab: 'canada',
        },
      },
      {
        id: 'harassment-by-age',
        kickerEn: 'Chapter 2 of 4 · Harassment by age (New)',
        kickerFr: 'Chapitre 2 sur 4 · Harcèlement par âge (Nouveau)',
        headlineEn: 'Harassment and discrimination double between early career and ages 35–59',
        headlineFr: 'Harcèlement et discrimination doublent entre le début de carrière et 35 à 59 ans',
        narrativeEn: [
          `Employees aged 24 and under report 7% harassment and 5% discrimination. Both climb steadily with age and tenure, reaching 13% harassment and 10%–11% discrimination across every five-year band from 35 to 59.`,
          `Combined with the mid-career drop in perceived career support, this shows that workplace friction intensifies right when employees compete for senior roles and leadership.`,
        ],
        narrativeFr: [
          `Les employés de 24 ans et moins déclarent 7 % de harcèlement et 5 % de discrimination. Les deux taux augmentent progressivement pour atteindre 13 % de harcèlement et 10 % à 11 % de discrimination de 35 à 59 ans.`,
          `Combiné à la baisse du soutien à mi-carrière, ce constat montre que les frictions s’intensifient au moment même où les employés visent des postes supérieurs.`,
        ],
        takeawayEn:
          'Anti-harassment and promotion-fairness efforts need to reach experienced mid-career staff — not just onboarding programs for new hires.',
        takeawayFr:
          'Les initiatives contre le harcèlement et pour l’équité en promotion doivent cibler le personnel chevronné à mi-carrière, pas seulement l’accueil des nouveaux employés.',
        sourceEn: 'Treasury Board Secretariat — 2024 Employee Survey (by age band)',
        sourceFr: 'Secrétariat du Conseil du Trésor — Sondage 2024 (par groupe d’âge)',
        keyStats: [
          {
            value: '7% → 13%',
            labelEn: 'Harassment (≤24 to 35–59)',
            labelFr: 'Harcèlement (≤24 à 35–59 ans)',
            tone: 'alert',
          },
          {
            value: '5% → 11%',
            labelEn: 'Discrimination (≤24 to 35–39)',
            labelFr: 'Discrimination (≤24 à 35–39 ans)',
            tone: 'primary',
          },
        ],
        visualKind: 'comparison_bars',
        visualTitleEn: 'Harassment & Discrimination Rates by Age Group (2024)',
        visualTitleFr: 'Taux de harcèlement et de discrimination selon le groupe d’âge (2024)',
        visualSubtitleEn: 'Harassment (solid bar) and discrimination (outlined bar) in the past 12 months',
        visualSubtitleFr: 'Harcèlement (barre pleine) et discrimination (contour) au cours des 12 derniers mois',
        bars: {
          unit: '%',
          primaryLegendEn: 'Experienced harassment (%)',
          primaryLegendFr: 'Ont vécu du harcèlement (%)',
          secondaryLegendEn: 'Experienced discrimination (%)',
          secondaryLegendFr: 'Ont vécu de la discrimination (%)',
          items: ageBars,
        },
        exploreLink: {
          labelEn: 'Explore Identity & Age Barriers',
          labelFr: 'Explorer les obstacles par identité et âge',
          targetView: 'barriers',
        },
      },
      {
        id: 'caf-departure-by-service',
        kickerEn: 'Chapter 3 of 4 · CAF departures (Military)',
        kickerFr: 'Chapitre 3 sur 4 · Départs FAC (Militaire)',
        headlineEn: 'In the Canadian Armed Forces, women leave at noticeably higher rates around 20–25 years',
        headlineFr: 'Dans les Forces armées canadiennes, les femmes quittent à un taux plus élevé autour de 20 à 25 ans',
        narrativeEn: [
          `Newly integrated Canadian Armed Forces retention data tracks average departure rates by years of military service (2015/16 to 2019/20). In the Regular Force, departures are lowest between years 1 and 8, then surge sharply at the 20-year pension milestone.`,
          `At 20 years of service, women in the Regular Force depart at an average rate of 22.5% compared with 17.5% for men (+5.0 percentage points), and at 25 years women depart at 19.0% versus 14.3% for men.`,
        ],
        narrativeFr: [
          `Les nouvelles données de maintien en poste des Forces armées canadiennes suivent les taux moyens de départ selon les années de service militaire (2015-2016 à 2019-2020). Dans la Force régulière, les départs bondissent nettement au jalon des 20 ans.`,
          `À 20 ans de service, le taux moyen de départ des femmes dans la Force régulière atteint 22,5 % contre 17,5 % pour les hommes (+5,0 points), et à 25 ans il s’élève à 19,0 % contre 14,3 %.`,
        ],
        takeawayEn:
          'Military retention gaps appear at key career milestones rather than only at entry — understanding why experienced military women leave at year 20 is essential for senior-rank representation.',
        takeawayFr:
          'Les écarts de maintien en poste apparaissent à des jalons clés de carrière : comprendre pourquoi les femmes militaires chevronnées quittent à 20 ans est essentiel pour la représentation aux grades supérieurs.',
        sourceEn: 'Department of National Defence — CAF Retention Strategy Annex E (2015/16–2019/20 averages)',
        sourceFr: 'Ministère de la Défense nationale — Stratégie de maintien en poste des FAC, Annexe E (moyennes 2015-2016 à 2019-2020)',
        regimeNoticeEn:
          'Military population only (Canadian Armed Forces) — strictly separate from DND civilian public service employees.',
        regimeNoticeFr:
          'Population militaire uniquement (Forces armées canadiennes) — strictement distincte du personnel civil du MDN.',
        keyStats: [
          {
            value: '22.5% vs 17.5%',
            labelEn: 'Regular Force at 20 yrs (W vs M)',
            labelFr: 'Force régulière à 20 ans (F c. H)',
            tone: 'alert',
          },
          {
            value: '19.0% vs 14.3%',
            labelEn: 'Regular Force at 25 yrs (W vs M)',
            labelFr: 'Force régulière à 25 ans (F c. H)',
            tone: 'alert',
          },
          {
            value: 'Military only',
            labelEn: 'Separate from civilian DND',
            labelFr: 'Distinct du MDN civil',
            tone: 'neutral',
          },
        ],
        visualKind: 'multi_series_curve',
        visualTitleEn: 'Canadian Armed Forces Average Departure Rate by Years of Service',
        visualTitleFr: 'Taux moyen de départ des Forces armées canadiennes selon les années de service',
        visualSubtitleEn: 'Women vs. men (2015/16–2019/20 averages) · Switch between Regular Force and Primary Reserve',
        visualSubtitleFr: 'Femmes c. hommes (moyennes 2015-2016 à 2019-2020) · Basculez entre Force régulière et Première réserve',
        curve: {
          yLabelEn: 'Average departure rate (%)',
          yLabelFr: 'Taux moyen de départ (%)',
          unit: '%',
          yMin: 0,
          yMax: 32,
          supportsCafComponentSwitch: true,
          series: cafRegularSeries,
        },
        exploreLink: {
          labelEn: 'Open Military & Separate Agencies View',
          labelFr: 'Ouvrir Militaires et agences distinctes',
          targetView: 'datasets',
          targetEvidenceTab: 'employers',
        },
      },
      {
        id: 'caf-women-snapshot',
        kickerEn: 'Chapter 4 of 4 · Women in CAF (Military)',
        kickerFr: 'Chapitre 4 sur 4 · Femmes dans les FAC (Militaire)',
        headlineEn: 'Women’s military representation varies widely across ranks and environments',
        headlineFr: 'La représentation des femmes militaires varie fortement selon le grade et l’armée',
        narrativeEn: [
          `In December 2024, women made up 16.3% of the Regular Force overall — with a clear divide between Officers (20.8%) and Non-Commissioned Members (14.5%).`,
          `Across military environments (combining Regular Force and Primary Reserve), representation is highest in the Navy (20.6%) and Air Force, and lowest in the Army.`,
        ],
        narrativeFr: [
          `En décembre 2024, les femmes représentaient 16,3 % de la Force régulière au total, avec un écart marqué entre les officières (20,8 %) et les militaires du rang (14,5 %).`,
          `Selon les éléments militaires (Force régulière et Première réserve combinées), la représentation est la plus élevée dans la Marine (20,6 %) et l’Aviation, et plus basse dans l’Armée de terre.`,
        ],
        takeawayEn:
          'Because military and civilian workforces operate under completely different statutes and career structures, keeping them visually separate prevents distorted federal averages.',
        takeawayFr:
          'Comme les effectifs militaires et civils relèvent de régimes distincts, les analyser séparément évite de fausser les moyennes fédérales.',
        sourceEn: 'Department of National Defence — Women in the Forces Statistics (December 2024)',
        sourceFr: 'Ministère de la Défense nationale — Statistiques sur les femmes dans les Forces (décembre 2024)',
        regimeNoticeEn:
          'Military population only (Canadian Armed Forces) — strictly separate from DND civilian public service employees.',
        regimeNoticeFr:
          'Population militaire uniquement (Forces armées canadiennes) — strictement distincte du personnel civil du MDN.',
        keyStats: [
          {
            value: '16.3%',
            labelEn: 'Total Regular Force',
            labelFr: 'Total Force régulière',
            tone: 'primary',
          },
          {
            value: '20.8% vs 14.5%',
            labelEn: 'Officers vs. NCMs',
            labelFr: 'Officières c. militaires du rang',
            tone: 'alert',
          },
        ],
        visualKind: 'comparison_bars',
        visualTitleEn: 'Women in the Canadian Armed Forces by Component & Environment (Dec 2024)',
        visualTitleFr: 'Les femmes dans les Forces armées canadiennes par composante et élément (déc. 2024)',
        visualSubtitleEn: 'Published December 2024 percentages (Regular Force & Primary Reserve)',
        visualSubtitleFr: 'Pourcentages publiés en décembre 2024 (Force régulière et Première réserve)',
        bars: {
          unit: '%',
          benchmarkValue: 25.1,
          benchmarkLabelEn: 'CAF 2026 goal (25.1%)',
          benchmarkLabelFr: 'Objectif FAC 2026 (25,1 %)',
          items: cafWomenBars,
        },
        exploreLink: {
          labelEn: 'Explore Military & Separate Agencies tables',
          labelFr: 'Explorer les tableaux militaires et agences distinctes',
          targetView: 'datasets',
          targetEvidenceTab: 'employers',
        },
      },
    ],
  };

  // --- STORY 4 COMPUTATIONS: Two Independent Surveys Agree on Hiring Bias ---
  const biasVsDisc = buildScatterChapterData(depts, 'snps_sta14a', 'pses_q65', {
    xLabelEn: 'Reported hiring bias in 2025 (%)',
    xLabelFr: 'Préjugés en dotation déclarés en 2025 (%)',
    yLabelEn: 'Workplace discrimination in 2024 (%)',
    yLabelFr: 'Discrimination au travail en 2024 (%)',
    highlightCount: 6,
    highlightMode: 'high_both',
  });

  const vmStage = (snapshot.staffingBiasStages || []).find((s) =>
    s.groupEn.toLowerCase().includes('members of visible minorities')
  );
  const nonVmStage = (snapshot.staffingBiasStages || []).find((s) =>
    s.groupEn.toLowerCase().includes('not members of visible minorities')
  );

  const stageItems: StoryBarItem[] = [
    {
      id: 'st-interviews',
      labelEn: 'Interviews',
      labelFr: 'Entrevues',
      value: vmStage?.interviews ?? 41,
      secondaryValue: nonVmStage?.interviews ?? 31,
      tone: 'alert',
    },
    {
      id: 'st-screening',
      labelEn: 'Organizational screening',
      labelFr: 'Présélection organisationnelle',
      value: vmStage?.orgScreening ?? 40,
      secondaryValue: nonVmStage?.orgScreening ?? 37,
      tone: 'alert',
    },
    {
      id: 'st-appointments',
      labelEn: 'Final appointment decisions',
      labelFr: 'Décisions de nomination',
      value: vmStage?.appointments ?? 28,
      secondaryValue: nonVmStage?.appointments ?? 24,
      tone: 'primary',
    },
    {
      id: 'st-second-lang',
      labelEn: 'Second-language assessment',
      labelFr: 'Évaluation de langue seconde',
      value: vmStage?.secondLanguage ?? 24,
      secondaryValue: nonVmStage?.secondLanguage ?? 23,
      tone: 'primary',
    },
    {
      id: 'st-written',
      labelEn: 'Written exams',
      labelFr: 'Examens écrits',
      value: vmStage?.writtenExam ?? 15,
      secondaryValue: nonVmStage?.writtenExam ?? 15,
      tone: 'muted',
    },
  ];

  const exLevels = snapshot.publicServiceBenchmark.exLevels || {};
  const exVm = (exLevels.v || []) as Array<number | null>;
  const exInd = (exLevels.i || []) as Array<number | null>;
  const exPwd = (exLevels.d || []) as Array<number | null>;
  const exAllCpa = snapshot.publicServiceBenchmark.cpa || {};

  const execDropItems: StoryBarItem[] = [
    {
      id: 'ex-vm',
      labelEn: 'Racialized employees (Overall vs. Senior Executives)',
      labelFr: 'Employés racisés (Ensemble c. cadres supérieurs)',
      value: exAllCpa.v ?? 23.6,
      secondaryValue: exVm[0] ?? 15.4,
      noteEn: `Drops further at the highest executive tiers (${exVm[3] ?? exVm[2] ?? '—'}%)`,
      noteFr: `Baisse davantage aux échelons les plus élevés (${exVm[3] ?? exVm[2] ?? '—'} %)`,
      tone: 'alert',
    },
    {
      id: 'ex-pwd',
      labelEn: 'Persons with disabilities (Overall vs. Entry Executives)',
      labelFr: 'Personnes handicapées (Ensemble c. cadres niveau 1)',
      value: exAllCpa.d ?? 7.7,
      secondaryValue: exPwd[0] ?? 7.4,
      tone: 'primary',
    },
    {
      id: 'ex-ind',
      labelEn: 'Indigenous employees (Overall vs. Entry Executives)',
      labelFr: 'Employés autochtones (Ensemble c. cadres niveau 1)',
      value: exAllCpa.i ?? 5.3,
      secondaryValue: exInd[0] ?? 4.7,
      tone: 'primary',
    },
  ];

  const story4: GuidedStory = {
    id: 'two-surveys-agree',
    shortTitleEn: 'Hiring & promotion bias',
    shortTitleFr: 'Biais en dotation',
    titleEn: 'When two independent federal surveys agree on hiring and workplace barriers',
    titleFr: 'Quand deux sondages indépendants confirment les mêmes obstacles en dotation',
    subtitleEn:
      'Staffing survey results from 2025 and employee workplace survey results from 2024 come from two different federal agencies — yet they point to the exact same organizations and hiring bottlenecks.',
    subtitleFr:
      'Le sondage sur la dotation 2025 et le sondage auprès des fonctionnaires 2024 proviennent de deux organismes distincts, mais ils pointent les mêmes organisations et étapes de sélection.',
    audienceEn: 'Hiring managers · Staffing advisors · Oversight bodies',
    audienceFr: 'Gestionnaires d’embauche · Conseillers en dotation · Surveillance',
    readMinutes: 3,
    chapters: [
      {
        id: 'snps-vs-pses',
        kickerEn: 'Chapter 1 of 3 · Independent proof',
        kickerFr: 'Chapitre 1 sur 3 · Preuves indépendantes',
        headlineEn: 'Organizations with higher reported hiring bias also show higher workplace discrimination',
        headlineFr: 'Les organisations avec plus de biais en dotation affichent aussi plus de discrimination',
        narrativeEn: [
          `Critics sometimes dismiss a single employee survey as one-off dissatisfaction. Here, we line up two separate national surveys run by different federal agencies across ${biasVsDisc.n} organizations.`,
          `The upward trend (r = ${biasVsDisc.r !== null ? `+${biasVsDisc.r.toFixed(2)}` : '+0.35'}) shows that hiring bias and day-to-day workplace discrimination cluster in the same organizations.`,
        ],
        narrativeFr: [
          `On rejette parfois un sondage isolé comme une insatisfaction passagère. Ici, deux sondages nationaux distincts menés par deux organismes fédéraux sont croisés sur ${biasVsDisc.n} organisations.`,
          `La tendance haussière (r = +${(biasVsDisc.r ?? 0.35).toFixed(2).replace('.', ',')}) montre que les préjugés en dotation et la discrimination quotidienne se concentrent dans les mêmes organisations.`,
        ],
        takeawayEn:
          'When two independent surveys flag the same organization, leadership can act with high confidence that structural hiring and workplace reforms are both needed.',
        takeawayFr:
          'Lorsque deux sondages indépendants signalent la même organisation, la direction dispose d’une preuve solide pour réformer conjointement la dotation et le milieu de travail.',
        sourceEn: '2025 Staffing Survey (Public Service Commission) × 2024 Employee Survey (Treasury Board)',
        sourceFr: 'Sondage sur la dotation 2025 (CFP) × Sondage auprès des fonctionnaires 2024 (SCT)',
        keyStats: [
          {
            value: biasVsDisc.r !== null ? `r = +${biasVsDisc.r.toFixed(2)}` : '—',
            labelEn: 'Cross-survey agreement',
            labelFr: 'Convergence entre sondages',
            tone: 'alert',
          },
          {
            value: String(biasVsDisc.n),
            labelEn: 'Matched organizations',
            labelFr: 'Organisations appariées',
            tone: 'primary',
          },
        ],
        visualKind: 'correlation_scatter',
        visualTitleEn: '2025 Reported Hiring Bias vs. 2024 Workplace Discrimination',
        visualTitleFr: 'Préjugés en dotation 2025 c. discrimination au travail 2024',
        visualSubtitleEn: 'Two independent federal surveys compared across matched organizations',
        visualSubtitleFr: 'Deux sondages fédéraux indépendants comparés sur les mêmes organisations',
        scatter: biasVsDisc,
        exploreLink: {
          labelEn: 'Explore Where Surveys Agree & Staffing Evidence',
          labelFr: 'Explorer la convergence des sondages',
          targetView: 'datasets',
          targetEvidenceTab: 'additional',
        },
      },
      {
        id: 'hiring-stages',
        kickerEn: 'Chapter 2 of 3 · Inside the hiring funnel',
        kickerFr: 'Chapitre 2 sur 3 · Étapes de sélection',
        headlineEn: 'Interviews show the widest bias gap for racialized candidates (+10 points)',
        headlineFr: 'Les entrevues présentent le plus grand écart pour les candidats racisés (+10 points)',
        narrativeEn: [
          `Among candidates who reported experiencing bias or barriers during hiring, 41% of racialized candidates pointed to interviews compared with 31% of non-racialized candidates — a 10 percentage-point gap.`,
          `Organizational screening is the second biggest choke point (40%), showing that unstructured human judgment stages create larger disparities than standardized written exams (15% for both groups).`,
        ],
        narrativeFr: [
          `Parmi les candidats ayant signalé des préjugés ou obstacles en dotation, 41 % des candidats racisés ont désigné les entrevues contre 31 % des candidats non racisés (+10 points).`,
          `La présélection organisationnelle arrive au deuxième rang (40 %), montrant que les étapes subjectives créent des écarts bien plus grands que les examens écrits standardisés (15 % pour les deux groupes).`,
        ],
        takeawayEn:
          'Diverse assessment boards, structured scoring rubrics, and anonymized screening directly target the exact hiring stages where gaps are widest.',
        takeawayFr:
          'Des comités diversifiés, des grilles d’évaluation structurées et une présélection anonymisée ciblent précisément les étapes où les écarts sont les plus grands.',
        sourceEn: 'Public Service Commission — 2025 Staffing and Non-Partisanship Survey',
        sourceFr: 'Commission de la fonction publique — Sondage sur la dotation 2025',
        keyStats: [
          {
            value: '41% vs 31%',
            labelEn: 'Interviews (Racialized vs. other)',
            labelFr: 'Entrevues (Racisés c. autres)',
            tone: 'alert',
          },
          {
            value: '40%',
            labelEn: 'Organizational screening',
            labelFr: 'Présélection organisationnelle',
            tone: 'primary',
          },
        ],
        visualKind: 'comparison_bars',
        visualTitleEn: 'Hiring Stages Where Candidates Most Reported Bias (2025)',
        visualTitleFr: 'Étapes de dotation où les candidats signalent le plus de préjugés (2025)',
        visualSubtitleEn: 'Racialized candidates (solid) compared with non-racialized candidates (outline)',
        visualSubtitleFr: 'Candidats racisés (plein) comparés aux candidats non racisés (contour)',
        bars: {
          unit: '%',
          primaryLegendEn: 'Racialized candidates',
          primaryLegendFr: 'Candidats racisés',
          secondaryLegendEn: 'Non-racialized candidates',
          secondaryLegendFr: 'Candidats non racisés',
          items: stageItems,
        },
        exploreLink: {
          labelEn: 'Open Hiring, Promotions & Mobility Data',
          labelFr: 'Ouvrir Embauche, promotions et mobilité',
          targetView: 'datasets',
          targetEvidenceTab: 'staffing',
        },
      },
      {
        id: 'executive-ladder',
        kickerEn: 'Chapter 3 of 3 · Leadership representation',
        kickerFr: 'Chapitre 3 sur 3 · Représentation à la direction',
        headlineEn: 'Workforce gains narrow sharply at the executive door',
        headlineFr: 'Les gains dans l’effectif se rétrécissent nettement à la porte des cadres',
        narrativeEn: [
          `Racialized employees now make up ${exAllCpa.v ?? 23.6}% of the core federal public service, yet their share drops sharply at entry-level executive ranks (${exVm[0] ?? 15.4}%) and narrows further at the highest executive tiers.`,
          `Because hiring into entry-level jobs does not automatically translate into promotions, closing the executive gap requires tracking promotion rates alongside overall headcount.`,
        ],
        narrativeFr: [
          `Les employés racisés représentent désormais ${String(exAllCpa.v ?? 23.6).replace('.', ',')} % de l’administration publique centrale, mais leur part chute nettement au premier échelon de direction (${String(exVm[0] ?? 15.4).replace('.', ',')} %) et diminue encore aux échelons supérieurs.`,
          `Comme l’embauche en début de carrière ne se traduit pas automatiquement en promotions, réduire l’écart chez les cadres exige un suivi des promotions en parallèle de l’effectif global.`,
        ],
        takeawayEn:
          'Watch the promotion pipeline, not just total representation: organizations can meet overall hiring benchmarks while still having major bottlenecks into leadership.',
        takeawayFr:
          'Surveillez les promotions, pas seulement la représentation globale : une organisation peut atteindre sa cible d’embauche tout en maintenant un goulot vers la direction.',
        sourceEn: 'Treasury Board Secretariat — 2025 Core Public Administration Workforce & Executive Data',
        sourceFr: 'Secrétariat du Conseil du Trésor — Effectif et cadres 2025',
        keyStats: [
          {
            value: `${exAllCpa.v ?? 23.6}% → ${exVm[0] ?? 15.4}%`,
            labelEn: 'Racialized: Staff vs. Entry Exec',
            labelFr: 'Racisés : Effectif c. cadres niv. 1',
            tone: 'alert',
          },
          {
            value: `${exAllCpa.i ?? 5.3}%`,
            labelEn: 'Indigenous workforce share',
            labelFr: 'Part autochtone (effectif)',
            tone: 'primary',
          },
        ],
        visualKind: 'comparison_bars',
        visualTitleEn: 'Overall Workforce Share vs. Entry-Level Executive Share (2025)',
        visualTitleFr: 'Part dans l’effectif global c. part chez les cadres de niveau 1 (2025)',
        visualSubtitleEn: 'Overall workforce representation (solid) compared with entry-level executives (outline)',
        visualSubtitleFr: 'Représentation globale (plein) comparée aux cadres de niveau 1 (contour)',
        bars: {
          unit: '%',
          primaryLegendEn: 'Overall workforce (%)',
          primaryLegendFr: 'Effectif global (%)',
          secondaryLegendEn: 'Entry-level executives (%)',
          secondaryLegendFr: 'Cadres niveau 1 (%)',
          items: execDropItems,
        },
        exploreLink: {
          labelEn: 'Explore Timelines, Pay & Career Paths',
          labelFr: 'Explorer tendances, salaires et filières',
          targetView: 'timelines',
        },
      },
    ],
  };

  // --- STORY 5 COMPUTATIONS: Workplace Accommodations, Harassment & Disability Diversity ---
  const dtaSummary = snapshot.dtaGroupSummary || [];
  const dtaBars: StoryBarItem[] = dtaSummary.slice(0, 6).map((row) => ({
    id: `dta-${row.groupEn}`,
    labelEn: row.groupEn,
    labelFr: row.groupFr,
    value: row.satisfiedQ85 ?? 0,
    secondaryValue: row.implementedQ86 ?? null,
    tone: (row.satisfiedQ85 ?? 100) <= 52 ? 'alert' : 'primary',
  }));

  const safeVsHarass = buildScatterChapterData(depts, 'pses_q42', 'pses_q58', {
    xLabelEn: 'Feel safe filing a complaint (%)',
    xLabelFr: 'Se sentent en sécurité pour porter plainte (%)',
    yLabelEn: 'Experienced harassment (%)',
    yLabelFr: 'Ont vécu du harcèlement (%)',
    highlightCount: 6,
  });

  const disabilityBars: StoryBarItem[] = [...(snapshot.disabilityTypes || [])]
    .filter((d) => d.q65Discrimination !== null)
    .sort((a, b) => (b.q65Discrimination ?? 0) - (a.q65Discrimination ?? 0))
    .slice(0, 7)
    .map((d, idx) => ({
      id: `dis-${d.code}`,
      labelEn: d.labelEn,
      labelFr: d.labelFr,
      value: d.q65Discrimination!,
      secondaryValue: d.q58Harassment ?? null,
      tone: idx < 3 ? 'alert' : 'primary',
    }));

  const story5: GuidedStory = {
    id: 'accommodations-and-inclusion',
    shortTitleEn: 'Accommodations & disability',
    shortTitleFr: 'Adaptation et handicap',
    titleEn: 'Workplace accommodations, harassment & why one-size-fits-all averages miss real barriers',
    titleFr: 'Mesures d’adaptation, harcèlement et limites des moyennes uniques',
    subtitleEn:
      'Accommodation satisfaction varies by up to 17 percentage points across racialized and Black employees, and discrimination rates diverge sharply across different disability types.',
    subtitleFr:
      'La satisfaction envers les mesures d’adaptation varie jusqu’à 17 points pour les employés noirs et racisés, et la discrimination diverge fortement selon le type de handicap.',
    audienceEn: 'Accessibility leads · Managers · Equity networks',
    audienceFr: 'Accessibilité · Gestionnaires · Réseaux d’équité',
    readMinutes: 3,
    chapters: [
      {
        id: 'accommodation-satisfaction-gap',
        kickerEn: 'Chapter 1 of 3 · Duty to accommodate',
        kickerFr: 'Chapitre 1 sur 3 · Obligation d’adaptation',
        headlineEn: 'Black and racialized staff report far lower satisfaction with workplace accommodations',
        headlineFr: 'Les employés noirs et racisés sont beaucoup moins satisfaits des mesures d’adaptation',
        narrativeEn: [
          `Across the federal public service, only 46% of Black employees and 51% of racialized employees reported being satisfied with how their workplace accommodation request was handled — compared with 63% to 65% among non-Black and non-racialized colleagues.`,
          `Even when an accommodation is eventually implemented, delays and friction in the approval process leave a 14 to 17 percentage-point trust gap.`,
        ],
        narrativeFr: [
          `Dans la fonction publique fédérale, seulement 46 % des employés noirs et 51 % des employés racisés se disent satisfaits du traitement de leur demande d’adaptation, contre 63 % à 65 % chez leurs collègues non noirs et non racisés.`,
          `Même lorsqu’une mesure finit par être mise en place, les délais et lourdeurs du processus créent un écart de confiance de 14 à 17 points.`,
        ],
        takeawayEn:
          'Streamlining accommodation approvals with clear timelines and "yes-by-default" passports improves retention for both persons with disabilities and intersectional racialized staff.',
        takeawayFr:
          'Accélérer les demandes d’adaptation avec des délais clairs et un passeport d’accessibilité améliore la rétention tant pour les personnes handicapées que pour le personnel racisé.',
        sourceEn: '2024 Public Service Employee Survey — Workplace Accommodation Measures',
        sourceFr: 'Sondage auprès des fonctionnaires fédéraux 2024 — Mesures d’adaptation au travail',
        keyStats: [
          {
            value: '46% vs 63%',
            labelEn: 'Black vs. non-Black satisfied',
            labelFr: 'Noirs c. non-Noirs satisfaits',
            tone: 'alert',
          },
          {
            value: '51% vs 65%',
            labelEn: 'Racialized vs. non-racialized',
            labelFr: 'Racisés c. non racisés',
            tone: 'alert',
          },
        ],
        visualKind: 'comparison_bars',
        visualTitleEn: 'Satisfaction & Implementation of Workplace Accommodations (2024)',
        visualTitleFr: 'Satisfaction et mise en œuvre des mesures d’adaptation au travail (2024)',
        visualSubtitleEn: 'Satisfied with how request was handled (solid) vs. measure implemented (outline)',
        visualSubtitleFr: 'Satisfaits du traitement de la demande (plein) c. mesure mise en œuvre (contour)',
        bars: {
          unit: '%',
          primaryLegendEn: 'Satisfied with process (%)',
          primaryLegendFr: 'Satisfaits du processus (%)',
          secondaryLegendEn: 'Measure implemented (%)',
          secondaryLegendFr: 'Mesure mise en œuvre (%)',
          items: dtaBars,
        },
        exploreLink: {
          labelEn: 'Open Accommodations, Networks & Tribunals',
          labelFr: 'Ouvrir Adaptation, réseaux et tribunaux',
          targetView: 'datasets',
          targetEvidenceTab: 'justice',
        },
      },
      {
        id: 'disability-types-spread',
        kickerEn: 'Chapter 2 of 3 · Beyond one label',
        kickerFr: 'Chapitre 2 sur 3 · Au-delà d’une seule catégorie',
        headlineEn: 'Experiences differ widely across disability types — invisible barriers often rank highest',
        headlineFr: 'Le vécu varie grandement selon le type de handicap — les obstacles invisibles dominent',
        narrativeEn: [
          `Treating "persons with disabilities" as one uniform category masks wide differences in daily workplace barriers. Employees with mental health, cognitive, and multiple disabilities consistently report higher discrimination and harassment than several other disability groups.`,
          `Designing accessible workplaces requires pairing physical accessibility with psychological safety, flexible scheduling, and stigma-free management support.`,
        ],
        narrativeFr: [
          `Traiter les « personnes en situation de handicap » comme un bloc uniforme masque des écarts majeurs. Les personnes ayant un handicap lié à la santé mentale, cognitif ou multiple signalent nettement plus de discrimination et de harcèlement.`,
          `Bâtir un milieu véritablement accessible exige de jumeler l’accessibilité physique à la sécurité psychologique et à une gestion exempte de stigmatisation.`,
        ],
        takeawayEn:
          'Consult employees across diverse disability communities — especially mental health and neurodivergent staff — when updating workplace accommodation and hybrid policies.',
        takeawayFr:
          'Consultez des employés représentant la diversité des handicaps — notamment en santé mentale et neurodiversité — lors de la mise à jour des politiques d’adaptation et de travail hybride.',
        sourceEn: '2024 Public Service Employee Survey — Breakdown by disability type',
        sourceFr: 'Sondage auprès des fonctionnaires fédéraux 2024 — Ventilation par type de handicap',
        keyStats: [
          {
            value: disabilityBars[0] ? `${disabilityBars[0].value}%` : '—',
            labelEn: 'Highest disability group rate',
            labelFr: 'Taux le plus élevé par type',
            tone: 'alert',
          },
          {
            value: String(snapshot.disabilityTypes?.length || 15),
            labelEn: 'Disability types tracked',
            labelFr: 'Types de handicaps suivis',
            tone: 'primary',
          },
        ],
        visualKind: 'comparison_bars',
        visualTitleEn: 'Workplace Discrimination & Harassment by Disability Type (2024)',
        visualTitleFr: 'Discrimination et harcèlement au travail par type de handicap (2024)',
        visualSubtitleEn: 'Discrimination (solid) and harassment (outline) among top-affected disability groups',
        visualSubtitleFr: 'Discrimination (plein) et harcèlement (contour) chez les groupes les plus touchés',
        bars: {
          unit: '%',
          primaryLegendEn: 'Discrimination (%)',
          primaryLegendFr: 'Discrimination (%)',
          secondaryLegendEn: 'Harassment (%)',
          secondaryLegendFr: 'Harcèlement (%)',
          items: disabilityBars,
        },
        exploreLink: {
          labelEn: 'Explore all 68+ Intersectional & Disability Groups',
          labelFr: 'Explorer les 68+ groupes intersectionnels',
          targetView: 'barriers',
          targetGroup: 'pwd',
        },
      },
      {
        id: 'safety-vs-harassment',
        kickerEn: 'Chapter 3 of 3 · Connected workplace safety',
        kickerFr: 'Chapitre 3 sur 3 · Sécurité au travail',
        headlineEn: 'Harassment follows the exact same complaint-safety curve across organizations',
        headlineFr: 'Le harcèlement suit la même courbe de sécurité des plaintes dans les organisations',
        narrativeEn: [
          `Just like discrimination, workplace harassment drops sharply across organizations where employees feel safe raising a formal complaint (r = ${safeVsHarass.r?.toFixed(2) ?? '-0.75'} across ${safeVsHarass.n} organizations).`,
          `From here, you can test future policy scenarios in the Predictive Simulator or build your own custom chart for any organization or identity group.`,
        ],
        narrativeFr: [
          `Tout comme la discrimination, le harcèlement au travail chute nettement dans les organisations où le personnel se sent en sécurité pour porter plainte (r = ${(safeVsHarass.r ?? -0.75).toFixed(2).replace('.', ',')} sur ${safeVsHarass.n} organisations).`,
          `À partir d’ici, vous pouvez tester des scénarios d’action dans le simulateur prédictif ou bâtir votre propre graphique pour n’importe quelle organisation.`,
        ],
        takeawayEn:
          'You now have the core storyline across the federal equity datasets. Jump into the live interactive hub tools to inspect your specific organization, branch, or community.',
        takeawayFr:
          'Vous maîtrisez maintenant les grands constats des données fédérales sur l’équité. Passez aux outils interactifs pour examiner votre organisation, votre direction ou votre communauté.',
        sourceEn: '2024 Public Service Employee Survey — Complaint safety & harassment',
        sourceFr: 'Sondage auprès des fonctionnaires fédéraux 2024 — Sécurité des plaintes et harcèlement',
        keyStats: [
          {
            value: safeVsHarass.r !== null ? `r = ${safeVsHarass.r.toFixed(2)}` : '—',
            labelEn: 'Inverse correlation',
            labelFr: 'Corrélation inverse',
            tone: 'alert',
          },
          {
            value: String(safeVsHarass.n),
            labelEn: 'Organizations compared',
            labelFr: 'Organisations comparées',
            tone: 'primary',
          },
        ],
        visualKind: 'correlation_scatter',
        visualTitleEn: 'Complaint Safety vs. Workplace Harassment (2024)',
        visualTitleFr: 'Sécurité des plaintes c. harcèlement au travail (2024)',
        visualSubtitleEn: 'Click any dot to open that organization’s full dossier',
        visualSubtitleFr: 'Cliquez sur un point pour ouvrir le dossier de l’organisation',
        scatter: safeVsHarass,
        exploreLink: {
          labelEn: 'Try Future Policy Scenarios (2025–2035)',
          labelFr: 'Tester des scénarios d’action (2025–2035)',
          targetView: 'predictive',
        },
      },
    ],
  };

  // ---------------------------------------------------------------------------
  // STORY 6: Historic Employee Survey & Multi-Dataset Shifts (2011–2024)
  // ---------------------------------------------------------------------------
  const fedMetric = (id: string) =>
    historicBundle.federalLongSpan.find((m) => m.id === id)?.values || {};
  const discHistTopic = historicBundle.equityGroupHistory.find((t) => t.id === 'discrimination');
  const getEqVal = (gid: string, yr: string): number | null => {
    const ser = discHistTopic?.series.find((s) => s.groupId === gid);
    return ser?.values[yr] ?? null;
  };

  const historicPeakSeries: StoryCurveSeries[] = [
    {
      id: 'respect-diff',
      labelEn: 'Respects individual differences',
      labelFr: 'Respect des différences individuelles',
      color: '#083c6b',
      points: ['2019', '2020', '2022', '2024'].map((yr) => ({
        xLabelEn: yr,
        xLabelFr: yr,
        y: fedMetric('respectDifferences')[yr] ?? null,
      })),
    },
    {
      id: 'psych-healthy',
      labelEn: 'Psychologically healthy workplace',
      labelFr: 'Milieu psychologiquement sain',
      color: '#B23844',
      points: ['2019', '2020', '2022', '2024'].map((yr) => ({
        xLabelEn: yr,
        xLabelFr: yr,
        y: fedMetric('psychHealthy')[yr] ?? null,
      })),
    },
    {
      id: 'fair-promo',
      labelEn: 'Fair opportunities for promotion',
      labelFr: 'Possibilités équitables de promotion',
      color: '#2D6099',
      points: ['2019', '2020', '2022', '2024'].map((yr) => ({
        xLabelEn: yr,
        xLabelFr: yr,
        y: fedMetric('fairPromotion')[yr] ?? null,
      })),
    },
    {
      id: 'safe-complain',
      labelEn: 'Safe filing a formal complaint',
      labelFr: 'Sécurité des plaintes officielles',
      color: '#6c8496',
      dashed: true,
      points: ['2019', '2020', '2022', '2024'].map((yr) => ({
        xLabelEn: yr,
        xLabelFr: yr,
        y: fedMetric('safeComplain')[yr] ?? null,
      })),
    },
  ];

  const equityDiscCurveSeries: StoryCurveSeries[] = [
    {
      id: 'eq-pwd',
      labelEn: 'Persons with Disabilities',
      labelFr: 'Personnes en situation de handicap',
      color: '#9c3442',
      points: ['2019', '2020', '2022', '2024'].map((yr) => ({
        xLabelEn: yr,
        xLabelFr: yr,
        y: getEqVal('pwd', yr),
      })),
    },
    {
      id: 'eq-black',
      labelEn: 'Black Employees',
      labelFr: 'Employés noirs',
      color: '#c95b3c',
      points: ['2019', '2020', '2022', '2024'].map((yr) => ({
        xLabelEn: yr,
        xLabelFr: yr,
        y: getEqVal('black', yr),
      })),
    },
    {
      id: 'eq-ind',
      labelEn: 'Indigenous Peoples',
      labelFr: 'Autochtones',
      color: '#0a5795',
      points: ['2019', '2020', '2022', '2024'].map((yr) => ({
        xLabelEn: yr,
        xLabelFr: yr,
        y: getEqVal('ind', yr),
      })),
    },
    {
      id: 'eq-all',
      labelEn: 'All Public Servants',
      labelFr: 'Tous les fonctionnaires',
      color: '#173044',
      dashed: true,
      points: ['2019', '2020', '2022', '2024'].map((yr) => ({
        xLabelEn: yr,
        xLabelFr: yr,
        y: getEqVal('all', yr),
      })),
    },
  ];

  const mgmtGapBars: StoryBarItem[] = historicBundle.leadershipPerceptionGap
    .slice(0, 6)
    .map((row, i) => ({
      id: `mgmt-gap-${i}`,
      labelEn: row.labelEn,
      labelFr: row.labelFr,
      value: row.execPct ?? 0,
      secondaryValue: row.employeePct ?? null,
      tone: (row.gapPP ?? 0) >= 12 ? 'alert' : 'primary',
    }));

  const story6: GuidedStory = {
    id: 'historic-climate-shifts',
    shortTitleEn: 'Historic Climate Shifts',
    shortTitleFr: 'Climat dans le temps',
    titleEn: 'How workplace climate shifted over time',
    titleFr: 'L’évolution du climat de travail dans le temps',
    subtitleEn:
      'Trace federal employee surveys from 2011 through 2024 alongside hiring waves, restraint, and the leadership perception gap.',
    subtitleFr:
      'Suivez les sondages fédéraux de 2011 à 2024 en parallèle des vagues d’embauche, des compressions et de l’écart cadres-personnel.',
    audienceEn: 'All stakeholders, employee networks & planners',
    audienceFr: 'Toutes les parties prenantes, réseaux et planificateurs',
    readMinutes: 3,
    hasNewData: true,
    chapters: [
      {
        id: 'historic-peak-and-pullback',
        kickerEn: 'Chapter 1 of 3 · Multi-year survey waves',
        kickerFr: 'Chapitre 1 sur 3 · Vagues pluriannuelles',
        headlineEn: 'Workplace climate peaked in 2020–2022, then pulled back sharply in 2024',
        headlineFr: 'Le climat de travail a culminé en 2020–2022 avant de reculer nettement en 2024',
        narrativeEn: [
          'Across the entire federal public service, everyday workplace measures rose noticeably during the 2020–2022 remote-work and hiring expansion: psychological workplace health climbed from 61% to 68%, and belief in fair promotion opportunities rose from 52% to 60%.',
          'By 2024 — as return-to-office mandates and budget restraint took hold — psychological health dropped 9 points to 59% (below pre-pandemic 2019), fair promotion fell 9 points to 51%, and respect for individual differences dipped to 69%, below its 2011 baseline of 72%.',
        ],
        narrativeFr: [
          'Dans l’ensemble de la fonction publique, les indicateurs de climat ont grimpé pendant la vague de télétravail et d’embauches de 2020–2022 : la santé psychologique est passée de 61 % à 68 % et les possibilités équitables de promotion de 52 % à 60 %.',
          'En 2024 — avec le retour au bureau et les compressions budgétaires — la santé psychologique a chuté de 9 points à 59 % (sous 2019), les promotions ont reculé de 9 points à 51 % et le respect des différences est tombé à 69 %, sous le niveau de 2011 (72 %).',
        ],
        takeawayEn:
          'Progress achieved during expansion years can unwind quickly under budget restraint unless workplace fairness and psychological safety are actively protected.',
        takeawayFr:
          'Les progrès réalisés en période d’expansion peuvent s’effriter rapidement en période de compressions si l’équité et la santé psychologique ne sont pas activement protégées.',
        sourceEn: 'Federal Employee Surveys (2011, 2019, 2020, 2022–23, 2024)',
        sourceFr: 'Sondages auprès des fonctionnaires fédéraux (2011, 2019, 2020, 2022–2023, 2024)',
        keyStats: [
          {
            value: '68% → 59%',
            labelEn: 'Psychologically healthy (2022–2024)',
            labelFr: 'Milieu sain (2022–2024)',
            tone: 'alert',
          },
          {
            value: '60% → 51%',
            labelEn: 'Fair promotion (2022–2024)',
            labelFr: 'Promotions équitables (2022–2024)',
            tone: 'alert',
          },
          {
            value: '72% → 69%',
            labelEn: 'Respects differences (2011–2024)',
            labelFr: 'Respect des différences (2011–2024)',
            tone: 'primary',
          },
        ],
        visualKind: 'multi_series_curve',
        visualTitleEn: 'Federal Workplace Climate Across Four Survey Waves (2019–2024)',
        visualTitleFr: 'Climat de travail fédéral sur quatre cycles du sondage (2019–2024)',
        visualSubtitleEn: 'Share of all federal employees agreeing on four recurring core workplace questions',
        visualSubtitleFr: 'Part des fonctionnaires fédéraux en accord sur quatre questions récurrentes',
        curve: {
          yLabelEn: 'Share agreeing (%)',
          yLabelFr: 'Part en accord (%)',
          unit: '%',
          yMin: 40,
          yMax: 85,
          series: historicPeakSeries,
        },
        exploreLink: {
          labelEn: 'Open Historic Employee Survey & Multi-Dataset Explorer',
          labelFr: 'Ouvrir l’explorateur historique et multi-données',
          targetView: 'timelines',
        },
      },
      {
        id: 'historic-equity-rebound',
        kickerEn: 'Chapter 2 of 3 · Equity groups over time',
        kickerFr: 'Chapitre 2 sur 3 · Groupes d’équité dans le temps',
        headlineEn: 'Discrimination dipped during remote work, then rebounded across equity groups in 2024',
        headlineFr: 'La discrimination a fléchi en télétravail puis a rebondi dans les groupes d’équité en 2024',
        narrativeEn: [
          'Between 2019 and 2022, reported discrimination eased for almost every group — dropping from 15% to 11% among Black employees and from 12% to 9% among racialized employees overall.',
          'In 2024, those gains reversed: discrimination climbed back to 15% for Black employees, 16% for Indigenous Peoples, and 21% for persons with disabilities — more than double the 9% federal average.',
        ],
        narrativeFr: [
          'Entre 2019 et 2022, la discrimination déclarée avait reculé dans presque tous les groupes — passant de 15 % à 11 % chez les employés noirs et de 12 % à 9 % chez les employés racisés.',
          'En 2024, ces gains se sont inversés : la discrimination est remontée à 15 % chez les employés noirs, 16 % chez les Autochtones et 21 % chez les personnes en situation de handicap — plus du double de la moyenne fédérale (9 %).',
        ],
        takeawayEn:
          'Tracking equity groups across multiple survey cycles reveals persistent structural gaps that single-year snapshots can underestimate.',
        takeawayFr:
          'Suivre les groupes d’équité sur plusieurs cycles révèle des écarts structurels persistants qu’un portrait ponctuel peut sous-estimer.',
        sourceEn: 'Federal Employee Surveys by equity group (2017–2024)',
        sourceFr: 'Sondages auprès des fonctionnaires par groupe d’équité (2017–2024)',
        keyStats: [
          {
            value: '21%',
            labelEn: 'Persons with disabilities (2024)',
            labelFr: 'Personnes en sit. handicap (2024)',
            tone: 'alert',
          },
          {
            value: '16%',
            labelEn: 'Indigenous Peoples (2024)',
            labelFr: 'Autochtones (2024)',
            tone: 'alert',
          },
          {
            value: '11% → 15%',
            labelEn: 'Black employees (2022 to 2024)',
            labelFr: 'Employés noirs (2022 à 2024)',
            tone: 'alert',
          },
        ],
        visualKind: 'multi_series_curve',
        visualTitleEn: 'Workplace Discrimination by Equity Group (2019–2024)',
        visualTitleFr: 'Discrimination au travail par groupe d’équité (2019–2024)',
        visualSubtitleEn: '12-month discrimination rates; dashed line shows all public servants (unpublished 2022 group aggregates omitted)',
        visualSubtitleFr: 'Taux sur 12 mois; ligne pointillée : moyenne fédérale (agrégats non publiés en 2022 omis)',
        curve: {
          yLabelEn: 'Experienced discrimination (%)',
          yLabelFr: 'Discrimination déclarée (%)',
          unit: '%',
          yMin: 0,
          yMax: 26,
          series: equityDiscCurveSeries,
        },
        exploreLink: {
          labelEn: 'Compare 70 Organizations from 2019 to 2024',
          labelFr: 'Comparer 70 organisations de 2019 à 2024',
          targetView: 'timelines',
        },
      },
      {
        id: 'historic-leadership-gap',
        kickerEn: 'Chapter 3 of 3 · Leadership vs. frontline perception',
        kickerFr: 'Chapitre 3 sur 3 · Direction c. personnel',
        headlineEn: 'Senior executives rate anti-racism progress and safety 10 to 14 points higher than staff',
        headlineFr: 'Les cadres évaluent les progrès et la sécurité de 10 à 14 points plus haut que le personnel',
        narrativeEn: [
          'Across 62 reporting federal organizations in 2024, 85% of executives say they feel safe speaking about racism at work — compared with 71% of employees (a 14-point gap).',
          'Similarly, 57% of executives believe the Call to Action on Anti-Racism had a positive impact, compared with 44% of employees and 41% of middle managers. Bridging this perception gap is essential to turning commitments into lived change.',
        ],
        narrativeFr: [
          'Dans 62 organisations fédérales en 2024, 85 % des cadres se disent à l’aise de parler de racisme au travail, contre 71 % des employés (un écart de 14 points).',
          'De même, 57 % des cadres estiment que l’Appel à l’action a eu un impact positif, contre 44 % des employés et 41 % des gestionnaires intermédiaires.',
        ],
        takeawayEn:
          'Pair executive self-assessments with frontline employee and middle-manager feedback when measuring whether workplace initiatives are working.',
        takeawayFr:
          'Jumeler les auto-évaluations de la direction aux constats du personnel et des gestionnaires intermédiaires est essentiel pour mesurer l’impact réel.',
        sourceEn: '2024 Federal Employee Survey by management level across 62 organizations',
        sourceFr: 'Sondage fédéral 2024 par niveau de gestion dans 62 organisations',
        keyStats: [
          {
            value: '+14.1 pts',
            labelEn: 'Exec vs. staff gap on racism safety',
            labelFr: 'Écart cadres c. personnel (racisme)',
            tone: 'alert',
          },
          {
            value: '57% vs 44%',
            labelEn: 'Call to Action positive impact',
            labelFr: 'Impact positif Appel à l’action',
            tone: 'primary',
          },
          {
            value: '62',
            labelEn: 'Reporting organizations',
            labelFr: 'Organisations déclarantes',
            tone: 'neutral',
          },
        ],
        visualKind: 'comparison_bars',
        visualTitleEn: 'Executives vs. Employees Across Key Workplace Measures (2024)',
        visualTitleFr: 'Cadres c. employés sur les indicateurs clés du climat (2024)',
        visualSubtitleEn: 'Executives (solid bar) compared with non-management employees (outline marker)',
        visualSubtitleFr: 'Cadres (barre pleine) comparés aux employés (repère contour)',
        bars: {
          unit: '%',
          primaryLegendEn: 'Executives',
          primaryLegendFr: 'Cadres',
          secondaryLegendEn: 'Employees',
          secondaryLegendFr: 'Employés',
          items: mgmtGapBars,
        },
        exploreLink: {
          labelEn: 'Explore Full Historic Survey & Synchronized Datasets',
          labelFr: 'Explorer tout l’historique et les jeux synchronisés',
          targetView: 'timelines',
        },
      },
    ],
  };

  return [story1, story2, story3, story4, story5, story6];
}
