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
