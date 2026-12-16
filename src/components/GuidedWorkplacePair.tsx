import { useId, useMemo, useState } from 'react';
import type { DepartmentRecord, Language } from '../types/equity';
import { extractDepartmentMetric } from '../utils/analytics';
import { t } from '../utils/i18n';

// The current Matrix accessor uses internal edition 2025 to read the 2024 PSES
// snapshot. Workforce year must not determine the edition of this chart.
const PSES_ACCESSOR_EDITION = 2025;
const PSES_YEAR = 2024;
type Point = { id: string; name: string; discrimination: number; recourse: number };

export function buildWorkplacePairs(organizations: readonly DepartmentRecord[], lang: Language): Point[] {
  return organizations.flatMap((org) => {
    const discrimination = extractDepartmentMetric(org, 'pses_q65', 'all', PSES_ACCESSOR_EDITION);
    const recourse = extractDepartmentMetric(org, 'pses_q42', 'all', PSES_ACCESSOR_EDITION);
    if (discrimination == null || recourse == null || !Number.isFinite(discrimination) || !Number.isFinite(recourse) ||
      discrimination < 0 || discrimination > 100 || recourse < 0 || recourse > 100) return [];
    return [{ id: org.id, name: lang === 'fr' ? org.nameFr : org.name, discrimination, recourse }];
  }).sort((a, b) => a.name.localeCompare(b.name, lang === 'fr' ? 'fr-CA' : 'en-CA', { sensitivity: 'base' }) || a.id.localeCompare(b.id));
}

