import { DashboardFilters, ViewTab } from '../types/equity';
import { EvidenceTabId } from './userFriendlyTools';

export type NavSectionId =
  | 'home'
  | 'connect'
  | 'pay-hiring'
  | 'organizations'
  | 'groups'
  | 'rights-data';

export interface SubTabDefinition {
  id: string;
  view: ViewTab;
  evidenceTab?: EvidenceTabId;
  en: string;
  fr: string;
  shortDescEn: string;
  shortDescFr: string;
}

export interface NavSectionDefinition {
  id: NavSectionId;
  defaultView: ViewTab;
  defaultEvidenceTab?: EvidenceTabId;
  en: string;
  fr: string;
  mobileEn: string;
  mobileFr: string;
  descEn: string;
  descFr: string;
  accent: 'blue' | 'crimson';
  views: ViewTab[];
  evidenceTabs?: EvidenceTabId[];
  subTabs: SubTabDefinition[];
}

/**
 * Single source of truth for the Theme-First Navigation Architecture.
 * Every ViewTab AND every EvidenceTabId belongs to exactly one thematic section
 * so the most compelling cross-dataset evidence sits first, sub-datasets live
 * directly under their natural theme, and Dataset directory remains strictly last.
 */
export const NAV_SECTIONS: NavSectionDefinition[] = [
  {
    id: 'home',
    defaultView: 'home',
    en: 'Overview',
    fr: 'Aperçu',
    mobileEn: 'Home',
    mobileFr: 'Aperçu',
    descEn: 'Live visual highlights and themed quick-entry to all federal equity datasets.',
    descFr: 'Faits saillants visuels en direct et accès thématique à toutes les données.',
    accent: 'blue',
    views: ['home'],
    subTabs: [],
  },
  {
    id: 'connect',
    defaultView: 'matrix',
    en: 'Barriers & Links',
    fr: 'Liens et obstacles',
    mobileEn: 'Links',
    mobileFr: 'Liens',
    descEn: 'Link hiring bias, discrimination, complaint safety, and staffing.',
    descFr: 'Reliez préjugés, discrimination, plaintes et dotation.',
    accent: 'crimson',
    views: ['matrix', 'investigate', 'stories', 'builder', 'bias', 'conclusions'],
    subTabs: [
      {
        id: 'matrix',
        view: 'matrix',
        en: 'Correlation Matrix',
        fr: 'Matrice de corrélation',
        shortDescEn: 'See which barriers move together across 75 orgs',
        shortDescFr: 'Voir quels obstacles évoluent ensemble (75 org.)',
      },
      {
        id: 'investigate',
        view: 'investigate',
        en: '12 Workplace Barriers',
        fr: '12 enjeux au travail',
        shortDescEn: 'Evidence, heatmaps & staffing funnels by topic',
        shortDescFr: 'Preuves, cartes thermiques et dotation par sujet',
      },
      {
        id: 'stories',
        view: 'stories',
        en: 'Guided Stories',
        fr: 'Récits guidés',
        shortDescEn: '5 plain-language walkthroughs of systemic gaps',
        shortDescFr: '5 parcours clairs sur les écarts systémiques',
      },
      {
        id: 'builder',
        view: 'builder',
        en: 'Build a Chart',
        fr: 'Créer un graphique',
        shortDescEn: 'Pick any two measures and export a custom visual',
        shortDescFr: 'Choisir deux mesures et exporter un graphique',
      },
    ],
  },
  {
    id: 'pay-hiring',
    defaultView: 'salary-di',
    en: 'Pay & Hiring (DI)',
    fr: 'Salaires et dotation',
    mobileEn: 'Pay & DI',
    mobileFr: 'Salaires',
    descEn: 'Pay Fairness (DI), promotions, hiring funnels, and job cuts.',
    descFr: 'Équité salariale (ID), promotions, embauche et coupures.',
    accent: 'crimson',
    views: ['salary-di'],
    evidenceTabs: ['staffing', 'austerity'],
    subTabs: [
      {
        id: 'salary-di',
        view: 'salary-di',
        en: 'Salary Fairness (DI)',
        fr: 'Équité salariale (ID)',
        shortDescEn: 'Who reaches $115K+ vs. who stays under $70K',
        shortDescFr: 'Qui atteint 115 k$+ c. qui reste sous 70 k$',
      },
      {
        id: 'staffing',
        view: 'datasets',
        evidenceTab: 'staffing',
        en: 'Hiring & Promotions',
        fr: 'Embauche et promotions',
        shortDescEn: 'Applicant-to-hire funnels, mobility & job ads',
        shortDescFr: 'Entonnoirs de recrutement, mobilité et affichages',
      },
      {
        id: 'austerity',
        view: 'datasets',
        evidenceTab: 'austerity',
        en: 'Workforce Cuts',
        fr: 'Coupures d’effectifs',
        shortDescEn: 'Quarterly headcount drops & 3-year FTE plans',
        shortDescFr: 'Baisses trimestrielles et plans ETP sur 3 ans',
      },
    ],
  },
  {
    id: 'organizations',
    defaultView: 'overview',
    en: 'Departments',
    fr: 'Ministères',
    mobileEn: 'Depts',
    mobileFr: 'Minist.',
    descEn: 'Compare 75 federal orgs, 1,297 branches, and separate agencies.',
    descFr: 'Comparez 75 org., 1 297 directions et agences distinctes.',
    accent: 'blue',
    views: ['overview', 'branches'],
    evidenceTabs: ['employers'],
    subTabs: [
      {
        id: 'overview',
        view: 'overview',
        en: 'Department Maps',
        fr: 'Cartes des ministères',
        shortDescEn: '4-quadrant federal map & org rankings',
        shortDescFr: 'Carte à 4 quadrants et classements',
      },
      {
        id: 'branches',
        view: 'branches',
        en: 'Internal Branches',
        fr: 'Directions internes',
        shortDescEn: '1,297 branch hotspots hidden inside averages',
        shortDescFr: '1 297 directions cachées dans les moyennes',
      },
      {
        id: 'employers',
        view: 'datasets',
        evidenceTab: 'employers',
        en: 'Military & Agencies',
        fr: 'Militaires et agences',
        shortDescEn: 'CAF, civilian DND, CSE, CSIS & NRC separately',
        shortDescFr: 'FAC, MDN civil, CST, SCRS et CNRC séparément',
      },
    ],
  },
  {
    id: 'groups',
    defaultView: 'barriers',
    en: 'Equity Groups',
    fr: 'Groupes d’équité',
    mobileEn: 'Groups',
    mobileFr: 'Groupes',
    descEn: '7 equity groups, 68+ profiles, 2011–2025 trends, and regions.',
    descFr: '7 groupes, 68+ profils, tendances 2011–2025 et régions.',
    accent: 'blue',
    views: ['barriers', 'timelines'],
    evidenceTabs: ['canada'],
    subTabs: [
      {
        id: 'barriers',
        view: 'barriers',
        en: 'Equity Groups (68+)',
        fr: 'Groupes (68+ profils)',
        shortDescEn: '7 equity groups & 68+ overlapping identities',
        shortDescFr: '7 groupes et 68+ identités croisées',
      },
      {
        id: 'timelines',
        view: 'timelines',
        en: 'History (2011–2025)',
        fr: 'Historique (2011–2025)',
        shortDescEn: 'How representation & survey gaps shifted over time',
        shortDescFr: 'Évolution de la représentation et des sondages',
      },
      {
        id: 'canada',
        view: 'datasets',
        evidenceTab: 'canada',
        en: 'Regions & Languages',
        fr: 'Régions et langues',
        shortDescEn: 'Provinces, bilingual roles, age & org size',
        shortDescFr: 'Provinces, postes bilingues, âge et taille',
      },
    ],
  },
  {
    id: 'rights-data',
    defaultView: 'datasets',
    defaultEvidenceTab: 'justice',
    en: 'Rights & Data',
    fr: 'Droits et données',
    mobileEn: 'Rights',
    mobileFr: 'Droits',
    descEn: 'Accommodations, tribunals, survey archives, and all 50 datasets.',
    descFr: 'Adaptation, tribunaux, archives et les 50 jeux de données.',
    accent: 'blue',
    views: ['spatial', 'predictive', 'datasets'],
    evidenceTabs: ['justice', 'surveys', 'additional'],
    subTabs: [
      {
        id: 'justice',
        view: 'datasets',
        evidenceTab: 'justice',
        en: 'Accommodations',
        fr: 'Mesures d’adaptation',
        shortDescEn: 'DTA gaps, network funding & 176 tribunal cases',
        shortDescFr: 'Écarts d’adaptation, réseaux et 176 décisions',
      },
      {
        id: 'surveys',
        view: 'datasets',
        evidenceTab: 'surveys',
        en: 'Survey & EX Archives',
        fr: 'Archives sondages et EX',
        shortDescEn: 'EX levels, branch coverage & legacy surveys',
        shortDescFr: 'Niveaux EX, directions et sondages antérieurs',
      },
      {
        id: 'spatial',
        view: 'spatial',
        en: '4D Observatory',
        fr: 'Observatoire 4D',
        shortDescEn: 'Interactive 3D org map over time (2017–2025)',
        shortDescFr: 'Carte 3D interactive dans le temps (2017–2025)',
      },
      {
        id: 'predictive',
        view: 'predictive',
        en: 'Policy Scenarios',
        fr: 'Scénarios politiques',
        shortDescEn: 'Illustrative what-if policy modeling',
        shortDescFr: 'Modélisation exploratoire de scénarios',
      },
      {
        id: 'additional',
        view: 'datasets',
        evidenceTab: 'additional',
        en: 'Dataset directory',
        fr: 'Répertoire des jeux de données',
        shortDescEn: 'Full directory of every published source & dataset',
        shortDescFr: 'Répertoire complet de toutes les sources publiées',
      },
    ],
  },
];

