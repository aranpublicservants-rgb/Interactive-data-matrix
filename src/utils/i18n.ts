import { IdentityGroupKey, Language } from '../types/equity';

export const IDENTITY_GROUPS: Array<{
  key: IdentityGroupKey;
  en: string;
  fr: string;
  shortEn: string;
  shortFr: string;
  tbsKey: 'w' | 'i' | 'd' | 'v' | 'b' | null;
  psesKey: string | null;
  psesPeerKey: string | null;
  snpsKey: string | null;
  snpsPeerKey: string | null;
  branchGroupNames: string[];
}> = [
  {
    key: 'all',
    en: 'All Employees (Cross-Group)',
    fr: 'Tous les employés (transversal)',
    shortEn: 'All Staff',
    shortFr: 'Tous',
    tbsKey: null,
    psesKey: null,
    psesPeerKey: null,
    snpsKey: 'all',
    snpsPeerKey: null,
    branchGroupNames: [],
  },
  {
    key: 'woman',
    en: 'Women',
    fr: 'Femmes',
    shortEn: 'Women',
    shortFr: 'Femmes',
    tbsKey: 'w',
    psesKey: 'woman',
    psesPeerKey: 'man',
    snpsKey: 'woman',
    snpsPeerKey: 'man',
    branchGroupNames: ['Woman', 'Women'],
  },
  {
    key: 'ind',
    en: 'Indigenous Peoples',
    fr: 'Autochtones',
    shortEn: 'Indigenous',
    shortFr: 'Autochtones',
    tbsKey: 'i',
    psesKey: 'ind',
    psesPeerKey: 'nonind',
    snpsKey: 'ind',
    snpsPeerKey: 'nonind',
    branchGroupNames: ['Indigenous'],
  },
  {
    key: 'pwd',
    en: 'Persons with Disabilities',
    fr: 'Personnes en situation de handicap',
    shortEn: 'Disabilities',
    shortFr: 'Handicap',
    tbsKey: 'd',
    psesKey: 'pwd',
    psesPeerKey: 'nopwd',
    snpsKey: 'pwd',
    snpsPeerKey: 'nopwd',
    branchGroupNames: ['Persons with disability', 'Persons with disabilities'],
  },
  {
    key: 'rac',
    en: 'Racialized / Visible Minorities',
    fr: 'Employés racisés / minorités visibles',
    shortEn: 'Racialized',
    shortFr: 'Racisés',
    tbsKey: 'v',
    psesKey: 'rac',
    psesPeerKey: 'nonrac',
    snpsKey: 'rac',
    snpsPeerKey: 'nonrac',
    branchGroupNames: ['Racialized', 'Visible minority'],
  },
  {
    key: 'black',
    en: 'Black Employees',
    fr: 'Employés noirs',
    shortEn: 'Black',
    shortFr: 'Noirs',
    tbsKey: 'b',
    psesKey: 'black',
    psesPeerKey: 'nonrac',
    snpsKey: 'black',
    snpsPeerKey: 'nonrac',
    branchGroupNames: ['Black'],
  },
  {
    key: 'lgbt',
    en: '2SLGBTQIA+ Employees',
    fr: 'Employés 2ELGBTQIA+',
    shortEn: '2SLGBTQIA+',
    shortFr: '2ELGBTQIA+',
    tbsKey: null,
    psesKey: 'lgbt',
    psesPeerKey: null,
    snpsKey: null,
    snpsPeerKey: null,
    branchGroupNames: ['2SLGBTQIA+', '2SLBGTQIA+'],
  },
];

export const SECTOR_LABELS_FR: Record<string, string> = {
  All: 'Tous les secteurs',
  'Economic, Social & Infrastructure': 'Économie, social et infrastructure',
  'Central Agencies & Operations': 'Organismes centraux et opérations',
  'Justice, Security & Border': 'Justice, sécurité et frontières',
  'Regulators & Specialized Agencies': 'Organismes de réglementation',
  'Indigenous, Culture & Heritage': 'Autochtones, culture et patrimoine',
  'Environment & Natural Resources': 'Environnement et ressources naturelles',
  'Health & Public Safety': 'Santé et sécurité publique',
  'Defence & Foreign Affairs': 'Défense et affaires étrangères',
};

export function t(lang: Language, en: string, fr: string): string {
  return lang === 'fr' ? fr : en;
}

export function getGroupLabel(key: IdentityGroupKey, lang: Language, short = false): string {
  const found = IDENTITY_GROUPS.find((g) => g.key === key);
  if (!found) return key;
  if (short) return lang === 'fr' ? found.shortFr : found.shortEn;
  return lang === 'fr' ? found.fr : found.en;
}

export function getSectorLabel(sector: string, lang: Language): string {
  if (lang === 'en') return sector === 'All' ? 'All Sectors' : sector;
  return SECTOR_LABELS_FR[sector] || sector;
}

