/**
 * Pure, testable catalog & analytical engine for:
 *  1) All 9 Hub interactive tools ("What You Can Do in This Hub")
 *  2) All 50 verified Government of Canada datasets ("Interactive Dataset Atlas")
 *  3) Head-to-Head Department Comparator (side-by-side comparison of any 2 federal organizations)
 *
 * Rules strictly enforced:
 *  - Every dataset listed corresponds to an actual verified dataset loaded in the Hub.
 *  - Missing / suppressed values NEVER become 0.
 *  - Zero mock data or fabricated statistics.
 */
import { DepartmentRecord, Language, ViewTab } from '../types/equity';
import { extractDepartmentMetric } from './analytics';
import { buildCsvFromRows } from './csvDownload';
import { EvidenceTabId } from './userFriendlyTools';

export interface HubToolCard {
  id: string;
  view: ViewTab;
  evidenceTab?: EvidenceTabId;
  actionType?: 'navigate' | 'compare_modal' | 'quick_finder' | 'briefing';
  titleEn: string;
  titleFr: string;
  tagEn: string;
  tagFr: string;
  purposeEn: string;
  purposeFr: string;
  bestForEn: string;
  bestForFr: string;
  ctaEn: string;
  ctaFr: string;
}

export type DatasetDomainId =
  | 'workforce'
  | 'surveys'
  | 'identity'
  | 'staffing'
  | 'austerity'
  | 'employers'
  | 'justice'
  | 'branches'
  | 'cross';

export interface DatasetAtlasEntry {
  id: string;
  domain: DatasetDomainId;
  titleEn: string;
  titleFr: string;
  publisherEn: string;
  publisherFr: string;
  years: string;
  scopeEn: string;
  scopeFr: string;
  plainSummaryEn: string;
  plainSummaryFr: string;
  targetView: ViewTab;
  targetEvidenceTab?: EvidenceTabId;
  isNew?: boolean;
}

export const DATASET_DOMAINS: Array<{ id: DatasetDomainId; en: string; fr: string }> = [
  { id: 'workforce', en: 'Workforce & Pay', fr: 'Effectifs et salaires' },
  { id: 'surveys', en: 'Employee Surveys (PSES)', fr: 'Sondages employés (SAFF)' },
  { id: 'identity', en: 'Identity & Intersectional', fr: 'Identités et intersectionnel' },
  { id: 'staffing', en: 'Hiring & Mobility (PSC/SNPS)', fr: 'Dotation et mobilité (CFP/SDIP)' },
  { id: 'austerity', en: 'Job Cuts & FTEs', fr: 'Réductions et ETP' },
  { id: 'employers', en: 'Military & Separate Agencies', fr: 'Militaire et agences distinctes' },
  { id: 'justice', en: 'Accommodations, Justice & Networks', fr: 'Adaptation, justice et réseaux' },
  { id: 'branches', en: 'Branches & Accountability', fr: 'Directions et reddition' },
  { id: 'cross', en: 'Converging Cross-Dataset Links', fr: 'Convergence inter-jeux' },
];

export const HUB_TOOL_CARDS: HubToolCard[] = [
  {
    id: 'tool-compare',
    view: 'overview',
    actionType: 'compare_modal',
    titleEn: 'Compare 2 Departments Side-by-Side',
    titleFr: 'Comparer 2 ministères côte à côte',
    tagEn: 'New · Instant Comparison',
    tagFr: 'Nouveau · Comparaison directe',
    purposeEn:
      'Pick any two of the 75 federal organizations and immediately see how they stack up across discrimination, psychological health, complaint safety, hiring bias, and branch spikes.',
    purposeFr:
      'Choisissez deux des 75 organisations fédérales pour comparer aussitôt discrimination, santé psychologique, sécurité des plaintes, biais en dotation et foyers par direction.',
    bestForEn: 'Checking how your department compares to another.',
    bestForFr: 'Comparer votre ministère à un autre.',
    ctaEn: 'Compare 2 Depts',
    ctaFr: 'Comparer 2 ministères',
  },
  {
    id: 'tool-deep-datasets',
    view: 'datasets',
    evidenceTab: 'additional',
    actionType: 'navigate',
    titleEn: 'New Deep Evidence (8 Newly Added Datasets)',
    titleFr: 'Nouvelles données détaillées (8 jeux ajoutés)',
    tagEn: '50 Total Verified Datasets',
    tagFr: '50 jeux vérifiés au total',
    purposeEn:
      'Explore 36 detailed racialized origin subgroups, 15 disability types across 4 workplace measures, 2022–23 occupations, age/tenure history, youth hiring, NRC, official languages, and converging links.',
    purposeFr:
      'Explorez 36 sous-groupes racisés détaillés, 15 types de handicaps sur 4 mesures, professions 2022–23, âge/durée, jeunesse, CNRC, langues et preuves convergentes.',
    bestForEn: 'Going beyond headline averages into granular evidence.',
    bestForFr: 'Aller au-delà des moyennes globales.',
    ctaEn: 'Open New Datasets',
    ctaFr: 'Ouvrir les nouveaux jeux',
  },
  {
    id: 'tool-builder',
    view: 'builder',
    actionType: 'navigate',
    titleEn: 'Create Your Own Custom Chart',
    titleFr: 'Créer votre propre graphique',
    tagEn: '3-Step Guided Builder',
    tagFr: 'Atelier guidé en 3 étapes',
    purposeEn:
      'Pick a plain-language question, choose bar, scatter, or ranking layout, filter by group or sector, and download your custom chart data as CSV.',
    purposeFr:
      'Choisissez une question claire, un type de graphique (barres, nuage ou classement), filtrez par groupe ou secteur et exportez en CSV.',
    bestForEn: 'Making a clean visual for a presentation or briefing.',
    bestForFr: 'Créer un visuel clair pour une présentation.',
    ctaEn: 'Open Chart Builder',
    ctaFr: 'Créer un graphique',
  },
  {
    id: 'tool-austerity',
    view: 'datasets',
    evidenceTab: 'austerity',
    actionType: 'navigate',
    titleEn: 'Job Cuts, Term Reductions & Planned FTEs',
    titleFr: 'Réductions d’emplois, durée déterminée et ETP',
    tagEn: 'PBO Quarterly + InfoBase',
    tagFr: 'DPB trimestriel + InfoBase',
    purposeEn:
      'Track quarterly federal headcount across 99 organizations (2015–2026) and 3-year departmental FTE forecasts without confusing budget/spending columns.',
    purposeFr:
      'Suivez l’effectif trimestriel de 99 organisations (2015–2026) et les prévisions d’ETP sur 3 ans, sans données de dépenses.',
    bestForEn: 'Seeing which departments are shrinking or cutting term jobs.',
    bestForFr: 'Voir quels ministères réduisent leurs effectifs.',
    ctaEn: 'View Workforce Cuts',
    ctaFr: 'Voir les réductions',
  },
  {
    id: 'tool-matrix',
    view: 'matrix',
    actionType: 'navigate',
    titleEn: 'Interactive Correlation Matrix (21 × 21)',
    titleFr: 'Matrice de corrélation interactive (21 × 21)',
    tagEn: 'Pattern Explorer',
    tagFr: 'Explorateur de liens',
    purposeEn:
      'Click any cell to see which workplace factors move together across 75 departments — such as psychological health vs. discrimination (r = −0.80) or executive blind spots.',
    purposeFr:
      'Cliquez une case pour voir quels facteurs évoluent ensemble dans 75 ministères — comme santé psychologique c. discrimination (r = −0,80).',
    bestForEn: 'Testing whether two workplace issues are connected.',
    bestForFr: 'Vérifier si deux enjeux sont liés.',
    ctaEn: 'Open Matrix',
    ctaFr: 'Ouvrir la matrice',
  },
  {
    id: 'tool-branches',
    view: 'branches',
    actionType: 'navigate',
    titleEn: 'Hidden Branch Hotspots & Deep Dives',
    titleFr: 'Directions à surveiller et analyses',
    tagEn: '1,297 Branch Comparisons',
    tagFr: '1 297 comparaisons de directions',
    purposeEn:
      'Look inside departments to uncover specific branches with steep discrimination spikes hidden behind calm department-wide averages, plus 68+ intersectional groups and pay timelines.',
    purposeFr:
      'Regardez à l’intérieur des ministères pour repérer les directions où les écarts explosent malgré une moyenne calme, plus 68+ groupes et tendances salariales.',
    bestForEn: 'Finding localized problem units inside large departments.',
    bestForFr: 'Repérer les foyers locaux dans un grand ministère.',
    ctaEn: 'Explore Branches',
    ctaFr: 'Explorer les directions',
  },
  {
    id: 'tool-bias',
    view: 'bias',
    actionType: 'navigate',
    titleEn: 'Hidden Bias & Silencing Risk Detector',
    titleFr: 'Détecteur de biais cachés et de silence',
    tagEn: 'Multi-Factor Lens',
    tagFr: 'Analyse multifactorielle',
    purposeEn:
      'Spot the Representation Illusion (high hiring numbers paired with high workplace harm) and pinpoint where fear of reprisal silences formal complaints.',
    purposeFr:
      'Repérez l’illusion de représentation (effectif diversifié mais fort préjudice) et où la crainte de représailles décourage les plaintes.',
    bestForEn: 'Looking past surface diversity counts.',
    bestForFr: 'Aller au-delà des simples chiffres de diversité.',
    ctaEn: 'Open Bias Explorer',
    ctaFr: 'Ouvrir Biais cachés',
  },
  {
    id: 'tool-spatial-predictive',
    view: 'predictive',
    actionType: 'navigate',
    titleEn: 'Advanced Analysis: Policy Simulator & 4D Observatory',
    titleFr: 'Analyse avancée : Simulateur et observatoire 4D',
    tagEn: 'Advanced · 2017–2035',
    tagFr: 'Avancé · 2017–2035',
    purposeEn:
      'Test practical workplace improvements (reducing hiring bias, improving complaint safety) with illustrative scenarios, or explore 2017–2025 department trails in the 4D Spatial Observatory.',
    purposeFr:
      'Testez des leviers concrets (réduire les biais, sécuriser les plaintes) avec des scénarios illustratifs ou parcourez les trajectoires 2017–2025 dans l’Observatoire spatial 4D.',
    bestForEn: 'Planning interventions and seeing multi-year trajectories.',
    bestForFr: 'Tester des scénarios et suivre l’évolution.',
    ctaEn: 'Open Simulator',
    ctaFr: 'Ouvrir le simulateur',
  },
  {
    id: 'tool-briefing',
    view: 'overview',
    actionType: 'briefing',
    titleEn: 'My Briefing Notebook & Plain-Language Exports',
    titleFr: 'Mon dossier de synthèse et exports clairs',
    tagEn: 'Save, Copy & Print',
    tagFr: 'Enregistrer, copier et imprimer',
    purposeEn:
      'Pin departments or findings as you browse, view them side-by-side in one clean briefing sheet, copy plain-language bullet points, export CSV, or print to PDF.',
    purposeFr:
      'Épinglez des ministères ou constats en naviguant, comparez-les sur une fiche, copiez les points clés, exportez en CSV ou imprimez en PDF.',
    bestForEn: 'Building a ready-to-share note for meetings or leadership.',
    bestForFr: 'Préparer une note prête à partager.',
    ctaEn: 'Open My Briefing',
    ctaFr: 'Ouvrir Mon dossier',
  },
];

