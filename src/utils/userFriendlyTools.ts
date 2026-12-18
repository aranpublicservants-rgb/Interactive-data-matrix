import {
  DashboardFilters,
  DepartmentRecord,
  IdentityGroupKey,
  Language,
  SizeBand,
  SystemicBarrierThemeId,
  ViewTab,
} from '../types/equity';
import { extractDepartmentMetric, mean } from './analytics';
import { buildCsvFromRows } from './csvDownload';

export type EvidenceTabId =
  | 'canada'
  | 'austerity'
  | 'employers'
  | 'staffing'
  | 'surveys'
  | 'justice'
  | 'additional';

export interface GuidedQuestionItem {
  id: string;
  questionEn: string;
  questionFr: string;
  answerHintEn: string;
  answerHintFr: string;
  keywords: string[];
  targetView: ViewTab;
  targetEvidenceTab?: EvidenceTabId;
  targetGroup?: IdentityGroupKey;
  targetPair?: { xId: string; yId: string };
}

export interface QuickFinderResult {
  kind: 'question' | 'department' | 'view';
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  targetView?: ViewTab;
  targetEvidenceTab?: EvidenceTabId;
  targetGroup?: IdentityGroupKey;
  targetPair?: { xId: string; yId: string };
  deptId?: string;
}

export interface PinnedNoteItem {
  id: string;
  kind: 'department' | 'snapshot';
  titleEn: string;
  titleFr: string;
  summaryEn: string;
  summaryFr: string;
  deptId?: string;
  view?: ViewTab;
  pinnedAt: string;
}

export interface DepartmentPlainSummary {
  headlineEn: string;
  headlineFr: string;
  bulletsEn: string[];
  bulletsFr: string[];
  standoutLevel: 'attention' | 'mixed' | 'strong';
}

export interface ParsedUrlState {
  lang?: Language;
  view?: ViewTab;
  evidenceTab?: EvidenceTabId;
  identityGroup?: IdentityGroupKey;
  sector?: string;
  sizeBand?: SizeBand;
  year?: number;
  search?: string;
  deptId?: string;
  storyId?: string;
  storyStep?: number;
  theme?: SystemicBarrierThemeId;
  xMetric?: string;
  yMetric?: string;
}

