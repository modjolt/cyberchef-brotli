// Drives the built CyberChef web app in headless Chrome. Each case opens the app with a recipe and
// an input in the URL (the same "#recipe=...&input=..." link CyberChef itself shares), lets the
// app bake it in its own worker, and reads the Output pane.
//
//   node brotli.mjs proof    "Brotli Decompress" turns known Brotli bytes (made by Node's zlib, and
//                            the example from the request) into the exact original text;
//                            "Brotli Compress" -> "Brotli Decompress" gives back the input (empty,
//                            UTF-8, 64 KB binary); what "Brotli Compress" writes decompresses with
//                            Node's zlib to the same bytes; the Quality option changes the output;
//                            bad data gives an error, not output; both operations are listed under
//                            Compression and found by the operation search box.
//   node brotli.mjs guard    Gzip/Gunzip, Zlib Deflate/Inflate, To/From Base64 and SHA2 give exactly
//                            the outputs of stock v11.7.0 (stock-guard.json); the operation list and
//                            the Compression category equal stock, apart from the two Brotli ops.
//   node brotli.mjs record   writes stock-guard.json (run once on stock v11.7.0).
//
// Needs the app built into $MODJOLT_BUILD/app and Google Chrome or Chromium (CHROME = its path).
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import crypto from "node:crypto";
import { spawn } from "node:child_process";

const mode = process.argv[2];
if (!["proof", "guard", "record"].includes(mode)) {
  console.error("usage: node brotli.mjs proof|guard|record");
  process.exit(2);
}
const CHECKS = process.env.MODJOLT_CHECKS || process.env.APEX_CHECKS || path.dirname(new URL(import.meta.url).pathname);
const STOCK = path.join(CHECKS, "stock-guard.json");
const ROOT = path.join(process.env.MODJOLT_BUILD || process.env.APEX_BUILD || "", "app");
if (!fs.existsSync(path.join(ROOT, "index.html"))) {
  console.error(`no built app at ${ROOT} (run the build first)`);
  process.exit(2);
}
const findChrome = () => {
  const found = [
    process.env.CHROME,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
  ].filter(Boolean).find((c) => fs.existsSync(c));
  if (!found) { console.error("no Chrome/Chromium found; set CHROME"); process.exit(2); }
  return found;
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let done = false;
const fail = (msg) => {
  console.error(`FAIL: ${msg}`);
  cleanup();
  process.exit(1);
};

// ---- a tiny static server for the build ------------------------------------------------
const TYPES = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".woff": "font/woff",
  ".ico": "image/x-icon", ".wasm": "application/wasm", ".txt": "text/plain",
};
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p === "/__blank") {
    res.writeHead(200, { "content-type": "text/html" });
    return res.end("<!doctype html><title>blank</title>");
  }
  if (p.endsWith("/")) p += "index.html";
  const file = path.join(ROOT, path.normalize(p));
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = `http://127.0.0.1:${server.address().port}`;

// ---- headless Chrome over the DevTools protocol ----------------------------------------
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "brotli-chrome-"));
const chrome = spawn(
  findChrome(),
  [
    // --no-sandbox: the check already runs inside the operating-system sandbox, and Chrome
    // cannot start its own sandbox nested inside that one
    "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-crash-reporter",
    "--disable-breakpad", "--no-first-run", "--no-default-browser-check",
    "--disable-extensions", "--disable-background-networking", "--disable-sync",
    "--hide-scrollbars", "--force-device-scale-factor=1", "--window-size=1400,900",
    `--user-data-dir=${profile}`, "--remote-debugging-port=0", "about:blank",
  ],
  { stdio: ["ignore", "ignore", "pipe"] },
);
let chromeErr = "";
chrome.stderr.on("data", (d) => (chromeErr += d));
function cleanup() {
  done = true;
  try { chrome.kill("SIGKILL"); } catch {}
  try { server.close(); } catch {}
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
}
process.on("exit", cleanup);
process.on("unhandledRejection", (e) => fail(String(e?.stack || e)));
process.on("uncaughtException", (e) => fail(String(e?.stack || e)));
setTimeout(() => fail("timed out"), 500_000);
chrome.on("exit", (code, sig) => {
  if (!done) fail(`Chrome stopped (${code ?? sig}): ${chromeErr.slice(-800)}`);
});

