import manifest from '../data/gcEquityTableLinks.json';
import type { Language } from '../types/equity';
import { gcEquityBase } from './career-by-service';

export interface LinkedTable {
  readonly en: string;
  readonly fr: string;
  readonly ids: readonly string[];
  readonly path: string;
  readonly anchor: string;
  readonly anchorFr?: string;
  readonly publisherEn?: string;
  readonly publisherFr?: string;
}

export const linkedGcTables: readonly LinkedTable[] = manifest.tables;
export const linkedGcSourceCount = new Set(linkedGcTables.flatMap(row => row.ids)).size;

const fold = (value: string) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function findLinkedGcTables(query: string): readonly LinkedTable[] {
  const terms = fold(query).trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return linkedGcTables;
  return linkedGcTables.filter(row => {
    const haystack = fold([row.en, row.fr, row.publisherEn, row.publisherFr, ...row.ids].join(' '));
    return terms.every(term => haystack.includes(term));
  });
}

export function linkedGcTableHref(row: LinkedTable, lang: Language): string {
  const url = new URL(row.path, gcEquityBase);
  url.searchParams.set('lang', lang);
  url.hash = lang === 'fr' ? (row.anchorFr ?? row.anchor) : row.anchor;
  return url.toString();
}
