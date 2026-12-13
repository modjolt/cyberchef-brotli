# CyberChef: Brotli compress and decompress

> **Official ModJolt catalog mod.**

**Brotli Decompress** and **Brotli Compress** operations in [CyberChef](https://github.com/gchq/CyberChef) **v11.7.0**, in the Compression category and the search box.

![CyberChef decompressing Brotli data with the new operation](images/decompress-issue-example.png)

## Try this mod

**Where it works** (ModJolt 0.4.0-rc.2, adding this mod as someone else's code):

| System | This mod | How we know |
|---|---|---|
| macOS (Apple silicon) | Not supported in 0.4.0-rc.2 | Its checks drive a browser, and on macOS ModJolt starts no browser for someone else's code. After your approval the import stops with the reason; `modjolt abort` leaves the mod out. |
| Linux | Not yet verified | Tried by the maintainers, not verified yet: the no-network install-scripts step of 0.4.0-rc.2's isolated install fails in a Debian 13 VM: chromedriver's install script downloads its binary. |

Build notes: Node.js 24 (CyberChef requires it). Builds the app before its checks.

For Linux: paste this into Claude Code on a Linux machine. This mod is not yet verified on Linux; browser checks of someone else's mods are verified there only in the maintainers' virtual machines, never on real hardware. On a Mac it stops after your approval (see above).

```text
Give me gchq/CyberChef with this exact mod: https://github.com/modjolt/cyberchef-brotli/tree/7048fe45c5d9ae1d584e832d5e1688b63be53cb1/brotli and nothing else. If ModJolt is not installed, get it only from its official release https://github.com/modjolt/modjolt/releases/tag/v0.4.0-rc.2 and, before installing, verify the release and asset attestations with gh and check that the archive's SHA-256 is 09773da947a08d640c4d4aff7e0b2ada770cc4765cc15750557ea306b13207db. Use a fresh copy of the CyberChef version the mod names. Show me what the mods change and stop for my own approval before any third-party code runs. Then open the working app. Stop if any verification fails.
```

This link is pinned to one exact version (commit `7048fe45c5d9ae1d584e832d5e1688b63be53cb1`); this page can change, the pinned files can't.

**Before you paste it:**
- Check that the ModJolt link in it really is `github.com/modjolt/modjolt`. An attestation shows the file came from that release; it doesn't make the code safe.
- It needs Claude Code on macOS (Apple silicon) or Linux ([see PLATFORMS](https://github.com/modjolt/modjolt/blob/main/docs/PLATFORMS.md)), Node.js 24 (CyberChef requires it), git, the GitHub CLI (`gh`) signed in to any GitHub account (to verify the release), on Linux also bubblewrap and Chromium from the distribution (not a snap), and a few GB free ([full list](https://github.com/modjolt/modjolt/blob/main/docs/QUICKSTART.md)).
- Use a test setup: the customised app runs with your own rights, and undo restores code, not data.

**What it does and doesn't do:** Brotli Decompress, and Brotli Compress with Quality 0–11, running in the browser. The Brotli code (`brotli-compress`, Apache-2.0, WebAssembly) is a separate module loaded only the first time a Brotli operation runs (about 620 KB compressed), so nothing else gets heavier. Gzip, Zlib, Base64 and SHA2 give exactly the stock outputs. No window-size option, no custom dictionaries. Verified on v11.7.0 only; CyberChef needs Node.js 24 to build. It changes your own local copy of CyberChef, not gchq.github.io/CyberChef. The upstream path is [CyberChef#2833](https://github.com/gchq/CyberChef/pull/2833); it answers [CyberChef#914](https://github.com/gchq/CyberChef/issues/914).

**[What it changes, its checks and evidence →](brotli/README.md)** · **Did it work for you? [Tell us](https://github.com/modjolt/modjolt/issues/new?template=it-worked.yml&title=Worked%3A%20modjolt/cyberchef-brotli%20on%20%3Csystem%3E)** (two minutes, optional) · Problems with this mod: open an issue here (no tokens, private URLs or credentials). ModJolt itself: [its repository](https://github.com/modjolt/modjolt).

Made with [ModJolt](https://github.com/modjolt/modjolt): *Don't rebuild it. Make it yours.* Independent mod, not endorsed by the CyberChef project or GCHQ; the code change follows CyberChef's Apache-2.0 licence ([UPSTREAM-LICENSE](brotli/UPSTREAM-LICENSE)); this repository's own files (checks, docs) are MIT ([LICENSE](LICENSE)).

---

**This is a ModJolt mod:** one feature for your own copy of CyberChef, with the checks that show it works and the exact version it was built on. [ModJolt](https://github.com/modjolt/modjolt) brings game-style modding to the open-source apps you use every day, powered by AI: create features, install and combine other people's mods, share your own, and keep them working as the app evolves.

**[More mods in the catalog →](https://github.com/modjolt/modjolt#the-catalog)** · **[Make your own →](https://github.com/modjolt/modjolt#what-would-you-change)** · *Make the feature. Keep the change.*