export const GUIDED_QUESTIONS: GuidedQuestionItem[] = [
  {
    id: 'q-canada-regions',
    questionEn: 'Where in Canada are federal jobs, bilingual roles, and younger staff located?',
    questionFr: 'Où se trouvent les emplois fédéraux, les postes bilingues et les jeunes employés au Canada?',
    answerHintEn: 'Opens regional workforce maps, bilingual job requirements, organization size comparisons, and age & term job trends.',
    answerHintFr: 'Ouvre les emplois par région, exigences de bilinguisme, taille d’organisation et emplois temporaires par âge.',
    keywords: ['region', 'province', 'bilingual', 'age', 'youth', 'size', 'small', 'large', 'term', 'canada', 'région', 'bilingue', 'âge'],
    targetView: 'datasets',
    targetEvidenceTab: 'canada',
  },
  {
    id: 'q-workforce-cuts',
    questionEn: 'Which federal departments are cutting the most jobs and planned positions?',
    questionFr: 'Quels ministères fédéraux réduisent le plus leurs effectifs et postes prévus?',
    answerHintEn: 'Opens quarterly federal employment trends (2015–2026) and 3-year departmental staffing plans.',
    answerHintFr: 'Ouvre le suivi trimestriel des effectifs (2015–2026) et les plans de dotation sur 3 ans.',
    keywords: ['cuts', 'layoffs', 'fte', 'headcount', 'pbo', 'infobase', 'austerity', 'reduction', 'term', 'emplois', 'coupures', 'etp'],
    targetView: 'datasets',
    targetEvidenceTab: 'austerity',
  },
  {
    id: 'q-psych-health-discrim',
    questionEn: 'Does psychological health at work track with workplace discrimination?',
    questionFr: 'La santé psychologique au travail est-elle liée à la discrimination?',
    answerHintEn: 'Opens the D3 Correlation Matrix highlighted on Psychological Health × Discrimination (r = -0.80).',
    answerHintFr: 'Ouvre la matrice de corrélation sur Santé psychologique × Discrimination (r = -0,80).',
    keywords: ['mental', 'health', 'psychological', 'discrimination', 'correlation', 'wellbeing', 'stress', 'santé', 'psychologique'],
    targetView: 'matrix',
    targetPair: { xId: 'pses_q81', yId: 'pses_q65' },
  },
  {
    id: 'q-hidden-branches',
    questionEn: 'Which internal branches hide severe discrimination spikes behind calm averages?',
    questionFr: 'Quelles directions internes masquent des pics de discrimination?',
    answerHintEn: 'Opens Branches to Watch Out For across 1,297 published federal branch comparisons.',
    answerHintFr: 'Ouvre les directions à surveiller parmi 1 297 comparaisons publiées.',
    keywords: ['branch', 'hotspot', 'hidden', 'spike', 'unit', 'direction', 'foyer', 'caché'],
    targetView: 'branches',
  },
  {
    id: 'q-safe-complain',
    questionEn: 'Where do employees feel least safe filing a formal complaint?',
    questionFr: 'Où les employés craignent-ils le plus de porter plainte?',
    answerHintEn: 'Opens the Hidden Bias Explorer showing Silencing Risk & Complaint Safety.',
    answerHintFr: 'Ouvre l’explorateur de biais cachés (risque de silence et sécurité des plaintes).',
    keywords: ['safe', 'complain', 'reprisal', 'silence', 'harassment', 'grievance', 'plainte', 'représailles', 'silence'],
    targetView: 'bias',
  },
  {
    id: 'q-specialized-employers',
    questionEn: 'How do military (CAF), DND civilian, and intelligence agencies compare?',
    questionFr: 'Comment se comparent les FAC (militaire), la Défense civile et les agences distinctes?',
    answerHintEn: 'Opens Specialized Employers with strict military vs. civilian regime separation.',
    answerHintFr: 'Ouvre les employeurs distincts avec séparation stricte militaire c. civil.',
    keywords: ['caf', 'dnd', 'military', 'csis', 'cse', 'nrc', 'separate', 'agency', 'fac', 'militaire', 'scrs'],
    targetView: 'datasets',
    targetEvidenceTab: 'employers',
  },
  {
    id: 'q-hiring-promotions',
    questionEn: 'Who gets hired, promoted, or appointed without competition?',
    questionFr: 'Qui obtient les embauches, promotions ou nominations non annoncées?',
    answerHintEn: 'Opens PSC promotion rate studies, recruitment funnels, acting, and non-advertised data.',
    answerHintFr: 'Ouvre les études de promotion de la CFP, entonnoirs de recrutement et nominations.',
    keywords: ['hiring', 'promotion', 'acting', 'staffing', 'merit', 'non-advertised', 'student', 'fswep', 'dotation', 'embauche'],
    targetView: 'datasets',
    targetEvidenceTab: 'staffing',
  },
  {
    id: 'q-networks-dta',
    questionEn: 'Which departments actually fund employee equity networks or support accommodations?',
    questionFr: 'Quels ministères financent leurs réseaux d’employés ou soutiennent les mesures d’adaptation?',
    answerHintEn: 'Opens Justice, Duty to Accommodate (28 intersectional groups), and the 100-org Network Tracker.',
    answerHintFr: 'Ouvre Justice, obligation d’adaptation (28 groupes) et le suivi des réseaux (100 org.).',
    keywords: ['network', 'funding', 'accommodation', 'dta', 'disability', 'tribunal', 'audit', 'réseau', 'financement', 'adaptation'],
    targetView: 'datasets',
    targetEvidenceTab: 'justice',
  },
  {
    id: 'q-make-chart',
    questionEn: 'Build my own simple chart comparing departments or identity groups',
    questionFr: 'Créer mon propre graphique comparant des ministères ou des groupes',
    answerHintEn: 'Opens the 3-step Create Chart builder with ready-made templates and CSV export.',
    answerHintFr: 'Ouvre l’atelier Créer un graphique en 3 étapes avec modèles prêts à l’emploi.',
    keywords: ['create', 'chart', 'graph', 'build', 'custom', 'compare', 'créer', 'graphique', 'comparer'],
    targetView: 'builder',
  },
  {
    id: 'q-black-intersectional',
    questionEn: 'Explore Black, Indigenous, Disability, and 68+ intersectional workplace experiences',
    questionFr: 'Explorer les expériences des personnes noires, autochtones, handicapées et 68+ groupes',
    answerHintEn: 'Opens the Identity & Intersectional Barriers deep dive.',
    answerHintFr: 'Ouvre l’analyse approfondie des groupes identitaires et intersectionnels.',
    keywords: ['black', 'indigenous', 'racialized', 'women', '2slgbtqia', 'intersectional', 'disability', 'noirs', 'autochtones', 'handicap'],
    targetView: 'barriers',
    targetGroup: 'black',
  },
  {
    id: 'q-deep-evidence',
    questionEn: 'Explore specific racialized communities, disability types, youth hiring & where surveys agree',
    questionFr: 'Explorer les communautés racisées, types de handicaps, embauche jeunesse et convergence',
    answerHintEn: 'Opens detailed community breakdowns, 4 workplace measures by disability type, occupations, official languages & converging links.',
    answerHintFr: 'Ouvre les résultats détaillés par communauté, 4 mesures par handicap, professions, langues officielles et preuves convergentes.',
    keywords: ['origin', 'ethnic', 'youth', 'age', 'tenure', 'nrc', 'converging', 'agree', 'language', 'meetings', 'jeunesse', 'origine', 'convergence'],
    targetView: 'datasets',
    targetEvidenceTab: 'additional',
  },
  {
    id: 'q-historic-survey',
    questionEn: 'How has workplace climate changed since 2011 and 2019 across equity groups and departments?',
    questionFr: 'Comment le climat de travail a-t-il évolué depuis 2011 et 2019 par groupe et ministère?',
    answerHintEn: 'Opens Historic Employee Survey & Multi-Dataset Trends (2011–2025) across 70 organizations and equity groups.',
    answerHintFr: 'Ouvre l’Historique du sondage et tendances multi-données (2011–2025) dans 70 organisations.',
    keywords: ['historic', 'history', 'pses', 'survey', 'over time', '2011', '2017', '2019', '2020', '2022', '2024', 'trend', 'historique', 'sondage', 'évolution'],
    targetView: 'timelines',
  },
  {
    id: 'q-salary-di',
    questionEn: 'How are salaries and the Disproportionality Index (DI) distributed across equity groups (2017–2025)?',
    questionFr: 'Comment les salaires et l’indice de disproportionnalité (ID) se répartissent-ils par groupe (2017–2025)?',
    answerHintEn: 'Opens the 5-part CPA Salary Distribution, DI Heatmap, Historical Median Trends, Compatibility Checker & Evidence Gaps suite.',
    answerHintFr: 'Ouvre la suite complète Distribution salariale APC, Carte thermique ID, Tendances 2017–2025, Compatibilité et Lacunes.',
    keywords: ['salary', 'pay', 'di', 'disproportionality', 'quintile', 'median', 'income', 'career', 'salaire', 'rémunération', 'disproportionnalité', 'médian'],
    targetView: 'salary-di',
  },
];

