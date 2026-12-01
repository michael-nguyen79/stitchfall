# FunnyGames web release

The shared public GitHub Actions publisher invokes `node .funnygames/build.mjs`.
Supply `GODOT_BIN` as an absolute path to the official Godot 4.7 stable editor.
The adapter rejects another engine version. No global export template is required:
the existing Web preset keeps `web/godot.web.template_release.wasm32.nothreads.zip`
(the official 4.7 `web_nothreads_release.zip`, SHA256
`6e1d01e7d8995a2dfec8b33dc530f02c034906267ec441288c2a3318d49e00b9`).

Set both `GAME_RELEASE_ID` (`<40 lowercase hex commit SHA>-<run ID>-<attempt>`) and
`GAME_BASE_PATH` (`/releases/<the same release ID>/`). The adapter imports and exports
from source, then runs the existing `tools/prepare_web.py` and copies the complete
output into `dist`. Keep `index.wasm.part<N>`, `index.pck.part<N>` and
`index.wasm.gz.part<N>` as raw, unencoded `application/octet-stream` objects. The
loader reconstructs their bodies and decompresses the gzip chunks itself. The
custom shell, fonts, images, audio worklets and build info all travel
with the release. The GitHub Pages `.nojekyll` marker is omitted. Runtime resource references are relative to `index.html`.

The existing Compatibility profile stays single threaded, without GDExtensions,
PWA/service workers, or cross-origin isolation. Android plugins and their credentials
stay excluded from the public Web pack. The adapter does not modify the existing
Android or website release workflow.

Saves keep `user://progress.cfg` (schema version 1), which Godot stores in the
`/userfs` IndexedDB database at
`/userfs/godot/app_userdata/Stitchfall/progress.cfg`. The release directory is not
part of the namespace: updates on the same canonical game origin retain progress
and settings. Browser storage remains local to that origin and embedding context.

The exported `licenses/` directory preserves the game and font licenses/credits,
plus Godot's MIT license and complete third-party copyright notices from 4.7 stable.

Temporary iPhone diagnosis: append `?diagnostics=1` to a candidate release URL.
The local **Copy WebGL report** panel observes GL creation, shader calls,
uploads and context loss without changing renderer settings or save data.
It sends no telemetry and is inactive on normal URLs. The affected iPhone
must play and reopen this game, then launch another WebGL game, before promotion.

Validation:

```sh
node --test .funnygames/build.test.mjs
"$GODOT_BIN" --headless --fixed-fps 60 --path . -s res://tests/run_tests.gd
GAME_RELEASE_ID=<sha>-<run>-<attempt> GAME_BASE_PATH=/releases/<sha>-<run>-<attempt>/ node .funnygames/build.mjs
npm run test:web # existing build/web phone and desktop interaction checks
```
