import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCsvFromRows } from './csvDownload';
import { careerLabel, careerSourceUrl, defaultCareerQuestion, federalCareerScope, filterCareer, readCareerView } from './career-by-service';

const q = [defaultCareerQuestion, 'Soutien au développement de carrière'];
const federal = [federalCareerScope, 'Fonction publique'];
const org = ['Example organization', 'Organisme exemple'];
const years = ['Less than 3 years in the federal public service', 'Moins de trois ans dans la fonction publique fédérale'];
function fixture(rows: unknown[][]) {
  return { views: { pses2024_career_by_service: {
    titleEn: 'Career questions', titleFr: 'Questions sur la carrière', noteEn: 'Survey responses', noteFr: 'Réponses au sondage',
    sourceIds: ['GC-0067'], sourceUrl: careerSourceUrl,
    cols: [{en:'Question',fr:'Question'},{en:'Organization',fr:'Organisme'},{en:'Years',fr:'Années'},
      {en:'Agreed (%)',fr:'En accord (%)'},{en:'Rounded responses',fr:'Réponses arrondies'}], rows,
  } } };
}
test('GC-0067 accepts publisher federal result and preserves withheld organization cells in French CSV', () => {
  const data = readCareerView(fixture([[q,federal,years,70,30585],[q,org,years,null,null]]));
  assert.deepEqual(filterCareer(data.rows, defaultCareerQuestion, federalCareerScope)[0].slice(3), [70,30585]);
  const rows = filterCareer(data.rows, defaultCareerQuestion, org[0]);
  assert.equal(rows.length, 1);
  const csv = buildCsvFromRows(data.cols.map(c => c.fr), rows.map(r => [
    careerLabel(r[0], 'fr'), careerLabel(r[1], 'fr'), careerLabel(r[2], 'fr'), r[3], r[4],
  ]));
  assert.match(csv, /Organisme exemple/);
  assert.match(csv, /,,(?:\r?\n)?$/);
  assert.doesNotMatch(csv, /Fonction publique/);
});
test('GC-0067 rejects unexpected source, duplicate keys, fabricated mixed nulls and absent federal default', () => {
  const good = [q,federal,years,70,30585];
  assert.throws(() => readCareerView(null), /Unexpected/);
  assert.throws(() => readCareerView(fixture([good, good])), /Unexpected/);
  assert.throws(() => readCareerView(fixture([good, [q,org,years,null,3]])), /Unexpected/);
  assert.throws(() => readCareerView(fixture([[q,org,years,0,7]])), /Unexpected/);
  const changed = fixture([good]);
  changed.views.pses2024_career_by_service.sourceUrl = 'https://example.com/';
  assert.throws(() => readCareerView(changed), /Unexpected/);
});