const VIEW_DIRECTORY: Array<{
  id: ViewTab;
  en: string;
  fr: string;
  descEn: string;
  descFr: string;
  keywords: string[];
}> = [
  {
    id: 'home',
    en: 'Interactive Data Matrix Home',
    fr: 'Accueil — Matrice interactive de données',
    descEn: 'Start from five clear entry points, plain-language investigation search, and 12 workplace barrier themes.',
    descFr: 'Commencez par cinq points d’entrée clairs, la recherche par question et 12 thèmes d’obstacles.',
    keywords: ['start', 'home', 'landing', 'accueil', 'hub', 'matrix'],
  },
  {
    id: 'investigate',
    en: 'Investigate Systemic Barriers',
    fr: 'Examiner les obstacles systémiques',
    descEn: 'Connect independent evidence sources, barrier heatmaps, correlations, documented findings, and evidence gaps.',
    descFr: 'Reliez des sources indépendantes, cartes thermiques d’obstacles, corrélations, constats et lacunes.',
    keywords: ['systemic', 'barriers', 'investigate', 'evidence', 'convergence', 'heatmap', 'obstacles', 'systémiques'],
  },
  {
    id: 'overview',
    en: 'Compare Organizations',
    fr: 'Comparer les organisations',
    descEn: 'Compare 2 to 4 federal departments side-by-side against the Public Service benchmark.',
    descFr: 'Comparez de 2 à 4 ministères fédéraux côte à côte avec le repère de la fonction publique.',
    keywords: ['overview', 'compare', 'organizations', 'departments', 'comparer', 'ministères'],
  },
  {
    id: 'stories',
    en: 'Guided Stories',
    fr: 'Parcours narratifs',
    descEn: 'Step-by-step plain-language stories walking through key correlations and new datasets.',
    descFr: 'Récits guidés étape par étape présentant les corrélations clés et nouveaux jeux de données.',
    keywords: ['story', 'stories', 'guided', 'narrative', 'walkthrough', 'correlation', 'récit', 'parcours', 'narratif'],
  },
  {
    id: 'datasets',
    en: 'Canada, Staffing & Pay',
    fr: 'Canada, dotation et salaires',
    descEn: 'Regions, bilingualism, age, job cuts, hiring & promotions, specialized employers, pay, accommodations & networks.',
    descFr: 'Régions, bilinguisme, âge, coupures d’emplois, dotation, employeurs distincts, salaires, adaptation et réseaux.',
    keywords: ['datasets', 'canada', 'regions', 'bilingual', 'staffing', 'pay', 'pbo', 'infobase', 'jeux', 'données'],
  },
  {
    id: 'builder',
    en: 'Create Your Own Chart',
    fr: 'Créer un graphique',
    descEn: 'Pick a question, choose a visual style, and export your chart or CSV.',
    descFr: 'Choisissez une question, un type de graphique et exportez en CSV.',
    keywords: ['builder', 'create', 'chart', 'visualisation', 'créer', 'graphique'],
  },
  {
    id: 'matrix',
    en: 'Interactive D3 Correlation Matrix',
    fr: 'Matrice de corrélation D3',
    descEn: 'See which indicators move together across 75 organizations.',
    descFr: 'Voyez quels indicateurs évoluent ensemble dans 75 organisations.',
    keywords: ['matrix', 'correlation', 'scatter', 'd3', 'pearson', 'spearman', 'corrélation'],
  },
  {
    id: 'salary-di',
    en: 'Salary Disproportionality Index (DI) & Career Equity',
    fr: 'Indice de disproportionnalité salariale (ID) et équité de carrière',
    descEn: 'CPA 2017–2025 salary bands, DI heatmap, median trends, compatibility checker, and 9-stage career lifecycle.',
    descFr: 'Tranches salariales APC 2017–2025, carte thermique ID, tendances médianes, compatibilité et cycle de carrière.',
    keywords: ['salary', 'pay', 'di', 'disproportionality', 'median', 'quintile', 'career', 'salaire', 'disproportionnalité'],
  },
  {
    id: 'conclusions',
    en: 'Plain-Language Conclusions Atlas',
    fr: 'Atlas des conclusions en langage clair',
    descEn: 'Written takeaways backed by cross-dataset statistics.',
    descFr: 'Constats rédigés appuyés par les données croisées.',
    keywords: ['conclusions', 'takeaways', 'findings', 'summary', 'constats'],
  },
  {
    id: 'bias',
    en: 'Hidden Bias Explorer',
    fr: 'Explorateur de biais cachés',
    descEn: 'Representation illusion, silencing risk, and multivariable driver analysis.',
    descFr: 'Illusion de représentation, risque de silence et facteurs simultanés.',
    keywords: ['bias', 'hidden', 'illusion', 'silencing', 'biais', 'caché'],
  },
  {
    id: 'spatial',
    en: '4D Spatial Observatory (Advanced Analysis)',
    fr: 'Observatoire spatial 4D (Analyse avancée)',
    descEn: 'Interactive multi-layer 4D visualization and 2017–2025 timeline trails.',
    descFr: 'Visualisation spatiale 4D multi-couches et trajectoires 2017–2025.',
    keywords: ['4d', 'spatial', 'cube', 'observatory', 'advanced', 'avancé'],
  },
  {
    id: 'predictive',
    en: 'Predictive Scenario Simulator',
    fr: 'Simulateur de scénarios prédictifs',
    descEn: 'Test policy levers and project equity outcomes to 2035.',
    descFr: 'Testez des leviers d’action et projetez les résultats jusqu’en 2035.',
    keywords: ['predictive', 'simulator', 'forecast', 'scenario', '2030', '2035', 'prédictif'],
  },
  {
    id: 'branches',
    en: 'Branches to Watch Out For',
    fr: 'Directions à surveiller',
    descEn: 'Spot localized branch hotspots hidden inside departmental averages.',
    descFr: 'Repérez les directions présentant des écarts marqués.',
    keywords: ['branches', 'hotspots', 'sectors', 'directions', 'secteurs'],
  },
  {
    id: 'barriers',
    en: 'Identity & Intersectional Groups (68+)',
    fr: 'Identités et groupes intersectionnels (68+)',
    descEn: 'Compare 68 intersectional profiles and 15 disability types.',
    descFr: 'Comparez 68 profils intersectionnels et 15 types de handicaps.',
    keywords: ['barriers', 'identity', 'intersectional', 'disability', 'identités', 'obstacles'],
  },
  {
    id: 'timelines',
    en: 'Timelines, Pay & Career Pipelines',
    fr: 'Tendances, salaires et filières',
    descEn: 'Track 2017–2025 trends, salary tiers, and executive pipelines.',
    descFr: 'Suivez les tendances 2017–2025, les salaires et les cadres.',
    keywords: ['timelines', 'pay', 'salary', 'executive', 'history', 'tendances', 'salaires'],
  },
];

