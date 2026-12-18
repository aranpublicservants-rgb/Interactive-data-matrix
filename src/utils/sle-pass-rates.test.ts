import assert from 'node:assert/strict';
import test from 'node:test';
import { parseSleCsv, sleReports, sleRowsFor, sleSkills } from './sle-pass-rates';

const columns = ['Skill','Compétence','Test language','Langue du test','Tests analyzed / Tests analysés','Level B (%) / Niveau B (%)','Level C (%) / Niveau C (%)','Period / Période','Population and unit (EN)','Population et unité (FR)','Test administration (EN)','Mode d’administration (FR)','Source (EN)','Source (FR)'];
const rows = sleSkills.flatMap(skill => ['English','French'].map(language => [
  skill,skill,language,language==='English'?'Anglais':'Français',language==='English'?'47143':'49197',
  language==='English'?'96.5':'78.7',language==='English'?'74.2':'36.9','2022 to 2025 / 2022 à 2025',
  'Tests, not people','Tests, non personnes','Not stated','Non précisé',sleReports.en,sleReports.fr,
]));
const encode = (body: string[][]) => [columns,...body].map(row => row.map(cell => '"'+cell.replaceAll('"','""')+'"').join(',')).join('\r\n');

test('one skill returns two test-language rows and retains published decimal strings',()=>{
 const parsed=parseSleCsv(encode(rows));
 const oral=sleRowsFor(parsed,'Oral');
 assert.deepEqual(oral.map(r=>[r.language,r.languageFr,r.count,r.b,r.c]),[
  ['English','Anglais','47143','96.5','74.2'],['French','Français','49197','78.7','36.9'],
 ]);
 assert.equal(sleRowsFor(parsed,'Writing').length,2);
});
test('reject wrong population release layout, duplicate keys, incorrect attribution and invalid thresholds',()=>{
 assert.throws(()=>parseSleCsv(encode(rows.slice(0,5))));
 assert.throws(()=>parseSleCsv(encode([rows[1],...rows.slice(1)])));
 for(const [index,value] of [[3,'Anglais'],[6,'101'],[7,'2015 to 2020'],[12,'https://invalid.example/']] as const){
  const change=rows.map(r=>r.slice());change[1][index]=value;
  assert.throws(()=>parseSleCsv(encode(change)));
 }
});
