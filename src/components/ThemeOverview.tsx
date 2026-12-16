import { useMemo, useState, type ReactNode } from 'react';
import { MeasureSpread } from './MeasureSpread';
import { GuidedWorkplacePair } from './GuidedWorkplacePair';
import { WorkloadComparison } from './WorkloadComparison';
import type { DashboardFilters, DepartmentRecord, Language } from '../types/equity';
import { extractDepartmentMetric, getMetricCatalog } from '../utils/analytics';
import { getGroupLabel, getSectorLabel, t } from '../utils/i18n';

const THEMES = [
  {
    id: 'workplace', en: 'Workplace experience', fr: 'Expérience au travail',
    measures: [
      { id: 'pses_q65', en: 'Experienced discrimination', fr: 'Discrimination vécue', year: 2024 },
      { id: 'pses_q58', en: 'Experienced harassment', fr: 'Harcèlement vécu', year: 2024 },
      { id: 'pses_q42', en: 'Confidence in starting formal recourse', fr: 'Confiance dans la possibilité d’entamer un recours officiel', year: 2024 },
    ],
  },
  {
    id: 'staffing', en: 'Hiring and promotion', fr: 'Embauche et promotion',
    measures: [
      { id: 'pses_q45', en: 'Perceived opportunities for promotion', fr: 'Possibilités de promotion perçues', year: 2024 },
      { id: 'snps_sta14a', en: 'Bias or barriers in advertised staffing', fr: 'Préjugés ou obstacles en dotation annoncée', year: 2025 },
    ],
  },
  {
    id: 'workforce', en: 'Workforce representation', fr: 'Représentation dans l’effectif',
    measures: [
      { id: 'rep', en: 'Share of the workforce', fr: 'Part de l’effectif', year: 0 },
      { id: 'wfa_gap', en: 'Gap against workforce availability', fr: 'Écart par rapport à la disponibilité', year: 0 },
    ],
  },
] as const;