let port;
for (let i = 0; i < 300 && !port; i++) {
  const f = path.join(profile, "DevToolsActivePort");
  if (fs.existsSync(f)) port = fs.readFileSync(f, "utf8").split("\n")[0].trim() || undefined;
  if (!port) await sleep(100);
}
if (!port) fail(`Chrome did not start: ${chromeErr.slice(-500)}`);
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const page = targets.find((t) => t.type === "page");

const connect = async (url) => {
  const ws = new WebSocket(url);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let nextId = 1;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    }
  };
  return (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(() => { pending.delete(id); reject(new Error(`no answer from Chrome to ${method}`)); }, 30_000);
      pending.set(id, {
        resolve: (v) => { clearTimeout(timer); resolve(v); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      });
      ws.send(JSON.stringify({ id, method, params }));
    });
};
const send = await connect(page.webSocketDebuggerUrl);
const evaluate = async (expr) => {
  const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};
const waitFor = async (expr, what, ms = 60_000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try { const v = await evaluate(expr); if (v) return v; } catch {}
    await sleep(200);
  }
  fail(`waited ${ms / 1000}s for ${what}`);
};
await send("Page.enable");
await send("Runtime.enable");
await send("Network.enable");
await send("Network.setBypassServiceWorker", { bypass: true });
await send("Emulation.setDeviceMetricsOverride", { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false });
await send("Emulation.setFocusEmulationEnabled", { enabled: true });

// ---- running a recipe the way a shared CyberChef link does ------------------------------
const b64 = (buf) => Buffer.from(buf).toString("base64");
const R = {
  fromB64: "From_Base64('A-Za-z0-9+/=',true,false)",
  toB64: "To_Base64('A-Za-z0-9+/=')",
  fromHex: "From_Hex('None')",
  toHex: "To_Hex('None',0)",
  sha256: "SHA2('256',64,160)",
  sha512: "SHA2('512',64,160)",
};
const openApp = async (recipe, inputBytes) => {
  await send("Page.navigate", { url: `${origin}/__blank` });
  await waitFor(`document.title === "blank"`, "blank page", 15_000);
  let hash = `recipe=${encodeURIComponent(recipe)}`;
  if (inputBytes && inputBytes.length) hash += `&input=${encodeURIComponent(b64(inputBytes))}`;
  await send("Page.navigate", { url: `${origin}/#${hash}` });
  await waitFor(`!!(window.app && app.manager && app.manager.output && app.manager.output.outputEditorView && document.querySelector("#categories .panel"))`, "the app to load", 90_000);
};
// waits until the app has baked and the Output pane holds the result; returns {status, text}
const bakeResult = async (what) => {
  const expr = `(() => {
    if (app.baking) return null;
    const o = app.manager.output.outputs[1];
    if (!o || !["baked", "error"].includes(o.status)) return null;
    return { status: o.status, text: app.manager.output.outputEditorView.state.doc.toString(),
             recipe: app.getRecipeConfig().map(x => x.op) };
  })()`;
  let last = null, same = 0;
  const end = Date.now() + 120_000;
  while (Date.now() < end) {
    let v = null;
    try { v = await evaluate(expr); } catch {}
    if (v && last && v.status === last.status && v.text === last.text) { if (++same >= 2) return v; } else same = 0;
    last = v;
    await sleep(300);
  }
  fail(`no baked output for ${what} within 120 s`);
};
const run = async (what, recipe, inputBytes) => {
  await openApp(recipe, inputBytes);
  const r = await bakeResult(what);
  return r;
};

// ---- fixed inputs ------------------------------------------------------------------------
const UTF8 = Buffer.from("Brotli in CyberChef: ünïcödé ✓ 日本語 🚀\n".repeat(3));
// made with Node's zlib.brotliCompressSync(UTF8) (quality 11), Node v24.21.0
const UTF8_BR_HEX =
  "1b9b00f81d09362e760d468722adb7aea4972c7a6ab8f966b799a2095d339b2c699212878fe13a29b51aa21d624aae898105b0592a182968f872ddf307acd15bdcb32b";
