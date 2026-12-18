import test from 'node:test';
import assert from 'node:assert/strict';
import snapshot from '../data/gcEquitySnapshot.json';
import { activeStatus, data, federalDisability, getCsv, getRows } from './q87-model';

test('Q87 uses the existing exact racialized and Black group pairs and keeps missing results missing', () => {
  const organizations = snapshot.departments;
  const racialized = getRows(organizations, 'racialized', 'en');
  const black = getRows(organizations, 'black', 'fr');
  assert.equal(racialized.length, 53);
  assert.equal(black.length, 53);
  assert.equal(racialized.filter(row => row.gap !== null).length, 39);
  assert.equal(black.filter(row => row.gap !== null).length, 20);
  const [esdc] = getRows(organizations, 'racialized', 'en', 'employment and social development');
  const [esdcBlack] = getRows(organizations, 'black', 'fr', 'developpement social');
  assert.deepEqual([esdc.first, esdc.second, esdc.gap], [[79, 885], [78, 2625], 1]);
  assert.deepEqual([esdcBlack.first, esdcBlack.second, esdcBlack.gap], [[82, 245], [78, 3265], 4]);
  const missing = black.find(row => row.first[0] === null && row.second[0] != null);
  assert.ok(missing);
  assert.deepEqual([missing.first, missing.gap], [[null, null], null]);
  assert.match(getCsv([missing], 'black', 'fr'), /"","","Non publié"/u);
  assert.equal(activeStatus('royal-canadian-mounted-police'), 'unmatched');
  assert.equal(data.questionCode, 'Q87');
});

test('Q87 disability matches existing organization codes and keeps the federal comparator separate', () => {
  const organizations = snapshot.departments;
  const rows = getRows(organizations, 'disability', 'en');
  assert.equal(rows.length, 53);
  assert.equal(rows.filter(row => row.gap !== null).length, 48);
  assert.ok(rows.every(row => row.publisherCode !== '00' && row.publisherCode !== '95'));
  const isc = rows.find(row => row.id === 'indigenous-services-canada');
  const dfo = rows.find(row => row.id === 'fisheries-and-oceans-canada');
  assert.deepEqual(isc && [isc.first, isc.second, isc.gap], [[64, 285], [81, 270], -17]);
  assert.deepEqual(dfo && [dfo.first, dfo.second, dfo.gap], [[73, 365], [86, 280], -13]);
  const missing = rows.find(row => row.first[0] === null || row.second[0] === null);
  assert.ok(missing);
  assert.equal(missing.gap, null);
  assert.match(getCsv([missing], 'disability', 'fr'), /"","","Non publié"/u);
  assert.deepEqual(federalDisability(), {first:[72,11770],second:[82,11955],gap:-10});
  assert.equal(getRows(organizations, 'disability', 'en', 'not a matching organization').length, 0);
  assert.deepEqual(federalDisability(), {first:[72,11770],second:[82,11955],gap:-10});
});

test('Q87 uses the published French names for searches and CSV exports', () => {
  const cases = [
    ['canada-revenue-agency', 'Canada Revenue Agency', 'Agence du revenu du Canada', '01'],
    ['national-research-council-canada', 'National Research Council Canada', 'Conseil national de recherches Canada', '50'],
    ['canadian-food-inspection-agency', 'Canadian Food Inspection Agency', "Agence canadienne d'inspection des aliments", '86'],
    ['parks-canada', 'Parks Canada', 'Parcs Canada', '88'],
  ] as const;
  const organizations = cases.map(([id, name]) => ({id, name, nameFr: name}));
  for (const [id, en, fr, code] of cases) {
    const french = getRows(organizations, 'disability', 'fr', fr);
    const english = getRows(organizations, 'disability', 'en', en);
    assert.deepEqual(french.map(row => [row.id, row.nameFr, row.name, row.publisherCode]), [[id, fr, en, code]]);
    assert.deepEqual(english, french);
    for (const [name, result, lang] of [[en, english, 'en'], [fr, french, 'fr']] as const) {
      const csv = getCsv(result, 'disability', lang);
      assert.ok(csv.split('\r\n')[1].startsWith(`"${name}","${code}","2024","Q87",`));
    }
    if (code === '01') assert.deepEqual([french[0].first, french[0].second, french[0].gap], [[71, 2140], [81, 2200], -10]);
  }
});
