import { useState } from 'react';
import raw from '../data/tbsEquity2013.json';
import type { Language } from '../types/equity';

type HistoricalRow = (string | number | null)[];
type HistoricalTable = {
  table_id: number; dimension: string; page_start: number; page_end: number;
  columns: string[]; rows: HistoricalRow[];
  row_metadata: { id: string; label_fr: string; row_kind: string; parent_subtotal?: string }[];
};
const tables = raw.tables as HistoricalTable[];
const groups = [
  {key:'women',en:'Women',fr:'Femmes'},
  {key:'indigenous',en:'Indigenous Peoples',fr:'Autochtones'},
  {key:'disability',en:'Persons with disabilities',fr:'Personnes en situation de handicap'},
  {key:'visible_minority',en:'Racialized employees (published visible minority group)',fr:'Personnes racisées (groupe publié des minorités visibles)'},
];
const tableNames: Record<string,[string,string]> = {
  department:['Departments and agencies','Ministères et organismes'],
  region:['Geographic regions','Régions géographiques'],
  occupation:['Occupational categories','Catégories professionnelles'],
  salary:['Salary bands (nominal CAD)','Tranches salariales (CAD nominaux)'],
  staffing_flows:['Hiring, promotions and separations','Embauches, promotions et cessations d’emploi'],
  age:['Age groups','Groupes d’âge'],
};
export function HistoricalEquity2013({lang}:{lang:Language}) {
  const fr=lang==='fr';
  const [tableId,setTableId]=useState(1);
  const [group,setGroup]=useState('women');
  const [query,setQuery]=useState('');
  const table=tables.find(t=>t.table_id===tableId)!;
  const groupLabel=groups.find(g=>g.key===group)!;
  const labelCol=table.table_id===1?1:0;
  const pick=(row:HistoricalRow,key:string)=>row[table.columns.indexOf(key)] ?? null;
  const showDistribution=table.columns.includes(group+'_pct_of_group');
  const flow=table.table_id===5;
  const pageFor=(row:HistoricalRow,meta:HistoricalTable['row_metadata'][number])=>table.table_id===1?Number(row[0]):table.table_id===4?(Number(meta.id.slice(-3))<=13?13:14):table.page_start;
  const selected=table.rows.map((row,i)=>({row,meta:table.row_metadata[i]})).filter(({row,meta})=>[String(row[labelCol]),meta.label_fr].join(' ').toLocaleLowerCase().includes(query.toLocaleLowerCase().trim()));
  const fmt=(v:string|number|null,percent=false)=>v===null?'*':typeof v==='number'?v.toLocaleString(fr?'fr-CA':'en-CA',{maximumFractionDigits:percent?1:0,minimumFractionDigits:percent?1:0})+(percent?'%':''):v;
  const csvCell=(v:string|number|null)=>'"'+String(v===null?'*':v).replace(/"/g,'""')+'"';
  function download(){
    const headers=['table_id','dimension','printed_page_start','printed_page_end','source_row_id','row_kind','parent_subtotal','label_en','label_fr','snapshot_or_period','group','all_count',...(showDistribution?['all_pct_of_population']:[]),'group_count','group_pct_of_row',...(showDistribution?['group_pct_of_group']:[]),'source_url'];
    const rows=selected.map(({row,meta})=>[table.table_id,table.dimension,pageFor(row,meta),pageFor(row,meta),meta.id,meta.row_kind,meta.parent_subtotal??'',row[labelCol],meta.label_fr,tableId===5?'2012-04-01/2013-03-31':'2013-03-31',group,pick(row,'all_count'),...(showDistribution?[pick(row,'all_pct_of_population')]:[]),pick(row,group+'_count'),pick(row,group+'_pct_of_row'),...(showDistribution?[pick(row,group+'_pct_of_group')]:[]),fr?raw.source.url_fr:raw.source.url_en]);
    const blob=new Blob(['\uFEFF'+[headers,...rows].map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='tbs-ee-2012-13-'+table.dimension+'-'+group+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <section className="gc-card overflow-hidden" aria-labelledby="historical-ee-2013" id="historical-2013">
    <div className="p-4 border-b border-[#d3e1ed] bg-[#f1f6f9]">
      <h3 id="historical-ee-2013" className="font-display text-base font-bold text-[#173044]">{fr?'Équité en matière d’emploi : données historiques de 2012-2013':'Employment equity: historical data for 2012–2013'}</h3>
      <p className="mt-2 text-sm">{fr?'Administration publique centrale. Effectif au 31 mars 2013; mouvements de personnel pour l’exercice 2012-2013. Les organisations historiques ne sont pas assimilées aux organisations actuelles.':'Core public administration. Workforce at March 31, 2013; staffing flows for fiscal year 2012–13. Historical organizations are kept separate from present-day organizations.'}</p>
    </div>
    <div className="p-4 space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">{fr?'Tableau':'Table'}<select className="block w-full border rounded p-2" value={tableId} onChange={e=>{setTableId(Number(e.target.value));setQuery('');}}>{tables.map(t=><option key={t.table_id} value={t.table_id}>{tableNames[t.dimension][fr?1:0]}</option>)}</select></label>
        <label className="block text-sm">{fr?'Groupe':'Group'}<select className="block w-full border rounded p-2" value={group} onChange={e=>setGroup(e.target.value)}>{groups.map(g=><option key={g.key} value={g.key}>{fr?g.fr:g.en}</option>)}</select></label>
      </div>
      <label className="block text-sm">{fr?'Filtrer les lignes':'Filter rows'}<input className="block w-full border rounded p-2" value={query} onChange={e=>setQuery(e.target.value)} /></label>
      <div className="flex flex-wrap items-center gap-3"><button type="button" className="border rounded px-3 py-2 text-sm font-semibold" onClick={download}>{fr?'Télécharger les lignes filtrées (CSV)':'Download filtered rows (CSV)'}</button><span aria-live="polite" className="text-sm">{selected.length} {fr?'lignes':'rows'}</span></div>
      <div className="overflow-x-auto" role="region" tabIndex={0} aria-label={tableNames[table.dimension][fr?1:0]}>
      <table className="w-full text-sm border-collapse">
        <caption className="text-left mb-2">{tableNames[table.dimension][fr?1:0]} · {fr?groupLabel.fr:groupLabel.en}</caption>
        <thead><tr className="border-b">{[fr?'Catégorie':'Category',flow?(fr?'Total des mouvements':'All staffing actions'):(fr?'Effectif total':'All employees'),...(showDistribution?[fr?'Part de l’effectif total (%)':'Share of total workforce (%)']:[]),fr?'Nombre du groupe':'Group count',fr?'Part de la ligne (%)':'Share of row (%)',...(showDistribution?[fr?'Part du groupe (%)':'Share of group (%)']:[])].map(h=><th key={h} scope="col" className="p-2 text-left">{h}</th>)}</tr></thead>
        <tbody className="divide-y">{selected.map(({row,meta})=><tr key={meta.id} className={meta.row_kind==='detail'?'':'font-semibold'}><th scope="row" className="p-2 text-left">{fr?meta.label_fr:row[labelCol]}{meta.row_kind!=='detail'?' ('+(meta.row_kind==='total'?(fr?'total':'total'):(fr?'sous-total':'subtotal'))+')':''}</th><td className="p-2 text-right">{fmt(pick(row,'all_count'))}</td>{showDistribution&&<td className="p-2 text-right">{fmt(pick(row,'all_pct_of_population'),true)}</td>}<td className="p-2 text-right">{fmt(pick(row,group+'_count'))}</td><td className="p-2 text-right">{fmt(pick(row,group+'_pct_of_row'),true)}</td>{showDistribution&&<td className="p-2 text-right">{fmt(pick(row,group+'_pct_of_group'),true)}</td>}</tr>)}</tbody>
      </table></div>
      <p className="text-xs">{fr?'* Valeur supprimée dans la source, et non zéro. Les groupes se chevauchent; ne pas additionner les totaux et sous-totaux aux lignes détaillées. Les parts des mouvements ne sont pas des taux individuels. Les cessations d’emploi ne sont pas nécessairement des mises en disponibilité. La méthode de déclaration a changé en 2012-2013.':'* Suppressed in the source, not zero. Groups overlap; do not add totals and subtotals to detail rows. Staffing shares are not individual rates. Separations are not necessarily layoffs. Reporting methodology changed in 2012–13.'}</p>
      <p className="text-xs">{fr?'Les promotions proviennent des organismes assujettis à la fois aux annexes I et IV de la LGFP et à la Loi sur l’emploi dans la fonction publique. Les membres des Forces armées et de la GRC ne sont pas compris.':'Promotion figures cover organizations subject to both FAA Schedules I and IV and the Public Service Employment Act. Members of the Canadian Armed Forces and RCMP are excluded.'}</p>
      {tableId===1&&<p className="text-xs">{fr?'Défense nationale : personnel civil seulement. Pêches et Océans : comprend la Garde côtière. Agriculture et Agroalimentaire : comprend l’Administration du rétablissement agricole des Prairies. Les organismes combinés demeurent combinés.':'National Defence: civilian staff only. Fisheries and Oceans includes the Coast Guard. Agriculture and Agri-Food includes the Prairie Farm Rehabilitation Administration. Combined offices remain combined.'}</p>}
      {tableId===2&&<p className="text-xs">{fr?'Région de travail; le total de la RCN comprend ses composantes du Québec et de l’Ontario.':'Region of work; the NCR subtotal includes the Quebec and Ontario components.'}</p>}
      {tableId===3&&<p className="text-xs">{fr?'Le groupe de la direction comprend EX et LC (gestion du droit).':'The executive subtotal includes EX and LC (Law Management).'}</p>}
      {tableId===4&&<p className="text-xs">{fr?'Tranches salariales nominales en dollars canadiens; ne mesure pas les dépenses ou la rémunération pour un travail égal.':'Nominal Canadian dollar salary ranges; not expenditures or pay for equal work.'}</p>}
      <a className="underline text-sm" href={fr?raw.source.url_fr:raw.source.url_en}>{fr?'Source : SCT, rapport annuel 2012-2013':'Source: TBS, 2012–13 annual report'} · {fr?'tableau':'table'} {tableId}, p. {table.page_start}{table.page_end===table.page_start?'':'–'+table.page_end}</a>
    </div>
  </section>;
}
