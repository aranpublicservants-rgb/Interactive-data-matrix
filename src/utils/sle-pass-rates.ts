import { csvParseRows } from 'd3';

export const sleCsv = 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/data/psc-derived/sle-pass-rates-2022-2025.csv';
export const sleAnchor = 'psc-second-language-tests';
export const sleSkills = ['Oral', 'Reading', 'Writing'] as const;
export type SleSkill = typeof sleSkills[number];
export const sleReports = {
  en: 'https://www.canada.ca/en/public-service-commission/services/publications/annual-reports/annual-report-2025-2026.html',
  fr: 'https://www.canada.ca/fr/commission-fonction-publique/services/publications/rapports-annuels/rapport-annuel-2025-2026.html',
} as const;
const enFr = ['English', 'French'] as const;
const header = ['Skill','Compétence','Test language','Langue du test','Tests analyzed / Tests analysés','Level B (%) / Niveau B (%)','Level C (%) / Niveau C (%)','Period / Période','Population and unit (EN)','Population et unité (FR)','Test administration (EN)','Mode d’administration (FR)','Source (EN)','Source (FR)'];
const whole = /^[1-9]\d*$/;
const percentage = (v: string) => /^\d{1,3}(?:\.\d+)?$/.test(v) && Number(v) <= 100;
export function parseSleCsv(text: string) {
  const [columns, ...rows] = csvParseRows(text.replace(/^\uFEFF/, '').trimEnd());
  if (!columns || columns.join('\u0000') !== header.join('\u0000') || rows.length !== 6) throw Error('Unexpected PSC SLE layout');
  const keys = new Set<string>();
  return rows.map(r => {
    const [skill, skillFr, language, languageFr, count, b, c, period, populationEn, populationFr, modeEn, modeFr, sourceEn, sourceFr] = r;
    const key = skill + '|' + language;
    if (r.length !== header.length || !sleSkills.some(s => s === skill) || !enFr.some(l => l === language) ||
        keys.has(key) || !whole.test(count) || !percentage(b) || !percentage(c) || !skillFr ||
        languageFr !== (language === 'English' ? 'Anglais' : 'Français') || Number(c) > Number(b) ||
        !populationEn || !populationFr || !modeEn || !modeFr ||
        period !== '2022 to 2025 / 2022 à 2025' || sourceEn !== sleReports.en || sourceFr !== sleReports.fr) throw Error('Unexpected PSC SLE row');
    keys.add(key);
    return { skill, skillFr, language, languageFr, count, b, c, populationEn, populationFr, modeEn, modeFr };
  });
}
export type SleRecord = ReturnType<typeof parseSleCsv>[number];
export function sleRowsFor(rows: readonly SleRecord[], skill: SleSkill) {
  return rows.filter(row => row.skill === skill);
}