const VIEWS_WITHOUT_GLOBAL_FILTER = new Set<ViewTab>([
  'home',
  'overview',
  'datasets',
  'stories',
  'salary-di',
  'timelines',
]);

export function getThemeSections(): NavSectionDefinition[] {
  return NAV_SECTIONS.filter((s) => s.id !== 'home');
}

export function getSectionForView(
  view: ViewTab,
  evidenceTab?: EvidenceTabId
): NavSectionDefinition {
  if (view === 'datasets' && evidenceTab) {
    const evOwner = NAV_SECTIONS.find((section) =>
      section.evidenceTabs?.includes(evidenceTab)
    );
    if (evOwner) return evOwner;
  }
  const match = NAV_SECTIONS.find((section) => section.views.includes(view));
  return match || NAV_SECTIONS[0];
}

export function isSubTabActive(
  sub: SubTabDefinition,
  activeView: ViewTab,
  activeEvidenceTab?: EvidenceTabId
): boolean {
  if (sub.view !== activeView) return false;
  if (sub.view === 'datasets') {
    return sub.evidenceTab === activeEvidenceTab;
  }
  return true;
}

export function shouldShowGlobalFilterBar(view: ViewTab): boolean {
  return !VIEWS_WITHOUT_GLOBAL_FILTER.has(view);
}

export function shouldShowMatrixKpiSummary(view: ViewTab): boolean {
  return view === 'matrix';
}

export function countActiveSecondaryFilters(filters: DashboardFilters): number {
  let count = 0;
  if (filters.sector !== 'All') count += 1;
  if (filters.sizeBand !== 'All') count += 1;
  if (filters.search.trim().length > 0) count += 1;
  return count;
}

export function hasAnyActiveFilter(filters: DashboardFilters): boolean {
  return (
    filters.identityGroup !== 'all' ||
    filters.year !== 2025 ||
    countActiveSecondaryFilters(filters) > 0
  );
}
