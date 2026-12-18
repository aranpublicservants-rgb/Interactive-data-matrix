import assert from 'node:assert/strict';
import test from 'node:test';
import { averageAgeCsvRows, ageDirectoryHref, ageOriginalHref, filterAverageAge, readAverageAge } from './average-age';
import { buildCsvFromRows } from './csvDownload';

const fixture = () => ({ schema: 1, sourceIds: ['GC-0277','GC-0278'], data: {
  en: { names: ['Canada Revenue Agency','Indigenous Services Canada'], population: ['CPA','SA'],
    snapshots: { '2010': { '0': [[1,'44.9']] }, '2026': { '0': [[1,'45.1']], '1': [[0,'44.9']] } } },
  fr: { names: ['Services aux Autochtones Canada','Agence du revenu du Canada'], population: ['APC','OD'],
    snapshots: { '2010': { '1': [[1,'44.9']] }, '2026': { '1': [[1,'45.1']], '0': [[0,'44.9']] } } },
} });

test('average age uses each locale name index, keeps regimes separate, and does not turn absent rows into zero', () => {
  const d = readAverageAge(fixture());
  assert.deepEqual(filterAverageAge(d.en['2026'], 1, 'Canada Revenue Agency'),
    [{name:'Canada Revenue Agency',scope:1,age:'45.1'}]);
  assert.deepEqual(filterAverageAge(d.fr['2026'], 1, 'Agence du revenu du Canada'),
    [{name:'Agence du revenu du Canada',scope:1,age:'45.1'}]);
  assert.deepEqual(filterAverageAge(d.en['2010'], 'all', 'Indigenous Services Canada'), []);
  assert.deepEqual(filterAverageAge(d.fr['2026'], 0, ''), [{name:'Services aux Autochtones Canada',scope:0,age:'44.9'}]);
});

test('average age rejects wrong source, swapped scopes, invalid age, duplicate scope and locale mismatch', () => {
  const badSource = fixture(); badSource.sourceIds[1] = 'GC-0096';
  assert.throws(() => readAverageAge(badSource), /source/);
  const badScope = fixture(); badScope.data.fr.population.reverse();
  assert.throws(() => readAverageAge(badScope), /locale/);
  const badAge = fixture(); badAge.data.fr.snapshots['2026']['1'][0][1] = '0';
  assert.throws(() => readAverageAge(badAge), /published age/);
  const dup = fixture(); dup.data.en.snapshots['2026']['0'].push([1,'51']);
  assert.throws(() => readAverageAge(dup), /published age/);
  const mismatch = fixture(); Object.assign(mismatch.data.en.snapshots, {'2011': {'0': [[1,'45']]}});
  assert.throws(() => readAverageAge(mismatch), /locale mismatch/);
});

test('average age CSV exports selected locale population and source ID without changing the number string', () => {
  const d = readAverageAge(fixture());
  const csv = buildCsvFromRows(['Année','Ministère ou organisme','Population','Âge moyen','Source'],
    averageAgeCsvRows('2026',filterAverageAge(d.fr['2026'],1,''),'fr'));
  assert.equal(csv.split('\n')[1], '2026,Agence du revenu du Canada,OD,45.1,GC-0278');
  assert.equal(averageAgeCsvRows('2010',d.en['2010'],'en')[0].join(','), '2010,Canada Revenue Agency,SA,44.9,GC-0277');
  assert.equal(averageAgeCsvRows('2026',[{name:'=x',scope:0,age:'44.90'}],'en')[0][1], "'=x");
  assert.match(ageDirectoryHref('fr'), /organizations\.html\?lang=fr#march-average-age-by-organization$/);
  assert.match(ageOriginalHref('en'), /average-age-march-2026-en\.csv$/);
});
