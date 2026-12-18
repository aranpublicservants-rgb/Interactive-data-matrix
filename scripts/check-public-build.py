"""Guard the deployment artifact; don't publish authoring attachments or held scopes."""
import json
from pathlib import Path

snapshot = json.loads(Path('src/data/gcEquitySnapshot.json').read_text())
for key in ('hazardOccurrences','recourseSummary'):
    assert key not in snapshot, key
assert snapshot['salaryMedians'] and snapshot['salaryDI'], 'Approved salary data is missing'
assert snapshot['meta']['datasetCount'] == len(snapshot['datasetCatalogue'])
assert not {'hazard-occ', 'recourse-cases'} & {x['id'] for x in snapshot['datasetCatalogue']}
dist = Path('dist')
assert (dist/'index.html').is_file()
files = [p for p in dist.rglob('*') if p.is_file()]
assert files and all(not any(x in p.parts for x in ('aistudio', 'src')) for p in files)
assert not any(p.suffix in ('.map', '.csv', '.json') for p in files)

# Partitions under review must not be emitted as browser JavaScript or standalone HTML.
held_chunks = ('manifest-', 'pses-history-', 'snps-complete-', 'staffing-outcomes-',
               'workforce-leadership-', 'austerity-fte-', 'specialized-employers-',
               'justice-accountability-', 'coverage-register-', 'additional-evidence-',
               'gc-equity-complete-')
assert not any(p.name.startswith(held_chunks) for p in files), 'An unreviewed data partition was bundled'
assert not any(p.suffix == '.html' and p != dist/'index.html' for p in files), 'A standalone draft was bundled'

site = '\n'.join(p.read_text() for p in files if p.suffix in ('.html','.js','.css'))
for ban in ('hazardOccurrences','recourseSummary','1,664','2,510','52_810_000','GEMINI_API_KEY','GC-0515','CFPPSC_SNPS13.csv'):
    assert ban not in site, f'Unexpected public payload: {ban}'
print('Public artifact scope passed')