const FEDERAL_ACRONYM_MAP: Record<string, string[]> = {
  'employment-and-social-development-canada': ['ESDC', 'EDSC'],
  'national-defence': ['DND', 'MDN'],
  'correctional-service-canada': ['CSC', 'SCC'],
  'public-services-and-procurement-canada': ['PSPC', 'SPAC'],
  'canada-border-services-agency': ['CBSA', 'ASFC'],
  'fisheries-and-oceans-canada': ['DFO', 'MPO'],
  'immigration-refugees-and-citizenship-canada': ['IRCC'],
  'royal-canadian-mounted-police': ['RCMP', 'GRC'],
  'health-canada': ['HC', 'SC'],
  'shared-services-canada': ['SSC', 'SPC'],
  'indigenous-services-canada': ['ISC', 'SAC'],
  'environment-and-climate-change-canada': ['ECCC'],
  'global-affairs-canada': ['GAC', 'AMC'],
  'statistics-canada': ['STATCAN', 'STC'],
  'transport-canada': ['TC'],
  'innovation-science-and-economic-development-canada': ['ISED', 'ISDE'],
  'public-health-agency-of-canada': ['PHAC', 'ASPC'],
  'natural-resources-canada': ['NRCAN', 'RNCAN'],
  'department-of-justice': ['DOJ', 'JUS'],
  'agriculture-and-agri-food-canada': ['AAFC', 'AAC'],
  'treasury-board-of-canada-secretariat': ['TBS', 'SCT'],
  'veterans-affairs-canada': ['VAC', 'ACC'],
  'canadian-heritage': ['PCH'],
  'privy-council-office': ['PCO', 'BCP'],
  'department-of-finance-canada': ['FIN'],
  'public-safety-canada': ['PS', 'SP'],
  'crown-indigenous-relations-and-northern-affairs-canada': ['CIRNAC', 'RCAANC'],
  'women-and-gender-equality-canada': ['WAGE', 'FEGC'],
  'public-service-commission-of-canada': ['PSC', 'CFP'],
  'canadian-human-rights-commission': ['CHRC', 'CCDP'],
};

