import { useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import type { Language } from '../types/equity';
import { t } from '../utils/i18n';
import { buildCsvFromRows, triggerCsvDownload } from '../utils/csvDownload';
import type { AgeScope, AverageAgeData } from '../utils/average-age';
import {
  ageDataUrl, ageDirectoryHref, ageOriginalHref, ageScopeCodes, averageAgeCsvRows,
  filterAverageAge, nativeAgeAnchor, readAverageAge,
} from '../utils/average-age';

const ageTitle = (lang: Language) => t(lang, 'Average age by department and agency', 'Âge moyen par ministère et organisme');

function AgeSources({ lang }: { lang: Language }) {
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <a className="underline" href={ageDirectoryHref(lang)}>
        {t(lang, 'Open the GC Equity average-age table', 'Voir le tableau de l’âge moyen dans Équité-GC')}
      </a>
      <a className="underline" href={ageOriginalHref(lang)}>
        {t(lang, 'Download the original Treasury Board CSV', 'Télécharger le fichier CSV d’origine du Conseil du Trésor')}
      </a>
    </div>
  );
}

export function AverageAgeReader({ lang }: { lang: Language }) {
  const [result, setResult] = useState<{ status: 'loading' | 'error' } | { status: 'ready'; data: AverageAgeData }>({ status: 'loading' });
  useEffect(() => {
    let mounted = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      controller.abort();
      if (mounted) setResult({ status: 'error' });
    }, 8000);
    fetch(ageDataUrl, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error('Average-age data unavailable');
        return response.json();
      })
      .then(readAverageAge)
      .then(data => { if (mounted && !controller.signal.aborted) setResult({ status: 'ready', data }); })
      .catch(() => { if (mounted) setResult({ status: 'error' }); })
      .finally(() => window.clearTimeout(timeout));
    return () => { mounted = false; window.clearTimeout(timeout); controller.abort(); };
  }, []);

  return (
    <section id={nativeAgeAnchor} aria-labelledby="matrix-average-age-title" className="gc-card p-4 sm:p-5 space-y-4">
      <h3 id="matrix-average-age-title" className="text-lg font-bold text-[#083c6b]">{ageTitle(lang)}</h3>
      {result.status === 'ready' ? <AverageAgeTable data={result.data} lang={lang} /> : (
        <p role="status">{result.status === 'loading'
          ? t(lang, 'Loading the published figures…', 'Chargement des chiffres publiés…')
          : t(lang, 'The results could not load here. The GC Equity table and original download are still available.',
            'Les résultats n’ont pas pu être chargés ici. Le tableau d’Équité-GC et le fichier d’origine demeurent accessibles.')}</p>
      )}
      <AgeSources lang={lang} />
    </section>
  );
}

function AverageAgeTable({ data, lang }: { data: AverageAgeData; lang: Language }) {
  const [year, setYear] = useState(Object.keys(data[lang]).sort().at(-1)!);
  const [scope, setScope] = useState<'all' | AgeScope>('all');
  const [organization, setOrganization] = useState<{ lang: Language; name: string } | null>(null);
  const years = useMemo(() => Object.keys(data[lang]).sort().reverse(), [data, lang]);
  const possible = useMemo(() => filterAverageAge(data[lang][year] ?? [], scope, ''), [data, lang, year, scope]);
  const options = useMemo(() => [...new Set(possible.map(r => r.name))]
    .sort((a,b) => a.localeCompare(b, lang === 'fr' ? 'fr-CA' : 'en-CA')), [possible, lang]);
  const name = organization?.lang === lang && options.includes(organization.name) ? organization.name : '';
  const shown = useMemo(() => filterAverageAge(possible, 'all', name).sort((a,b) =>
    a.name.localeCompare(b.name, lang === 'fr' ? 'fr-CA' : 'en-CA') || a.scope - b.scope), [possible, name, lang]);
  const pop = t(lang, 'Workforce population', 'Population de l’effectif');
  const org = t(lang, 'Department or agency', 'Ministère ou organisme');
  const age = t(lang, 'Average age (years)', 'Âge moyen (ans)');
  const field = 'mt-1 min-h-11 w-full rounded border p-2';

  return (
    <>
      <p>{t(lang,
        'These are published average ages in years as of March 31. Core public administration and separate agency figures stay separate.',
        'Il s’agit des âges moyens publiés, en années, au 31 mars. Les résultats de l’administration publique centrale et des organismes distincts restent séparés.')}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="min-w-0"><span className="block font-semibold">{t(lang, 'March snapshot year', 'Année de référence (mars)')}</span>
          <select className={field} value={year} onChange={e => { setYear(e.target.value); setOrganization(null); }}>
            {years.map(y => <option key={y}>{y}</option>)}
          </select>
        </label>
        <label className="min-w-0"><span className="block font-semibold">{pop}</span>
          <select className={field} value={scope}
            onChange={e => { setScope(e.target.value === '0' ? 0 : e.target.value === '1' ? 1 : 'all'); setOrganization(null); }}>
            <option value="all">{t(lang, 'Show both populations separately', 'Afficher les deux populations séparément')}</option>
            <option value="0">{t(lang, 'Core public administration (CPA)', 'Administration publique centrale (APC)')}</option>
            <option value="1">{t(lang, 'Separate agencies (SA)', 'Organismes distincts (OD)')}</option>
          </select>
        </label>
        <label className="min-w-0"><span className="block font-semibold">{org}</span>
          <select className={field} value={name} onChange={e => setOrganization({ lang, name: e.target.value })}>
            <option value="">{t(lang, 'All organizations', 'Tous les organismes')}</option>
            {options.map(o => <option key={o}>{o}</option>)}
          </select>
        </label>
      </div>
      <p role="status" className="text-sm">
        {t(lang, 'Published rows:', 'Lignes publiées :')} {shown.length}
      </p>
      <div role="region" tabIndex={0} aria-labelledby="matrix-average-age-title" className="max-h-96 overflow-auto">
        <table className="w-full border-collapse text-sm">
          <caption className="text-left font-semibold">{t(lang, `March 31, ${year}`, `31 mars ${year}`)}</caption>
          <thead><tr>{[org,pop,age].map(c => <th key={c} scope="col" className="border-b p-2 text-left">{c}</th>)}</tr></thead>
          <tbody>{shown.map(r => <tr key={JSON.stringify([r.name,r.scope])}>
            <th scope="row" className="border-b p-2 text-left">{r.name}</th>
            <td className="border-b p-2">{ageScopeCodes[lang][r.scope]}</td>
            <td className="border-b p-2">{lang === 'fr' ? r.age.replace('.', ',') : r.age}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded border px-3" disabled={!shown.length}
        onClick={() => triggerCsvDownload('tbs-march-average-age-' + year + '-' + lang + '.csv',
          buildCsvFromRows([t(lang, 'Year', 'Année'),org,pop,age,t(lang,'Source ID','Identifiant de source')],
            averageAgeCsvRows(year, shown, lang)))}>
        <Download size={16} aria-hidden />{t(lang, 'Download these results (CSV)', 'Télécharger ces résultats (CSV)')}
      </button>
    </>
  );
}
