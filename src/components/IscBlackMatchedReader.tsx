import { useEffect, useState } from 'react';
import type { Language } from '../types/equity';
import { t } from '../utils/i18n';
import { buildCsvFromRows, triggerCsvDownload } from '../utils/csvDownload';
import { adaptGc0077Matched, GC0077_MATCHED_SOURCE } from '../utils/gc0077-matched.mjs';

const PINNED='https://raw.githubusercontent.com/aranpublicservants-rgb/GC-Equity-Equite-GC/961708145d9dbc21ae4d7780fc92c0cb85b56096/isc/data/isc-black-matched-comparisons.json';
const labels={
 Q58:['Experienced harassment','Ont subi du harcèlement'],
 Q65:['Experienced discrimination','Ont subi de la discrimination'],
 Q84:['Requested workplace accommodation','Ont demandé des mesures d’adaptation'],
 Q24:['Feel safe speaking about racism','Se sentent à l’aise de parler de racisme'],
 Q42:['Feel able to start formal recourse without fear of reprisal','S’estiment en mesure d’entamer un recours officiel sans crainte de représailles'],
 Q81:['Describe their workplace as psychologically healthy','Décrivent leur milieu de travail comme sain sur le plan psychologique'],
} as const;
type Row=ReturnType<typeof adaptGc0077Matched>[number];
export function IscBlackMatchedReader({lang}:{lang:Language}){
 const fr=lang==='fr', L=(en:string,french:string)=>t(lang,en,french);
 const [data,setData]=useState<Row[]|null>(null),[failed,setFailed]=useState(false),[q,setQ]=useState<keyof typeof labels>('Q65');
 useEffect(()=>{
  const c=new AbortController();
  fetch(PINNED,{signal:c.signal,redirect:'error'}).then(r=>{if(!r.ok)throw Error('source');return r.json();})
   .then(raw=>{const matched=adaptGc0077Matched(raw);if(!c.signal.aborted)setData(matched);})
   .catch(()=>{if(!c.signal.aborted)setFailed(true);});
  return ()=>c.abort();
 },[]);
 const rows=data?.filter(r=>r.questionId===q)??[], first=rows[0];
 const question=first?(fr?first.questionFR:first.questionEN):'';
 const response=first?(fr?first.responseFR:first.responseEN):'';
 const headers=[L('Survey year','Année du sondage'),L('Question code','Code de question'),L('Question','Question'),L('Published answer','Réponse publiée'),L('Respondent group','Groupe de répondants'),L('Published result (%)','Résultat publié (%)'),L('Rounded response base','Base de réponses arrondie'),L('Source ID','Identifiant de source'),L('Official source','Source officielle')];
 const n=new Intl.NumberFormat(fr?'fr-CA':'en-CA');
 const native=new URL(GC0077_MATCHED_SOURCE.canonicalReader);native.searchParams.set('lang',lang);native.hash='matched-workplace-comparisons';
 return <section id="isc-black-matched-survey" className="gc-card p-4 sm:p-5 space-y-3" aria-labelledby="isc-black-matched-title">
  <h3 id="isc-black-matched-title" className="text-lg font-bold text-[#083c6b]">{L('What Black employees reported at ISC','Ce que le personnel noir a déclaré à SAC')}</h3>
  <p>{L('Compare published answers to the same 2024 Public Service Employee Survey question. The public service comparison includes ISC. “Not Black” does not mean “White.” These are rounded survey response bases, not employee headcounts or complaint counts. Differences are descriptive.','Comparez les réponses publiées à une même question du Sondage auprès des fonctionnaires fédéraux de 2024. La comparaison pour la fonction publique comprend SAC. « Non Noir » ne signifie pas « Blanc ». Il s’agit de bases de réponses arrondies, et non d’effectifs ou de nombres de plaintes. Les écarts sont descriptifs.')}</p>
  {!first?<p role="status">{failed?L('The comparison could not load here. The original ISC reader remains available below.','La comparaison ne s’est pas chargée. L’explorateur original de SAC demeure accessible ci-dessous.'):L('Loading published comparisons…','Chargement des comparaisons publiées…')}</p>:<>
   <label className="block max-w-xl font-semibold">{headers[2]}
    <select className="mt-1 min-h-11 w-full rounded border p-2" value={q} onChange={e=>{const key=e.target.value as keyof typeof labels;if(Object.hasOwn(labels,key))setQ(key);}}>
     {(Object.keys(labels) as (keyof typeof labels)[]).map(k=><option key={k} value={k}>{labels[k][fr?1:0]}</option>)}
    </select>
   </label>
   <p>{question}</p>
   <div role="region" tabIndex={0} aria-labelledby="isc-black-matched-title" className="overflow-x-auto">
    <table className="w-full border-collapse text-sm">
      <caption className="text-left font-semibold">{labels[q][fr?1:0]} · 2024 · {response}</caption>
      <thead><tr>{headers.slice(4,7).map(label=><th scope="col" key={label} className="border-b p-2 text-left">{label}</th>)}</tr></thead>
      <tbody>{rows.map(r=><tr key={r.id}>
       <th scope="row" className="border-b p-2 text-left">{fr?r.groupFR:r.groupEN}</th>
       <td className="border-b p-2">{n.format(r.percentage)}{fr?' %':'%'}</td>
       <td className="border-b p-2">{n.format(r.roundedResponseBase)}</td>
      </tr>)}</tbody>
    </table>
   </div>
   <button type="button" className="min-h-11 rounded border px-3" onClick={()=>triggerCsvDownload(
    'isc-black-pses-2024-'+q.toLowerCase()+'-'+lang+'.csv',buildCsvFromRows(headers,rows.map(r=>[
      r.year,r.questionId,question,response,fr?r.groupFR:r.groupEN,r.percentage,r.roundedResponseBase,r.sourceId,GC0077_MATCHED_SOURCE.official,
    ])))}>{L('Download displayed results (CSV)','Télécharger les résultats affichés (CSV)')}</button>
  </>}
  <div className="flex flex-wrap gap-3 text-sm">
   <a className="underline" href={native.href}>{L('Open the original ISC survey results','Ouvrir les résultats d’origine du sondage de SAC')}</a>
   <a className="underline" href={GC0077_MATCHED_SOURCE.official}>{L('Official source: 2024 Public Service Employee Survey (GC-0077, large CSV)','Source officielle : Sondage auprès des fonctionnaires fédéraux de 2024 (GC-0077, fichier CSV volumineux)')}</a>
  </div>
 </section>;
}
