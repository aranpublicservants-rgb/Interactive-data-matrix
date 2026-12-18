import { useMemo, useState } from 'react';
import type { Language } from '../types/equity';
import { careerGcAnchor } from '../utils/career-by-service';
import { findLinkedGcTables, linkedGcSourceCount, linkedGcTableHref, linkedGcTables } from '../utils/gc-equity-table-links';
import { t } from '../utils/i18n';

export function LinkedGcEquityTables({ lang }: { lang: Language }) {
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => findLinkedGcTables(query), [query]);
  return (
    <section id="linked-gc-equity-tables" aria-labelledby="linked-gc-equity-tables-heading" className="space-y-3">
      <h3 id="linked-gc-equity-tables-heading" className="text-base font-bold text-[#173044]">
        {t(lang, 'Tables you can open on GC Equity', 'Tableaux à consulter dans Équité-GC')}
      </h3>
      <p className="text-sm">
        {t(lang,
          `Browse ${linkedGcTables.length} links to tables, with ${linkedGcSourceCount} distinct source IDs listed. They open on GC Equity; they are not inputs to the Matrix chart builder.`,
          `Parcourez ${linkedGcTables.length} liens vers des tableaux, avec ${linkedGcSourceCount} identifiants de source distincts. Ils s’ouvrent dans Équité-GC et ne sont pas des sources de données pour l’outil de création de graphiques.`
        )}
      </p>
      <p className="text-sm">
        <a className="font-semibold text-[#0a5795] underline" href={`?view=datasets&tab=surveys&lang=${lang}#${careerGcAnchor}`}>
          {t(lang, 'Use the career survey table inside the Matrix', 'Consulter le tableau du sondage sur la carrière dans la Matrice')}
        </a>
      </p>
      <label className="block">
        <span className="block text-sm font-semibold">{t(lang, 'Find a table by topic or source ID', 'Trouver un tableau par sujet ou identifiant de source')}</span>
        <input className="mt-1 min-h-11 w-full max-w-md rounded border px-3" type="search" value={query}
          onChange={event => setQuery(event.target.value)} />
      </label>
      <p role="status" className="text-sm">
        {filtered.length === 0
          ? t(lang, 'No matching tables.', 'Aucun tableau ne correspond à la recherche.')
          : t(lang,
            `${filtered.length} of ${linkedGcTables.length} tables`,
            `${filtered.length} ${filtered.length === 1 ? 'tableau' : 'tableaux'} sur ${linkedGcTables.length}`)}
      </p>
      {filtered.length > 0 && (
        <div role="region" tabIndex={0} aria-labelledby="linked-gc-equity-tables-heading" className="max-h-96 overflow-auto rounded border px-3">
          <ul className="divide-y divide-[#d3e1ed]">
            {filtered.map(row => (
              <li key={`${row.path}#${row.anchor}`} className="py-2">
                <a className="inline-flex min-h-11 items-center font-semibold text-[#0a5795] underline"
                  href={linkedGcTableHref(row, lang)}>{row[lang]}</a>
                <p className="text-xs text-[#486174]">
                  {row.ids.length > 0
                    ? <>{t(lang, 'Source IDs', 'Identifiants de source')}: {row.ids.join(', ')}</>
                    : <>{t(lang, 'Publisher', 'Organisme responsable')}: {lang === 'fr' ? row.publisherFr : row.publisherEn}</>}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
