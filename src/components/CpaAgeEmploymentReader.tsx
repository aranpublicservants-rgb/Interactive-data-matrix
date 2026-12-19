import { useEffect, useState } from 'react';
import type { Language } from '../types/equity';
import { t } from '../utils/i18n';
import { buildCsvFromRows, triggerCsvDownload } from '../utils/csvDownload';
import { ageTenureFiles, ageTenureSlice, parseAgeTenure } from '../utils/cpa-age-employment.mjs';

type CpaBilingualOption = readonly [id: string, en: string, fr: string];
type CpaYearOptions = {
 readonly numeric_receipt_sha256: string;
 readonly tenures: readonly CpaBilingualOption[];
 readonly groups: readonly CpaBilingualOption[];
};
type CpaReaderData = Readonly<Record<string, CpaYearOptions>>;
type CpaDisplaySlice = {
 readonly snapshot: string;
 readonly source: string;
 readonly population: string;
 readonly employment: string;
 readonly group: string;
 readonly measure: string;
 readonly rows: readonly {readonly age: string; readonly value: string | null}[];
};

const years=['2024','2023','2022','2021','2020','2019','2018','2017'];
const pins=[
 'e9999f46304391c3da6f5f765d116dfbca503f2d91feba7b994ecf2071dc646b','700575122b5b26e0ecab7998ffa98099127420baaea877f8f39ec6c71bbd16dc',
 '64e7bfd06fa5f7d65a8f177fd3aa799a1da087ebb224fe7ba7ef8b3baaf6422b','fb72a80e0c672d6c1d5ecf4be61edbe65445f322ac50a8308cf4a7b6a7f9a515',
 '4862220922864300bc568ebbf212afb1df77a11661bd4a052ddf49830d2964da','af6350879a948de6bd31234b62aa26368f4f87cefa7174e7339f3c27ad07c00f',
 'bcfbfe09de66df941341f6fe122d88c12f4c8c7868b0cc1d0b194ef72b7bc54e','ce4d66b93364068037e81d7adf8040912785358fa64c7bcd531614f68cabcc05',
];
export function CpaAgeEmploymentReader({lang,showInlineBars=false}:{lang:Language;showInlineBars?:boolean}){
 const fr=lang==='fr', L=(e:string,f:string)=>t(lang,e,f);
 const [data,setData]=useState<CpaReaderData|null>(null),[failed,setFailed]=useState(false);
 const [year,setYear]=useState('2024'),[employment,setEmployment]=useState('indeterminate'),[group,setGroup]=useState('all'),[measure,setMeasure]=useState('count');
 useEffect(()=>{
  const c=new AbortController();
  const load=(url:string)=>fetch(url,{signal:c.signal,redirect:'error'}).then(res=>{if(!res.ok)throw Error('source');return res.json();});
  Promise.all([load(ageTenureFiles.current),load(ageTenureFiles.previous),load(ageTenureFiles.history)]).then(([a,b,h])=>{
   const parsed: CpaReaderData=parseAgeTenure(a,b,h);
   if(years.some((y,i)=>parsed[y].numeric_receipt_sha256!==pins[i])) throw Error('unreviewed edition');
   if(!c.signal.aborted)setData(parsed);
  }).catch(()=>{if(!c.signal.aborted)setFailed(true);});
  return ()=>c.abort();
 },[]);
 const slice: CpaDisplaySlice|null=data?ageTenureSlice(data,year,employment,group,measure,lang):null;
 const modes: Record<string,string>={
  count:L('Employees (count)','Employés (effectif)'),
  share:L('Share of the entire covered workforce (%)','Part de l’ensemble de l’effectif visé (%)'),
  cohort_share:L('Group’s share of this age and employment cohort (%)','Part du groupe dans la cohorte d’âge et de type d’emploi (%)'),
  group_share:L('Share of all employees in this group (%)','Part de l’ensemble des employés de ce groupe (%)'),
 };
 const modeKeys=group==='all'?['count','share']:['count','cohort_share','group_share'];
 const scale=measure==='count'?Math.max(1,...(slice?.rows.flatMap(r=>r.value===null?[]:[Number(r.value)])??[])):100;
 const number=new Intl.NumberFormat(fr?'fr-CA':'en-CA',{maximumFractionDigits:2});
 const link='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/organizations.html?lang='+lang+'#tbs-age-employment-2024';
 const headers=[L('Snapshot','Date de référence'),L('Population','Population'),L('Employment type','Type d’emploi'),L('Group','Groupe'),L('Measure','Indicateur'),L('Age band','Tranche d’âge'),L('Published value','Valeur publiée'),L('Official source','Source officielle')];
 const choiceClass='mt-1 min-h-11 w-full min-w-0 rounded border p-2';
 return <section id="cpa-age-employment-composition" aria-labelledby="cpa-age-title" className="gc-card p-4 sm:p-5 space-y-3 min-w-0">
  <h3 id="cpa-age-title" className="text-lg font-bold text-[#083c6b]">{L('Age and type of employment in the core public administration','Âge et type d’emploi dans l’administration publique centrale')}</h3>
  <p>{L('These figures cover the core public administration employment equity population. They exclude students and casual employees. They do not describe the entire federal public service.','Ces chiffres portent sur l’administration publique centrale visée par l’équité en matière d’emploi. Ils excluent le personnel étudiant et occasionnel. Ils ne décrivent pas toute la fonction publique fédérale.')}</p>
  <p>{L('The 2017 to 2019 tables use one age band for 65 and older. Later tables separate ages 65 to 69 and 70 and older. The 2025 figures are not shown because the official English and French releases differ.','Les tableaux de 2017 à 2019 présentent une seule tranche de 65 ans et plus. Les tableaux suivants séparent les 65 à 69 ans des 70 ans et plus. Les chiffres de 2025 ne sont pas affichés puisque les versions officielles anglaise et française diffèrent.')}</p>
  {!data||!slice?<p role="status">{failed?L('The results could not load here. Use the existing GC Equity table below.','Impossible de charger les résultats ici. Consultez le tableau d’Équité-GC ci-dessous.'):L('Loading results…','Chargement des résultats…')}</p>:<>
   <div className="grid gap-3 sm:grid-cols-2">
    <label className="min-w-0">{headers[0]}<select className={choiceClass} value={year} onChange={e=>setYear(e.target.value)}>{years.map(y=><option key={y}>{y}</option>)}</select></label>
    <label className="min-w-0">{headers[2]}<select className={choiceClass} value={employment} onChange={e=>setEmployment(e.target.value)}>{data[year].tenures.map(([id,en,french])=><option value={id} key={id}>{fr?french:en}</option>)}</select></label>
    <label className="min-w-0">{headers[3]}<select className={choiceClass} value={group} onChange={e=>{setGroup(e.target.value);setMeasure('count');}}>{data[year].groups.map(([id,en,french])=><option value={id} key={id}>{fr?french:en}</option>)}</select></label>
    <label className="min-w-0">{headers[4]}<select className={choiceClass} value={measure} onChange={e=>setMeasure(e.target.value)}>{modeKeys.map(k=><option value={k} key={k}>{modes[k]}</option>)}</select></label>
   </div>
   <p role="status">{L('Age bands displayed: ','Tranches d’âge affichées : ')}{slice.rows.length} · {modes[measure]}</p>
   <div role="region" tabIndex={0} aria-labelledby="cpa-age-title" className="overflow-x-auto">
    <table className="w-full border-collapse text-sm">
      <caption className="text-left font-semibold">{slice.snapshot} · {slice.employment} · {slice.group} · {modes[measure]}</caption>
      <thead><tr><th scope="col" className="border-b p-2 text-left">{headers[5]}</th><th scope="col" className="border-b p-2 text-left">{headers[6]}</th></tr></thead>
      <tbody>{slice.rows.map(({age,value})=><tr key={age}><th scope="row" className="border-b p-2 text-left">{age}</th><td className="border-b p-2">{value===null?L('Not published','Non publié'):number.format(Number(value))+(measure==='count'?'':fr?' %':'%')}{showInlineBars&&value!==null&&<span aria-hidden="true" className="mt-1 block h-1.5 rounded bg-[#e6edf3]"><span className="block h-full rounded bg-[#2D6099]" style={{width:(Number(value)*100/scale)+'%'}} /></span>}</td></tr>)}</tbody>
    </table>
   </div>
   <button type="button" className="min-h-11 rounded border px-3" onClick={()=>triggerCsvDownload(
    'cpa-age-employment-'+year+'-'+employment+'-'+slice.measure+'-'+lang+'.csv',
    buildCsvFromRows(headers,slice.rows.map(({age,value})=>[slice.snapshot,slice.population,slice.employment,slice.group,slice.measure,age,value,slice.source]))
   )}>{L('Download displayed results (CSV)','Télécharger les résultats affichés (CSV)')}</button>
   <p><a className="underline" href={slice.source}>{L('Official Treasury Board source for this year','Source officielle du Conseil du Trésor pour cette année')}</a></p>
  </>}
  <p><a className="underline" href={link}>{L('Open the existing GC Equity table','Ouvrir le tableau existant d’Équité-GC')}</a></p>
 </section>;
}
