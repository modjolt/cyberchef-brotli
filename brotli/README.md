# gchq/CyberChef: Brotli Compress and Brotli Decompress operations in CyberChef

_In the author's words:_ Operation request: add support for brotli (de)compression (gchq/CyberChef#914): Brotli Decompress and Brotli Compress (quality option, default 11) operations in the Compression category, working in the browser build

## What it does

**Benefit:** CyberChef gets two operations, **Brotli Decompress** and **Brotli Compress**, in the *Compression* category (and found by the operation search box). Brotli (RFC 7932) is the `br` content encoding used by web servers and CDNs; until now CyberChef could not read or write it.

- **Brotli Decompress** turns Brotli bytes into the original data (text or binary). Bad or truncated data gives an error message, not output.
- **Brotli Compress** has a **Quality** option, 0 (fastest) to 11 (smallest, the default), checked by CyberChef's own argument validation. Its output is standard Brotli: Node's zlib, browsers and `brotli -d` read it.
- Both run in the browser build, in CyberChef's worker, offline. The Brotli code lives in its **own lazily loaded module** (`modules/Brotli.js`), fetched only the first time a Brotli operation runs; the existing Compression module and everyone who never uses Brotli download nothing extra.
- Every other operation works as before.

Answers [gchq/CyberChef#914 "Operation request: add support for brotli (de)compression"](https://github.com/gchq/CyberChef/issues/914).

![Brotli Decompress turning the example from #914 back into its text](images/decompress-issue-example.png)

![Brotli Compress at quality 11, shown as Base64](images/compress-quality-11.png)

![Searching "brotli" finds both operations](images/search-brotli.png)

- **Verified on:** CyberChef **v11.7.0** (commit `2380912b8dc8`, the latest release), built and tested with **Node 24** (24.21.0). CyberChef itself requires Node `>=24 <27` (`.nvmrc` 24): install, build and tests need Node 24 or newer, not 22. This changes your own local copy of CyberChef, not gchq.github.io/CyberChef.

**Checks** (headless Chrome against the built web app; each case opens the app with a recipe and input in the URL, the same `#recipe=...&input=...` link CyberChef shares, lets the app bake it in its own worker and reads the Output pane):

- `brotli-ops-work` (proof, fails without the mod): *Brotli Decompress* turns bytes made by Node's `zlib.brotliCompressSync` into the exact UTF-8 text (also compared as hex), and the example from #914 into its text. *Brotli Compress → Brotli Decompress* gives the input back (SHA-256 compared with Node's) for empty input, UTF-8 text and 64 KB of binary data, at quality 11, 5 and 0. What *Brotli Compress* writes (as Base64) decompresses with Node's zlib to the same bytes, for the same inputs and qualities. Quality 0 writes more bytes than quality 11. Invalid data gives an error. Both operations are listed under *Compression* and found by typing "brotli" in the search box.
- `other-ops-unchanged` (guard): Gunzip of a Node gzip, Gzip → Gunzip (two settings), Zlib Deflate (two settings, as hex), Zlib Inflate of a Node zlib stream, To/From Base64 and SHA2-256/512 give exactly the outputs stock v11.7.0 gave (`checks/stock-guard.json`, recorded from stock with `brotli.mjs record`; Gunzip and SHA2 also match Node). The operation list equals stock (506 operations) apart from the two Brotli operations, and the Compression category keeps every stock operation in the same order.
- The app's own tests: CyberChef's operation tests (`npx grunt configTests && node --openssl-legacy-provider tests/operations/index.mjs`) pass on untouched v11.7.0 (2,327 tests) and with the mod (2,336: 9 new Brotli tests in `tests/operations/tests/Brotli.mjs`: known streams, empty stream, invalid and truncated data, round trips at quality 0 and 11, empty and binary round trips, quality above 11 refused). The Node API tests (279) and `eslint` on the new files also pass.

**Dependency added:** [`brotli-compress`](https://www.npmjs.com/package/brotli-compress) 2.2.2 (Apache-2.0, by Aron Homberg, built on Tim Perry's brotli-wasm; it pulls in `brotli-wasm-custom-dictionary` 3.1.1, Apache-2.0; it also bundles Google's Brotli JS decoder under MIT). It is Google's Brotli compiled to WebAssembly; the mod uses its main entry, which carries the WebAssembly inline. The same package (same version and lockfile integrity) is used by PR #2833.

**Limits**

- No window size (`lgwin`) option: the library exposes quality only. No custom dictionaries and no streaming; a very large input is compressed or decompressed in one piece in the worker's memory, and there is no size limit on decompressed output (as with Gunzip).
- The Brotli module is about 1.6 MB (about 620 KB when served brotli-compressed), loaded the first time a Brotli operation runs. The build also emits the package's unused 1 MB `.wasm` file as an asset (never fetched).
- Brotli Compress output at a given quality is what this Brotli version writes; another encoder (or another version) may write different, equally valid bytes.
- Verified on v11.7.0 only; the dev server (`npm start`) shows a stock webpack overlay message unrelated to the mod, which Esc dismisses.

## Get this feature

_No link to this mod has been added yet, so there is no request to paste. Its author adds one when they publish it (`modjolt export brotli --url <its GitHub address, pinned to a commit>`)._

## What changes

- `package-lock.json`
- `package.json`
- `src/core/config/Categories.json`
- `src/core/operations/BrotliCompress.mjs`
- `src/core/operations/BrotliDecompress.mjs`
- `tests/operations/tests/Brotli.mjs`

Flagged by the automatic screen (shown again before you approve):

- dependencies or install scripts (package-lock.json, package.json)
- names a new network address: registry.npmjs.org (package-lock.json)
- names a new network address: wikipedia.org (src/core/operations/BrotliCompress.mjs, src/core/operations/BrotliDecompress.mjs)

## Compatibility and verification

| Field | Value |
|---|---|
| Upstream source | https://github.com/gchq/CyberChef.git |
| Base / mod version | v11.7.0 (`2380912b8dc8`) / mod `bb5ec9e6dc35` |
| Last tested | VERIFIED on v11.7.0 · darwin-arm64 · Node 24.21.0 · 2026-12-12 |
| Behavioral checks | `brotli-ops-work` (fail without the mod, pass with it); guards: `other-ops-unchanged` (must not change) |
| Application regression coverage | `modjolt test` run by the author on 2026-12-12: CyberChef's operation tests pass on untouched v11.7.0 (2,327) and with the mod (2,336, 9 of them new), no failures added; the Node API tests (279) also pass with the mod |
| Runtime | `modjolt use --link` gives you a command that runs the last verified copy |
| Permissions and trust | Someone else's code. Nothing of it runs before your own approval. Its checks, dependency install and build then run in the macOS sandbox: your home folder, other projects and drives closed, writes only inside the app copy, no network (the dependency download alone reaches package registries, with no install scripts). The app then runs with your own rights |
| Dependencies | adds `brotli-compress` 2.2.2 (Apache-2.0) and its dependency `brotli-wasm-custom-dictionary` 3.1.1 (Apache-2.0) from npm; needs Node 24 or newer (CyberChef's own requirement) |

Author-reported evidence; your agent runs every check again on your copy before the mod is used. A passing check proves the behaviour it tests, not that the code is safe or bug-free. This is not a security certification.

## Make it yours

```text
Extend this mod with my idea: <your idea>. Keep brotli as a pinned parent, verify my new behavior independently and prepare my extension for sharing without publishing it yet.
```

## Update or remove

Ask your agent to update gchq/CyberChef or remove this mod. An update carries the mod to the new release and checks it again; if it cannot be made green, your copy stays as it was. `modjolt undo` goes back one step. This covers the app's code only; data the app stored while the mod ran stays.

## Credits and license

- CyberChef is made by GCHQ and the CyberChef authors and contributors (Apache-2.0). Upstream has no NOTICE file; its licence is kept in [UPSTREAM-LICENSE](UPSTREAM-LICENSE), and the new files carry the Apache-2.0 licence header. The request is #914 by zanza00; 45gfg9's comment there explains why earlier packages did not fit.
- Prior work: [gchq/CyberChef#2833](https://github.com/gchq/CyberChef/pull/2833) "Add Brotli compression and decompression" by sylvesterkaczmarek (open, waiting for review at the time of writing) is the upstream path; if it is merged, this mod can be retired. The operations here follow its design (same package, operation names and Quality option). One difference: #2833 imports `brotli-compress/external` into the Compression module. Built into the v11.7.0 web app (reproduced here with the same import, not by building the PR branch), that entry's top-level `await` made the Compression module load late in the worker, and every Compression operation (Gzip, Gunzip, Zlib…) failed with "Failed to hydrate operation"; this mod's guard check caught it. The mod therefore uses the package's main entry in a separate Brotli module.
- `brotli-compress` by Aron Homberg (kyr0), Apache-2.0, built on [brotli-wasm](https://github.com/httptoolkit/brotli-wasm) by Tim Perry (Apache-2.0) and Google's Brotli (MIT).
- Upstream: [gchq/CyberChef](https://github.com/gchq/CyberChef.git), Apache-2.0; its notice: [UPSTREAM-LICENSE](UPSTREAM-LICENSE). The code change is a modification of gchq/CyberChef and is shared under its licence.
- This mod: ModJolt
- Independent mod, not endorsed by the gchq/CyberChef project. Made with ModJolt (this line may be removed; licence notices stay).