export function GuidedWorkplacePair({ organizations, lang }: {
  organizations: readonly DepartmentRecord[];
  lang: Language;
}) {
  const uid = useId();
  const [first, setFirst] = useState('correctional-service-canada');
  const [second, setSecond] = useState('canada-revenue-agency');
  const points = useMemo(() => buildWorkplacePairs(organizations, lang), [organizations, lang]);
  const a = points.find((p) => p.id === first) ?? points.find((p) => p.id !== second) ?? points[0];
  const b = points.find((p) => p.id === second && p.id !== a?.id) ?? points.find((p) => p.id !== a?.id);
  const percent = new Intl.NumberFormat(lang === 'fr' ? 'fr-CA' : 'en-CA', { style: 'percent', maximumFractionDigits: 1 });
  const format = (n: number) => percent.format(n / 100);
  const discriminationLabel = t(lang, 'Experienced discrimination', 'Discrimination vécue');
  const recourseLabel = t(lang, 'Confidence in starting formal recourse without fear of reprisal', 'Confiance de pouvoir entamer un recours officiel sans crainte de représailles');
  const questionnaire = lang === 'fr'
    ? 'https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/sondage-fonctionnaires-federaux/2024-25/sondage-aupres-fonctionnaires-federaux-2024-25.html'
    : 'https://www.canada.ca/en/treasury-board-secretariat/services/innovation/public-service-employee-survey/2024-25/2024-25-public-service-employee-survey.html';

  const source = lang === 'fr'
    ? 'https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/sondage-fonctionnaires-federaux/2024-25.html'
    : 'https://www.canada.ca/en/treasury-board-secretariat/services/innovation/public-service-employee-survey/2024-25.html';
  const allRespondents = t(lang, 'All survey respondents', 'Ensemble des répondants');

  // Positive, explicit scale. Expand in 25-point increments when needed.
  const xMax = Math.max(25, Math.ceil(Math.max(0, ...points.map((p) => p.discrimination)) / 25) * 25);
  const xTicks = Array.from({ length: 6 }, (_, i) => (i * xMax) / 5);
  const yTicks = [0, 25, 50, 75, 100];
  const x = (value: number) => 39 + (value / xMax) * 252;
  const y = (value: number) => 140 - (value / 100) * 125;
  const quote = (value: string | number) => '"' + String(value).replace(/"/g, '""') + '"';
  const download = () => {
    const headers = lang === 'fr'
      ? ['organisation', 'année', 'groupe', 'discrimination vécue (%)', 'confiance à entamer un recours (%)', 'source']
      : ['organization', 'year', 'group', 'experienced discrimination (%)', 'confidence starting formal recourse (%)', 'source'];
    const csv = [headers, ...points.map((point) => [point.name, PSES_YEAR, allRespondents, point.discrimination, point.recourse, source])]
      .map((row) => row.map(quote).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url; link.download = `gc-equity-pses-2024-q65-q42-all-${lang}.csv`;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <section aria-labelledby={uid + '-title'} className="space-y-3 border-t-2 border-[#B23844] pt-4 text-[#173044]">
      <h3 id={uid + '-title'} className="font-display text-lg font-semibold">
        {t(lang, 'Results for federal organizations', 'Résultats des organisations fédérales')}
      </h3>
      <p className="text-sm">
        {t(lang, '2024 Public Service Employee Survey', 'Sondage auprès des fonctionnaires fédéraux de 2024')}{' · '}
        {allRespondents}
      </p>
      <p className="text-sm">
        {t(lang, 'Organization filters apply here. The survey year and respondent group stay the same.',
          'Les filtres d’organisation s’appliquent ici. L’année du sondage et le groupe de répondants restent les mêmes.')}
      </p>
      <p className="text-sm" aria-live="polite">
        {t(lang, `${points.length} of ${organizations.length} organizations in this view have both results.`,
          `${points.length} organisations sur ${organizations.length} dans cette vue ont les deux résultats.`)}
      </p>
      {points.length === 0 ? <p className="rounded-md bg-[#F1F6F9] p-3 text-sm">
        {t(lang, 'No organizations match both measures in this view.', 'Aucune organisation dans cette vue n’a de résultat pour les deux mesures.')}
      </p> : <>
        <figure className="m-0 rounded-md border border-[#b9cad8] bg-[#F1F6F9] p-3">
          <p className="text-sm font-semibold">{recourseLabel}</p>
          <svg viewBox="0 0 320 162" className="mx-auto block w-full max-w-2xl" aria-hidden="true">
            {yTicks.map((n) => <g key={n}>
              <line x1={x(0)} x2={x(xMax)} y1={y(n)} y2={y(n)} stroke="#879ead" strokeWidth=".5" />
              <text x={x(0)-5} y={y(n)+3} textAnchor="end" fill="#173044" fontSize="8">{format(n)}</text>
            </g>)}
            {xTicks.map((n) => <g key={n}>
              <line y1={y(0)} y2={y(100)} x1={x(n)} x2={x(n)} stroke="#879ead" strokeWidth=".5" />
              <text x={x(n)} y={y(0)+13} textAnchor="middle" fill="#173044" fontSize="8">{format(n)}</text>
            </g>)}
            <path d={`M${x(0)},${y(100)}V${y(0)}H${x(xMax)}`} fill="none" stroke="#173044" />
            {points.map((p) => <circle key={p.id} data-pair-dot="" cx={x(p.discrimination)} cy={y(p.recourse)} r="2.5"
              fill="#2D6099" stroke="#fff" strokeWidth=".5">
                <title>{p.name + ": " + format(p.discrimination) + " / " + format(p.recourse)}</title>
              </circle>)}
            {[{ point: a, label: 'A' }, { point: b, label: 'B' }].map(({ point, label }) => point && (
              <g key={label}>
                <circle cx={x(point.discrimination)} cy={y(point.recourse)} r="4.5" fill="none" stroke="#B23844" strokeWidth="1.4" />
                <text x={x(point.discrimination)+7} y={y(point.recourse)+(label === 'A' ? -4 : 8)} fontSize="8" fontWeight="700" fill="#173044">{label}</text>
              </g>
            ))}
          </svg>
          <p className="text-center text-sm font-semibold">{discriminationLabel}</p>
          <figcaption className="mt-2 text-sm">
            {t(lang, 'Each dot marks an organization. A dot farther right means more respondents reported discrimination. A dot higher up means more respondents felt able to start formal recourse without fear of reprisal.',
              'Chaque point représente une organisation. Plus un point est à droite, plus la part des répondants ayant signalé de la discrimination est élevée. Plus un point est haut, plus la part des répondants qui se croyaient en mesure d’entamer un recours officiel sans crainte de représailles est élevée.')}
          </figcaption>
        </figure>
        <div className="grid gap-3 sm:grid-cols-2">
          {[{ label: 'A', point: a, other: b, set: setFirst }, { label: 'B', point: b, other: a, set: setSecond }].map(({ label, point, other, set }) => (
            <div key={label} className="min-w-0">
              <label htmlFor={uid + '-org-' + label} className="block text-sm font-semibold">{t(lang, 'Organization', 'Organisation')} {label}</label>
              <select id={uid + '-org-' + label} value={point?.id ?? ''} disabled={!point}
                onChange={(ev) => set(ev.target.value)} className="mt-1 block min-h-11 w-full min-w-0 rounded-md border border-[#829ab0] bg-white px-2 text-sm focus-visible:outline-2 focus-visible:outline-[#0A5795]">
                {!point && <option value="">{t(lang, 'No second result', 'Aucun deuxième résultat')}</option>}
                {points.map((p) => <option key={p.id} value={p.id} disabled={p.id === other?.id}>{p.name}</option>)}
              </select>
              {point && <p className="mt-1 text-sm" aria-live="polite">
                {discriminationLabel}: <strong>{format(point.discrimination)}</strong><br />
                {recourseLabel}: <strong>{format(point.recourse)}</strong>
              </p>}
            </div>
          ))}
        </div>
        <details className="rounded-md border border-[#b9cad8] p-2">
          <summary className="min-h-11 cursor-pointer p-1 text-sm font-semibold text-[#0A5795]">{t(lang, 'Read all plotted results', 'Lire tous les résultats du graphique')}</summary>
          <table className="w-full table-fixed text-sm">
            <caption className="sr-only">{t(lang, 'Plotted organization results, 2024', 'Résultats affichés par organisation, 2024')}</caption>
            <thead><tr className="bg-[#EAF3FB]">
              <th scope="col" className="w-2/5 break-words p-1 text-left">{t(lang, 'Organization', 'Organisation')}</th>
              <th scope="col" className="w-[30%] break-words p-1 text-right">{discriminationLabel}</th>
              <th scope="col" className="w-[30%] break-words p-1 text-right">{t(lang, 'Confidence to start recourse', 'Confiance à entamer un recours')}</th>
            </tr></thead>
            <tbody>{points.map((p) => <tr key={p.id} className="border-b border-[#d8e6f1]">
              <th scope="row" className="break-words p-1 text-left font-normal">{p.name}</th>
              <td className="p-1 text-right tabular-nums">{format(p.discrimination)}</td>
              <td className="p-1 text-right tabular-nums">{format(p.recourse)}</td>
            </tr>)}</tbody>
          </table>
        </details>
        <button type="button" onClick={download} className="min-h-11 rounded-md bg-[#2D6099] px-3 py-2 text-sm font-semibold text-white">
          {t(lang, 'Download plotted results (CSV)', 'Télécharger les résultats du graphique (CSV)')}
        </button>
      </>}
      <p className="text-sm">
        {t(lang, 'These are two separate questions. People who report discrimination are not necessarily those who answered the recourse question. These results show perceptions, not complaint counts, outcomes or causes.',
          'Il s’agit de deux questions distinctes. Les personnes qui ont signalé de la discrimination ne sont pas nécessairement celles qui ont répondu à la question sur les recours. Ces résultats reflètent des perceptions. Ils ne mesurent ni le nombre de plaintes, ni leur issue, ni les causes.')}
      </p>
      <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
        <a href={source} className="text-[#0A5795] underline">{t(lang, 'Published 2024 survey results', 'Résultats publiés du sondage de 2024')}</a>
        <a href={questionnaire} className="text-[#0A5795] underline">{t(lang, '2024 survey questionnaire (Q65 and Q42)', 'Questionnaire du sondage de 2024 (Q65 et Q42)')}</a>
      </div>
    </section>
  );
}