// the example from the request (gchq/CyberChef#914): Brotli bytes in Base64 and the text they hold
const ISSUE_BR_B64 =
  "GyIDABwHjutcnBZfOsYohRWICGjLzbODmz6Cw1QkQkEoHNbmDKf1shvHnSr9XoLoC3TwpuoAoHvtH58NA5x5dGkHLKA4T7d5J/RImOYm5dfmI1cXeKJWt/9QOCFLs3nioSM160ImD2PQH6gx+8f3hcfh9oMb7s+v29RVHO4weM2k+TToFNDh9QGt5h36QzPBM/LnFCxFSHdN6BjxpxTGxnVUNHaI8S1NJGYVAOMltfDHuqWFtwyYRgWCiaW6DCTrVGD0RkV3MzF1+KmARsJ5S4MMOYwcLYxtVwSz/+hMOqCFiBkHsyYdeiV7j+7JeRvB1GASkb0db0EmzLmvQPHeEpLDxYjXhwJP5JW2zkEfenIHfl7qojtiEwUTendAnatbNZPU4H2bTG5YaqhfLeMR4NT+dLnN33sYoATBXTPmbxoSaR+c5UmkAGDICbR4CNSU6o+rSzLwpR5KdifU8PTIWjDUdeyKv1yuoB8+r17OZU/LchOBTjUGSdf+3Zs2YgQn+HKTv1pYMY2kgrNF8jlhEaEyVsIFpB6mSWt5OagBfTQx/TgjWEd2w66CMyrY6wE=";
const LOREM =
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer non justo nibh. Aenean nisl nulla, lacinia in nunc eu, fringilla gravida massa. Proin congue leo risus, in aliquet tellus elementum vel. Nam quis lacus sed mauris tempus cursus. Sed dapibus est neque, in tristique leo dapibus sed. Donec eu sollicitudin erat. Class aptent taciti sociosqu ad litora torquent per conubia nostra, per inceptos himenaeos. Donec sed eros enim. Nulla tempor, odio nec porttitor pulvinar, turpis nisl fringilla lorem, et tincidunt justo lacus id tellus. Donec tincidunt venenatis feugiat. Mauris dictum lectus tincidunt fermentum hendrerit. Etiam feugiat in risus at feugiat. Suspendisse leo mi, tincidunt eu molestie id, fermentum id odio. Nullam lorem augue, ultricies eget dignissim vel, pulvinar nec nulla.";
// 64 KB of binary: 48 KB from a fixed pseudo-random generator, then 16 KB of a repeating pattern
const BIN = Buffer.alloc(65536);
{ let x = 0x9e3779b9; for (let i = 0; i < 49152; i++) { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; BIN[i] = x & 0xff; }
  for (let i = 49152; i < 65536; i++) BIN[i] = (i * 7) & 0xff; }
const sha = (alg, buf) => crypto.createHash(alg).update(buf).digest("hex");

