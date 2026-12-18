import raw from '../data/q87-matrix-compact.json';

export type Language = 'en' | 'fr';
export type Pair = 'racialized' | 'black' | 'disability';
type Group = 'racialized' | 'nonRacialized' | 'black' | 'notBlack' | 'withDisability' | 'withoutDisability';
type Cell = readonly [number | null, number | null];
type SourceOrganization = {publisherOrganizationCode: string} & Record<Group, Cell>;
export type MatrixOrganization = {id: string; name: string; nameFr: string};
type ViewRow = MatrixOrganization & {
  publisherCode: string;
  first: Cell;
  second: Cell;
  gap: number | null;
};

const rows = raw.organizations as unknown as Readonly<Record<string, SourceOrganization>>;
const pairs: Readonly<Record<Pair, readonly [Group, Group]>> = {
  racialized: ['racialized', 'nonRacialized'],
  black: ['black', 'notBlack'],
  disability: ['withDisability', 'withoutDisability'],
};
export const data = raw;
export const federalDisability = () => {
  const first: Cell = raw.federalDisability.withDisability as unknown as Cell;
  const second: Cell = raw.federalDisability.withoutDisability as unknown as Cell;
  return {first, second, gap: first[0] === null || second[0] === null ? null : first[0] - second[0]};
};
export const pairLabels = (pair: Pair, lang: Language) =>
  pairs[pair].map(group => raw.groups[group][lang]) as [string, string];
export const presentInSource = (id: string): boolean => Object.hasOwn(rows, id);

const publisherFrenchNames: Readonly<Partial<Record<string, string>>> = {
  '01': 'Agence du revenu du Canada',
  '50': 'Conseil national de recherches Canada',
  '86': "Agence canadienne d'inspection des aliments",
  '88': 'Parcs Canada',
};

const normalize = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export function getRows(
  organizations: readonly MatrixOrganization[], pair: Pair, lang: Language, filter = '',
): ViewRow[] {
  const key = normalize(filter.trim());
  const [a, b] = pairs[pair];
  const seen = new Set<string>();
  return organizations.flatMap(org => {
    if (!presentInSource(org.id) || seen.has(org.id)) return [];
    seen.add(org.id);
    const row = rows[org.id];
    // Treasury Board EEINFODV.csv, 2024 organization name by exact publisher code (DEPT_F).
    const nameFr = publisherFrenchNames[row.publisherOrganizationCode] ?? org.nameFr;
    if (key && ![org.name, nameFr, org.id].some(v => normalize(v).includes(key))) return [];
    const first = row[a], second = row[b];
    const gap = first[0] === null || second[0] === null ? null : first[0] - second[0];
    return [{...org, nameFr, publisherCode: row.publisherOrganizationCode, first, second, gap}];
  }).sort((a,b) => new Intl.Collator(lang === 'fr' ? 'fr-CA' : 'en-CA').compare(
    lang === 'fr' ? a.nameFr : a.name, lang === 'fr' ? b.nameFr : b.name));
}

export function activeStatus(organizationId?: string): 'notSelected' | 'available' | 'unmatched' {
  if (!organizationId) return 'notSelected';
  return presentInSource(organizationId) ? 'available' : 'unmatched';
}

const quote = (value: string | number | null) => {
  const s = value === null ? '' : String(value);
  const safe = typeof value === 'string' && /^[\s\uFEFF]*[=+\-@\t\r\n]/u.test(s) ? "'" + s : s;
  return '"' + safe.replaceAll('"', '""') + '"';
};
export function getCsv(view: readonly ViewRow[], pair: Pair, lang: Language): string {
  const [a,b] = pairLabels(pair, lang);
  const header = lang === 'fr'
    ? ['Organisme','Code de l’organisme','Année','Question','Groupe 1','Pourcentage de réponses positives (groupe 1)','Nombre arrondi de réponses (groupe 1)','État (groupe 1)','Groupe 2','Pourcentage de réponses positives (groupe 2)','Nombre arrondi de réponses (groupe 2)','État (groupe 2)','Écart en points de pourcentage','Source']
    : ['Organization','Publisher organization code','Year','Question','Group 1','Positive response percent (group 1)','Rounded response count (group 1)','Status (group 1)','Group 2','Positive response percent (group 2)','Rounded response count (group 2)','Status (group 2)','Gap in percentage points','Source'];
  const st = (cell: Cell) => lang === 'fr'
    ? cell[0] === null ? 'Non publié' : 'Publié'
    : cell[0] === null ? 'Not published' : 'Published';
  const body = view.map(row => [
    lang === 'fr' ? row.nameFr : row.name, row.publisherCode, raw.surveyYear, raw.questionCode,
    a, ...row.first, st(row.first), b, ...row.second, st(row.second), row.gap, raw.source.url,
  ]);
  return '\ufeff' + [header, ...body].map(row => row.map(quote).join(',')).join('\r\n') + '\r\n';
}
