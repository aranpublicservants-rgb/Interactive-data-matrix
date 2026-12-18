import { useId, useMemo, useState } from 'react';
import { activeStatus, data, federalDisability, getCsv, getRows, pairLabels } from '../utils/q87-model';
import type { Language, MatrixOrganization, Pair } from '../utils/q87-model';

type Props = {
  lang: Language;
  organizations: readonly MatrixOrganization[];
  activeOrganizationId?: string;
  onOpenDepartment?: (id: string) => void;
};

const copy = {
  en: {
    title: 'Workplace accommodation',
    intro: '2024 Public Service Employee Survey: satisfaction with workplace accommodation measures that were implemented.',
    pair: 'Compare employee groups',
    group1: 'Racialized and non-racialized employees',
    group2: 'Black and not-Black employees',
    group3: 'Employees with and without disabilities',
    federal: 'Federal public service result',
    federalNote: 'This is the separately published federal result. It is not an average of the organizations below. Organization filters do not change this federal result.',
    find: 'Filter by organization name',
    count: (n: number, total: number) => `${n} of ${total} verified organizations match the filters.`,
    noMatch: 'No organization in this view matches your search.',
    noScope: 'Not available in this comparison: no verified organization match for the selected profile.',
    org: 'Organization',
    percent: 'Positive responses (%)',
    base: 'Rounded responses',
    gap: 'Difference (percentage points)',
    notPublished: 'Not published',
    noGap: 'Not available',
    file: 'Download these results (CSV)',
    publisher: 'Original Treasury Board data (CSV, approximately 1.25 GB)',
    question: 'Publisher’s 2024 survey questions',
    notes: 'The difference is the first group’s percentage minus the second group’s percentage. If either percentage was not published, the difference is not shown. The survey does not establish why the results differ.',
  },
  fr: {
    title: 'Mesures d’adaptation en milieu de travail',
    intro: 'Sondage auprès des fonctionnaires fédéraux de 2024 : satisfaction à l’égard des mesures d’adaptation en milieu de travail qui ont été prises.',
    pair: 'Comparer les groupes de personnel',
    group1: 'Personnel racisé et non racisé',
    group2: 'Personnel noir et non noir',
    group3: 'Personnel avec et sans handicap',
    federal: 'Résultat pour la fonction publique fédérale',
    federalNote: 'Ce résultat est publié séparément pour la fonction publique fédérale. Il ne s’agit pas d’une moyenne des organismes ci-dessous. Les filtres d’organisme ne changent pas ce résultat fédéral.',
    find: 'Filtrer par nom d’organisme',
    count: (n: number, total: number) => `${n} organismes sur ${total} correspondent aux filtres.`,
    noMatch: 'Aucun organisme dans cette vue ne correspond à votre recherche.',
    noScope: 'Non disponible dans cette comparaison : aucune correspondance vérifiée pour le profil sélectionné.',
    org: 'Organisme',
    percent: 'Réponses positives (%)',
    base: 'Nombre arrondi de réponses',
    gap: 'Écart (points de pourcentage)',
    notPublished: 'Non publié',
    noGap: 'Non disponible',
    file: 'Télécharger ces résultats (CSV)',
    publisher: 'Données originales du Conseil du Trésor (CSV, environ 1,25 Go)',
    question: 'Questions du sondage de 2024 de la source',
    notes: 'L’écart correspond au pourcentage du premier groupe moins celui du deuxième groupe. Si l’un des pourcentages n’a pas été publié, l’écart n’est pas affiché. Le sondage ne permet pas d’expliquer l’écart.',
  },
} as const;

