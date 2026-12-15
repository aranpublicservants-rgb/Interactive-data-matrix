import {useEffect, useMemo, useState} from 'react';
import type {Language} from '../types/equity';
import {t} from '../utils/i18n';
import {getWorkload, WORKLOAD_ORIGIN, WORKLOAD_SOURCE_PATH} from '../utils/workload';
import type {WorkloadData, WorkloadQuestion} from '../utils/workload';

const canonical = (lang: Language) => `${WORKLOAD_ORIGIN}/GC-Equity-Equite-GC/public-service-employee-survey/?lang=${lang}#pses-2022-23-workload`;
const labels = {
  Q17: {
    en: 'Finishing assigned work during regular hours',
    fr: 'Accomplissement du travail assigné pendant les heures normales',
    answerEn: 'Always or almost always, or often',
    answerFr: 'Toujours ou presque toujours, ou souvent',
  },
  Q72b: {
    en: 'Stress caused by a heavy workload',
    fr: 'Stress causé par une lourde charge de travail',
    answerEn: 'To a large or very large extent',
    answerFr: 'Dans une grande ou une très grande mesure',
  },
};
export function WorkloadComparison({lang}: {lang: Language}) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<WorkloadData>();
  const [failed, setFailed] = useState(false);
  const [question, setQuestion] = useState<WorkloadQuestion>('Q17');
  const [sort, setSort] = useState('name');
  const [search, setSearch] = useState('');
  const [all, setAll] = useState(false);
  const li = lang === 'fr' ? 1 : 0;
  const locale = lang === 'fr' ? 'fr-CA' : 'en-CA';
  const fmt = useMemo(()=>new Intl.NumberFormat(locale),[locale]);
  const pct = useMemo(()=>new Intl.NumberFormat(locale,{style:'percent'}),[locale]);
  const gap = useMemo(()=>new Intl.NumberFormat(locale,{signDisplay:'exceptZero'}),[locale]);
  useEffect(() => {
    if (!open || data || failed) return;
    const ac = new AbortController();
    getWorkload(ac.signal).then(d=>{if(!ac.signal.aborted)setData(d);}).catch(()=>{if(!ac.signal.aborted)setFailed(true);});
    return ()=>ac.abort();
  },[open,data,failed]);
  const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const federal = data?.federalReference[question];
  const rows = useMemo(() => (data?.rows ?? []).filter(row=>row.organizationName.some(name=>norm(name).includes(norm(search.trim()))))
    .sort((a,b)=>{
      if (sort !== 'name') {
        const delta = a[question].publishedPercent-b[question].publishedPercent;
        if (delta) return sort === 'high' ? -delta : delta;
      }
      return a.organizationName[li].localeCompare(b.organizationName[li],locale);
    }),[data,li,locale,question,search,sort]);
  const download = () => {
    if (!federal || !data) return;
    const h = ['source','period','question','response_en','response_fr','scope','organization_code','organization_en','organization_fr','published_percent','rounded_response_count','federal_percent','organization_minus_federal_pp','source_url'];
    const shared = ['GC-0053','2022-23',question,labels[question].answerEn,labels[question].answerFr];
    const src = WORKLOAD_ORIGIN+WORKLOAD_SOURCE_PATH;
    const f = [...shared,'federal','0',...data.federalReference.name,federal.publishedPercent,federal.publishedRoundedResponseCount,federal.publishedPercent,'',src];
    const csv = [h,f,...rows.map(row=>[...shared,'organization',row.organizationCode,...row.organizationName,row[question].publishedPercent,row[question].publishedRoundedResponseCount,federal.publishedPercent,row[question].publishedPercent-federal.publishedPercent,src])]
      .map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(',')).join('\r\n');
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    a.download=`gc-equity-workload-2022-23-${question}-${lang}.csv`;
    document.body.append(a); a.click(); a.remove();
    window.setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  return <details onToggle={e=>setOpen(e.currentTarget.open)} className="border-t-2 border-[#B23844] pt-3 text-sm">
    <summary className="cursor-pointer min-h-11 font-semibold text-[#245E94]">
      {t(lang,'Workload and stress by organization','Charge de travail et stress par organisation')}
    </summary>
    {open && <section aria-label={t(lang,'Workload and stress results','Résultats sur la charge de travail et le stress')} className="space-y-3">
      <h3 className="font-display font-bold">{t(lang,'2022 to 2023 Public Service Employee Survey','Sondage auprès des fonctionnaires fédéraux de 2022-2023')}</h3>
      <p>{t(lang,'This table covers 66 organizations with published results for both questions. Use the filters below. The Matrix filters above do not change this section.', 'Ce tableau couvre 66 organisations qui ont des résultats publiés pour les deux questions. Utilisez les filtres ci-dessous. Les filtres de la matrice ci-dessus ne changent pas cette section.')}</p>
      {!data && <p role="status">{failed ? t(lang,'The verified figures could not load here. Open the Survey Explorer to see the source table.','Les résultats vérifiés n’ont pas pu être chargés ici. Consultez le tableau source dans l’explorateur du sondage.') : t(lang,'Loading the published survey results…','Chargement des résultats publiés du sondage…')}</p>}
      {!!data && !!federal && <>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="font-semibold">{t(lang,'Survey question','Question du sondage')}
            <select value={question} onChange={e=>{setQuestion(e.target.value==='Q72b'?'Q72b':'Q17');setAll(false);}} className="w-full min-h-11 border border-[#b9cad8] rounded-md px-2">
              {(['Q17','Q72b'] as const).map(q=><option key={q} value={q}>{labels[q][lang]}</option>)}
            </select>
          </label>
          <label className="font-semibold">{t(lang,'Find an organization','Trouver une organisation')}
            <input type="search" value={search} onChange={e=>{setSearch(e.target.value);setAll(false);}} className="w-full min-h-11 border border-[#b9cad8] rounded-md px-2" />
          </label>
          <label className="font-semibold">{t(lang,'Sort results','Trier les résultats')}
            <select value={sort} onChange={e=>{setSort(e.target.value);setAll(false);}} className="w-full min-h-11 border border-[#b9cad8] rounded-md px-2">
              <option value="name">{t(lang,'Name','Nom')}</option><option value="high">{t(lang,'Highest value first','Valeur la plus élevée en premier')}</option><option value="low">{t(lang,'Lowest value first','Valeur la plus faible en premier')}</option>
            </select>
          </label>
        </div>
        <div className="rounded-md bg-[#eaf3fb] p-2">
          <p>{labels[question][lang]}: {t(lang,labels[question].answerEn,labels[question].answerFr)}</p>
          <p aria-live="polite"><strong>{data.federalReference.name[li]}: {pct.format(federal.publishedPercent / 100)}</strong> · {fmt.format(federal.publishedRoundedResponseCount)} {t(lang,'rounded responses','réponses (nombre arrondi)')}</p>
        </div>
        <p>{t(lang,'The federal result was published separately. The gap is the organization’s result minus the federal result for the same question. These are rounded survey results, not workforce counts or a test of significance.', 'Le résultat fédéral a été publié séparément. L’écart correspond au résultat de l’organisation moins le résultat fédéral pour la même question. Les résultats du sondage sont arrondis. Ils ne correspondent pas à l’effectif et ne constituent pas un test de signification.')}</p>
        <p aria-live="polite">{t(lang,`${rows.length} organizations match.`,`${rows.length} organisations correspondent.`)}</p>
        <table className="w-full table-fixed text-xs sm:text-sm">
          <caption className="sr-only">{labels[question][lang]}</caption>
          <thead className="bg-[#eaf3fb]"><tr>
            <th scope="col" className="w-1/2 text-left p-1.5">{t(lang,'Organization','Organisation')}</th>
            <th scope="col" className="text-right p-1.5 break-words">{t(lang,'Published result','Résultat publié')}</th>
            <th scope="col" className="text-right p-1.5 break-words">{t(lang,'Gap vs federal (pts)','Écart au fédéral (pts)')}</th>
          </tr></thead>
          <tbody>{rows.slice(0,all?rows.length:8).map(row=>{
            const d=row[question];return <tr key={row.organizationCode} className="border-b border-[#d8e6f1]">
              <th scope="row" className="p-1.5 font-normal text-left [overflow-wrap:anywhere]">{row.organizationName[li]}</th>
              <td className="p-1.5 text-right tabular-nums [overflow-wrap:anywhere]">{pct.format(d.publishedPercent/100)}<br/>{fmt.format(d.publishedRoundedResponseCount)} {t(lang,'responses','réponses')}</td>
              <td className="p-1.5 text-right tabular-nums">{gap.format(d.publishedPercent-federal.publishedPercent)}</td>
            </tr>;
          })}</tbody>
        </table>
        <div className="flex flex-wrap gap-2">
          {rows.length>8 && <button type="button" aria-expanded={all} onClick={()=>setAll(!all)} className="min-h-11 rounded-md px-3 border border-[#b9cad8] font-semibold">
            {all?t(lang,'Show first 8 organizations','Afficher les 8 premières organisations'):t(lang,`Show all ${rows.length} organizations`,`Afficher les ${rows.length} organisations`)}
          </button>}
          <button onClick={download} type="button" className="min-h-11 rounded-md px-3 bg-[#245E94] text-white font-semibold">
            {t(lang,'Download matching results and federal reference (CSV)','Télécharger les résultats correspondants et le résultat fédéral (CSV)')}
          </button>
        </div>
      </>}
      <a href={canonical(lang)} className="text-[#245E94] underline">{t(lang,'Source and survey details in Survey Explorer','Source et détails dans l’explorateur du sondage')}</a>
    </section>}
  </details>;
}
