import test from 'node:test';
import assert from 'node:assert/strict';
import snapshot from '../data/gcEquitySnapshot.json';
import { activeStatus, data, getCsv, getRows } from './q87-model';

test('Q87 uses only the two exact matched group pairs and keeps missing results missing', () => {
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
