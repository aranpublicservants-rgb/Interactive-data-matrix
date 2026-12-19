// Adapter only: canonical data remain on GC Equity.
const ROOT='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
export const ageTenureFiles={
  current:ROOT+'data/tbs-cpa-age-tenure-2024.json',
  previous:ROOT+'data/tbs-cpa-age-tenure-2023.json',
  history:ROOT+'data/tbs-cpa-age-tenure-history.json',
};
const currentYears=['2024','2023'], archiveYears=['2022','2021','2020','2019','2018','2017'];
const groupKeys=['all','women','indigenous','disability','racialized'], types=['indeterminate','term'];
const metricOrder=['all_count','all_share',...groupKeys.slice(1).flatMap(g=>['count','cohort_share','group_share'].map(k=>g+'_'+k))];
const groupsOf=(arr)=>Array.isArray(arr)&&arr.every(x=>Array.isArray(x)&&x.length===3&&x.every(v=>typeof v==='string'&&v.length));
const whole=/^\d+$/;
const pct=/^\d{1,3}(?:\.\d+)?$/;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function guard(ok,message){if(!ok)throw Error('Unexpected CPA age/employment snapshot: '+message);}
function metrics(values){
 guard(Array.isArray(values)&&values.length===metricOrder.length,'measure count');
 values.forEach((v,i)=>{
   const count=metricOrder[i].endsWith('_count');
   guard(v===null||(typeof v==='string'&&(count?whole.test(v):pct.test(v)&&Number(v)<=100)),'published literal at '+metricOrder[i]);
 });
}
function shape(d,y){
 guard(d&&d.snapshot===y+'-03-31'&&d.edition==='2026-06-24','snapshot/edition');
 guard(equal(d.metric_order,metricOrder),'measure order');
 guard(groupsOf(d.groups)&&equal(d.groups.map(r=>r[0]),groupKeys),'group keys');
 guard(groupsOf(d.tenures)&&equal(d.tenures.map(r=>r[0]),types),'employment keys');
 guard(typeof d.population?.en==='string'&&typeof d.population?.fr==='string','population');
 guard(Array.isArray(d.age_bands)&&d.age_bands.every(r=>Array.isArray(r)&&r.length===2&&r.every(x=>typeof x==='string'&&x.length)),'age labels');
 const ages=d.age_bands.map(r=>r[0]);guard(new Set(ages).size===ages.length,'duplicate bands');
 if(y<'2020')guard(ages.includes('65 +')&&!ages.includes('65 to 69')&&!ages.includes('70 +'),'2017–19 65+ category');
 else guard(!ages.includes('65 +')&&ages.includes('65 to 69')&&ages.includes('70 +'),'2020–24 split categories');
 guard(Array.isArray(d.rows)&&d.rows.length>0,'cohorts');
 const seen=new Set();
 for(const r of d.rows){
  guard(Array.isArray(r)&&r.length===3,'cohort shape');
  const [employment,age,v]=r, key=employment+':'+age;
  guard(Number.isInteger(employment)&&employment>=0&&employment<d.tenures.length&&Number.isInteger(age)&&age>=0&&age<ages.length&&!seen.has(key),'cohort key');
  seen.add(key);metrics(v);
 }
 metrics(d.published_total?.values);
 for(const l of ['en','fr']){
  const source=new URL(d.source_urls?.[l]);
  guard(source.origin==='https://www.canada.ca'&&source.pathname.startsWith('/'+l+'/')&&source.hash===('#toc'+({'2020':'00','2019':'01','2018':'02','2017':'03'}[y]??y)),'official locale source');
 }
 return d;
}
export function parseAgeTenure(current,previous,history){
 guard(current?.schema===1&&previous?.schema===1&&history?.schema===3,'schema');
 guard(Array.isArray(history.snapshots)&&history.snapshots.length===archiveYears.length,'archive count');
 const {snapshots,...common}=history;
 const all=[shape(current,'2024'),shape(previous,'2023'),...archiveYears.map((y,i)=>shape({...common,...snapshots[i]},y))];
 for(const d of all){
   for(const k of ['groups','tenures','population','metric_order'])guard(equal(d[k],current[k]),'changed population/schema: '+k);
   guard(d.withheld_years?.['2025']?.reason==='publisher-language-disagreement','missing 2025 hold');
 }
 return Object.fromEntries([...currentYears,...archiveYears].map((y,i)=>[y,all[i]]));
}
export function ageTenureSlice(yearData,year,employment,group,measure,lang){
 const d=yearData[year];
 guard(d&&(lang==='en'||lang==='fr'),'year or locale');
 const g=groupKeys.indexOf(group),t=types.indexOf(employment);
 guard(g>=0&&t>=0,'selected group/employment');
 const key=group+'_'+measure,col=metricOrder.indexOf(key);
 guard(col>=0,'measure for selected group');
 const l=lang==='fr'?1:0;
 return {
  snapshot:d.snapshot, source:d.source_urls[lang], population:d.population[lang],
  employment:d.tenures[t][l+1], group:d.groups[g][l+1], measure:key,
  rows:d.rows.filter(r=>r[0]===t).map(([,a,v])=>({age:d.age_bands[a][l],value:v[col]})),
  ageBreak:year<'2020'?'65-plus-combined':'65-to-69-and-70-plus-separate',
 };
}
// Percent denominators: all_share = published cohort's share of entire CPA EE workforce;
// cohort_share = designated group's share of that age/employment cohort;
// group_share = cohort's share of the designated group across the published workforce.
