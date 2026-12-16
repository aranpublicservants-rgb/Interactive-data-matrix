import test from 'node:test';
import assert from 'node:assert/strict';
import data from '../data/tbsEquity2013.json';

test('2013 historical rows retain scope, hierarchy and suppression',()=>{
 assert.deepEqual(data.tables.map(t=>t.rows.length),[78,18,10,22,3,7]);
 assert.equal(new Set(data.tables.flatMap(t=>t.row_metadata.map(m=>m.id))).size,138);
 for(const t of data.tables){
  assert.equal(t.rows.length,t.row_metadata.length);
  assert.ok(t.row_metadata.every(m=>m.label_fr));
  assert.ok(t.rows.every(row=>row.length===t.columns.length));
  if(t.table_id!==5){
   const n=t.columns.indexOf('all_count');
   const sum=t.rows.reduce((s,row,i)=>s+(t.row_metadata[i].row_kind==='detail'?Number(row[n]):0),0);
   assert.equal(sum,188342);
  }
 }
 assert.equal(data.tables[0].rows.slice(0,-1).flat().filter(x=>x===null).length,196);
 assert.deepEqual(data.tables[4].rows[2],['Separations',16955,9542,56.3,901,5.3,1383,8.2,1509,8.9]);
});

test('all published percentages preserve distinct denominators',()=>{
 const groups=['women','indigenous','disability','visible_minority'];
 const national=[102124,9491,10871,23812];
 let checked=0;
 for(const table of data.tables){
   for(const row of table.rows){
     const get=(key:string)=>row[table.columns.indexOf(key)];
     const verify=(count:unknown,pct:unknown,denom:number)=>{
       if(count===null&&pct===null)return;
       assert.equal(typeof count,'number');
       assert.equal(typeof pct,'number');
       assert.ok(Math.abs(Number(count)*100/denom-Number(pct))<=0.05000001);
       checked++;
     };
     if(table.columns.includes('all_pct_of_population'))verify(get('all_count'),get('all_pct_of_population'),188342);
     for(const [i,g] of groups.entries()){
       verify(get(g+'_count'),get(g+'_pct_of_row'),Number(get('all_count')));
       if(table.columns.includes(g+'_pct_of_group'))verify(get(g+'_count'),get(g+'_pct_of_group'),national[i]);
     }
   }
 }
 assert.equal(checked,581);
});
