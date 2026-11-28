// Builds each page into a single self-contained HTML file.
import {build} from 'esbuild';
import {readFile, writeFile} from 'node:fs/promises';

async function bundle(entry) {
  const r = await build({entryPoints: [entry], bundle: true, minify: true, format: 'iife', write: false, logLevel: 'warning'});
  return r.outputFiles[0].text.replaceAll('</script', '<\\/script');
}
async function page(entry, shell, out, marker, wrap) {
  const [js, html] = [await bundle(entry), await readFile(shell, 'utf8')];
  await writeFile(out, html.replace(marker, () => wrap(js)));
  console.log('built', out);
}
const inline = js => `<script>${js}</script>`;
// the game lets its loading card paint before generating the cats
const deferred = js => `<script type="text/plain" id="src">${js}</script><script>requestAnimationFrame(()=>setTimeout(()=>{const s=document.createElement("script");s.textContent=document.getElementById("src").textContent;document.body.appendChild(s)},30))</script>`;

await page('src/game.js', 'src/game.html', 'index.html', '<!--SCRIPT-->', deferred);
await page('src/app.js', 'src/calico.html', 'models/calico-cat.html', 'SCRIPT', inline);
await page('src/fapp.js', 'src/fluffy.html', 'models/fluffy-cat.html', 'SCRIPT', inline);
