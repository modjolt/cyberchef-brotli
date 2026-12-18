# CyberChef: Brotli compress and decompress

<!-- modjolt:generated start -->
<img src="images/modjolt-mark.png" alt="ModJolt" width="160">

**Official [ModJolt](https://github.com/modjolt/modjolt) mod.** ModJolt: you describe the feature you want in an app, Claude Code builds it, and ModJolt keeps it working when the app updates. Not endorsed by the CyberChef project or GCHQ.

![CyberChef decompressing Brotli data with the new operation](images/decompress-issue-example.png)

**Download it, ready to use:** [CyberChef 11.7.0 with Brotli, Zstandard and SVG rendering](https://github.com/modjolt/cyberchef-zstd/releases/tag/v11.7.0-1) (51 MB), with instructions. It works offline.

**Brotli Decompress** and **Brotli Compress** operations in [CyberChef](https://github.com/gchq/CyberChef) **v11.7.0**, in the Compression category and the search box.

**Asked for in** [CyberChef #914](https://github.com/gchq/CyberChef/issues/914) ([our answer](https://github.com/gchq/CyberChef/issues/914#issuecomment-7654742034)).

## Install

**Runs on macOS.** Its checks need a browser, so they do not run on a Mac: ModJolt adds the mod and marks it NOT CHECKED ON THIS MAC. It also runs on Linux. Checked on Debian, in a virtual machine.

**1.** Once, in Claude Code:

```text
/plugin install modjolt --marketplace modjolt/modjolt
```

**2.** Paste:

```text
Give me gchq/CyberChef with this exact mod: https://github.com/modjolt/cyberchef-brotli/tree/7048fe45c5d9ae1d584e832d5e1688b63be53cb1/brotli and nothing else. Use ModJolt from its Claude Code plugin; if ModJolt is not installed, stop and ask me to run /plugin install modjolt --marketplace modjolt/modjolt first. Use a fresh copy of the CyberChef version the mod names. Show me what the mod changes and stop for my own approval before any third-party code runs. Then open the working app.
```

Nothing from the mod runs until you approve it in your own terminal. The link is pinned to commit `7048fe45c5d9ae1d584e832d5e1688b63be53cb1`.

## What it does and does not do

Brotli Decompress, and Brotli Compress with Quality 0–11, running in the browser. The Brotli code (`brotli-compress`, Apache-2.0, WebAssembly) is a separate module loaded only the first time a Brotli operation runs (about 620 KB compressed), so nothing else gets heavier. Gzip, Zlib, Base64 and SHA2 give exactly the stock outputs. No window-size option, no custom dictionaries. Verified on v11.7.0 only; CyberChef needs Node.js 24 to build. It changes your own local copy of CyberChef, not gchq.github.io/CyberChef. The upstream path is [CyberChef#2833](https://github.com/gchq/CyberChef/pull/2833); it answers [CyberChef#914](https://github.com/gchq/CyberChef/issues/914).

**Create.** Ask Claude to extend this mod and keep these checks. That stays on your machine until you share it.

**Share.** A mod you publish is a community mod under your name. It is not an official ModJolt mod.

## Checks and the tested code

| | Application runtime | Check record |
|---|---|---|
| macOS | Native. Installed, built and the feature tried on a Mac, 2026-12-15, with ModJolt 0.4.0-rc.6. | Its checks need a browser and do not run on a Mac when you add the mod. See Linux. |
| Linux | The app runs on Linux. | Debian 13 virtual machine. Code: CyberChef v11.7.0, mod tree `7048fe45c5d9ae1d584e832d5e1688b63be53cb1`. Evidence: `brotli/images/decompress-issue-example.png` in that tree. Checks: `brotli-ops-work` and `other-ops-unchanged`. |

Checked with Node.js 24. Node.js 24 (CyberChef requires it). Builds the app before its checks.

## Licence

Independent mod, not endorsed by the CyberChef project or GCHQ; the code change follows CyberChef's Apache-2.0 licence ([UPSTREAM-LICENSE](brotli/UPSTREAM-LICENSE)); this repository's own files (checks, docs) are MIT ([LICENSE](LICENSE)).

Made with [ModJolt](https://github.com/modjolt/modjolt). Make the feature. Keep the change. Share the feature, not the fork.
<!-- modjolt:generated end -->
