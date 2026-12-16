import { extractDepartmentMetric } from './analytics';
import type { DepartmentRecord, IdentityGroupKey, Language } from '../types/equity';

export const chartMeasures = [
  { id: 'pses_q65', en: 'Workplace discrimination (Q65)', fr: 'Discrimination au travail (Q65)', enNote: 'Percentage who answered Yes when asked whether they experienced discrimination at work in the past 12 months.', frNote: 'Pourcentage de personnes ayant répondu oui à la question sur la discrimination vécue au travail au cours des 12 derniers mois.' },
  { id: 'pses_q58', en: 'Workplace harassment (Q58)', fr: 'Harcèlement au travail (Q58)', enNote: 'Percentage who answered Yes when asked whether they experienced harassment at work in the past 12 months.', frNote: 'Pourcentage de personnes ayant répondu oui à la question sur le harcèlement vécu au travail au cours des 12 derniers mois.' },
  { id: 'pses_q42', en: 'Perceived ability to use recourse without reprisal (Q42)', fr: 'Capacité perçue à exercer un recours sans crainte de représailles (Q42)', enNote: 'Percentage who agreed they could start a formal recourse process without fear of reprisal. This measures what respondents felt they could do, not whether a complaint was filed or how it ended.', frNote: 'Pourcentage de personnes qui estimaient pouvoir amorcer un recours officiel sans crainte de représailles. Cette mesure porte sur leur perception, pas sur le dépôt ni sur l’issue d’une plainte.' },
] as const;
export type ChartMeasure = typeof chartMeasures[number]['id'];
export type ChartRow = { id: string; label: string; value: number | null };
export const maxChartOrganizations = 6;
export const starterIds = ['health-canada', 'fisheries-and-oceans-canada', 'indigenous-services-canada'];

export function chartRows(departments: DepartmentRecord[], ids: string[], measure: ChartMeasure, group: IdentityGroupKey, lang: Language): ChartRow[] {
  const byId = new Map(departments.map(d => [d.id, d]));
  return [...new Set(ids)].filter(id => byId.has(id)).slice(0, maxChartOrganizations).map(id => {
    const d = byId.get(id)!;
    // The Matrix's 2025 workforce snapshot contains these fixed 2024 PSES results.
    const value = extractDepartmentMetric(d, measure, group, 2025);
    return { id, label: lang === 'fr' ? d.nameFr || d.name : d.name,
      value: typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100 ? value : null };
  });
}

const csvCell = (v: string | number | null) => {
  if (v === null) return '';
  const s = String(v);
  const safe = typeof v === 'string' && /^[\s\uFEFF]*[=+\-@\t\r\n]/u.test(s) ? "'" + s : s;
  return '"' + safe.replaceAll('"', '""') + '"';
};

export const hasPublishedChartRows = (rows: ChartRow[]) => rows.some(r => r.value !== null);
export function chartCsv(rows: ChartRow[], measure: ChartMeasure, group: IdentityGroupKey, source: string) {
  return '\uFEFF' + [
    ['organization_id','organization','question','survey_year','group','value_percent','status','source'],
    ...rows.map(r => [r.id,r.label,measure.replace('pses_','').toUpperCase(),2024,group,r.value,r.value === null ? 'unavailable_in_view' : 'published',source]),
  ].map(r => r.map(csvCell).join(',')).join('\n') + '\n';
}

const xml = (v: string) => v.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
export function chartSvg(rows: ChartRow[], heading: string, context: string, missing: string, dots: boolean, locale: string) {
  const f = new Intl.NumberFormat(locale);
  const wrap = (label: string, width: number) => {
    const out: string[] = [];
    for (const word of label.split(/\s+/)) {
      const i = out.length - 1;
      if (i >= 0 && out[i].length + word.length + 1 <= width) out[i] += ' ' + word;
      else out.push(word);
    }
    return out;
  };
  const text = (x: number, y: number, value: string) => '<text x="'+x+'" y="'+y+'">'+xml(value)+'</text>';
  let y = 30;
  const lines = ([...wrap(heading, 72), ...wrap(context, 72)]).map(v => { const t = text(20,y,v); y += 22; return t; }).join('');
  const values = rows.map(r => {
    const labels = wrap(r.label,70).map(v=>{ const t=text(20,y,v); y+=21; return t; }).join('');
    const n = r.value, pos = y+7;
    const mark = n === null ? text(20,pos,missing) :
      '<path d="M20 '+pos+'h430" stroke="#b9cad8"/>' + (dots
        ? '<circle cx="'+(20+4.3*n)+'" cy="'+pos+'" r="5" fill="#245E94"/>'
        : '<rect x="20" y="'+(pos-4)+'" width="'+4.3*n+'" height="8" fill="#245E94"/>') + text(470,pos+5,f.format(n)+' %');
    y+=39; return labels+mark;
  }).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="'+(y+30)+'" viewBox="0 0 600 '+(y+30)+'"><title>'+xml(heading)+'</title><rect width="100%" height="100%" fill="white"/><g font-family="system-ui,sans-serif" font-size="15" fill="#173044">'+lines+values+text(20,y,'0 %')+text(420,y,'100 %')+'</g></svg>';
}