export function ThemeOverview({ departments, filters, lang, onOpenDepartment, scopeFilters, overviewActions }: {
  departments: DepartmentRecord[];
  filters: DashboardFilters;
  lang: Language;
  onOpenDepartment: (id: string) => void;
  scopeFilters: ReactNode;
  overviewActions?: ReactNode;
}) {
  const [themeId, setThemeId] = useState<string>('workplace');
  const [measureId, setMeasureId] = useState<string>('pses_q65');
  const [order, setOrder] = useState('name');
  const [showAll, setShowAll] = useState(false);
  const [hasOpenedPair, setHasOpenedPair] = useState(false);
  const theme = THEMES.find((item) => item.id === themeId) ?? THEMES[0];
  const measure = theme.measures.find((item) => item.id === measureId) ?? theme.measures[0];
  const isSurvey = measure.year !== 0;
  const year = measure.year || filters.year;
  const selectedGroup = filters.identityGroup;
  const group = measure.id === 'snps_sta14a' && selectedGroup === 'lgbt' ? null : selectedGroup;
  const compareOverall = measure.id.startsWith('pses_') && selectedGroup !== 'all';
  const definition = getMetricCatalog(selectedGroup, filters.year).find((item) => item.id === measure.id);
  const rows = useMemo(() => departments.map((d) => {
    const name = lang === 'fr' ? d.nameFr : d.name;
    const value = group ? extractDepartmentMetric(d, measure.id, group, isSurvey ? 2025 : filters.year) : null;
    const overall = compareOverall ? extractDepartmentMetric(d, measure.id, 'all', 2025) : null;
    return { id: d.id, name, value, overall };
  }).sort((a, b) => {
    if (order !== 'name' && (a.value != null || b.value != null)) {
      if (a.value == null) return 1;
      if (b.value == null) return -1;
      if (a.value !== b.value) return order === 'high' ? b.value - a.value : a.value - b.value;
    }
    return a.name.localeCompare(b.name, lang === 'fr' ? 'fr-CA' : 'en-CA');
  }), [departments, lang, group, compareOverall, measure.id, isSurvey, filters.year, order]);
  const published = rows.filter((row) => row.value != null).length;
  const number = new Intl.NumberFormat(lang === 'fr' ? 'fr-CA' : 'en-CA', { maximumFractionDigits: 1 });
  const percent = new Intl.NumberFormat(lang === 'fr' ? 'fr-CA' : 'en-CA', { style: 'percent', maximumFractionDigits: 1 });
  const format = (value: number | null) => value == null
    ? t(lang, 'Not available in this view', 'Non disponible dans cette vue')
    : measure.id === 'wfa_gap' ? `${number.format(value)} ${t(lang, 'pts', 'pts')}` : percent.format(value / 100);
  const source = measure.id.startsWith('pses_')
    ? (lang === 'fr'
      ? 'https://open.canada.ca/data/fr/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f'
      : 'https://open.canada.ca/data/en/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f')
    : measure.id === 'snps_sta14a'
      ? (lang === 'fr'
        ? 'https://www.canada.ca/fr/commission-fonction-publique/services/publications/sondage-dotation-impartialite-politique-2025.html'
        : 'https://www.canada.ca/en/public-service-commission/services/publications/2025-staffing-non-partisanship-survey.html')
      : `https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/organizations.html?lang=${lang}`;

  const moreEvidence = theme.id === 'staffing'
      ? { path: 'staffing.html', anchor: 'psc-annual-regional-hiring-workforce', en: 'External hiring by region', fr: 'Embauche externe par région' }
      : { path: 'organizations.html', anchor: 'tbs-age-employment-2024', en: 'Age and employment type by equity group', fr: 'Âge et type d’emploi par groupe visé par l’équité' };

  const downloadMeasure = () => {
    const csvCell = (value: string | number | null) => value == null ? '' : '"' + String(value).replace(/"/g, '""') + '"';
    const header = ['organization', 'period', 'measure', 'unit', 'selected_group', 'value', ...(compareOverall ? ['all_survey_respondents_value'] : []), 'source'];
    const label = !isSurvey && selectedGroup === 'all'
      ? (measure.id === 'rep' ? 'racialized' : 'available-gap-mean-indigenous-disability-racialized')
      : selectedGroup;
    const csv = [header, ...rows.map((row) => [
      row.name, year, measure.id, measure.id === 'wfa_gap' ? 'percentage points' : 'percent', label, row.value,
      ...(compareOverall ? [row.overall] : []), source,
    ])].map((row) => row.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `gc-equity-${measure.id}-${year}-${selectedGroup}-${lang}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <section aria-labelledby="overview-title" className="gc-card-accent bg-white p-3 sm:p-5 space-y-4">
      <div className="space-y-1">
        <h1 className="font-display font-bold text-xl sm:text-2xl text-[#173044]">{t(lang, 'Interactive Data Visualisation Hub', 'Carrefour interactif de visualisation des données')}</h1>
        <p className="text-xs text-[#486174]">{t(lang, 'Independent resource using published data about federal organizations. Not an official Government of Canada site.', 'Ressource indépendante fondée sur les données publiées sur les organisations fédérales. Ce site n’est pas un site officiel du gouvernement du Canada.')}</p>
        {overviewActions}
        <h2 id="overview-title" className="font-display font-bold text-lg text-[#173044]">
          {t(lang, 'Compare federal organizations', 'Comparer les organisations fédérales')}
        </h2>
        <p className="text-sm text-[#486174]">
          <strong>{measure[lang]} · {year}</strong>{' · '}
          {!isSurvey && selectedGroup === 'all'
            ? (measure.id === 'rep' ? t(lang, 'Racialized employees', 'Personnel racisé') : t(lang, 'Mean of available group gaps', 'Moyenne des écarts disponibles'))
            : isSurvey && selectedGroup === 'all' ? t(lang, 'All survey respondents', 'Ensemble des répondants') : getGroupLabel(selectedGroup, lang)}
        </p>
        {(filters.sector !== 'All' || filters.sizeBand !== 'All' || filters.search.trim()) && (
          <p className="text-xs text-[#486174] break-words">
            {[
              filters.sector !== 'All' ? getSectorLabel(filters.sector, lang) : '',
              filters.sizeBand !== 'All' ? t(lang, 'Organization size filter on', 'Filtre de taille actif') : '',
              filters.search.trim() ? t(lang, 'Search: ', 'Recherche : ') + filters.search.trim() : '',
            ].filter(Boolean).join(' · ')}
          </p>
        )}
      </div>
      {measure.id === 'wfa_gap' && selectedGroup === 'all' ? (
        <p className="rounded-md bg-[#eaf3fb] p-3 text-sm">{t(lang,
          'Choose one equity group under Filters to compare gaps. The groups included in the averages below can differ by organization.',
          'Choisissez un groupe visé par l’équité dans les filtres pour comparer les écarts. Les groupes inclus dans les moyennes ci-dessous peuvent varier selon l’organisation.')}</p>
      ) : <MeasureSpread key={measure.id} rows={rows} lang={lang} format={format} signed={measure.id === 'wfa_gap'}
        defaultExamples={measure.id === 'pses_q65' && selectedGroup === 'all' ? ['canada-revenue-agency', 'indigenous-services-canada'] : undefined}
        onOpenDepartment={onOpenDepartment} />}
      <fieldset className="space-y-2">
        <legend className="font-semibold text-sm">{t(lang, 'Theme', 'Thème')}</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {THEMES.map((item) => (
            <button key={item.id} type="button" aria-pressed={theme.id === item.id}
              onClick={() => { setThemeId(item.id); setMeasureId(item.measures[0].id); setShowAll(false); }}
              className={`min-h-11 rounded-md border px-3 py-2 text-sm text-left focus-visible:outline-2 focus-visible:outline-[#083c6b] ${theme.id === item.id ? 'bg-[#245E94] text-white border-[#245E94]' : 'bg-[#f1f6f9] text-[#173044] border-[#b9cad8]'}`}>
              {item[lang]}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-3 sm:max-w-lg">
        <label className="text-sm font-semibold min-w-0">
          {t(lang, 'Measure', 'Mesure')}
          <select value={measure.id} onChange={(e) => { setMeasureId(e.target.value); setShowAll(false); }}
            className="mt-1 w-full min-h-11 rounded-md border border-[#b9cad8] bg-white px-2">
            {theme.measures.map((option) => <option key={option.id} value={option.id}>{option[lang]}</option>)}
          </select>
        </label>
      </div>
      <details className="rounded-md border border-[#b9cad8]">
        <summary className="cursor-pointer min-h-11 px-3 py-2 text-sm font-semibold text-[#245E94]">
          {t(lang, 'Filter by organization, group or year', 'Filtrer par organisation, groupe ou année')}
        </summary>
        {scopeFilters}
      </details>
      <div className="border-t-2 border-[#B23844] pt-3 space-y-1 text-sm">
        <h3 className="font-display font-bold">{measure[lang]} · {year}</h3>
        <p className="text-[#486174]">
          {measure.id === 'snps_sta14a' ? t(lang,
            'Share of respondents who reported bias or barriers in an advertised staffing process. The survey asks about experiences, not confirmed complaints.',
            'Part des répondants qui ont signalé des préjugés ou des obstacles dans un processus de dotation annoncé. Le sondage porte sur leur expérience, pas sur des plaintes confirmées.')
            : measure.id === 'pses_q42' ? t(lang,
              'Share of respondents who believe they can start a formal recourse process without fear of reprisal. This is not a count of complaints.',
              'Part des répondants qui estiment pouvoir entamer un recours officiel sans crainte de représailles. Ce résultat ne mesure pas le nombre de plaintes.')
              : (lang === 'fr' ? definition?.descriptionFr : definition?.description)}
        </p>
        {compareOverall && <p>{t(lang, 'The overall result includes the selected group. It is not a result for everyone outside that group.', 'Le résultat global comprend le groupe sélectionné. Il ne correspond pas au résultat des personnes qui ne font pas partie de ce groupe.')}</p>}
        {isSurvey && <p>{t(lang, 'The survey year stays the same when you change the workforce year.', 'L’année du sondage reste la même si vous changez l’année de l’effectif.')}</p>}
        <p aria-live="polite">{t(lang, `${published} of ${rows.length} listed organizations have a result in this view.`, `${published} organisations sur ${rows.length} ont un résultat dans cette vue.`)}</p>
        <a className="underline text-[#245E94]" href={source}>{t(lang, 'Source and details', 'Source et détails')}</a>
      </div>
      {theme.id === 'workplace' && <>
        <details onToggle={(event) => { if (event.currentTarget.open) setHasOpenedPair(true); }}>
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-[#0A5795]">
            {t(lang, 'Discrimination and confidence in formal recourse', 'Discrimination et confiance dans les recours officiels')}
          </summary>
          {hasOpenedPair && <GuidedWorkplacePair organizations={departments} lang={lang} />}
        </details>
        <WorkloadComparison lang={lang} />
      </>}
      <div className="sm:max-w-xs">
        <label className="text-sm font-semibold">
          {t(lang, 'Sort organizations', 'Trier les organisations')}
          <select value={order} onChange={(e) => { setOrder(e.target.value); setShowAll(false); }}
            className="mt-1 w-full min-h-11 rounded-md border border-[#b9cad8] bg-white px-2">
            <option value="name">{t(lang, 'Name', 'Nom')}</option>
            <option value="high">{t(lang, 'Highest value first', 'Valeur la plus élevée en premier')}</option>
            <option value="low">{t(lang, 'Lowest value first', 'Valeur la plus faible en premier')}</option>
          </select>
        </label>
      </div>
      <table className="w-full table-fixed text-sm text-[#173044]">
        <caption className="sr-only">{measure[lang]} · {year}</caption>
        <thead className="bg-[#eaf3fb]">
          <tr>
            <th scope="col" className="text-left p-2 w-1/2">{t(lang, 'Organization', 'Organisation')}</th>
            <th scope="col" className="text-right p-2 break-words">
              {!isSurvey && selectedGroup === 'all'
                ? (measure.id === 'rep' ? t(lang, 'Racialized employees', 'Personnel racisé') : t(lang, 'Mean of available group gaps', 'Moyenne des écarts disponibles'))
                : isSurvey && selectedGroup === 'all' ? t(lang, 'All survey respondents', 'Ensemble des répondants') : getGroupLabel(selectedGroup, lang)}
            </th>
            {compareOverall && <th scope="col" className="text-right p-2 break-words">{t(lang, 'All survey respondents', 'Ensemble des répondants')}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, showAll ? rows.length : 8).map((row) => (
            <tr key={row.id} className="border-b border-[#d8e6f1]">
              <th scope="row" className="text-left p-2 font-normal break-words">
                <button type="button" className="text-left underline text-[#245E94] min-h-9" onClick={() => onOpenDepartment(row.id)}>{row.name}</button>
              </th>
              <td className="text-right p-2 tabular-nums break-words">{format(row.value)}</td>
              {compareOverall && <td className="text-right p-2 tabular-nums break-words">{format(row.overall)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > 8 && <button type="button" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}
        className="min-h-11 px-3 border rounded-md border-[#b9cad8] text-sm font-semibold text-[#245E94]">
        {showAll ? t(lang, 'Show first 8 organizations', 'Afficher les 8 premières organisations') : t(lang, `Show all ${rows.length} organizations`, `Afficher les ${rows.length} organisations`)}
      </button>}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={downloadMeasure} className="min-h-11 px-3 rounded-md bg-[#245E94] text-white font-semibold text-sm">
          {t(lang, 'Download this measure (CSV)', 'Télécharger cette mesure (CSV)')}
        </button>
      </div>
      {theme.id !== 'workplace' && <div className="border-t border-[#b9cad8] pt-3 text-sm">
        <h3 className="font-semibold">{t(lang, 'More evidence on GC Equity', 'Autres données sur Équité-GC')}</h3>
        <a className="underline text-[#245E94]" href={`https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/${moreEvidence.path}?lang=${lang}#${moreEvidence.anchor}`}>{moreEvidence[lang]}</a>
      </div>}
    </section>
  );
}
