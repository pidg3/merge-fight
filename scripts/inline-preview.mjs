// After `vite build --config vite.preview.config.js`, inline the game script into
// dist-preview/index.html so the preview is a single self-contained HTML file
// (Phaser itself still loads from the CDN). Output: dist-preview/merge-fight.html
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const dir = new URL('../dist-preview/', import.meta.url);
const jsFile = readdirSync(new URL('assets/', dir)).find((f) => f.endsWith('.js'));
let html = readFileSync(new URL('index.html', dir), 'utf8');
const js = readFileSync(new URL(`assets/${jsFile}`, dir), 'utf8');

html = html.replace(/\s*<script type="module" crossorigin src="[^"]+"><\/script>/, '');
html = html.replace('</body>', () => `  <script type="module">\n${js}\n</script>\n  </body>`);
writeFileSync(new URL('merge-fight.html', dir), html);
console.log('Wrote dist-preview/merge-fight.html');
