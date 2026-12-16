import { useId, useState } from 'react';
import type { DepartmentRecord, IdentityGroupKey, Language } from '../types/equity';
import { IDENTITY_GROUPS, getGroupLabel, t } from '../utils/i18n';
import { chartCsv, chartMeasures, chartRows, chartSvg, hasPublishedChartRows, maxChartOrganizations, starterIds } from '../utils/chartBuilder';
import type { ChartMeasure } from '../utils/chartBuilder';

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = filename; document.body.append(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function pngFromSvg(svg: string): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('SVG decode failed'));
      image.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth * 2;
    canvas.height = image.naturalHeight * 2;
    const context = canvas.getContext('2d');
    if (!context || !canvas.width || !canvas.height) throw new Error('Canvas unavailable');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(blob => blob && blob.type === 'image/png'
        ? resolve(blob) : reject(new Error('PNG encoding failed')), 'image/png');
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function CreateChart({ departments, lang, initialGroup }: { departments: DepartmentRecord[]; lang: Language; initialGroup: IdentityGroupKey }) {
  const uid = useId();
  const fr = lang === 'fr', locale = fr ? 'fr-CA' : 'en-CA';
  const label = (en: string, french: string) => t(lang,en,french);
  const [measure, setMeasure] = useState<ChartMeasure>('pses_q65');
  const [group, setGroup] = useState<IdentityGroupKey>(initialGroup);
  const [dots, setDots] = useState(false);
  const [ids, setIds] = useState(starterIds);
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [query,setQuery] = useState('');
  const [pngState, setPngState] = useState<'idle' | 'saving' | 'error'>('idle');
  const selected = chartMeasures.find(x => x.id === measure)!;
  const title = label(selected.en,selected.fr);
  const missing = label('Not available in this view','Non disponible dans cette vue');
  const respondent = group === 'all' ? label('All survey respondents','Ensemble des personnes répondantes') : getGroupLabel(group,lang);
  const survey = label('2024 Public Service Employee Survey','Sondage auprès des fonctionnaires fédéraux de 2024');
  const context = survey + ' · ' + respondent;
  const source = 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/public-service-employee-survey/?lang=' + lang;
  const fmt = new Intl.NumberFormat(locale);
  const rows = chartRows(departments,ids,measure,group,lang);
  const hasPublishedRows = hasPublishedChartRows(rows);
  const makeSvg = () => chartSvg(rows, title, context + ' · ' + label('Source: GC Equity Survey Explorer','Source : Explorateur du sondage Équité-GC'), missing, dots, locale);
  const savePng = async () => {
    setPngState('saving');
    try {
      download(await pngFromSvg(makeSvg()), 'gc-equity-chart-2024.png');
      setPngState('idle');
    } catch {
      setPngState('error');
    }
  };
  const names = departments.filter(d => (!selectedOnly || ids.includes(d.id)) &&
    [d.name,d.nameFr,d.acronym].some(s=>s?.toLocaleLowerCase(locale).includes(query.trim().toLocaleLowerCase(locale))));
  const toggle = (id: string) => setIds(prev => prev.includes(id) ? prev.filter(x=>x!==id) : prev.length < maxChartOrganizations ? [...prev,id] : prev);
  const labelClass = 'block text-sm font-semibold text-[#173044]';
  const control = 'mt-1 min-h-11 w-full rounded-md border border-[#9fb6c6] bg-white px-2 text-[#173044]';
  const button = 'min-h-11 rounded-md border border-[#245E94] bg-white px-3 py-2 text-sm font-semibold text-[#173044] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#245E94] disabled:opacity-50 aria-pressed:bg-[#245E94] aria-pressed:text-white';
  return <section aria-labelledby={uid+'-title'} className="min-w-0 rounded-md border border-[#b9cad8] border-t-2 border-t-[#B23844] bg-white p-4 space-y-4">
    <div>
      <h2 id={uid+'-title'} className="text-xl font-semibold">{label('Create a chart','Créer un graphique')}</h2>
      <p>{label('Start with three organizations, then change the question, group or organizations. Compare the same survey question across organizations.','Commencez avec trois organismes, puis changez la question, le groupe ou les organismes. Comparez la même question du sondage entre les organismes.')}</p>
    </div>
    <div className="flex flex-wrap gap-2" role="group" aria-label={label('Starter questions','Questions de départ')}>
      {chartMeasures.map(m=><button className={button} type="button" key={m.id} aria-pressed={measure===m.id} onClick={()=>setMeasure(m.id)}>{label(m.en,m.fr)}</button>)}
    </div>
    <div className="grid gap-3 sm:grid-cols-3">
      <label className={labelClass}>{label('Measure','Mesure')}<select className={control} value={measure} onChange={e=>setMeasure(e.target.value as ChartMeasure)}>{chartMeasures.map(m=><option key={m.id} value={m.id}>{label(m.en,m.fr)}</option>)}</select></label>
      <label className={labelClass}>{label('Employee group','Groupe de personnel')}<select className={control} value={group} onChange={e=>setGroup(e.target.value as IdentityGroupKey)}>{IDENTITY_GROUPS.map(g=><option key={g.key} value={g.key}>{g.key==='all'?label('All survey respondents','Ensemble des personnes répondantes'):getGroupLabel(g.key,lang)}</option>)}</select></label>
      <label className={labelClass}>{label('Chart type','Type de graphique')}<select className={control} value={dots?'dots':'bars'} onChange={e=>setDots(e.target.value==='dots')}><option value="bars">{label('Horizontal bars','Barres horizontales')}</option><option value="dots">{label('Dot plot','Diagramme à points')}</option></select></label>
    </div>
    <details className="rounded-md border border-[#b9cad8] p-2">
      <summary className="min-h-11 cursor-pointer py-2 font-semibold">{label('Choose organizations (up to 6)','Choisir les organismes (maximum de 6)')}</summary>
      <label className={labelClass}>{label('Find an organization','Trouver un organisme')}<input type="search" className={control} value={query} onChange={e=>setQuery(e.target.value)} /></label>
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={selectedOnly} onChange={e=>setSelectedOnly(e.target.checked)} />{label("Show selected organizations only","Afficher seulement les organismes sélectionnés")}</label>
      <fieldset className="mt-2">
        <legend>{label('Selected organizations','Organismes sélectionnés')} ({ids.length}/{maxChartOrganizations})</legend>
        {names.map(d=>
          <label key={d.id} className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={ids.includes(d.id)} disabled={ids.length===maxChartOrganizations&&!ids.includes(d.id)} onChange={()=>toggle(d.id)} /><span className="break-words">{fr ? d.nameFr || d.name : d.name}</span></label>)}
        {names.length===0&&<p role="status">{label('No organizations match.','Aucun organisme ne correspond.')}</p>}
      </fieldset>
    </details>
    <div>
      <h3 className="font-semibold">{title}</h3>
      <p>{context}</p>
      <p>{label(selected.enNote,selected.frNote)}</p>
      <p className="text-sm">{label('The number of respondents can differ by organization. A missing result is not zero. The chart does not show cause and effect.','Le nombre de personnes répondantes peut varier selon l’organisme. Un résultat manquant ne vaut pas zéro. Le graphique ne montre pas de relation de cause à effet.')}</p>
      <a className="inline-flex min-h-11 items-center underline" href={source}>{label('Survey explorer and source notes','Explorateur du sondage et notes sur les sources')}</a>
    </div>
    {rows.length===0?<p role="status">{label('Choose at least one organization.','Choisissez au moins un organisme.')}</p>:<>
      {!hasPublishedRows ? <p role="status">{label('No chart is available for this selection. You can still download the table data.','Aucun graphique n’est disponible pour cette sélection. Vous pouvez tout de même télécharger les données du tableau.')}</p> : <div aria-hidden="true" className="space-y-2">
        <div className="flex justify-between text-sm"><span>0 %</span><span>100 %</span></div>
        {rows.map(r=><div key={r.id} className="min-w-0"><p className="break-words text-sm">{r.label} · {r.value===null?missing:fmt.format(r.value)+' %'}</p>
          {r.value!==null&&<div className="relative mx-1 h-3 rounded bg-[#eaf3fb]">{dots?
            <span className="absolute top-0 h-3 w-3 -translate-x-1/2 rounded-full bg-[#245E94]" style={{left:r.value+'%'}} />:
            <span className="block h-3 rounded bg-[#245E94]" style={{width:r.value+'%'}} />}</div>}
        </div>)}
      </div>}
      <table className="w-full table-fixed text-sm">
        <caption className="text-start font-semibold">{label('Chart data','Données du graphique')}</caption>
        <thead><tr><th scope="col" className="w-2/3 text-start">{label('Organization','Organisme')}</th><th scope="col" className="text-start">{label('Result','Résultat')}</th></tr></thead>
        <tbody>{rows.map(r=><tr key={r.id} className="border-b border-[#b9cad8]"><th scope="row" className="break-words py-2 text-start">{r.label}</th><td className="break-words">{r.value===null?missing:fmt.format(r.value)+' %'}</td></tr>)}</tbody>
      </table>
      <div className="flex flex-wrap gap-2">
        <button className={button} type="button" onClick={()=>download(new Blob([chartCsv(rows,measure,group,source)], { type: 'text/csv;charset=utf-8' }), 'gc-equity-chart-2024.csv')}>{label('Download chart data (CSV)','Télécharger les données (CSV)')}</button>
        <button className={button} type="button" disabled={!hasPublishedRows} onClick={()=>download(new Blob([makeSvg()], { type: 'image/svg+xml' }), 'gc-equity-chart-2024.svg')}>{label('Download chart (SVG)','Télécharger le graphique (SVG)')}</button>
        <button className={button} type="button" disabled={!hasPublishedRows || pngState === 'saving'} onClick={savePng}>{label('Download chart (PNG)','Télécharger le graphique (PNG)')}</button>
      </div>
      {pngState === 'error' && <p role="status">{label('The PNG could not be saved. Try again or download the SVG.','Le fichier PNG n’a pas pu être enregistré. Réessayez ou téléchargez le fichier SVG.')}</p>}
    </>}
  </section>;
}