/** Complete English-to-Canadian-French federal department, survey & regime acronym map */
export const FEDERAL_ACRONYM_FR: Record<string, string> = {
  ESDC: 'EDSC',
  PSPC: 'SPAC',
  CBSA: 'ASFC',
  CSC: 'SCC',
  DND: 'MDN',
  RCMP: 'GRC',
  PSC: 'CFP',
  TBS: 'SCT',
  CRA: 'ARC',
  GAC: 'AMC',
  DFO: 'MPO',
  ISED: 'ISDE',
  CIRNAC: 'RCAANC',
  ISC: 'SAC',
  NRCan: 'RNCan',
  CFIA: 'ACIA',
  PHAC: 'ASPC',
  HC: 'SC',
  AAFC: 'AAC',
  PS: 'SP',
  VAC: 'ACC',
  WAGE: 'FEGC',
  PCO: 'BCP',
  CSPS: 'EFPC',
  SSC: 'SPC',
  CSA: 'ASC',
  LAC: 'BAC',
  NRC: 'CNRC',
  INFC: 'INFC',
  HICC: 'LICC',
  PSES: 'SAFF',
  SNPS: 'SDNP',
  ARAN: 'RAAR',
  CPA: 'APC',
  PSEA: 'LEFP',
  CAF: 'FAC',
  PBO: 'DPB',
};

export function getDeptAcronym(acronym: string | null | undefined, lang: Language): string {
  if (!acronym) return '';
  if (lang === 'fr') return FEDERAL_ACRONYM_FR[acronym] || acronym;
  return acronym;
}

export const VIEW_PAGE_TITLES: Record<string, { en: string; fr: string }> = {
  home: {
    en: 'Interactive Data Matrix — GC Equity',
    fr: 'Matrice interactive de données — Équité-GC',
  },
  overview: {
    en: 'Compare Organizations — Interactive Data Matrix',
    fr: 'Comparer les organisations — Matrice Équité-GC',
  },
  stories: {
    en: 'Guided Stories — Interactive Data Matrix',
    fr: 'Parcours narratifs — Matrice Équité-GC',
  },
  datasets: {
    en: 'Dataset Directory & Coverage — Interactive Data Matrix',
    fr: 'Répertoire des jeux de données — Matrice Équité-GC',
  },
  builder: {
    en: 'Build Your Own Chart — Interactive Data Matrix',
    fr: 'Créer votre graphique — Matrice Équité-GC',
  },
  investigate: {
    en: 'Investigate Systemic Barriers — Interactive Data Matrix',
    fr: 'Enquêter sur les obstacles systémiques — Matrice Équité-GC',
  },
  matrix: {
    en: 'Explore the Full Matrix — Interactive Data Matrix',
    fr: 'Explorer la matrice complète — Matrice Équité-GC',
  },
  'salary-di': {
    en: 'Salary Disproportionality Index (DI) & Career Equity — Interactive Data Matrix',
    fr: 'Indice de disproportionnalité salariale (ID) et équité de carrière — Matrice Équité-GC',
  },
  bias: {
    en: 'Complaint Safety & Executive Perception — Interactive Data Matrix',
    fr: 'Sécurité des plaintes et perception des cadres — Matrice Équité-GC',
  },
  conclusions: {
    en: 'Plain-Language Findings — Interactive Data Matrix',
    fr: 'Constats en langage clair — Matrice Équité-GC',
  },
  spatial: {
    en: '4D Spatial Observatory (Advanced Analysis) — Interactive Data Matrix',
    fr: 'Observatoire spatial 4D (Analyse avancée) — Matrice Équité-GC',
  },
  predictive: {
    en: 'Policy Sensitivity Simulator (Advanced Analysis) — Interactive Data Matrix',
    fr: 'Simulateur de sensibilité (Analyse avancée) — Matrice Équité-GC',
  },
  timelines: {
    en: 'Historical Trends (2011–2025) — Interactive Data Matrix',
    fr: 'Tendances historiques (2011–2025) — Matrice Équité-GC',
  },
  branches: {
    en: 'Branch-Level Disparities & Sectors — Interactive Data Matrix',
    fr: 'Écarts par direction et secteurs — Matrice Équité-GC',
  },
  barriers: {
    en: 'Compare Equity Groups — Interactive Data Matrix',
    fr: 'Comparer les groupes d’équité — Matrice Équité-GC',
  },
};

/** Canadian English / Canadian French integer formatting (266,935 vs 266 935) */
export function formatInt(value: number | null | undefined, lang: Language): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return Math.round(value).toLocaleString(lang === 'fr' ? 'fr-CA' : 'en-CA');
}

/** Canadian English / Canadian French decimal formatting (52.1 vs 52,1) */
export function formatDec(value: number | null | undefined, lang: Language, decimals = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return value.toLocaleString(lang === 'fr' ? 'fr-CA' : 'en-CA', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/** Canadian English / Canadian French percentage formatting (52.1% vs 52,1 %) */
export function formatPct(value: number | null | undefined, lang: Language, decimals = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const num = formatDec(value, lang, decimals);
  return lang === 'fr' ? `${num}\u00A0%` : `${num}%`;
}

/** Percentage-point signed delta (+4.2 pts vs +4,2 pts) */
export function formatPP(value: number | null | undefined, lang: Language, decimals = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${formatDec(value, lang, decimals)} pts`;
}

/** Correlation coefficient formatted in locale (+0.59 vs +0,59) */
export function formatCorr(value: number | null | undefined, lang: Language): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${formatDec(value, lang, 2)}`;
}

