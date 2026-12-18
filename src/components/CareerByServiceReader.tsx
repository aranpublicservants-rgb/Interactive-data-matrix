import { useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import type { Language } from '../types/equity';
import { t } from '../utils/i18n';
import { buildCsvFromRows, triggerCsvDownload } from '../utils/partitionLoader';
import type { CareerData } from '../utils/career-by-service';
import { careerGcAnchor, careerJsonUrl, careerLabel, careerOptions, defaultCareerQuestion, federalCareerScope,
  filterCareer, gcEquityBase, readCareerView } from '../utils/career-by-service';

const tableHref = (lang: Language) => gcEquityBase + 'public-service-employee-survey/?lang=' + lang + '#' + careerGcAnchor;

export function CareerByServiceReader({ lang }: { lang: Language }) {
  const [result, setResult] = useState<{ status: 'loading' | 'error' } | { status: 'ready'; data: CareerData }>({ status: 'loading' });
  useEffect(() => {
    let mounted = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      controller.abort();
      if (mounted) setResult({ status: 'error' });
    }, 8000);
    fetch(careerJsonUrl, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error('GC-0067 unavailable');
        return response.json();
      })
      .then(readCareerView)
      .then(data => { if (mounted && !controller.signal.aborted) setResult({ status: 'ready', data }); })
      .catch(() => { if (mounted) setResult({ status: 'error' }); })
      .finally(() => window.clearTimeout(timeout));
    return () => { mounted = false; window.clearTimeout(timeout); controller.abort(); };
  }, []);
  if (result.status === 'ready') return <CareerByServiceTable lang={lang} data={result.data} />;
  return (
    <section id={careerGcAnchor} aria-labelledby="career-service-title" className="gc-card p-4 sm:p-5 space-y-3">
      <h3 id="career-service-title" className="text-lg font-bold text-[#083c6b]">
        {t(lang, 'Career support and promotion opportunities by years of service', 'Soutien à la carrière et possibilités de promotion selon les années de service')}
      </h3>
      <p role="status">{result.status === 'loading'
        ? t(lang, 'Loading career survey results…', 'Chargement des résultats du sondage sur la carrière…')
        : t(lang, 'The results could not load here. The GC Equity table and download are still available.', 'Les résultats n’ont pas pu être chargés ici. Le tableau et le téléchargement demeurent accessibles dans Équité-GC.')}</p>
      <a className="underline" href={tableHref(lang)}>
        {t(lang, 'Open the GC Equity table and full download', 'Voir le tableau et le téléchargement complet dans Équité-GC')}
      </a>
    </section>
  );
}

function CareerByServiceTable({ lang, data }: { lang: Language; data: CareerData }) {
  const [question, setQuestion] = useState(defaultCareerQuestion);
  const [organization, setOrganization] = useState(federalCareerScope);
  const questions = useMemo(() => careerOptions(data.rows, 0), [data]);
  const organizations = useMemo(() => careerOptions(data.rows, 1).sort((a, b) => {
    if (a[0] === federalCareerScope) return -1;
    if (b[0] === federalCareerScope) return 1;
    return careerLabel(a, lang).localeCompare(careerLabel(b, lang), lang === 'fr' ? 'fr-CA' : 'en-CA');
  }), [data, lang]);
  const rows = useMemo(() => filterCareer(data.rows, question, organization), [data, question, organization]);
  const missing = t(lang, 'Not published', 'Non publié');
  const pct = new Intl.NumberFormat(lang === 'fr' ? 'fr-CA' : 'en-CA', { style: 'percent' });
  const integer = new Intl.NumberFormat(lang === 'fr' ? 'fr-CA' : 'en-CA');
  const title = t(lang, data.titleEn, data.titleFr);

  return (
    <section id={careerGcAnchor} aria-labelledby="career-service-title" className="gc-card p-4 sm:p-5 space-y-4">
      <h3 id="career-service-title" className="text-lg font-bold text-[#083c6b]">{title}</h3>
      <p>{t(lang, data.noteEn, data.noteFr)}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="min-w-0">
          <span className="block font-semibold">{t(lang, 'Survey question', 'Question du sondage')}</span>
          <select className="mt-1 min-h-11 w-full rounded border p-2" value={question}
            onChange={event => setQuestion(event.target.value)}>
            {questions.map(pair => <option key={pair[0]} value={pair[0]}>{careerLabel(pair, lang)}</option>)}
          </select>
        </label>
        <label className="min-w-0">
          <span className="block font-semibold">{t(lang, 'Organization', 'Organisme')}</span>
          <select className="mt-1 min-h-11 w-full rounded border p-2" value={organization}
            onChange={event => setOrganization(event.target.value)}>
            {organizations.map(pair => <option key={pair[0]} value={pair[0]}>{careerLabel(pair, lang)}</option>)}
          </select>
        </label>
      </div>
      <div role="region" tabIndex={0} aria-labelledby="career-service-title" className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <caption className="text-left font-semibold">
            {careerLabel(questions.find(p => p[0] === question)!, lang)}: {careerLabel(organizations.find(p => p[0] === organization)!, lang)}
          </caption>
          <thead><tr>{data.cols.slice(2).map(col => <th key={col.en} scope="col" className="border-b p-2 text-left">{col[lang]}</th>)}</tr></thead>
          <tbody>{rows.map(row => <tr key={row[2][0]}>
            <th scope="row" className="border-b p-2 text-left">{careerLabel(row[2], lang)}</th>
            <td className="border-b p-2">{row[3] === null ? missing : pct.format(row[3] / 100)}</td>
            <td className="border-b p-2">{row[4] === null ? missing : integer.format(row[4])}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded border px-3"
          onClick={() => triggerCsvDownload('gc-0067-career-by-service-' + lang + '.csv',
            buildCsvFromRows(data.cols.map(c => c[lang]), rows.map(r => [
              careerLabel(r[0], lang), careerLabel(r[1], lang), careerLabel(r[2], lang), r[3], r[4],
            ])))}>
          <Download size={16} aria-hidden />{t(lang, 'Download these results (CSV)', 'Télécharger ces résultats (CSV)')}
        </button>
        <a className="underline" href={tableHref(lang)}>
          {t(lang, 'Open the GC Equity table and full download', 'Voir le tableau et le téléchargement complet dans Équité-GC')}
        </a>
        <a className="underline" href={data.sourceUrl}>
          {t(lang, 'Treasury Board Secretariat: original bilingual survey CSV', 'Secrétariat du Conseil du Trésor : fichier CSV bilingue original du sondage')}
        </a>
      </div>
    </section>
  );
}