function computeInitials(name: string): string {
  const stop = new Set(['of', 'the', 'and', 'for', 'in', 'de', 'du', 'des', 'la', 'le', 'les', 'et', 'au', 'aux', 'd', 'l']);
  return name
    .replace(/['’]/g, ' ')
    .replace(/[(),]/g, ' ')
    .split(/[\s-]+/)
    .filter((w) => w.length > 0 && !stop.has(w.toLowerCase()))
    .map((w) => w[0].toUpperCase())
    .join('');
}

function getDeptAcronyms(dept: DepartmentRecord): string[] {
  const set = new Set<string>();
  if (dept.acronym) set.add(dept.acronym.toUpperCase());
  const mapped = FEDERAL_ACRONYM_MAP[dept.id];
  if (mapped) mapped.forEach((a) => set.add(a));
  const enInit = computeInitials(dept.name);
  if (enInit.length >= 2 && enInit.length <= 7) set.add(enInit);
  const frInit = computeInitials(dept.nameFr);
  if (frInit.length >= 2 && frInit.length <= 7) set.add(frInit);
  return [...set];
}

/**
 * Instant plain-language search across guided questions, federal organizations, and views.
 */
export function searchHubIndex(
  query: string,
  departments: DepartmentRecord[],
  lang: Language
): QuickFinderResult[] {
  const q = query.trim().toLowerCase();

  if (!q) {
    return GUIDED_QUESTIONS.slice(0, 8).map((item) => ({
      kind: 'question',
      id: item.id,
      title: lang === 'fr' ? item.questionFr : item.questionEn,
      subtitle: lang === 'fr' ? item.answerHintFr : item.answerHintEn,
      badge: lang === 'fr' ? 'Question guidée' : 'Guided Question',
      targetView: item.targetView,
      targetEvidenceTab: item.targetEvidenceTab,
      targetGroup: item.targetGroup,
      targetPair: item.targetPair,
    }));
  }

  const tokens = q.split(/\s+/).filter(Boolean);
  const scored: Array<{ score: number; result: QuickFinderResult }> = [];

  for (const dept of departments) {
    const acronyms = getDeptAcronyms(dept);
    const haystack = `${dept.id} ${acronyms.join(' ')} ${dept.name} ${dept.nameFr} ${dept.sector}`.toLowerCase();
    const matched = tokens.every((tok) => haystack.includes(tok));
    if (!matched) continue;
    let score = 50;
    if (dept.id.toLowerCase() === q || acronyms.some((a) => a.toLowerCase() === q)) score += 110;
    if (dept.name.toLowerCase().startsWith(q) || dept.nameFr.toLowerCase().startsWith(q)) score += 40;
    const displayAcronym = acronyms[0] || '';
    scored.push({
      score,
      result: {
        kind: 'department',
        id: `dept-${dept.id}`,
        title: lang === 'fr' ? dept.nameFr : dept.name,
        subtitle: `${displayAcronym ? `${displayAcronym} · ` : ''}${dept.sector}${
          dept.employees ? ` · ${dept.employees.toLocaleString()} ${lang === 'fr' ? 'employés' : 'staff'}` : ''
        }`,
        badge: lang === 'fr' ? 'Organisation' : 'Organization',
        deptId: dept.id,
      },
    });
  }

  for (const item of GUIDED_QUESTIONS) {
    const haystack = `${item.questionEn} ${item.questionFr} ${item.answerHintEn} ${item.answerHintFr} ${item.keywords.join(' ')}`.toLowerCase();
    const matched = tokens.every((tok) => haystack.includes(tok));
    if (!matched) continue;
    scored.push({
      score: 75,
      result: {
        kind: 'question',
        id: item.id,
        title: lang === 'fr' ? item.questionFr : item.questionEn,
        subtitle: lang === 'fr' ? item.answerHintFr : item.answerHintEn,
        badge: lang === 'fr' ? 'Question guidée' : 'Guided Question',
        targetView: item.targetView,
        targetEvidenceTab: item.targetEvidenceTab,
        targetGroup: item.targetGroup,
        targetPair: item.targetPair,
      },
    });
  }

  for (const view of VIEW_DIRECTORY) {
    const haystack = `${view.en} ${view.fr} ${view.descEn} ${view.descFr} ${view.keywords.join(' ')}`.toLowerCase();
    const matched = tokens.every((tok) => haystack.includes(tok));
    if (!matched) continue;
    scored.push({
      score: 60,
      result: {
        kind: 'view',
        id: `view-${view.id}`,
        title: lang === 'fr' ? view.fr : view.en,
        subtitle: lang === 'fr' ? view.descFr : view.descEn,
        badge: lang === 'fr' ? 'Section' : 'Hub Section',
        targetView: view.id,
      },
    });
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 14)
    .map((s) => s.result);
}

/**
 * Generates an accurate, non-technical plain-language summary for any department compared to federal averages.
 * Never fabricates missing numbers.
 */
export function buildDepartmentPlainSummary(
  dept: DepartmentRecord,
  allDepartments: DepartmentRecord[]
): DepartmentPlainSummary {
  const avgQ65 = mean(
    allDepartments.map((d) => d.psesAll?.Q65).filter((v): v is number => typeof v === 'number')
  );
  const avgQ42 = mean(
    allDepartments.map((d) => d.psesAll?.Q42).filter((v): v is number => typeof v === 'number')
  );
  const avgQ81 = mean(
    allDepartments
      .map((d) => extractDepartmentMetric(d, 'pses_q81', 'all', 2025))
      .filter((v): v is number => typeof v === 'number')
  );
  const avgBias = mean(
    allDepartments
      .map((d) => (d.snps2025?.all && typeof d.snps2025.all !== 'string' ? d.snps2025.all.STA_14A : null))
      .filter((v): v is number => typeof v === 'number')
  );

  const q65 = dept.psesAll?.Q65 ?? null;
  const q42 = dept.psesAll?.Q42 ?? null;
  const q81 = extractDepartmentMetric(dept, 'pses_q81', 'all', 2025);
  const bias =
    dept.snps2025?.all && typeof dept.snps2025.all !== 'string' ? dept.snps2025.all.STA_14A ?? null : null;

  const bulletsEn: string[] = [];
  const bulletsFr: string[] = [];
  let warningCount = 0;
  let positiveCount = 0;

  if (q65 !== null && avgQ65 !== null) {
    const diff = +(q65 - avgQ65).toFixed(1);
    if (diff >= 2) {
      warningCount++;
      bulletsEn.push(
        `Workplace discrimination is ${q65}% — ${diff} percentage points higher than the federal organization average (${avgQ65.toFixed(1)}%).`
      );
      bulletsFr.push(
        `La discrimination au travail atteint ${q65} %, soit +${diff} points au-dessus de la moyenne fédérale (${avgQ65.toFixed(1)} %).`
      );
    } else if (diff <= -1.5) {
      positiveCount++;
      bulletsEn.push(
        `Workplace discrimination is ${q65}% — ${Math.abs(diff)} percentage points lower than the federal average (${avgQ65.toFixed(1)}%).`
      );
      bulletsFr.push(
        `La discrimination au travail est de ${q65} %, soit ${Math.abs(diff)} points sous la moyenne fédérale (${avgQ65.toFixed(1)} %).`
      );
    } else {
      bulletsEn.push(
        `Workplace discrimination (${q65}%) sits close to the federal organization average (${avgQ65.toFixed(1)}%).`
      );
      bulletsFr.push(
        `La discrimination au travail (${q65} %) est proche de la moyenne fédérale (${avgQ65.toFixed(1)} %).`
      );
    }
  }

  if (q42 !== null && avgQ42 !== null) {
    const diff = +(q42 - avgQ42).toFixed(1);
    if (diff <= -4) {
      warningCount++;
      bulletsEn.push(
        `Only ${q42}% feel safe filing a formal complaint without reprisal (${Math.abs(diff)} points below the ${avgQ42.toFixed(1)}% average).`
      );
      bulletsFr.push(
        `Seulement ${q42} % se sentent en sécurité pour porter plainte (${Math.abs(diff)} points sous la moyenne de ${avgQ42.toFixed(1)} %).`
      );
    } else if (diff >= 4) {
      positiveCount++;
      bulletsEn.push(
        `${q42}% feel safe filing a formal complaint without reprisal (+${diff} points above the ${avgQ42.toFixed(1)}% average).`
      );
      bulletsFr.push(
        `${q42} % se sentent en sécurité pour porter plainte (+${diff} points au-dessus de la moyenne de ${avgQ42.toFixed(1)} %).`
      );
    }
  }

  if (q81 !== null && avgQ81 !== null) {
    const diff = +(q81 - avgQ81).toFixed(1);
    if (Math.abs(diff) >= 3) {
      if (diff < 0) warningCount++;
      else positiveCount++;
      bulletsEn.push(
        `Psychological workplace health is rated positively by ${q81}% (${diff > 0 ? '+' : ''}${diff} points vs. the ${avgQ81.toFixed(1)}% federal average).`
      );
      bulletsFr.push(
        `La santé psychologique au travail est jugée positive par ${q81} % (${diff > 0 ? '+' : ''}${diff} points c. la moyenne de ${avgQ81.toFixed(1)} %).`
      );
    }
  }

  if (bias !== null && avgBias !== null) {
    const diff = +(bias - avgBias).toFixed(1);
    if (diff >= 3) {
      warningCount++;
      bulletsEn.push(
        `Reported hiring bias/barriers stand at ${bias}% in the 2025 staffing survey (+${diff} points above the ${avgBias.toFixed(1)}% average).`
      );
      bulletsFr.push(
        `Les préjugés ou obstacles en dotation atteignent ${bias} % en 2025 (+${diff} points au-dessus de la moyenne de ${avgBias.toFixed(1)} %).`
      );
    } else if (diff <= -3) {
      positiveCount++;
      bulletsEn.push(
        `Reported hiring bias/barriers are ${bias}% (${Math.abs(diff)} points lower than the ${avgBias.toFixed(1)}% average).`
      );
      bulletsFr.push(
        `Les préjugés ou obstacles en dotation sont de ${bias} % (${Math.abs(diff)} points sous la moyenne de ${avgBias.toFixed(1)} %).`
      );
    }
  }

  if (dept.branchSummary && dept.branchSummary.maxGapPP != null && dept.branchSummary.maxGapPP >= 10) {
    warningCount++;
    const brName = dept.branchSummary.maxGapBranch || 'a branch';
    const brGrp = dept.branchSummary.maxGapGroup || 'an equity group';
    bulletsEn.push(
      `Hidden branch spike: "${brName}" shows a +${dept.branchSummary.maxGapPP} point discrimination gap for ${brGrp}.`
    );
    bulletsFr.push(
      `Foyer caché dans une direction : « ${brName} » affiche un écart de +${dept.branchSummary.maxGapPP} points pour ${brGrp}.`
    );
  }

  if (bulletsEn.length === 0) {
    bulletsEn.push(
      'Published employee survey or staffing survey indicators are partially suppressed or not reported separately for this organization.'
    );
    bulletsFr.push(
      'Certains résultats de sondage sont supprimés par confidentialité ou non publiés séparément pour cette organisation.'
    );
  }

  const standoutLevel: 'attention' | 'mixed' | 'strong' =
    warningCount >= 2 ? 'attention' : positiveCount >= 2 && warningCount === 0 ? 'strong' : 'mixed';

  const headlineEn =
    standoutLevel === 'attention'
      ? `Multiple workplace barrier signals stand out at ${dept.name}.`
      : standoutLevel === 'strong'
      ? `${dept.name} scores above the federal average on key workplace safety and equity indicators.`
      : `${dept.name} shows a mixed profile compared with other federal organizations.`;

  const headlineFr =
    standoutLevel === 'attention'
      ? `Plusieurs signaux d’obstacles ressortent à ${dept.nameFr}.`
      : standoutLevel === 'strong'
      ? `${dept.nameFr} obtient des résultats supérieurs à la moyenne fédérale sur plusieurs indicateurs clés.`
      : `${dept.nameFr} présente un profil nuancé par rapport aux autres organisations fédérales.`;

  return {
    headlineEn,
    headlineFr,
    bulletsEn: bulletsEn.slice(0, 4),
    bulletsFr: bulletsFr.slice(0, 4),
    standoutLevel,
  };
}

const VALID_VIEWS: ViewTab[] = [
  'home',
  'investigate',
  'overview',
  'stories',
  'datasets',
  'builder',
  'conclusions',
  'bias',
  'spatial',
  'predictive',
  'matrix',
  'salary-di',
  'barriers',
  'timelines',
  'branches',
];

const VALID_THEMES: SystemicBarrierThemeId[] = [
  'recruitment',
  'career',
  'racism',
  'harassment',
  'accommodations',
  'representation',
  'languages',
  'mental-health',
  'leadership',
  'austerity',
  'recourse',
  'intersectionality',
];

const VALID_EVIDENCE_TABS: EvidenceTabId[] = [
  'canada',
  'austerity',
  'employers',
  'staffing',
  'surveys',
  'justice',
  'additional',
];

const VALID_GROUPS: IdentityGroupKey[] = ['all', 'woman', 'ind', 'pwd', 'rac', 'black', 'lgbt'];

const VALID_SIZES: SizeBand[] = ['All', 'Large (10,000+)', 'Medium (2,000–9,999)', 'Small (<2,000)'];

/**
 * Parses deep-link query parameters safely so shared links restore exact view, filters, and open profile.
 */
export function parseUrlState(searchString: string): ParsedUrlState {
  const params = new URLSearchParams(searchString.startsWith('?') ? searchString : `?${searchString}`);
  const out: ParsedUrlState = {};

  const lang = params.get('lang');
  if (lang === 'fr' || lang === 'en') out.lang = lang;

  const rawView = params.get('view');
  const view = rawView as ViewTab | null;
  if (rawView === 'accommodation') {
    out.view = 'datasets';
    out.evidenceTab = 'justice';
  } else {
    if (view && VALID_VIEWS.includes(view)) out.view = view;

    const tab = params.get('tab') as EvidenceTabId | null;
    if (tab && VALID_EVIDENCE_TABS.includes(tab)) out.evidenceTab = tab;
  }

  const group = params.get('group') as IdentityGroupKey | null;
  if (group && VALID_GROUPS.includes(group)) out.identityGroup = group;

  const sector = params.get('sector');
  if (sector) out.sector = sector;

  const size = params.get('size') as SizeBand | null;
  if (size && VALID_SIZES.includes(size)) out.sizeBand = size;

  const yearRaw = params.get('year');
  if (yearRaw) {
    const yr = Number(yearRaw);
    if (Number.isInteger(yr) && yr >= 2017 && yr <= 2025) out.year = yr;
  }

  const q = params.get('q');
  if (q !== null && q.length > 0) out.search = q;

  const dept = params.get('dept');
  if (dept) out.deptId = dept;

  const story = params.get('story');
  if (story) out.storyId = story;

  const stepRaw = params.get('step');
  if (stepRaw !== null) {
    const step = Number(stepRaw);
    if (Number.isInteger(step) && step >= 0 && step <= 20) out.storyStep = step;
  }

  const theme = params.get('theme') as SystemicBarrierThemeId | null;
  if (theme && VALID_THEMES.includes(theme)) out.theme = theme;

  const xMetric = params.get('x');
  if (xMetric) out.xMetric = xMetric;

  const yMetric = params.get('y');
  if (yMetric) out.yMetric = yMetric;

  return out;
}

/**
 * Builds a clean, compact shareable URL preserving only non-default active settings.
 */
export function buildShareableUrl(
  baseHref: string,
  state: {
    lang: Language;
    view: ViewTab;
    evidenceTab?: EvidenceTabId;
    filters: DashboardFilters;
    deptId?: string | null;
    storyId?: string | null;
    storyStep?: number;
    theme?: SystemicBarrierThemeId | null;
  }
): string {
  const url = new URL(baseHref);
  url.search = '';
  url.searchParams.set('view', state.view);
  url.searchParams.set('lang', state.lang);
  if (state.view === 'datasets' && state.evidenceTab && state.evidenceTab !== 'canada') {
    url.searchParams.set('tab', state.evidenceTab);
  }
  if (state.view === 'investigate' && state.theme) {
    url.searchParams.set('theme', state.theme);
  }
  if (state.view === 'stories' && state.storyId) {
    url.searchParams.set('story', state.storyId);
    if (typeof state.storyStep === 'number' && state.storyStep > 0) {
      url.searchParams.set('step', String(state.storyStep));
    }
  }
  if (state.filters.identityGroup !== 'all') {
    url.searchParams.set('group', state.filters.identityGroup);
  }
  if (state.filters.year !== 2025) {
    url.searchParams.set('year', String(state.filters.year));
  }
  if (state.filters.sector !== 'All') {
    url.searchParams.set('sector', state.filters.sector);
  }
  if (state.filters.sizeBand !== 'All') {
    url.searchParams.set('size', state.filters.sizeBand);
  }
  if (state.filters.search.trim()) {
    url.searchParams.set('q', state.filters.search.trim());
  }
  if (state.deptId) {
    url.searchParams.set('dept', state.deptId);
  }
  return url.toString();
}

/**
 * Builds a clean, copy-paste-ready plain-language briefing note from pinned items and departments.
 */
export function buildBriefingPlainText(
  pins: PinnedNoteItem[],
  departments: DepartmentRecord[],
  lang: Language
): string {
  const header =
    lang === 'fr'
      ? 'NOTE DE SYNTHÈSE — Carrefour interactif de visualisation des données (Équité-GC / RAAR)'
      : 'PLAIN-LANGUAGE BRIEFING NOTE — GC Equity Interactive Data Visualisation Hub (ARAN / RAAR)';
  const sourceLine =
    lang === 'fr'
      ? 'Source : Jeux de données fédéraux publiés sur Équité-GC (https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/)'
      : 'Source: Published federal datasets compiled on GC Equity (https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/)';

  if (pins.length === 0) {
    return `${header}\n${sourceLine}\n\n${
      lang === 'fr' ? 'Aucun élément épinglé pour le moment.' : 'No pinned items yet.'
    }`;
  }

  const lines: string[] = [header, sourceLine, ''];

  pins.forEach((pin, idx) => {
    const title = lang === 'fr' ? pin.titleFr : pin.titleEn;
    const summary = lang === 'fr' ? pin.summaryFr : pin.summaryEn;
    lines.push(`${idx + 1}. ${title}`);
    lines.push(`   ${summary}`);

    if (pin.deptId) {
      const dept = departments.find((d) => d.id === pin.deptId);
      if (dept) {
        const q65 = dept.psesAll?.Q65 != null ? `${dept.psesAll.Q65}%` : '—';
        const q42 = dept.psesAll?.Q42 != null ? `${dept.psesAll.Q42}%` : '—';
        const q81Val = extractDepartmentMetric(dept, 'pses_q81', 'all', 2025);
        const q81 = q81Val != null ? `${q81Val}%` : '—';
        const bias =
          dept.snps2025?.all && typeof dept.snps2025.all !== 'string' && dept.snps2025.all.STA_14A != null
            ? `${dept.snps2025.all.STA_14A}%`
            : '—';
        lines.push(
          lang === 'fr'
            ? `   Chiffres clés : Effectif ${dept.employees?.toLocaleString() ?? '—'} | Discrimination ${q65} | Santé psych. ${q81} | Sécurité plaintes ${q42} | Biais dotation ${bias}`
            : `   Key figures: Staff ${dept.employees?.toLocaleString() ?? '—'} | Discrimination ${q65} | Psych Health ${q81} | Safe Complain ${q42} | Hiring Bias ${bias}`
        );
      }
    }
    lines.push('');
  });

  return lines.join('\n').trim();
}

/**
 * Builds an RFC-4180 CSV comparing all pinned organizations and snapshots.
 */
export function buildBriefingCsv(
  pins: PinnedNoteItem[],
  departments: DepartmentRecord[],
  lang: Language
): string {
  const headers =
    lang === 'fr'
      ? [
          'Type',
          'Titre',
          'Effectif_2025',
          'Discrimination_2024_%',
          'Harcelement_2024_%',
          'Sante_Psych_2024_%',
          'Securite_Plaintes_2024_%',
          'Biais_Dotation_2025_%',
          'Resume',
        ]
      : [
          'Type',
          'Title',
          'Staff_2025',
          'Discrimination_2024_%',
          'Harassment_2024_%',
          'Psych_Health_2024_%',
          'Safe_Complain_2024_%',
          'Hiring_Bias_2025_%',
          'Summary',
        ];

  const rows = pins.map((pin) => {
    const dept = pin.deptId ? departments.find((d) => d.id === pin.deptId) : undefined;
    const bias =
      dept?.snps2025?.all && typeof dept.snps2025.all !== 'string' ? dept.snps2025.all.STA_14A ?? null : null;
    const q81Val = dept ? extractDepartmentMetric(dept, 'pses_q81', 'all', 2025) : null;
    return [
      pin.kind,
      lang === 'fr' ? pin.titleFr : pin.titleEn,
      dept?.employees ?? '',
      dept?.psesAll?.Q65 ?? '',
      dept?.psesAll?.Q58 ?? '',
      q81Val ?? '',
      dept?.psesAll?.Q42 ?? '',
      bias ?? '',
      lang === 'fr' ? pin.summaryFr : pin.summaryEn,
    ];
  });

  return buildCsvFromRows(headers, rows);
}
