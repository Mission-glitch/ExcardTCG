// Paints card pictures with a headless Chrome or Edge.
//   npx tsx scripts/art/render.ts <deck|all> [--only id,id] [--out folder] [--sheet file.jpg]
// Decks are the files next to this one. Without --out the pictures go to public/assets/cards/<card id>.webp
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
import { CARD_DEFS } from '../../shared/cards';
import type { Scene } from './kit';

const here = path.dirname(fileURLToPath(import.meta.url));
const DECKS = ['illusia', 'krov', 'vera', 'alice', 'silas', 'mermuda'];
const args = process.argv.slice(2);
const option = (name: string): string | undefined => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const decks = args[0] === 'all' ? DECKS : [args[0]];
const only = option('--only')?.split(',');
const out = path.resolve(option('--out') ?? path.join(here, '../../public/assets/cards'));
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const scenes: [string, Scene][] = [];
for (const deck of decks) {
  const file = path.join(here, `${deck}.ts`);
  if (!existsSync(file)) throw new Error(`No deck file: ${file}`);
  const mod = (await import(`file:///${file.replace(/\\/g, '/')}`)) as { ART: Record<string, () => Scene> };
  for (const [id, make] of Object.entries(mod.ART)) {
    if (!CARD_DEFS[id]) throw new Error(`Unknown card: ${id}`);
    if (!only || only.includes(id)) scenes.push([id, make()]);
  }
}

const browser = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find((f) => existsSync(f));
if (!browser) throw new Error('Chrome or Edge is needed to paint the cards');
const profile = mkdtempSync(path.join(tmpdir(), 'excard-art-'));
const port = 20000 + Math.floor(Math.random() * 30000);
const child = spawn(browser, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
try {
  let target: { webSocketDebuggerUrl: string } | undefined;
  for (let i = 0; i < 80 && !target; i++) {
    await sleep(150);
    try {
      const list = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()) as { type: string; webSocketDebuggerUrl: string }[];
      target = list.find((t) => t.type === 'page');
    } catch {
      /* still starting */
    }
  }
  if (!target) throw new Error('The browser did not start');
  const ws = new WebSocket(target.webSocketDebuggerUrl, { maxPayload: 1 << 28 });
  await new Promise((r) => ws.on('open', r));
  let id = 0;
  const waiting = new Map<number, (m: any) => void>();
  ws.on('message', (raw) => {
    const m = JSON.parse(String(raw));
    waiting.get(m.id)?.(m);
  });
  const send = (method: string, params = {}): Promise<any> => new Promise((r) => {
    waiting.set(++id, r);
    ws.send(JSON.stringify({ id, method, params }));
  });
  const run = async (expression: string): Promise<any> => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? 'Painting failed');
    return r.result.result.value;
  };
  await run(`document.body.innerHTML='<svg width="0" height="0"><filter id="hand" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="9" xChannelSelector="R" yChannelSelector="G"/></filter></svg>';`);
  await run(readFileSync(path.join(here, 'paint.js'), 'utf8'));
  mkdirSync(out, { recursive: true });
  const done: string[] = [];
  let bytes = 0;
  for (const [cardId, scene] of scenes) {
    let seed = 7;
    for (const ch of cardId) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0;
    const url = (await run(`paint(${JSON.stringify(scene)}, ${seed})`)) as string;
    const file = Buffer.from(url.split(',')[1], 'base64');
    bytes += file.length;
    writeFileSync(path.join(out, `${cardId}.webp`), file);
    done.push(url);
  }
  const sheet = option('--sheet');
  if (sheet) {
    const cols = Math.min(6, Math.max(2, done.length));
    const cell = Math.floor(1600 / cols);
    await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: Math.ceil(done.length / cols) * Math.round((cell * 4) / 3 + 18), deviceScaleFactor: 1, mobile: false });
    await run(`document.body.style.cssText='margin:0;background:#222;color:#fff;font:13px sans-serif;display:grid;grid-template-columns:repeat(${cols},1fr)';document.body.innerHTML='';`);
    for (let i = 0; i < done.length; i++) await run(`(async()=>{const d=document.createElement('div'),m=new Image();m.src=${JSON.stringify(done[i])};m.style.cssText='width:100%;display:block';d.append(m,${JSON.stringify(scenes[i][0])});document.body.append(d);await m.decode()})()`);
    const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
    writeFileSync(sheet, Buffer.from(shot.result.data, 'base64'));
  }
  console.log(`Painted ${done.length} cards, ${Math.round(bytes / 1024)} KB`);
  ws.close();
} finally {
  child.kill();
  await sleep(500);
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {
    /* the browser may still be closing; the system clears its temp folder */
  }
}
process.exit(0);