/**
 * Transparent, searchable directory of ALL 50 verified Government of Canada datasets
 * currently integrated into the Hub across its core snapshot + 9 normalized partitions.
 */
export const DATASET_ATLAS_ENTRIES: DatasetAtlasEntry[] = [
  // Domain 1: Workforce & Pay (6)
  {
    id: 'ds-01',
    domain: 'workforce',
    titleEn: 'TBS Core Public Administration Representation (75 Organizations)',
    titleFr: 'Représentation dans l’administration publique centrale — SCT (75 organismes)',
    publisherEn: 'Treasury Board of Canada Secretariat (TBS)',
    publisherFr: 'Secrétariat du Conseil du Trésor (SCT)',
    years: '2017–2025',
    scopeEn: '75 federal organizations · 4 EE groups',
    scopeFr: '75 organisations · 4 groupes d’équité',
    plainSummaryEn: 'Shows each department’s workforce share for Women, Indigenous Peoples, Persons with Disabilities, and Racialized staff against Canadian labour market benchmarks.',
    plainSummaryFr: 'Montre la part de chaque groupe d’équité par ministère par rapport à la disponibilité sur le marché du travail.',
    targetView: 'overview',
  },
  {
    id: 'ds-02',
    domain: 'workforce',
    titleEn: 'Executive (EX) Representation by Level (EX-01 to EX-05)',
    titleFr: 'Représentation des cadres supérieurs par niveau (EX-01 à EX-05)',
    publisherEn: 'Treasury Board of Canada Secretariat (TBS)',
    publisherFr: 'Secrétariat du Conseil du Trésor (SCT)',
    years: '2010–2025',
    scopeEn: 'All EX levels · CPA',
    scopeFr: 'Tous les niveaux EX · APC',
    plainSummaryEn: 'Tracks where career progression narrows between overall staff and senior executive leadership ranks.',
    plainSummaryFr: 'Montre où la progression ralentit entre l’effectif global et les postes de haute direction.',
    targetView: 'datasets',
    targetEvidenceTab: 'surveys',
  },
  {
    id: 'ds-03',
    domain: 'workforce',
    titleEn: 'TBS Median Annual Salary & Pay Gap by Equity Group',
    titleFr: 'Salaire annuel médian et écarts salariaux par groupe (SCT)',
    publisherEn: 'Treasury Board of Canada Secretariat (TBS)',
    publisherFr: 'Secrétariat du Conseil du Trésor (SCT)',
    years: '2017–2025',
    scopeEn: 'CPA median pay & salary bands',
    scopeFr: 'Salaire médian et tranches salariales APC',
    plainSummaryEn: 'Compares median pay and salary distribution tiers across equity groups and racialized subgroups.',
    plainSummaryFr: 'Compare le salaire médian et la répartition par tranche salariale selon les groupes d’équité.',
    targetView: 'timelines',
  },
  {
    id: 'ds-04',
    domain: 'workforce',
    titleEn: 'TBS 2024–25 Detailed Salary Range Distribution',
    titleFr: 'Répartition détaillée par tranche salariale 2024–2025 (SCT)',
    publisherEn: 'Treasury Board of Canada Secretariat (TBS)',
    publisherFr: 'Secrétariat du Conseil du Trésor (SCT)',
    years: '2024–2025',
    scopeEn: 'Salary bands across EE groups',
    scopeFr: 'Échelles salariales par groupe',
    plainSummaryEn: 'Shows what share of each equity group sits in lower vs. higher federal pay brackets.',
    plainSummaryFr: 'Montre la part de chaque groupe dans les tranches salariales inférieures et supérieures.',
    targetView: 'datasets',
    targetEvidenceTab: 'surveys',
  },
  {
    id: 'ds-05',
    domain: 'workforce',
    titleEn: 'TBS Occupational Group Representation & Racialized Subgroups',
    titleFr: 'Représentation par groupe professionnel et sous-groupes racisés (SCT)',
    publisherEn: 'Treasury Board of Canada Secretariat (TBS)',
    publisherFr: 'Secrétariat du Conseil du Trésor (SCT)',
    years: '2024–2025',
    scopeEn: 'Occupational groups + detailed subgroups',
    scopeFr: 'Groupes professionnels + sous-groupes',
    plainSummaryEn: 'Reveals which professions and subgroups are concentrated in administrative vs. senior policy or technical streams.',
    plainSummaryFr: 'Révèle les professions où chaque groupe est concentré ou sous-représenté.',
    targetView: 'datasets',
    targetEvidenceTab: 'surveys',
  },
  {
    id: 'ds-06',
    domain: 'workforce',
    titleEn: 'TBS CPA Historical Age & Tenure by Equity Group (Indeterminate vs. Term)',
    titleFr: 'Historique âge et durée d’emploi par groupe d’équité — SCT (Indéterminée c. Déterminée)',
    publisherEn: 'Treasury Board of Canada Secretariat (TBS)',
    publisherFr: 'Secrétariat du Conseil du Trésor (SCT)',
    years: '2017–2022',
    scopeEn: '6 annual snapshots · 13 age bands · Indeterminate vs. Term',
    scopeFr: '6 bilans annuels · 13 tranches d’âge · Indéterminée c. Déterminée',
    plainSummaryEn: 'Shows how younger and equity-group workers are disproportionately concentrated in temporary Term roles vs. permanent jobs (2025 withheld by TBS).',
    plainSummaryFr: 'Montre la concentration des jeunes et des groupes d’équité dans les postes temporaires par rapport aux postes permanents (2025 non publié par le SCT).',
    targetView: 'datasets',
    targetEvidenceTab: 'additional',
    isNew: true,
  },

  // Domain 2: Employee Surveys (PSES) (9)
  {
    id: 'ds-07',
    domain: 'surveys',
    titleEn: 'PSES 2024 Core Workplace Climate (Discrimination, Harassment, Safe Complaints)',
    titleFr: 'SAFF 2024 — Climat de travail principal (discrimination, harcèlement, recours)',
    publisherEn: 'Treasury Board of Canada Secretariat (TBS)',
    publisherFr: 'Secrétariat du Conseil du Trésor (SCT)',
    years: '2024',
    scopeEn: '75 orgs · 7 equity groups',
    scopeFr: '75 org. · 7 groupes d’équité',
    plainSummaryEn: 'Core employee survey measures on discrimination (Q65), harassment (Q58), complaint safety (Q42), promotions (Q45), and anti-racism action (Q49).',
    plainSummaryFr: 'Mesures centrales du sondage : discrimination (Q65), harcèlement (Q58), sécurité des plaintes (Q42), promotions (Q45) et antiracisme (Q49).',
    targetView: 'matrix',
  },
  {
    id: 'ds-08',
    domain: 'surveys',
    titleEn: 'PSES 2024 Psychological Health, Mental Health & Respect (Q81, Q77, Q78, Q53, Q88)',
    titleFr: 'SAFF 2024 — Santé psychologique, santé mentale et respect (Q81, Q77, Q78, Q53, Q88)',
    publisherEn: 'Treasury Board of Canada Secretariat (TBS)',
    publisherFr: 'Secrétariat du Conseil du Trésor (SCT)',
    years: '2024',
    scopeEn: '75 orgs · 6 well-being metrics',
    scopeFr: '75 org. · 6 mesures de bien-être',
    plainSummaryEn: 'Measures workplace psychological health, mental health support, stress, respect, and accommodation comfort — showing a strong r = −0.80 link with discrimination.',
    plainSummaryFr: 'Mesure la santé psychologique, le soutien en santé mentale, le stress et le respect — fortement liés à la discrimination (r = −0,80).',
    targetView: 'matrix',
  },
  {
    id: 'ds-09',
    domain: 'surveys',
    titleEn: 'PSES 2022–23 vs. 2024 Year-over-Year Departmental Shifts',
    titleFr: 'SAFF — Évolution ministérielle 2022–2023 à 2024',
    publisherEn: 'Treasury Board of Canada Secretariat (TBS)',
    publisherFr: 'Secrétariat du Conseil du Trésor (SCT)',
    years: '2022–2024',
    scopeEn: '75 orgs · multi-question YoY deltas',
    scopeFr: '75 org. · variations sur 2 cycles',
    plainSummaryEn: 'Tracks which organizations improved or worsened between the 2022–23 and 2024 employee surveys.',
    plainSummaryFr: 'Indique quels ministères se sont améliorés ou détériorés entre 2022–2023 et 2024.',
    targetView: 'conclusions',
  },
  {
    id: 'ds-10',
    domain: 'surveys',
    titleEn: 'PSES 2024 Executive vs. Non-Executive Perception Gap ("Executive Blind Spot")',
    titleFr: 'SAFF 2024 — Écart de perception cadres supérieurs c. personnel',
    publisherEn: 'Treasury Board of Canada Secretariat (TBS)',
    publisherFr: 'Secrétariat du Conseil du Trésor (SCT)',
    years: '2024',
    scopeEn: 'EX vs. non-EX across departments',
    scopeFr: 'EX c. non-EX par ministère',
    plainSummaryEn: 'Measures how differently senior executives rate psychological health and workplace fairness compared with frontline staff.',
    plainSummaryFr: 'Compare la perception des cadres supérieurs à celle du personnel sur la santé psychologique et l’équité.',
    targetView: 'matrix',
  },
  {
    id: 'ds-11',
    domain: 'surveys',
    titleEn: 'PSES 2024 Reasons Employees Stay Silent After Discrimination/Harassment',
    titleFr: 'SAFF 2024 — Raisons du silence après discrimination ou harcèlement',
    publisherEn: 'Treasury Board of Canada Secretariat (TBS)',
    publisherFr: 'Secrétariat du Conseil du Trésor (SCT)',
    years: '2024',
    scopeEn: 'National reasons by equity group',
    scopeFr: 'Motifs nationaux par groupe d’équité',
    plainSummaryEn: 'Explains why most employees never file formal complaints — led by belief nothing would change and fear of reprisal.',
    plainSummaryFr: 'Explique pourquoi la majorité ne porte pas plainte : sentiment que rien ne changera et crainte de représailles.',
    targetView: 'overview',
  },
  {
    id: 'ds-12',
    domain: 'surveys',
    titleEn: 'PSES 2024 Shift Work, Tenure, Hybrid Arrangement & Age Disparities',
    titleFr: 'SAFF 2024 — Quarts de travail, durée d’emploi, mode hybride et âge',
    publisherEn: 'Treasury Board of Canada Secretariat (TBS)',
    publisherFr: 'Secrétariat du Conseil du Trésor (SCT)',
    years: '2024',
    scopeEn: 'Everyday workplace conditions',
    scopeFr: 'Conditions quotidiennes de travail',
    plainSummaryEn: 'Compares workplace experiences across shift workers, casual/term vs. permanent staff, and on-site vs. hybrid workers.',
    plainSummaryFr: 'Compare l’expérience des travailleurs par quarts, temporaires c. permanents et sur place c. hybrides.',
    targetView: 'overview',
  },
  {
    id: 'ds-13',
    domain: 'surveys',
    titleEn: 'PSES Historical Legacy Baselines (2008, 2011, 2014, 2017)',
    titleFr: 'SAFF — Repères historiques (2008, 2011, 2014, 2017)',
    publisherEn: 'Treasury Board of Canada Secretariat (TBS)',
    publisherFr: 'Secrétariat du Conseil du Trésor (SCT)',
    years: '2008–2017',
    scopeEn: 'Multi-cycle historical baselines',
    scopeFr: 'Repères historiques multi-cycles',
    plainSummaryEn: 'Provides a 16-year institutional memory showing how harassment and discrimination levels evolved before 2020.',
    plainSummaryFr: 'Offre un recul de 16 ans sur l’évolution du harcèlement et de la discrimination avant 2020.',
    targetView: 'datasets',
    targetEvidenceTab: 'surveys',
  },
  {
    id: 'ds-14',
    domain: 'surveys',
    titleEn: 'PSES 2022–23 National Discrimination by 113 Occupational Groups (GC-0056)',
    titleFr: 'SAFF 2022–2023 — Discrimination nationale par 113 groupes professionnels (GC-0056)',
    publisherEn: 'Treasury Board of Canada Secretariat (TBS)',
    publisherFr: 'Secrétariat du Conseil du Trésor (SCT)',
    years: '2022–2023',
    scopeEn: '113 occupations (84 published, 29 suppressed)',
    scopeFr: '113 professions (84 publiées, 29 supprimées)',
    plainSummaryEn: 'Pinpoints discrimination rates across federal professions (CX, FB, AS, EC, IT, etc.) while transparently marking privacy-suppressed occupations.',
    plainSummaryFr: 'Indique les taux de discrimination par profession (CX, FB, AS, EC, IT, etc.) en indiquant clairement les cellules supprimées.',
    targetView: 'datasets',
    targetEvidenceTab: 'additional',
    isNew: true,
  },
  {
    id: 'ds-15',
    domain: 'surveys',
    titleEn: 'PSES 2024 Official Language Freedom in Meetings & Complaint Safety (GC-0072)',
    titleFr: 'SAFF 2024 — Liberté de langue officielle en réunion et sécurité des recours (GC-0072)',
    publisherEn: 'Treasury Board of Canada Secretariat (TBS)',
    publisherFr: 'Secrétariat du Conseil du Trésor (SCT)',
    years: '2024',
    scopeEn: '5 position language profiles · Q02 & Q42',
    scopeFr: '5 profils linguistiques de poste · Q02 et Q42',
    plainSummaryEn: 'Compares how free staff feel using their preferred official language in meetings and filing complaints across bilingual vs. unilingual positions.',
    plainSummaryFr: 'Compare la liberté d’utiliser la langue officielle de son choix en réunion et la sécurité des plaintes selon le profil du poste.',
    targetView: 'datasets',
    targetEvidenceTab: 'additional',
    isNew: true,
  },

  // Domain 3: Identity & Intersectional (6)
  {
    id: 'ds-16',
    domain: 'identity',
    titleEn: 'PSES 2024 68 Intersectional Identity Profiles',
    titleFr: 'SAFF 2024 — 68 profils identitaires intersectionnels',
    publisherEn: 'Treasury Board of Canada Secretariat (TBS)',
    publisherFr: 'Secrétariat du Conseil du Trésor (SCT)',
    years: '2024',
    scopeEn: '68 overlapping identity groups',
    scopeFr: '68 groupes identitaires croisés',
    plainSummaryEn: 'Shows how overlapping identities (e.g., Black women, Indigenous persons with disabilities, racialized 2SLGBTQIA+ staff) experience compounded workplace barriers.',
    plainSummaryFr: 'Montre comment les identités croisées cumulent des obstacles accrus au travail.',
    targetView: 'barriers',
  },
  {
    id: 'ds-17',
    domain: 'identity',
    titleEn: 'PSES 2024 15 Disability Types Across 4 Core Workplace Measures (GC-0068 D112)',
    titleFr: 'SAFF 2024 — 15 types de handicaps sur 4 mesures clés (GC-0068 D112)',
    publisherEn: 'Treasury Board of Canada Secretariat (TBS)',
    publisherFr: 'Secrétariat du Conseil du Trésor (SCT)',
    years: '2024',
    scopeEn: '15 disability types · Q65, Q58, Q42, Q24',
    scopeFr: '15 types de handicaps · Q65, Q58, Q42, Q24',
    plainSummaryEn: 'Compares discrimination, harassment, safe complaints, and speaking about racism across all 15 published disability types (mental health, cognitive, seeing, pain, etc.).',
    plainSummaryFr: 'Compare discrimination, harcèlement, recours sûr et discussions sur le racisme pour chacun des 15 types de handicaps publiés.',
    targetView: 'datasets',
    targetEvidenceTab: 'additional',
    isNew: true,
  },
  {
    id: 'ds-18',
    domain: 'identity',
    titleEn: 'PSES 2024 36 Detailed Racialized / Ethnic Origin Subgroups (GC-0068 D115)',
    titleFr: 'SAFF 2024 — 36 sous-groupes d’origine racisée / ethnique détaillés (GC-0068 D115)',
    publisherEn: 'Treasury Board of Canada Secretariat (TBS)',
    publisherFr: 'Secrétariat du Conseil du Trésor (SCT)',
    years: '2024',
    scopeEn: '36 origin groups (35 published, 1 suppressed)',
    scopeFr: '36 groupes d’origine (35 publiés, 1 supprimé)',
    plainSummaryEn: 'Breaks apart the broad "Racialized" umbrella to show exact discrimination rates across 35 published regional and ethnic origin communities.',
    plainSummaryFr: 'Détaille les taux exacts de discrimination pour 35 communautés d’origine publiées au-delà de la catégorie globale « personnes racisées ».',
    targetView: 'datasets',
    targetEvidenceTab: 'additional',
    isNew: true,
  },
  {
    id: 'ds-19',
    domain: 'identity',
    titleEn: 'PSES 2024 First Official Language (Bilingual Regions) Departmental Gaps',
    titleFr: 'SAFF 2024 — Écarts par première langue officielle en régions bilingues',
    publisherEn: 'Treasury Board of Canada Secretariat (TBS)',
    publisherFr: 'Secrétariat du Conseil du Trésor (SCT)',
    years: '2024',
    scopeEn: 'Departmental Francophone vs. Anglophone Q65',
    scopeFr: 'Francophones c. anglophones par ministère',
    plainSummaryEn: 'Compares workplace discrimination experienced by French-first-language vs. English-first-language public servants in bilingual regions.',
    plainSummaryFr: 'Compare la discrimination vécue par les francophones et les anglophones dans les régions bilingues.',
    targetView: 'barriers',
  },
  {
    id: 'ds-20',
    domain: 'identity',
    titleEn: 'PSES 2024 2SLGBTQIA+ Departmental Discrimination & Gaps',
    titleFr: 'SAFF 2024 — Discrimination 2ELGBTQIA+ et écarts par ministère',
    publisherEn: 'Treasury Board of Canada Secretariat (TBS)',
    publisherFr: 'Secrétariat du Conseil du Trésor (SCT)',
    years: '2024',
    scopeEn: 'Departmental 2SLGBTQIA+ rates & gaps',
    scopeFr: 'Taux et écarts 2ELGBTQIA+ par ministère',
    plainSummaryEn: 'Tracks where 2SLGBTQIA+ employees report higher discrimination than coworkers across federal organizations.',
    plainSummaryFr: 'Indique où le personnel 2ELGBTQIA+ signale plus de discrimination que ses collègues.',
    targetView: 'barriers',
  },
  {
    id: 'ds-21',
    domain: 'identity',
    titleEn: 'PSES 2024 Intersectional Duty to Accommodate (28 Intersectional Groups)',
    titleFr: 'SAFF 2024 — Obligation d’adaptation intersectionnelle (28 groupes)',
    publisherEn: 'Treasury Board of Canada Secretariat (TBS)',
    publisherFr: 'Secrétariat du Conseil du Trésor (SCT)',
    years: '2024',
    scopeEn: '28 intersectional groups · Q84, Q86, Q87, Q88',
    scopeFr: '28 groupes · Q84, Q86, Q87, Q88',
    plainSummaryEn: 'Measures who requests accommodations, whether requests are implemented, and who is least satisfied with the outcome.',
    plainSummaryFr: 'Mesure qui demande des mesures d’adaptation, si elles sont mises en œuvre et le niveau de satisfaction.',
    targetView: 'datasets',
    targetEvidenceTab: 'justice',
  },

  // Domain 4: Hiring & Mobility (PSC / SNPS) (10)
  {
    id: 'ds-22',
    domain: 'staffing',
    titleEn: 'SNPS 2025 Staffing Fairness & Perceived Hiring Bias (75 Organizations)',
    titleFr: 'SDIP 2025 — Équité en dotation et préjugés perçus (75 organismes)',
    publisherEn: 'Public Service Commission of Canada (PSC)',
    publisherFr: 'Commission de la fonction publique (CFP)',
    years: '2025',
    scopeEn: '75 orgs · STA_14A, STA_13, STA_01E',
    scopeFr: '75 org. · STA_14A, STA_13, STA_01E',
    plainSummaryEn: 'Shows where employees report experiencing bias or barriers during hiring and whether managers run fair staffing processes.',
    plainSummaryFr: 'Montre où le personnel signale des préjugés en dotation et si les processus de sélection sont jugés équitables.',
    targetView: 'matrix',
  },
  {
    id: 'ds-23',
    domain: 'staffing',
    titleEn: 'SNPS 2025 Bias Across All 9 Federal Hiring Stages',
    titleFr: 'SDIP 2025 — Préjugés aux 9 étapes de la dotation fédérale',
    publisherEn: 'Public Service Commission of Canada (PSC)',
    publisherFr: 'Commission de la fonction publique (CFP)',
    years: '2025',
    scopeEn: '9 stages · racialized, disability, Indigenous, women',
    scopeFr: '9 étapes · groupes d’équité',
    plainSummaryEn: 'Pinpoints the exact hiring step (screening, exams, interviews, informal networking) where barriers spike for each group.',
    plainSummaryFr: 'Cible l’étape précise (présélection, examens, entrevues, réseau informel) où les obstacles augmentent.',
    targetView: 'overview',
  },
  {
    id: 'ds-24',
    domain: 'staffing',
    titleEn: 'SNPS Historical Cycles (2018, 2021, 2023, 2025)',
    titleFr: 'SDIP — Cycles historiques (2018, 2021, 2023, 2025)',
    publisherEn: 'Public Service Commission of Canada (PSC)',
    publisherFr: 'Commission de la fonction publique (CFP)',
    years: '2018–2025',
    scopeEn: '4 multi-year staffing survey waves',
    scopeFr: '4 vagues pluriannuelles',
    plainSummaryEn: 'Compares staffing fairness responses over seven years across participating federal departments.',
    plainSummaryFr: 'Compare les perceptions d’équité en dotation sur sept ans.',
    targetView: 'datasets',
    targetEvidenceTab: 'surveys',
  },
  {
    id: 'ds-25',
    domain: 'staffing',
    titleEn: 'SNPS 2025 Contextual Demographics (Language, Region, Age, Tenure)',
    titleFr: 'SDIP 2025 — Démographie contextuelle (langue, région, âge, durée)',
    publisherEn: 'Public Service Commission of Canada (PSC)',
    publisherFr: 'Commission de la fonction publique (CFP)',
    years: '2025',
    scopeEn: 'National demographic staffing breakdowns',
    scopeFr: 'Ventilations démographiques nationales',
    plainSummaryEn: 'Shows how staffing experiences differ by official language, region, age band, and permanent vs. term status.',
    plainSummaryFr: 'Montre comment la dotation varie selon la langue, la région, l’âge et le statut d’emploi.',
    targetView: 'datasets',
    targetEvidenceTab: 'surveys',
  },
  {
    id: 'ds-26',
    domain: 'staffing',
    titleEn: 'SNPS 2025 Occupational Group Staffing Barriers',
    titleFr: 'SDIP 2025 — Obstacles en dotation par groupe professionnel',
    publisherEn: 'Public Service Commission of Canada (PSC)',
    publisherFr: 'Commission de la fonction publique (CFP)',
    years: '2025',
    scopeEn: 'Occupational groups · STA_14A',
    scopeFr: 'Groupes professionnels · STA_14A',
    plainSummaryEn: 'Highlights which federal occupational streams report the highest barriers in hiring and promotion competitions.',
    plainSummaryFr: 'Met en évidence les professions où les obstacles en dotation sont les plus élevés.',
    targetView: 'datasets',
    targetEvidenceTab: 'surveys',
  },
  {
    id: 'ds-27',
    domain: 'staffing',
    titleEn: 'PSC Special Studies on Promotion Rates & Staffing Outcomes',
    titleFr: 'Études spéciales de la CFP sur les taux de promotion et la dotation',
    publisherEn: 'Public Service Commission of Canada (PSC)',
    publisherFr: 'Commission de la fonction publique (CFP)',
    years: '2019–2025',
    scopeEn: 'Official PSC equity promotion studies',
    scopeFr: 'Études officielles sur les promotions',
    plainSummaryEn: 'Actual administrative tracking of who gets promoted faster or slower across equity groups.',
    plainSummaryFr: 'Suivi administratif réel des taux de promotion selon les groupes d’équité.',
    targetView: 'datasets',
    targetEvidenceTab: 'staffing',
  },
  {
    id: 'ds-28',
    domain: 'staffing',
    titleEn: 'PSC External Recruitment Equity Funnel (Applications to Appointments)',
    titleFr: 'Entonnoir de recrutement externe de la CFP (candidatures aux nominations)',
    publisherEn: 'Public Service Commission of Canada (PSC)',
    publisherFr: 'Commission de la fonction publique (CFP)',
    years: '2020–2025',
    scopeEn: 'Multi-stage external hiring pipeline',
    scopeFr: 'Filière de recrutement externe',
    plainSummaryEn: 'Follows drop-off from initial job application through assessment to final appointment by equity group.',
    plainSummaryFr: 'Suit l’évolution des groupes entre la candidature initiale, l’évaluation et la nomination finale.',
    targetView: 'datasets',
    targetEvidenceTab: 'staffing',
  },
  {
    id: 'ds-29',
    domain: 'staffing',
    titleEn: 'PSC Internal Mobility, Acting & Non-Advertised Appointments',
    titleFr: 'Mobilité interne, intérims et nominations non annoncées (CFP)',
    publisherEn: 'Public Service Commission of Canada (PSC)',
    publisherFr: 'Commission de la fonction publique (CFP)',
    years: '2018–2025',
    scopeEn: 'Internal promotions, acting, non-advertised',
    scopeFr: 'Promotions, intérims, non annoncées',
    plainSummaryEn: 'Tracks how many federal roles are filled internally or without open competition — a major driver of unequal advancement.',
    plainSummaryFr: 'Mesure la part des postes comblés sans concours ouvert ou par intérim.',
    targetView: 'datasets',
    targetEvidenceTab: 'staffing',
  },
  {
    id: 'ds-30',
    domain: 'staffing',
    titleEn: 'PSC Regional Hiring, Job Ads, Priority Entitlements & Student Programs (FSWEP)',
    titleFr: 'Embauche régionale, annonces, priorités et programmes étudiants (PFETE)',
    publisherEn: 'Public Service Commission of Canada (PSC)',
    publisherFr: 'Commission de la fonction publique (CFP)',
    years: '2018–2025',
    scopeEn: 'Regions, student streams, staffing flows',
    scopeFr: 'Régions, programmes étudiants, flux',
    plainSummaryEn: 'Tracks student recruitment pipelines (FSWEP, Co-op, RAP) and regional federal hiring shares across Canada.',
    plainSummaryFr: 'Suit le recrutement étudiant (PFETE, coop) et la répartition régionale des embauches.',
    targetView: 'datasets',
    targetEvidenceTab: 'staffing',
  },
  {
    id: 'ds-31',
    domain: 'staffing',
    titleEn: '2025–2026 Federal Youth Hiring (<35 vs. 35+) by Appointment Type (GC-0230)',
    titleFr: 'Embauche jeunesse fédérale 2025–2026 (<35 c. 35+) par type d’emploi (GC-0230)',
    publisherEn: 'Public Service Commission / Open Government (GC-0230)',
    publisherFr: 'Commission de la fonction publique / Gouvernement ouvert (GC-0230)',
    years: '2025–2026',
    scopeEn: 'Public Service Total · Casual, Term, Indeterminate, Student',
    scopeFr: 'Total FP · Occasionnel, Déterminé, Indéterminé, Étudiant',
    plainSummaryEn: 'Compares how under-35 hires vs. 35+ hires are split across temporary Casual/Term/Student roles vs. permanent Indeterminate jobs.',
    plainSummaryFr: 'Compare la part des embauches chez les moins de 35 ans entre emplois temporaires et postes permanents.',
    targetView: 'datasets',
    targetEvidenceTab: 'additional',
    isNew: true,
  },

  // Domain 5: Job Cuts & FTEs (3)
  {
    id: 'ds-32',
    domain: 'austerity',
    titleEn: 'PBO Quarterly Federal Headcount & Tenure Mix (99 Organizations)',
    titleFr: 'Effectifs fédéraux trimestriels du DPB par durée d’emploi (99 organismes)',
    publisherEn: 'Parliamentary Budget Officer (PBO · GC-0516)',
    publisherFr: 'Directeur parlementaire du budget (DPB · GC-0516)',
    years: '2015Q1–2026Q2',
    scopeEn: '99 orgs · 46 quarters · Zero spending cols',
    scopeFr: '99 org. · 46 trimestres · Sans dépenses',
    plainSummaryEn: 'Shows real quarterly job gains and cuts across 99 departments — including sharp reductions in temporary Term positions.',
    plainSummaryFr: 'Suit trimestriellement les hausses et coupures de postes dans 99 ministères, dont les postes à durée déterminée.',
    targetView: 'datasets',
    targetEvidenceTab: 'austerity',
  },
  {
    id: 'ds-33',
    domain: 'austerity',
    titleEn: 'GC InfoBase Program-Level Actual & 3-Year Planned FTEs',
    titleFr: 'InfoBase du GC — ETP réels et prévus sur 3 ans par programme',
    publisherEn: 'Treasury Board of Canada Secretariat (GC InfoBase · GC-0360)',
    publisherFr: 'Secrétariat du Conseil du Trésor (InfoBase du GC · GC-0360)',
    years: '2018–2028 (planned)',
    scopeEn: '13,966 program rows · FTEs only',
    scopeFr: '13 966 lignes de programme · ETP uniquement',
    plainSummaryEn: 'Tracks actual vs. planned 3-year departmental Full-Time Equivalent (FTE) staffing reductions with SHA-256 verification.',
    plainSummaryFr: 'Compare les ETP réels aux prévisions ministérielles sur 3 ans (avec vérification SHA-256).',
    targetView: 'datasets',
    targetEvidenceTab: 'austerity',
  },
  {
    id: 'ds-34',
    domain: 'austerity',
    titleEn: 'TBS Annual Federal Workforce Growth & Departures Flows',
    titleFr: 'Flux annuels d’embauches, promotions et départs (SCT)',
    publisherEn: 'Treasury Board of Canada Secretariat (TBS)',
    publisherFr: 'Secrétariat du Conseil du Trésor (SCT)',
    years: '2017–2025',
    scopeEn: 'National hires, promotions, departures by group',
    scopeFr: 'Embauches, promotions et départs par groupe',
    plainSummaryEn: 'Shows whether equity-group departure shares exceed hiring shares during workforce contractions.',
    plainSummaryFr: 'Indique si la part des départs dépasse celle des embauches pour certains groupes.',
    targetView: 'overview',
  },

  // Domain 6: Military & Separate Agencies (5)
  {
    id: 'ds-35',
    domain: 'employers',
    titleEn: 'Canadian Armed Forces (CAF Military) Representation vs. Goals',
    titleFr: 'Forces armées canadiennes (FAC — Militaire) — Représentation c. objectifs',
    publisherEn: 'Department of National Defence / CAF',
    publisherFr: 'Ministère de la Défense nationale / FAC',
    years: '2020–2025',
    scopeEn: 'Military regime strictly separated from CPA',
    scopeFr: 'Régime militaire strictement séparé',
    plainSummaryEn: 'Tracks military equity representation separately from civilian Defence staff so distinct legal regimes are never mixed.',
    plainSummaryFr: 'Présente la représentation militaire séparément du personnel civil de la Défense.',
    targetView: 'datasets',
    targetEvidenceTab: 'employers',
  },
  {
    id: 'ds-36',
    domain: 'employers',
    titleEn: 'DND Civilian Public Service Workforce Equity',
    titleFr: 'Personnel civil de la Défense nationale — Équité en emploi',
    publisherEn: 'Department of National Defence (DND Civilian)',
    publisherFr: 'Défense nationale (Personnel civil)',
    years: '2020–2025',
    scopeEn: 'Civilian DND regime strictly separated from CAF',
    scopeFr: 'Régime civil séparé des FAC',
    plainSummaryEn: 'Shows civilian National Defence equity gaps independently from uniformed military ranks.',
    plainSummaryFr: 'Présente les écarts d’équité du personnel civil indépendamment des membres militaires.',
    targetView: 'datasets',
    targetEvidenceTab: 'employers',
  },
  {
    id: 'ds-37',
    domain: 'employers',
    titleEn: 'CSE & CSIS Separate Intelligence Agencies Equity History',
    titleFr: 'CST et SCRS — Historique d’équité des agences de renseignement',
    publisherEn: 'Communications Security Establishment & CSIS',
    publisherFr: 'Centre de la sécurité des télécommunications et SCRS',
    years: '2018–2025',
    scopeEn: 'Separate Agencies outside Core Public Administration',
    scopeFr: 'Organismes distincts hors APC',
    plainSummaryEn: 'Tracks multi-year representation inside Canada’s separate security and intelligence employers.',
    plainSummaryFr: 'Suit l’évolution pluriannuelle au sein des agences de sécurité et de renseignement.',
    targetView: 'datasets',
    targetEvidenceTab: 'employers',
  },
  {
    id: 'ds-38',
    domain: 'employers',
    titleEn: 'Canada School of Public Service (CSPS) Equity History',
    titleFr: 'École de la fonction publique du Canada (EFPC) — Historique',
    publisherEn: 'Canada School of Public Service',
    publisherFr: 'École de la fonction publique du Canada',
    years: '2019–2025',
    scopeEn: 'Multi-year agency history',
    scopeFr: 'Historique pluriannuel',
    plainSummaryEn: 'Tracks representation trends inside the federal training institution.',
    plainSummaryFr: 'Suit les tendances de représentation au sein de l’école fédérale de formation.',
    targetView: 'datasets',
    targetEvidenceTab: 'employers',
  },
  {
    id: 'ds-39',
    domain: 'employers',
    titleEn: 'National Research Council (NRC Separate Agency) 2022–2025 Representation & Staffing',
    titleFr: 'Conseil national de recherches (CNRC — Organisme distinct) — Représentation et dotation 2022–2025',
    publisherEn: 'National Research Council Canada (NRC)',
    publisherFr: 'Conseil national de recherches Canada (CNRC)',
    years: '2022–2025',
    scopeEn: '16 representation rows + 24 staffing rows (Hires/Promotions/Separations)',
    scopeFr: '16 lignes représentation + 24 lignes dotation (Embauches/Promotions/Départs)',
    plainSummaryEn: 'Tracks NRC’s workforce shares vs. labour market benchmarks (2022–2025) plus 2023–25 hires, promotions, and departures by equity group.',
    plainSummaryFr: 'Suit la représentation du CNRC c. le marché du travail (2022–2025) ainsi que les embauches, promotions et départs 2023–2025.',
    targetView: 'datasets',
    targetEvidenceTab: 'additional',
    isNew: true,
  },

  // Domain 7: Accommodations, Justice & Networks (5)
  {
    id: 'ds-40',
    domain: 'justice',
    titleEn: 'Departmental Duty to Accommodate Satisfaction Gaps (PSES 2024 Q85–Q88)',
    titleFr: 'Écarts de satisfaction — Mesures d’adaptation par ministère (SAFF 2024)',
    publisherEn: 'Treasury Board of Canada Secretariat (TBS)',
    publisherFr: 'Secrétariat du Conseil du Trésor (SCT)',
    years: '2024',
    scopeEn: 'Departmental racialized, Black & disability gaps',
    scopeFr: 'Écarts par ministère (racisés, noirs, handicap)',
    plainSummaryEn: 'Compares accommodation satisfaction between racialized/Black employees and non-racialized peers inside each department.',
    plainSummaryFr: 'Compare la satisfaction envers les mesures d’adaptation entre employés racisés/noirs et collègues.',
    targetView: 'overview',
  },
  {
    id: 'ds-41',
    domain: 'justice',
    titleEn: 'Federal Workplace Harassment & Violence Hazard Occurrences (Labour Program)',
    titleFr: 'Incidents officiels de harcèlement et de violence au travail (Programme du travail)',
    publisherEn: 'ESDC Labour Program',
    publisherFr: 'EDSC — Programme du travail',
    years: '2021–2024',
    scopeEn: 'Annual official incidents + discrimination-linked count',
    scopeFr: 'Incidents annuels + part liée à la discrimination',
    plainSummaryEn: 'Tracks official formal workplace harassment and violence incident reports across federal workplaces from 2021 to 2024.',
    plainSummaryFr: 'Suit le nombre officiel d’incidents déclarés de harcèlement et de violence de 2021 à 2024.',
    targetView: 'overview',
  },
  {
    id: 'ds-42',
    domain: 'justice',
    titleEn: 'Employee Equity Network Support Tracker (100 Federal Organizations)',
    titleFr: 'Suivi du soutien aux réseaux d’employés (100 organisations fédérales)',
    publisherEn: 'GC Equity / Departmental Call to Action Reports',
    publisherFr: 'Équité-GC / Rapports sur l’Appel à l’action',
    years: '2023–2026',
    scopeEn: '100 organizations audited for funding & consultation',
    scopeFr: '100 organisations évaluées (financement et consultation)',
    plainSummaryEn: 'Audits which federal organizations publicly document funding, dedicated time, and formal consultation for employee equity networks.',
    plainSummaryFr: 'Vérifie quels ministères documentent un financement et une consultation réelle de leurs réseaux d’employés.',
    targetView: 'datasets',
    targetEvidenceTab: 'justice',
  },
  {
    id: 'ds-43',
    domain: 'justice',
    titleEn: 'Federal Recourse & Tribunal Decisions Register (176 Cases)',
    titleFr: 'Registre des décisions de recours et tribunaux fédéraux (176 affaires)',
    publisherEn: 'CHRT / FPSLREB / Federal Court (GC Equity Register)',
    publisherFr: 'TCDP / CRTESPF / Cour fédérale (Registre Équité-GC)',
    years: 'Multi-year',
    scopeEn: '176 indexed discrimination & staffing decisions',
    scopeFr: '176 décisions indexées',
    plainSummaryEn: 'Searchable legal index of published tribunal and court rulings on workplace discrimination, harassment, and staffing.',
    plainSummaryFr: 'Index consultable de décisions de tribunaux sur la discrimination, le harcèlement et la dotation.',
    targetView: 'datasets',
    targetEvidenceTab: 'justice',
  },
  {
    id: 'ds-44',
    domain: 'justice',
    titleEn: 'OAG, PSC & Parliamentary Equity Audit Findings (103 Excerpts)',
    titleFr: 'Constatations d’audits du BVG et de la CFP (103 extraits)',
    publisherEn: 'Office of the Auditor General & Public Service Commission',
    publisherFr: 'Bureau du vérificateur général et CFP',
    years: '2021–2025',
    scopeEn: '103 indexed official audit findings',
    scopeFr: '103 constatations officielles indexées',
    plainSummaryEn: 'Summarizes documented oversight findings from independent federal auditors without inventing numeric scores.',
    plainSummaryFr: 'Résume les constatations documentées des vérificateurs fédéraux sans inventer de notes.',
    targetView: 'datasets',
    targetEvidenceTab: 'justice',
  },

  // Domain 8: Branches & Accountability (4)
  {
    id: 'ds-45',
    domain: 'branches',
    titleEn: 'PSES 2024 Internal Branch Discrimination Comparisons (1,297 Hotspots)',
    titleFr: 'SAFF 2024 — Comparaisons de discrimination par direction interne (1 297)',
    publisherEn: 'Treasury Board of Canada Secretariat (TBS)',
    publisherFr: 'Secrétariat du Conseil du Trésor (SCT)',
    years: '2024',
    scopeEn: '66 orgs · 1,297 published branch comparisons',
    scopeFr: '66 org. · 1 297 comparaisons publiées',
    plainSummaryEn: 'Uncovers localized branch spikes hidden inside large departments, showing exact group vs. coworker gaps and respondent counts.',
    plainSummaryFr: 'Révèle les foyers locaux de discrimination cachés dans les directions de grands ministères.',
    targetView: 'branches',
  },
  {
    id: 'ds-46',
    domain: 'branches',
    titleEn: 'Branch-Level Privacy Suppression & Publishability Audit (66 Orgs)',
    titleFr: 'Audit de confidentialité et publiabilité par direction (66 organismes)',
    publisherEn: 'GC Equity / TBS PSES 2024',
    publisherFr: 'Équité-GC / SCT SAFF 2024',
    years: '2024',
    scopeEn: '66 orgs · published vs. suppressed counts',
    scopeFr: '66 org. · cellules publiées c. supprimées',
    plainSummaryEn: 'Shows what share of internal branch comparisons can be published without breaching federal confidentiality rules.',
    plainSummaryFr: 'Indique quelle part des comparaisons par direction est publiable sans enfreindre la confidentialité.',
    targetView: 'datasets',
    targetEvidenceTab: 'surveys',
  },
  {
    id: 'ds-47',
    domain: 'branches',
    titleEn: 'Clerk’s Call to Action Departmental Action Reports (2021–2025)',
    titleFr: 'Rapports ministériels sur l’Appel à l’action du greffier (2021–2025)',
    publisherEn: 'Privy Council Office / Departmental Reports',
    publisherFr: 'Bureau du Conseil privé / Rapports ministériels',
    years: '2021–2025',
    scopeEn: '75 orgs · 19 action areas tracked',
    scopeFr: '75 org. · 19 domaines d’action suivis',
    plainSummaryEn: 'Compares how many anti-racism and equity pledges departments reported versus actual 2021–2025 representation shifts.',
    plainSummaryFr: 'Compare les engagements déclarés par les ministères à l’évolution réelle de la représentation (2021–2025).',
    targetView: 'bias',
  },
  {
    id: 'ds-48',
    domain: 'branches',
    titleEn: '2026–27 Departmental Plans Measurable Equity Targets & Mentions',
    titleFr: 'Plans ministériels 2026–2027 — Cibles d’équité mesurables et mentions',
    publisherEn: 'Departmental Plans (Parliamentary Tabling)',
    publisherFr: 'Plans ministériels déposés au Parlement',
    years: '2026–2027',
    scopeEn: 'Measurable equity indicators vs. text mentions',
    scopeFr: 'Indicateurs mesurables c. mentions dans le texte',
    plainSummaryEn: 'Distinguishes departments that commit to concrete, measurable equity targets from those using only general narrative mentions.',
    plainSummaryFr: 'Distingue les ministères qui fixent des cibles mesurables de ceux qui s’en tiennent aux mentions générales.',
    targetView: 'conclusions',
  },

  // Domain 9: Converging Cross-Dataset Links & Source Coverage (2)
  {
    id: 'ds-49',
    domain: 'cross',
    titleEn: 'GC Equity Converging Evidence ("Where Separate Federal Datasets Agree")',
    titleFr: 'Preuves convergentes Équité-GC (« Où les jeux fédéraux concordent »)',
    publisherEn: 'GC Equity Cross-Dataset Statistical Audit',
    publisherFr: 'Audit statistique inter-jeux Équité-GC',
    years: '2021–2025',
    scopeEn: '1,187 statistical tests · 33 clear cross-source links (q ≤ 0.10)',
    scopeFr: '1 187 tests statistiques · 33 liens nets inter-sources (q ≤ 0,10)',
    plainSummaryEn: 'Identifies where completely independent federal surveys and HR databases (TBS, PSES, SNPS, PSC) confirm the exact same organizational barrier.',
    plainSummaryFr: 'Montre où des sondages et bases RH indépendants (SCT, SAFF, SDIP, CFP) confirment exactement le même obstacle.',
    targetView: 'datasets',
    targetEvidenceTab: 'additional',
    isNew: true,
  },
  {
    id: 'ds-50',
    domain: 'cross',
    titleEn: 'Federal Workforce Regions, Bilingual Jobs, Org Size, Ages & Communities',
    titleFr: 'Régions, postes bilingues, taille des organismes, âges et communautés',
    publisherEn: 'Treasury Board & Public Service Commission (GC Equity)',
    publisherFr: 'Secrétariat du Conseil du Trésor et CFP (Équité-GC)',
    years: '2010–2026',
    scopeEn: '15 regions · 93 dept average ages · 6 org sizes · 5 community dimensions',
    scopeFr: '15 régions · 93 âges moyens · 6 tailles d’organisme · 5 dimensions communautaires',
    plainSummaryEn: 'Shows where federal jobs and bilingual roles are located across Canada, whether small departments feel safer than huge ones, age and temporary job trends, and hiring barriers across communities.',
    plainSummaryFr: 'Montre la répartition régionale et bilingue des emplois, le climat selon la taille du ministère, l’âge et les postes temporaires, ainsi que les obstacles à l’embauche selon la communauté.',
    targetView: 'datasets',
    targetEvidenceTab: 'canada',
  },
];

