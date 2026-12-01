import { spawnSync } from 'node:child_process';
import { copyFile, cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installWebGLDiagnostics } from './webgl-diagnostics.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
const releaseId = process.env.GAME_RELEASE_ID;
const basePath = process.env.GAME_BASE_PATH;
if (!/^[a-f0-9]{40}-[0-9]+-[1-9][0-9]*$/.test(releaseId ?? '')) {
  throw new Error('GAME_RELEASE_ID must be a full commit SHA, run ID and attempt');
}
if (basePath !== `/releases/${releaseId}/`) {
  throw new Error('GAME_BASE_PATH must match GAME_RELEASE_ID: /releases/{releaseId}/');
}
const godot = process.env.GODOT_BIN;
if (!godot || !path.isAbsolute(godot)) throw new Error('GODOT_BIN must be an absolute editor executable path');
const version = spawnSync(godot, ['--version'], { encoding: 'utf8' });
if (version.status !== 0 || !version.stdout.trim().startsWith('4.7.stable.official.')) {
  throw new Error('stitchfall requires Godot 4.7 stable official; received ' + version.stdout.trim());
}
function run(command, args) {
  const result = spawnSync(command, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  process.stdout.write(result.stdout ?? '');
  process.stderr.write(result.stderr ?? '');
  if (result.error || result.status !== 0 || /SCRIPT ERROR|Parse Error|^ERROR:/m.test(`${result.stdout}\n${result.stderr}`)) {
    throw new Error(`${path.basename(command)} failed: ${result.error?.message ?? result.status}`);
  }
}
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await writeFile('dist/.gdignore', '');
// Import using the Web renderer; project.godot's native renderer remains unchanged.
run(godot, ['--headless', '--editor', '--path', root, '--rendering-method', 'gl_compatibility', '--import', '--quit']);
// Keep the existing custom shell and its static-host-friendly chunk loader.
await rm('build/web', { recursive: true, force: true });
await mkdir('build/web', { recursive: true });
await writeFile('build/.gdignore', '');
run(godot, ['--headless', '--path', root, '--export-release', 'Web', path.join(root, 'build/web/index.html')]);
run('python3', ['tools/prepare_web.py']);
// Godot's generated references and the custom loader resolve relative to this entrypoint.
const entry = 'build/web' + '/index.html';
let html = await readFile(entry, 'utf8');
if (!html.includes('</canvas>')) throw new Error('Missing game canvas in the exported shell');
html = html.replace('</canvas>', `</canvas>\n<script>(${installWebGLDiagnostics.toString()})();</script>`);
html = html.replace('</head>', `<meta name="funnygames-release" content="${releaseId}">\n<meta name="funnygames-base-path" content="${basePath}">\n</head>`);
await writeFile(entry, html);
await cp('build/web', 'dist', { recursive: true });
// GitHub Pages marker has no role in an R2 release.
await rm('dist/.nojekyll', { force: true });
await mkdir('dist/licenses', { recursive: true });
for (const [source, target] of [
  ['LICENSE', 'LICENSE.txt'], ['CREDITS.md', 'CREDITS.md'],
  ['.funnygames/GODOT-LICENSE.txt', 'GODOT-LICENSE.txt'],
  ['.funnygames/GODOT-COPYRIGHT.txt', 'GODOT-COPYRIGHT.txt'],
  ['assets/fonts/Threadline-OFL.txt', 'Threadline-OFL.txt'],
  ['assets/fonts/Darn-OFL.txt', 'Darn-OFL.txt'],
  ['intro/fonts/OFL.txt', 'Bricolage-Grotesque-OFL.txt'],
]) await copyFile(source, `dist/licenses/${target}`);
await rm('dist/.gdignore', { force: true });
console.log(`Built stitchfall ${releaseId} at ${basePath} (Godot 4.7, single threaded Web)`);
