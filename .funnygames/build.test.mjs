import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const release = `${'a'.repeat(40)}-123-1`;
const base = `/releases/${release}/`;
function attempt(env) {
  return spawnSync(process.execPath, ['.funnygames/build.mjs'], {
    cwd: root,
    env: { ...process.env, GODOT_BIN: '/bin/echo', GAME_RELEASE_ID: '', GAME_BASE_PATH: '', ...env },
    encoding: 'utf8',
  });
}
test('rejects missing, traversal, mismatched and absolute release paths before invoking the engine', () => {
  for (const env of [
    {}, { GAME_RELEASE_ID: release }, { GAME_BASE_PATH: base },
    { GAME_RELEASE_ID: '../escape', GAME_BASE_PATH: '/releases/../escape/' },
    { GAME_RELEASE_ID: release, GAME_BASE_PATH: '/releases/other/' },
    { GAME_RELEASE_ID: release, GAME_BASE_PATH: `https://example.com${base}` },
    { GAME_RELEASE_ID: release, GAME_BASE_PATH: `${base}?query` },
  ]) {
    const result = attempt(env);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /GAME_RELEASE_ID|GAME_BASE_PATH/);
  }
});
test('requires an absolute editor path and the pinned engine', () => {
  let result = attempt({ GAME_RELEASE_ID: release, GAME_BASE_PATH: base, GODOT_BIN: 'godot' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /absolute.*GODOT_BIN|GODOT_BIN.*absolute/);
  result = attempt({ GAME_RELEASE_ID: release, GAME_BASE_PATH: base });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /requires Godot 4.7/);
});
test('the web profile stays single threaded, extension-free and without a service worker', async () => {
  const all = await readFile(new URL('../export_presets.cfg', import.meta.url), 'utf8');
  const preset = all.split(/(?=\[preset\.\d+\])/).find(section => section.includes('name="Web"'));
  assert.ok(preset);
  for (const setting of ['variant/extensions_support=false', 'variant/thread_support=false', 'progressive_web_app/enabled=false']) assert.ok(preset.includes(setting), setting);
  assert.ok(preset.includes('custom_template/release="res://web/godot.web.template_release.wasm32.nothreads.zip"'), 'keep the pinned custom template');
  assert.ok(preset.includes('html/custom_html_shell="res://web/shell.html"'), 'keep the existing shell');
});