export function filterDatasetAtlas(
  entries: DatasetAtlasEntry[],
  opts: { domain?: DatasetDomainId | 'all' | 'new'; search?: string }
): DatasetAtlasEntry[] {
  const q = (opts.search || '').trim().toLowerCase();
  return entries.filter((e) => {
    if (opts.domain === 'new' && !e.isNew) return false;
    if (opts.domain && opts.domain !== 'all' && opts.domain !== 'new' && e.domain !== opts.domain) {
      return false;
    }
    if (q) {
      const hay = `${e.titleEn} ${e.titleFr} ${e.publisherEn} ${e.publisherFr} ${e.plainSummaryEn} ${e.plainSummaryFr} ${e.years} ${e.scopeEn}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export interface HeadToHeadMetricRow {
  id: string;
  labelEn: string;
  labelFr: string;
  unit: '%' | 'pp' | 'count';
  higherIsBetter: boolean;
  valA: number | null;
  valB: number | null;
  diff: number | null; // valA - valB
  betterSide: 'A' | 'B' | 'tie' | 'na';
  maxScale: number;
}

export interface HeadToHeadComparison {
  deptA: DepartmentRecord;
  deptB: DepartmentRecord;
  rows: HeadToHeadMetricRow[];
  takeawaysEn: string[];
  takeawaysFr: string[];
}

function getSnpsVal(dept: DepartmentRecord, key: 'STA_14A' | 'STA_13' | 'STA_01E'): number | null {
  if (!dept.snps2025?.all || typeof dept.snps2025.all === 'string') return null;
  const v = dept.snps2025.all[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/**
 * Pure deterministic Head-to-Head comparison between any two federal departments.
 * Strictly preserves null/suppressed values and never substitutes zero.
 */
export function buildHeadToHeadComparison(
  deptA: DepartmentRecord,
  deptB: DepartmentRecord
): HeadToHeadComparison {
  const specs: Array<{
    id: string;
    labelEn: string;
    labelFr: string;
    unit: '%' | 'pp' | 'count';
    higherIsBetter: boolean;
    maxScale: number;
    read: (d: DepartmentRecord) => number | null;
  }> = [
    {
      id: 'employees',
      labelEn: '2025 Federal Staff Count',
      labelFr: 'Effectif fédéral (2025)',
      unit: 'count',
      higherIsBetter: true,
      maxScale: Math.max(deptA.employees ?? 0, deptB.employees ?? 0, 1000),
      read: (d) => d.employees ?? null,
    },
    {
      id: 'pses_q65',
      labelEn: 'Workplace Discrimination (PSES 2024)',
      labelFr: 'Discrimination au travail (SAFF 2024)',
      unit: '%',
      higherIsBetter: false,
      maxScale: 30,
      read: (d) => d.psesAll?.Q65 ?? null,
    },
    {
      id: 'pses_q58',
      labelEn: 'Workplace Harassment (PSES 2024)',
      labelFr: 'Harcèlement au travail (SAFF 2024)',
      unit: '%',
      higherIsBetter: false,
      maxScale: 30,
      read: (d) => d.psesAll?.Q58 ?? null,
    },
    {
      id: 'pses_q81',
      labelEn: 'Psychologically Healthy Workplace (Q81)',
      labelFr: 'Milieu psychologiquement sain (Q81)',
      unit: '%',
      higherIsBetter: true,
      maxScale: 100,
      read: (d) => extractDepartmentMetric(d, 'pses_q81', 'all', 2025),
    },
    {
      id: 'pses_q77',
      labelEn: 'Mental Health Well Supported (Q77)',
      labelFr: 'Soutien à la santé mentale (Q77)',
      unit: '%',
      higherIsBetter: true,
      maxScale: 100,
      read: (d) => extractDepartmentMetric(d, 'pses_q77', 'all', 2025),
    },
    {
      id: 'pses_q42',
      labelEn: 'Feel Safe Filing a Complaint (Q42)',
      labelFr: 'Sécurité pour déposer un recours (Q42)',
      unit: '%',
      higherIsBetter: true,
      maxScale: 100,
      read: (d) => d.psesAll?.Q42 ?? null,
    },
    {
      id: 'pses_q53',
      labelEn: 'Treated with Respect at Work (Q53)',
      labelFr: 'Traitement respectueux au travail (Q53)',
      unit: '%',
      higherIsBetter: true,
      maxScale: 100,
      read: (d) => extractDepartmentMetric(d, 'pses_q53', 'all', 2025),
    },
    {
      id: 'snps_bias',
      labelEn: 'Experienced Hiring Bias (SNPS 2025)',
      labelFr: 'Préjugés vécus en dotation (SDIP 2025)',
      unit: '%',
      higherIsBetter: false,
      maxScale: 40,
      read: (d) => getSnpsVal(d, 'STA_14A'),
    },
    {
      id: 'rep_rac',
      labelEn: 'Racialized Workforce Share (2025)',
      labelFr: 'Part des employés racisés (2025)',
      unit: '%',
      higherIsBetter: true,
      maxScale: 50,
      read: (d) => d.rep2025?.v ?? null,
    },
    {
      id: 'branch_max_gap',
      labelEn: 'Worst Internal Branch Gap (pts)',
      labelFr: 'Pire écart interne par direction (pts)',
      unit: 'pp',
      higherIsBetter: false,
      maxScale: 40,
      read: (d) => d.branchSummary?.maxGapPP ?? null,
    },
  ];

  const rows: HeadToHeadMetricRow[] = specs.map((sp) => {
    const valA = sp.read(deptA);
    const valB = sp.read(deptB);
    const diff = valA !== null && valB !== null ? Number((valA - valB).toFixed(1)) : null;
    let betterSide: 'A' | 'B' | 'tie' | 'na' = 'na';
    if (diff !== null) {
      if (sp.id === 'employees' || Math.abs(diff) < 1) {
        betterSide = 'tie';
      } else if (sp.higherIsBetter) {
        betterSide = diff > 0 ? 'A' : 'B';
      } else {
        betterSide = diff < 0 ? 'A' : 'B';
      }
    }
    return {
      id: sp.id,
      labelEn: sp.labelEn,
      labelFr: sp.labelFr,
      unit: sp.unit,
      higherIsBetter: sp.higherIsBetter,
      valA,
      valB,
      diff,
      betterSide,
      maxScale: sp.maxScale,
    };
  });

  const takeawaysEn: string[] = [];
  const takeawaysFr: string[] = [];

  const scoredRows = rows.filter((r) => r.id !== 'employees' && r.valA !== null && r.valB !== null);
  const aWins = scoredRows.filter((r) => r.betterSide === 'A').length;
  const bWins = scoredRows.filter((r) => r.betterSide === 'B').length;

  if (scoredRows.length > 0) {
    if (aWins > bWins) {
      takeawaysEn.push(
        `${deptA.name} scores stronger on ${aWins} of ${scoredRows.length} shared workplace & equity indicators, compared with ${bWins} for ${deptB.name}.`
      );
      takeawaysFr.push(
        `${deptA.nameFr} obtient de meilleurs résultats sur ${aWins} des ${scoredRows.length} indicateurs communs, contre ${bWins} pour ${deptB.nameFr}.`
      );
    } else if (bWins > aWins) {
      takeawaysEn.push(
        `${deptB.name} scores stronger on ${bWins} of ${scoredRows.length} shared workplace & equity indicators, compared with ${aWins} for ${deptA.name}.`
      );
      takeawaysFr.push(
        `${deptB.nameFr} obtient de meilleurs résultats sur ${bWins} des ${scoredRows.length} indicateurs communs, contre ${aWins} pour ${deptA.nameFr}.`
      );
    } else {
      takeawaysEn.push(
        `${deptA.name} and ${deptB.name} are closely matched, splitting ${aWins}–${bWins} across ${scoredRows.length} shared indicators.`
      );
      takeawaysFr.push(
        `${deptA.nameFr} et ${deptB.nameFr} sont très proches (${aWins}–${bWins} sur ${scoredRows.length} indicateurs communs).`
      );
    }
  }

  // Highlight biggest percentage-point difference across workplace safety/climate metrics
  const climateRows = scoredRows.filter((r) => r.unit === '%' || r.unit === 'pp');
  if (climateRows.length > 0) {
    const widest = [...climateRows].sort((a, b) => Math.abs(b.diff ?? 0) - Math.abs(a.diff ?? 0))[0];
    if (widest && Math.abs(widest.diff ?? 0) >= 3) {
      const unitTxt = widest.unit === '%' ? '%' : ' pts';
      takeawaysEn.push(
        `Widest gap: ${widest.labelEn} — ${deptA.name} is at ${widest.valA}${unitTxt} vs. ${widest.valB}${unitTxt} at ${deptB.name} (${Math.abs(widest.diff!)} point difference).`
      );
      takeawaysFr.push(
        `Plus grand écart : ${widest.labelFr} — ${deptA.nameFr} est à ${widest.valA}${unitTxt} c. ${widest.valB}${unitTxt} à ${deptB.nameFr} (écart de ${Math.abs(widest.diff!)} points).`
      );
    }
  }

  return { deptA, deptB, rows, takeawaysEn, takeawaysFr };
}

export function buildHeadToHeadCsv(comparison: HeadToHeadComparison, lang: Language): string {
  const headers = [
    lang === 'fr' ? 'Indicateur' : 'Indicator',
    lang === 'fr' ? comparison.deptA.nameFr : comparison.deptA.name,
    lang === 'fr' ? comparison.deptB.nameFr : comparison.deptB.name,
    lang === 'fr' ? 'Ecart_A_moins_B' : 'Difference_A_minus_B',
    lang === 'fr' ? 'Unite' : 'Unit',
  ];
  const rows = comparison.rows.map((r) => [
    lang === 'fr' ? r.labelFr : r.labelEn,
    r.valA ?? '',
    r.valB ?? '',
    r.diff ?? '',
    r.unit,
  ]);
  return buildCsvFromRows(headers, rows);
}