export function WorkplaceAccommodationReader({ lang, organizations, activeOrganizationId, onOpenDepartment }: Props) {
  const id = useId();
  const [pair, setPair] = useState<Pair>('racialized');
  const [filter, setFilter] = useState('');
  const [order, setOrder] = useState('name');
  const [showAll, setShowAll] = useState(false);
  const [chartId, setChartId] = useState('');
  const t = copy[lang];
  const locale = lang === 'fr' ? 'fr-CA' : 'en-CA';
  const fmt = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const gapFormat = useMemo(() => new Intl.NumberFormat(locale, {signDisplay:'exceptZero'}), [locale]);
  const selected = useMemo(() => getRows(organizations, pair, lang, filter), [organizations, pair, lang, filter]);
  const total = useMemo(() => getRows(organizations, pair, lang).length, [organizations, pair, lang]);
  const ordered = useMemo(() => order === 'gap'
    ? [...selected].sort((a,b) => (b.gap == null ? -1 : Math.abs(b.gap)) - (a.gap == null ? -1 : Math.abs(a.gap)))
    : selected, [selected, order]);
  const [a,b] = pairLabels(pair, lang);
  const chartRow = selected.find(row => row.id === chartId);
  const percent = (v: number | null) => v === null ? t.notPublished
    : new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(v / 100);
  const federal = pair === 'disability' ? federalDisability() : null;
  function download() {
    if (!selected.length) return;
    const url = URL.createObjectURL(new Blob([getCsv(ordered, pair, lang)], {type:'text/csv;charset=utf-8'}));
    const a = document.createElement('a');
    a.href = url;
    a.download = `gc-equity-accommodation-q87-2024-${pair}-${lang}.csv`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }
  return (
    <section lang={locale} aria-labelledby={id+'-heading'} aria-describedby={id+'-intro'} className="gc-card-accent bg-white p-3 sm:p-5 space-y-4">
      <div className="space-y-1">
        <h2 id={id+'-heading'} className="font-display font-bold text-lg">{t.title}</h2>
        <p id={id+'-intro'} className="text-sm text-[#486174]">{t.intro}</p>
        <p className="text-sm">{data.question[lang]}</p>
        <p className="text-sm text-[#486174]">{lang === 'fr' ? 'Choisissez les groupes ci-dessous. Les filtres d’organisation s’appliquent. Le groupe général et l’année de l’effectif ne changent pas cette comparaison de 2024. Utilisez le téléchargement de cette section pour obtenir les résultats.' : 'Choose the groups below. Organization filters still apply. The general employee group and workforce year do not change this 2024 comparison. Use the download in this section for these results.'}</p>
      </div>
      <fieldset className="min-w-0">
        <legend className="text-sm font-semibold mb-2">{t.pair}</legend>
        <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-3">
          {([['racialized', t.group1], ['black', t.group2], ['disability', t.group3]] as const).map(([value,label]) =>
            <label key={value} className="flex min-w-0 min-h-11 items-center gap-2 break-words rounded-md border border-[#b9cad8] px-3 py-2 text-sm focus-within:outline focus-within:outline-2 focus-within:outline-[#245E94]">
              <input type="radio" name={id+'-pair'} checked={pair === value} onChange={() => {setPair(value); setShowAll(false);}} />
              <span className="min-w-0 [overflow-wrap:anywhere]">{label}</span>
            </label>)}
        </div>
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2">
        <label htmlFor={id+'-search'} className="text-sm font-semibold">{t.find}
          <input className="mt-1 min-h-11 w-full rounded-md px-2 border border-[#b9cad8]" id={id+'-search'} type="search" value={filter} onChange={e => {setFilter(e.target.value); setShowAll(false);}} />
        </label>
        <label htmlFor={id+'-sort'} className="text-sm font-semibold">{lang === 'fr' ? 'Trier les organisations' : 'Sort organizations'}
          <select className="mt-1 min-h-11 w-full rounded-md px-2 border border-[#b9cad8]" id={id+'-sort'} value={order} onChange={e => {setOrder(e.target.value); setShowAll(false);}}>
            <option value="name">{lang === 'fr' ? 'Nom' : 'Name'}</option>
            <option value="gap">{lang === 'fr' ? 'Écart le plus marqué en premier' : 'Largest difference first'}</option>
          </select>
        </label>
      </div>
      {activeStatus(activeOrganizationId) === 'unmatched' && <p className="text-sm">{t.noScope}</p>}
      <div className="border-t-2 border-[#B23844] pt-3 space-y-1 text-sm text-[#486174]">
        <p>{t.notes}</p>
        <p>{lang === 'fr' ? 'Le nombre de réponses est arrondi et ne représente pas l’effectif.' : 'Survey response counts are rounded. They are not workforce headcounts.'}</p>
        <p role="status">{t.count(selected.length, total)}{selected.length ? '' : ' '+t.noMatch}</p>
      </div>
      {federal && <aside className="rounded-md bg-[#f1f6f9] p-3 text-sm" aria-label={t.federal}>
        <h3 className="font-semibold">{t.federal}</h3>
        <dl className="mt-2 grid gap-2 sm:grid-cols-3">
          <div><dt>{a}</dt><dd>{percent(federal.first[0])} ({federal.first[1] === null ? t.notPublished : fmt.format(federal.first[1])})</dd></div>
          <div><dt>{b}</dt><dd>{percent(federal.second[0])} ({federal.second[1] === null ? t.notPublished : fmt.format(federal.second[1])})</dd></div>
          <div><dt>{t.gap}</dt><dd>{federal.gap === null ? t.noGap : gapFormat.format(federal.gap)}</dd></div>
        </dl>
        <p className="mt-2">{t.federalNote}</p>
      </aside>}
      <details className="min-w-0 rounded-md border border-[#b9cad8] p-3 text-sm">
        <summary className="min-h-11 cursor-pointer content-center font-semibold">{lang === 'fr' ? 'Voir les résultats d’un organisme en graphique' : 'Chart results for one organization'}</summary>
        <div className="min-w-0 space-y-3">
          <label htmlFor={id+'-chart-org'} className="block font-semibold">{lang === 'fr' ? 'Choisir un organisme dans les résultats filtrés' : 'Choose an organization from the filtered results'}</label>
          <select id={id+'-chart-org'} className="min-h-11 w-full rounded-md border border-[#b9cad8] px-2" value={chartRow?.id ?? ''} onChange={e => setChartId(e.target.value)}>
            <option value="">{lang === 'fr' ? 'Choisir un organisme' : 'Choose an organization'}</option>
            {selected.map(row => <option key={row.id} value={row.id}>{lang === 'fr' ? row.nameFr : row.name}</option>)}
          </select>
          {chartId && !chartRow && <p role="status">{lang === 'fr' ? 'L’organisme choisi ne figure pas dans les résultats filtrés.' : 'The selected organization is outside the filtered results.'}</p>}
          {chartRow && <figure className="min-w-0 space-y-3">
            <figcaption className="break-words font-semibold">
              {lang === 'fr' ? chartRow.nameFr : chartRow.name}: {t.percent}
            </figcaption>
            {([[a, chartRow.first, '#245E94'], [b, chartRow.second, '#50697F']] as const)
              .map(([name, [share, count], color], index) =>
                <div key={index} className="min-w-0">
                  <p className="break-words">
                    <span className="font-semibold">{name}: {percent(share)}</span>
                    {count !== null && <span> ({fmt.format(count)} {lang === 'fr' ? 'réponses' : 'responses'})</span>}
                  </p>
                  {share !== null && <div aria-hidden="true" className="mt-1 h-3 w-full border border-[#b9cad8] bg-[#eaf3fb]">
                    <div className="h-full" style={{width: `${share}%`, backgroundColor: color}} />
                  </div>}
                </div>)}
            {(chartRow.first[0] !== null || chartRow.second[0] !== null) &&
              <p className="flex justify-between text-xs text-[#486174]">
                <span>{percent(0)}</span><span>{percent(100)}</span>
              </p>}
            <p>{t.gap}: {chartRow.gap === null ? t.noGap : gapFormat.format(chartRow.gap)}</p>
          </figure>}
        </div>
      </details>
      <table className="w-full table-fixed text-xs sm:text-sm text-[#173044]">
        <caption className="sr-only">{a} / {b}: {data.questionCode} ({data.surveyYear})</caption>
        <thead className="bg-[#eaf3fb]">
          <tr>
            <th scope="col" className="text-left p-1.5 sm:p-2 w-[36%]">{t.org}</th>
            <th scope="col" className="text-right p-1.5 sm:p-2 break-words">{a}</th>
            <th scope="col" className="text-right p-1.5 sm:p-2 break-words">{b}</th>
            <th scope="col" className="text-right p-1.5 sm:p-2 w-[16%] break-words">{lang === 'fr' ? 'Écart (pts)' : 'Gap (pts)'}</th>
          </tr>
        </thead>
        <tbody>{ordered.slice(0, showAll ? ordered.length : 8).map((row) => {
          const name = lang === 'fr' ? row.nameFr : row.name;
          const cell = ([share,count]: readonly [number | null,number | null]) => <>
            <div>{percent(share)}</div>
            {count != null && <div className="text-[#486174]">{fmt.format(count)} {lang === 'fr' ? 'réponses' : 'responses'}</div>}
          </>;
          return <tr key={row.id} className="border-b border-[#d8e6f1]">
            <th scope="row" className="text-left p-1.5 sm:p-2 font-normal break-words">
              {onOpenDepartment ? <button type="button" className="block w-full text-left min-h-9 underline text-[#245E94] [overflow-wrap:anywhere]" onClick={() => onOpenDepartment(row.id)}>{name}</button> : name}
            </th>
            <td className="text-right p-1.5 sm:p-2 break-words tabular-nums">{cell(row.first)}</td>
            <td className="text-right p-1.5 sm:p-2 break-words tabular-nums">{cell(row.second)}</td>
            <td className="text-right p-1.5 sm:p-2 break-words tabular-nums">{row.gap === null ? t.noGap : gapFormat.format(row.gap)}</td>
          </tr>;
        })}</tbody>
      </table>
      <div className="flex flex-wrap gap-2">
        {ordered.length > 8 && <button type="button" aria-expanded={showAll} onClick={() => setShowAll(!showAll)} className="min-h-11 rounded-md px-3 py-2 border border-[#b9cad8] text-sm text-[#245E94] font-semibold">
          {showAll ? (lang === 'fr' ? 'Afficher les 8 premières organisations' : 'Show first 8 organizations') : (lang === 'fr' ? `Afficher les ${ordered.length} organisations` : `Show all ${ordered.length} organizations`)}
        </button>}
        <button type="button" onClick={download} disabled={!selected.length} className="min-h-11 rounded-md px-3 py-2 bg-[#245E94] text-white disabled:opacity-50 text-sm font-semibold">{t.file}</button>
      </div>
      <p className="text-sm text-[#486174]">{data.scope[lang]}</p>
      <p className="flex flex-col sm:flex-row gap-2 text-sm"><a className="text-[#245E94] underline" href={data.source.url}>{t.publisher}</a><a className="text-[#245E94] underline" href={lang === 'fr' ? 'https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/sondage-fonctionnaires-federaux/2024-25/sondage-aupres-fonctionnaires-federaux-2024-25.html' : 'https://www.canada.ca/en/treasury-board-secretariat/services/innovation/public-service-employee-survey/2024-25/2024-25-public-service-employee-survey.html'}>{t.question}</a></p>
    </section>
  );
}
