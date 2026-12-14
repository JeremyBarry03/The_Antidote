import {cp, mkdir, readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {backendRedirects} from './redirects.js';

export async function onPreBuild({netlifyConfig, constants}) {
  if (process.env.RENDER_BACKEND_URL) {
    netlifyConfig.redirects = [...backendRedirects(process.env.RENDER_BACKEND_URL), ...(netlifyConfig.redirects ?? [])];
  }
  // Preserve the existing overview link while publishing tracking as the site root.
  const frontend = fileURLToPath(new URL('../../', import.meta.url));
  // Only the hosted site is suspended. Keep the Python-served dashboard interactive.
  await cp(path.join(frontend, 'tracking'), constants.PUBLISH_DIR, {recursive:true});
  const dashboard = await readFile(path.join(frontend, 'tracking', 'index.html'), 'utf8');
  const hosted = dashboard
    .replace(/<!-- replay scripts -->[\s\S]*?<!-- end replay scripts -->/, `<script type="module">
  import {createPreloadedGraphs} from './preloaded-graphs.mjs';
  createPreloadedGraphs(document.getElementById('graph-scenarios'));
</script>`)
    .replace(/<!-- replay panels -->[\s\S]*?<!-- end replay panels -->/, `<section class="replay-notice" aria-labelledby="replay-status">
  <h2 id="replay-status">The hosted replay API has been suspended.</h2>
  <p>To run the replay locally, follow the <a href="https://github.com/JeremyBarry03/The_Antidote#run-locally">setup instructions on GitHub</a>.</p>
 </section>`);
  await writeFile(path.join(constants.PUBLISH_DIR, 'index.html'), hosted);
  const target = path.join(constants.PUBLISH_DIR, 'overview');
  await mkdir(target, {recursive:true});
  for (const name of ['index.html','style.css','research.mjs']) {
    await cp(path.join(frontend, 'research', name), path.join(target, name));
  }
  for (const [source, dest] of [['paper.pdf','overview.pdf'], ['paper.tex','overview.tex']]) {
    await cp(path.join(frontend, 'research', source), path.join(target, dest));
  }
}
