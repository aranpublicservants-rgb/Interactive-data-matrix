import type { Language } from '../types/equity';

export const ageDataBase = 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
export const ageDataUrl = ageDataBase + 'data/tbs-march-average-age/ages.json';
export const nativeAgeAnchor = 'march-average-age-by-organization';
export const ageDirectoryHref = (lang: Language) =>
  ageDataBase + 'organizations.html?lang=' + lang + '#' + nativeAgeAnchor;
export const ageOriginalHref = (lang: Language) => ageDataBase +
  'data/open-canada-2026-11/tbs-fps-population-2010-2026/' +
  'population-of-the-federal-public-service-by-department-and-average-age-march-2026-' + lang + '.csv';

export const ageScopeCodes = { en: ['CPA','SA'], fr: ['APC','OD'] } as const;
export type AgeScope = 0 | 1;
export interface AverageAgeRow {
  name: string;
  scope: AgeScope;
  age: string;
}
export type AverageAgeYears = Readonly<Record<string, readonly AverageAgeRow[]>>;
export type AverageAgeData = Readonly<Record<Language, AverageAgeYears>>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function readLocale(raw: unknown, lang: Language): AverageAgeYears {
  if (!isRecord(raw) || !Array.isArray(raw.names) || !raw.names.length || raw.names.length > 1000 ||
      !raw.names.every(n => typeof n === 'string' && n.trim() && n.length <= 250) ||
      !Array.isArray(raw.population) || raw.population.join(',') !== ageScopeCodes[lang].join(',') ||
      !isRecord(raw.snapshots)) throw new Error('Unexpected average-age locale');
  const names = raw.names as string[];
  if (new Set(names).size !== names.length) throw new Error('Duplicate age organization name');
  const years = Object.entries(raw.snapshots);
  if (!years.length || years.length > 100) throw new Error('Unexpected average-age years');
  const out: Record<string, AverageAgeRow[]> = {};
  for (const [year, snapshot] of years) {
    if (!/^20[0-9]{2}$/.test(year) || !isRecord(snapshot)) throw new Error('Unexpected March snapshot');
    const rows: AverageAgeRow[] = [];
    for (const [i, values] of Object.entries(snapshot)) {
      if (!/^(0|[1-9][0-9]*)$/.test(i) || +i >= names.length || !Array.isArray(values) ||
          !values.length || values.length > 2) throw new Error('Unexpected age organization');
      const seen = new Set<AgeScope>();
      for (const pair of values) {
        if (!Array.isArray(pair) || pair.length !== 2 || (pair[0] !== 0 && pair[0] !== 1) ||
            typeof pair[1] !== 'string' || !/^[0-9]{1,3}(?:\.[0-9]{1,4})?$/.test(pair[1]) ||
            Number(pair[1]) <= 0 || Number(pair[1]) >= 100 || seen.has(pair[0])) {
          throw new Error('Unexpected published age or scope');
        }
        seen.add(pair[0]);
        rows.push({ name: names[+i], scope: pair[0], age: pair[1] });
      }
    }
    if (!rows.length) throw new Error('Empty March snapshot');
    out[year] = rows;
  }
  return out;
}

export function readAverageAge(raw: unknown): AverageAgeData {
  if (!isRecord(raw) || raw.schema !== 1 || !Array.isArray(raw.sourceIds) ||
      raw.sourceIds.join(',') !== 'GC-0277,GC-0278' || !isRecord(raw.data)) {
    throw new Error('Unexpected average-age source');
  }
  const en = readLocale(raw.data.en, 'en'), fr = readLocale(raw.data.fr, 'fr');
  const years = Object.keys(en).sort();
  if (years.join(',') !== Object.keys(fr).sort().join(',') ||
      years.some(year => en[year].length !== fr[year].length)) throw new Error('Average-age locale mismatch');
  return { en, fr };
}

export function filterAverageAge(rows: readonly AverageAgeRow[], scope: 'all' | AgeScope, name: string) {
  return rows.filter(r => (scope === 'all' || r.scope === scope) && (!name || r.name === name));
}

export function averageAgeCsvRows(year: string, rows: readonly AverageAgeRow[], lang: Language) {
  const source = lang === 'fr' ? 'GC-0278' : 'GC-0277';
  // Preserve every published age exactly. Treat formula-like labels as text in a spreadsheet.
  const safeText = (value: string) => /^[\s]*[=+@-]/.test(value) || /^[\t\r\n]/.test(value) ? "'" + value : value;
  return rows.map(row => [year, safeText(row.name), ageScopeCodes[lang][row.scope], row.age, source]);
}