const checks = [];
const expect = (name, ok, detail) => {
  checks.push({ name, ok });
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `: ${detail}`}`);
};

if (mode === "proof") {
  // 1. known Brotli bytes -> exact text
  let r = await run("Brotli Decompress of Node's bytes", `${R.fromHex}Brotli_Decompress()`, Buffer.from(UTF8_BR_HEX));
  expect("Brotli Decompress gives the exact UTF-8 text (Node zlib vector)", r.status === "baked" && r.text === UTF8.toString(),
    `status ${r.status}, recipe ${JSON.stringify(r.recipe)}, output ${JSON.stringify(r.text.slice(0, 200))}`);
  r = await run("Brotli Decompress -> hex", `${R.fromHex}Brotli_Decompress()${R.toHex}`, Buffer.from(UTF8_BR_HEX));
  expect("Brotli Decompress gives the exact bytes (as hex)", r.text === UTF8.toString("hex"), `output ${JSON.stringify(r.text.slice(0, 200))}`);
  r = await run("the request's example", `${R.fromB64}Brotli_Decompress()`, Buffer.from(ISSUE_BR_B64));
  expect("Brotli Decompress turns the request's example into its text", r.text === `"${LOREM}"`, `output ${JSON.stringify(r.text.slice(0, 200))}`);

  // 2. round trips through the app, compared with Node's own hashes
  const cases = [["empty", Buffer.alloc(0)], ["UTF-8", UTF8], ["64 KB binary", BIN]];
  for (const [label, data] of cases) {
    for (const q of [11, 5, 0]) {
      if (label !== "64 KB binary" && q === 5) continue;
      const pre = data.length ? R.fromB64 : "";
      const input = data.length ? Buffer.from(b64(data)) : null;
      r = await run(`round trip ${label} q${q}`, `${pre}Brotli_Compress(${q})Brotli_Decompress()${R.sha256}`, input);
      expect(`round trip ${label}, quality ${q}: Compress -> Decompress gives the input back (SHA-256)`,
        r.status === "baked" && r.text === sha("sha256", data), `status ${r.status}, output ${JSON.stringify(r.text.slice(0, 200))}, want ${sha("sha256", data)}`);
      r = await run(`compressed ${label} q${q}`, `${pre}Brotli_Compress(${q})${R.toB64}`, input);
      let back = null, err = "";
      try { back = zlib.brotliDecompressSync(Buffer.from(r.text, "base64")); } catch (e) { err = e.message; }
      expect(`cross-check ${label}, quality ${q}: the app's Brotli output decompresses with Node's zlib to the same bytes`,
        r.status === "baked" && r.text.length > 0 && back && back.equals(data),
        `status ${r.status}, output ${JSON.stringify(r.text.slice(0, 120))}${err ? `, zlib: ${err}` : ""}`);
      checks.at(-1).size = r.text.length;
      cases.sizes = cases.sizes || {}; cases.sizes[`${label}/${q}`] = Buffer.from(r.text, "base64").length;
    }
  }
  // 3. the Quality option is used: on text, quality 0 writes more bytes than quality 11
  const s0 = cases.sizes["UTF-8/0"], s11 = cases.sizes["UTF-8/11"];
  expect(`Quality changes the output (UTF-8: quality 0 = ${s0} bytes, quality 11 = ${s11} bytes)`, s0 > s11 && s11 > 0, `q0 ${s0}, q11 ${s11}`);

  // 4. bad data is an error, not output
  r = await run("invalid data", `${R.fromHex}Brotli_Decompress()`, Buffer.from("00010203"));
  expect("invalid Brotli data gives an error message, not output",
    /brotli/i.test(r.text) && r.recipe.includes("Brotli Decompress"), `status ${r.status}, output ${JSON.stringify(r.text.slice(0, 200))}`);

  // 5. the operations in the UI: Compression category and the search box
  await openApp("", null);
  const cat = await evaluate(`(() => { const p = [...document.querySelectorAll("#categories .panel")]
    .find(p => /^Compression\\b/.test(p.querySelector("a.category-title")?.textContent.trim() || ""));
    return p ? [...p.querySelectorAll("li.operation")].map(li => li.textContent.trim()) : null; })()`);
  expect("Compression category lists Brotli Decompress and Brotli Compress",
    Array.isArray(cat) && cat.some((t) => t.startsWith("Brotli Decompress")) && cat.some((t) => t.startsWith("Brotli Compress")), JSON.stringify(cat));
  let found = null;
  for (let attempt = 0; attempt < 3 && !found; attempt++) { // the box may not take keys while the page settles
    await sleep(1000);
    await evaluate(`(() => { const s = document.querySelector("#search"); s.value = ""; s.focus(); })()`);
    for (const c of "brotli") { // typed key by key: the app searches on keyup
      await send("Input.dispatchKeyEvent", { type: "keyDown", key: c, text: c });
      await send("Input.dispatchKeyEvent", { type: "keyUp", key: c });
      await sleep(80);
    }
    for (let i = 0; i < 20 && !found; i++) {
      await sleep(250);
      found = await evaluate(`(() => { const t = [...document.querySelectorAll("#search-results li.operation")].map(li => li.textContent.trim());
        return t.length ? t : null; })()`);
    }
  }
  expect(`searching "brotli" finds both operations`,
    Array.isArray(found) && found.some((t) => t.startsWith("Brotli Decompress")) && found.some((t) => t.startsWith("Brotli Compress")),
    `${JSON.stringify(found)}; search box ${JSON.stringify(await evaluate(`[document.activeElement?.id, document.querySelector("#search")?.value, document.querySelector("#search-results")?.innerHTML.slice(0, 300)]`))}`);
}

if (mode === "guard" || mode === "record") {
  const text = Buffer.from("CyberChef guard input: The quick brown fox jumps over the lazy dog. ünïcödé ✓\n".repeat(20));
  const gz = zlib.gzipSync(text);                 // fixed vector made by Node's zlib
  const zl = zlib.deflateSync(text);
  const cases = {
    "Gunzip (Node gzip vector)": [`${R.fromHex}Gunzip()`, Buffer.from(gz.toString("hex"))],
    "Gzip -> Gunzip -> SHA2-256": [`Gzip('Dynamic Huffman Coding','','',false)Gunzip()${R.sha256}`, text],
    "Gzip (fixed fields) -> Gunzip": [`Gzip('Fixed Huffman Coding','name.txt','a comment',true)Gunzip()`, text],
    "Zlib Deflate -> hex": [`Zlib_Deflate('Dynamic Huffman Coding')${R.toHex}`, text],
    "Zlib Deflate (fixed) -> hex": [`Zlib_Deflate('Fixed Huffman Coding')${R.toHex}`, text],
    "Zlib Inflate (Node zlib vector)": [`${R.fromHex}Zlib_Inflate(0,0,'Adaptive',false,false)`, Buffer.from(zl.toString("hex"))],
    "To Base64": [R.toB64, text],
    "From Base64": [R.fromB64, Buffer.from(b64(text))],
    "SHA2-256": [R.sha256, text],
    "SHA2-512": [R.sha512, text],
    "SHA2-256 of 64 KB binary": [`${R.fromB64}${R.sha256}`, Buffer.from(b64(BIN))],
  };
  const got = {};
  for (const [name, [recipe, input]] of Object.entries(cases)) {
    const r = await run(name, recipe, input);
    got[name] = { status: r.status, text: r.text };
  }
  await openApp("", null);
  const ops = await evaluate(`Object.keys(app.operations).sort()`);
  const compression = await evaluate(`app.categories.find(c => c.name === "Compression").ops`);
  if (mode === "record") {
    fs.writeFileSync(STOCK, JSON.stringify({ app: "gchq/CyberChef v11.7.0 (stock)", outputs: got, operations: ops, compression }, null, 1) + "\n");
    console.log(`recorded ${Object.keys(got).length} outputs, ${ops.length} operations -> ${STOCK}`);
    cleanup();
    process.exit(0);
  }
  const stock = JSON.parse(fs.readFileSync(STOCK, "utf8"));
  for (const [name, v] of Object.entries(stock.outputs)) {
    const g = got[name];
    expect(`${name}: same output as stock`, g && g.status === v.status && g.text === v.text,
      `stock ${v.status} ${JSON.stringify(v.text.slice(0, 120))}, now ${g?.status} ${JSON.stringify(g?.text.slice(0, 120))}`);
  }
  // also independently right, not only the same as stock
  expect("Gunzip of Node's gzip is the original text", got["Gunzip (Node gzip vector)"].text === text.toString(), "differs");
  expect("SHA2-256 equals Node's", got["SHA2-256"].text === sha("sha256", text), "differs");
  const NEW = ["Brotli Compress", "Brotli Decompress"];
  const added = ops.filter((o) => !stock.operations.includes(o));
  const removed = stock.operations.filter((o) => !ops.includes(o));
  expect(`operation list equals stock (${stock.operations.length}) apart from the Brotli operations (added: ${JSON.stringify(added)})`,
    removed.length === 0 && added.every((o) => NEW.includes(o)), `added ${JSON.stringify(added)}, removed ${JSON.stringify(removed)}`);
  const cBase = compression.filter((o) => !NEW.includes(o));
  expect("Compression category keeps every stock operation in the same order",
    JSON.stringify(cBase) === JSON.stringify(stock.compression), `now ${JSON.stringify(compression)}`);
}

cleanup();
const bad = checks.filter((c) => !c.ok);
console.log(`${checks.length - bad.length}/${checks.length} passed`);
process.exit(bad.length ? 1 : 0);
