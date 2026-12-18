import { useEffect, useState } from 'react';
import type { Language } from '../types/equity';
import { t } from '../utils/i18n';
import { buildCsvFromRows, triggerCsvDownload } from '../utils/partitionLoader';
import { parseSleCsv, sleAnchor, sleCsv, sleReports, sleRowsFor, sleSkills, type SleRecord, type SleSkill } from '../utils/sle-pass-rates';

const skillLabels = { Oral: 'Oral', Reading: 'Lecture', Writing: 'Écriture' };
export function SlePassRatesReader({ lang }: { lang: Language }) {
  const [records,setRecords] = useState<SleRecord[] | null>(null);
  const [failed,setFailed] = useState(false);
  const [skill,setSkill] = useState<SleSkill>('Oral');
  const fr = lang === 'fr';
  const L = (en: string, french: string) => t(lang,en,french);
  useEffect(() => {
    const controller = new AbortController();
    fetch(sleCsv,{signal:controller.signal}).then(response => {
      if (!response.ok) throw Error('PSC data unavailable');
      return response.text();
    }).then(text => {
      const parsed = parseSleCsv(text);
      if (!controller.signal.aborted) setRecords(parsed);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  },[]);
  const rows = records ? sleRowsFor(records,skill) : [];
  const skillLabel = fr ? skillLabels[skill] : skill;
  const report = sleReports[lang];
  const period = L('2022 to 2025','2022 à 2025');
  const integer = new Intl.NumberFormat(fr?'fr-CA':'en-CA');
  const decimals = new Intl.NumberFormat(fr?'fr-CA':'en-CA',{maximumFractionDigits:3});
  const headers = [
    L('Skill','Compétence'), L('Language tested','Langue du test'), L('Tests analyzed','Tests analysés'),
    L('Level B (%)','Niveau B (%)'), L('Level C (%)','Niveau C (%)'), L('Period','Période'),
    L('Administration','Administration'), L('Population and unit','Population et unité'), L('Official source','Source officielle'),
  ];
  return <section id={sleAnchor} className="gc-card p-4 sm:p-5 space-y-4" aria-labelledby="psc-sle-title">
    <h3 id="psc-sle-title" className="text-lg font-bold text-[#083c6b]">{L('Second-language test results','Résultats des tests de langue seconde')}</h3>
    <p>{L('Compare the share of tests that reached each level by language tested. These are tests, not unique candidates. The language shown is the test language, not a person’s first official language. Levels B and C are thresholds, not parts of a total.', 'Comparez la part des tests qui ont atteint chaque niveau selon la langue du test. Il s’agit de tests, pas de personnes distinctes. La langue affichée est celle du test, non la première langue officielle. Les niveaux B et C sont des seuils, non des parts d’un total.')}</p>
    {!records ? <p role="status">{failed ? L('The results could not load here. The Staffing table and official report remain available below.','Impossible de charger les résultats ici. Le tableau sur la dotation et le rapport officiel demeurent accessibles ci-dessous.') : L('Loading results…','Chargement des résultats…')}</p> : <>
      <label className="block max-w-xs font-semibold">{headers[0]}
        <select className="mt-1 min-h-11 w-full rounded border p-2" value={skill} onChange={e => {
          const next = sleSkills.find(s => s === e.target.value);
          if(next) setSkill(next);
        }}>{sleSkills.map(s => <option key={s} value={s}>{fr ? skillLabels[s] : s}</option>)}</select>
      </label>
      <div role="region" tabIndex={0} aria-labelledby="psc-sle-title" className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <caption className="text-left font-semibold">{skillLabel} · {period}</caption>
          <thead><tr>{headers.slice(1,5).map(h => <th key={h} scope="col" className="border-b p-2 text-left">{h}</th>)}</tr></thead>
          <tbody>{rows.map(r => <tr key={r.language}>
            <th scope="row" className="border-b p-2 text-left">{fr ? r.languageFr : r.language}</th>
            <td className="border-b p-2">{integer.format(Number(r.count))}</td>
            {[r.b,r.c].map((value,index) => <td key={index} className="border-b p-2 min-w-20">
              {decimals.format(Number(value))}{fr?' %':'%'}
              <span aria-hidden="true" className="block mt-1 h-1.5 rounded bg-[#e6edf3]"><span className="block h-full rounded bg-[#2D6099]" style={{width:value+'%'}} /></span>
            </td>)}
          </tr>)}</tbody>
        </table>
      </div>
      <p className="text-sm">{headers[6]}: {fr ? rows[0].modeFr : rows[0].modeEn}</p>
      <button type="button" className="inline-flex min-h-11 items-center rounded border px-3" onClick={() => triggerCsvDownload(
        'psc-sle-'+skill.toLowerCase()+'-'+lang+'.csv',buildCsvFromRows(headers,rows.map(r=>[
          skillLabel,fr?r.languageFr:r.language,r.count,r.b,r.c,period,fr?r.modeFr:r.modeEn,fr?r.populationFr:r.populationEn,report,
        ])))}>{L('Download these results (CSV)','Télécharger ces résultats (CSV)')}</button>
    </>}
    <p className="flex flex-wrap gap-3 text-sm">
      <a className="underline" href={report}>{L('Public Service Commission: 2025–26 annual report','Commission de la fonction publique : rapport annuel 2025-2026')}</a>
      <a className="underline" href={'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/staffing.html?lang='+lang+'#second-language-testing'}>{L('GC Equity Staffing table and source notes','Tableau et notes sur la source de la dotation dans Équité-GC')}</a>
    </p>
  </section>;
}
