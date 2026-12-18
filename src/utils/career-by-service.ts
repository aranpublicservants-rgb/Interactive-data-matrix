export type LocaleText = readonly [string, string];
export type CareerRow = readonly [LocaleText, LocaleText, LocaleText, number | null, number | null];
export type CareerData = {
  titleEn: string; titleFr: string; noteEn: string; noteFr: string;
  sourceIds: string[]; sourceUrl: string;
  cols: readonly { en: string; fr: string }[];
  rows: readonly CareerRow[];
};
export const gcEquityBase = 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
export const careerJsonUrl = gcEquityBase + 'data/pses-2024-gc-0067-career-by-service.json';
export const careerSourceUrl = 'https://www.canada.ca/content/dam/tbs-sct/documents/datasets/ses-2025/subset-2-sous-ensemble-2.csv';
export const careerGcAnchor = 'pses-2024-career-support-by-service';
export const defaultCareerQuestion = 'Support for career development';
export const federalCareerScope = 'Public Service';

export function readCareerView(raw: unknown): CareerData {
  const doc = raw as { views?: Record<string, CareerData> } | null;
  const view = doc?.views?.pses2024_career_by_service;
  const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
  const pair = (value: unknown) => Array.isArray(value) && value.length === 2 && value.every(text);
  if (!view || !Array.isArray(view.sourceIds) || view.sourceIds.join() !== 'GC-0067' ||
      view.sourceUrl !== careerSourceUrl ||
      ![view.titleEn, view.titleFr, view.noteEn, view.noteFr].every(text) ||
      !Array.isArray(view.cols) || view.cols.length !== 5 ||
      !view.cols.every(c => c && text(c.en) && text(c.fr)) ||
      !Array.isArray(view.rows) || view.rows.length === 0 || view.rows.length > 5000 ||
      !view.rows.every(r => Array.isArray(r) && r.length === 5 && r.slice(0,3).every(pair) &&
        ((r[3] === null && r[4] === null) ||
          (typeof r[3] === 'number' && Number.isFinite(r[3]) && r[3] >= 0 && r[3] <= 100 &&
           typeof r[4] === 'number' && Number.isSafeInteger(r[4]) && r[4] >= 0)))) {
    throw new Error('Unexpected GC-0067 data');
  }
  const rows = view.rows;
  const key = (r: CareerRow) => JSON.stringify([r[0][0], r[1][0], r[2][0]]);
  if (new Set(rows.map(key)).size !== rows.length ||
      filterCareer(rows, defaultCareerQuestion, federalCareerScope).length === 0) {
    throw new Error('Unexpected GC-0067 scopes');
  }
  return view;
}

export function filterCareer(rows: readonly CareerRow[], question: string, organization: string): CareerRow[] {
  return rows.filter(r => r[0][0] === question && r[1][0] === organization);
}

export const careerLabel = (pair: LocaleText, lang: 'en' | 'fr') => pair[lang === 'fr' ? 1 : 0];
export function careerOptions(rows: readonly CareerRow[], column: 0 | 1): LocaleText[] {
  return Array.from(new Map(rows.map(r => [r[column][0], r[column]])).values());
}
