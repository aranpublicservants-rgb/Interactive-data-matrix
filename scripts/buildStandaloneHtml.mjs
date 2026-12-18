import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, 'dist');
const ASSETS_DIR = path.join(DIST_DIR, 'assets');
const PARTITIONS_DIR = path.join(DIST_DIR, 'data', 'partitions');

if (!fs.existsSync(DIST_DIR) || !fs.existsSync(ASSETS_DIR)) {
  console.error('Error: dist/ build output not found. Run `npm run build` first.');
  process.exit(1);
}

const cssFile = fs.readdirSync(ASSETS_DIR).find((f) => f.endsWith('.css'));
const jsFile = fs.readdirSync(ASSETS_DIR).find((f) => f.endsWith('.js'));

if (!cssFile || !jsFile) {
  console.error('Error: Could not find compiled CSS or JS bundle in dist/assets/.');
  process.exit(1);
}

const cssContent = fs
  .readFileSync(path.join(ASSETS_DIR, cssFile), 'utf8')
  .replace(/<\/style>/gi, '<\\/style>');

const jsContent = fs
  .readFileSync(path.join(ASSETS_DIR, jsFile), 'utf8')
  .replace(/<\/script>/gi, '<\\/script>');

// Embed all normalized static data partitions so the single HTML file works 100% offline (file://) and on GitHub Pages
const embeddedPartitions = {};
if (fs.existsSync(PARTITIONS_DIR)) {
  for (const file of fs.readdirSync(PARTITIONS_DIR).sort()) {
    if (!file.endsWith('.json')) continue;
    embeddedPartitions[file] = JSON.parse(
      fs.readFileSync(path.join(PARTITIONS_DIR, file), 'utf8')
    );
  }
}

const partitionsJsonSafe = JSON.stringify(embeddedPartitions).replace(
  /<\/script>/gi,
  '<\\/script>'
);

const standaloneHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Interactive Data Visualisation Hub — GC Equity / Équité-GC</title>
    <meta
      name="description"
      content="Standalone single-file Interactive Data Visualisation Hub for GC Equity (GC-Equity-Equite-GC) and ARAN / RAAR. Cross-reference 50 verified federal public service datasets offline or on GitHub Pages."
    />
    <meta
      property="og:title"
      content="Interactive Data Visualisation Hub — GC Equity / Équité-GC"
    />
    <meta
      property="og:description"
      content="Explore correlations, hidden branch gaps, intersectional barriers, workforce FTEs, 3D/4D modelling, and predictive policy scenarios across 50 published Government of Canada equity datasets."
    />
    <meta property="og:type" content="website" />
    <style>
${cssContent}
    </style>
  </head>
  <body>
    <div id="root"></div>
    <script>
      (function () {
        var EMBEDDED = ${partitionsJsonSafe};
        window.__GC_EQUITY_PARTITIONS__ = EMBEDDED;
        var origFetch = window.fetch ? window.fetch.bind(window) : null;
        window.fetch = function (input, init) {
          try {
            var url = typeof input === 'string' ? input : (input && input.url) || '';
            var match = url.match(new RegExp('data/partitions/([^/?#]+\\\\.json)', 'i'));
            if (match && Object.prototype.hasOwnProperty.call(EMBEDDED, match[1])) {
              var body = JSON.stringify(EMBEDDED[match[1]]);
              return Promise.resolve(
                new Response(body, {
                  status: 200,
                  headers: { 'Content-Type': 'application/json; charset=utf-8' },
                })
              );
            }
          } catch (e) {
            // Fall through to native fetch
          }
          if (origFetch) return origFetch(input, init);
          return Promise.reject(new Error('Fetch unavailable in this environment'));
        };
      })();
    </script>
    <script type="module">
${jsContent}
    </script>
  </body>
</html>
`;

const rootOut = path.join(ROOT, 'interactive-data-visualisation-hub.html');
const publicOut = path.join(ROOT, 'public', 'interactive-data-visualisation-hub.html');
const distOut = path.join(DIST_DIR, 'interactive-data-visualisation-hub.html');

fs.writeFileSync(rootOut, standaloneHtml, 'utf8');
fs.writeFileSync(publicOut, standaloneHtml, 'utf8');
fs.writeFileSync(distOut, standaloneHtml, 'utf8');

const sizeMB = (Buffer.byteLength(standaloneHtml, 'utf8') / (1024 * 1024)).toFixed(2);
console.log(
  `Built standalone HTML (${sizeMB} MB, ${Object.keys(embeddedPartitions).length} embedded partitions) ->\n  ${rootOut}\n  ${publicOut}\n  ${distOut}`
);
