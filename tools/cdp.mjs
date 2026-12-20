// tools/cdp.mjs — 零依赖的 Chrome DevTools Protocol 小工具（Node 22 内置 WebSocket/fetch）
// 仅供素材生成与自检脚本使用，不是网站运行依赖。
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const CHROME_CANDIDATES = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
];

export function findChrome() {
  for (const p of CHROME_CANDIDATES) if (fs.existsSync(p)) return p;
  throw new Error('未找到 Chrome/Edge，可执行文件');
}

export function fileUrl(p) {
  return pathToFileURL(p).href;
}

export function resolveFfmpeg() {
  if (process.env.FFMPEG && fs.existsSync(process.env.FFMPEG)) return process.env.FFMPEG;
  const known = 'C:/Program Files (x86)/Lenovo/LegionZone/2.0.26.6085/SEGamingAI/services/editor/ffmpeg.exe';
  if (fs.existsSync(known)) return known;
  return null; // 调用方需自行处理：PATH 上的 ffmpeg 或不可用
}

function connect(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const pending = new Map();
    const listeners = [];
    let id = 0;
    ws.onopen = () =>
      resolve({
        ws,
        send(method, params = {}) {
          const i = ++id;
          return new Promise((res, rej) => {
            pending.set(i, { res, rej });
            ws.send(JSON.stringify({ id: i, method, params }));
          });
        },
        on(fn) {
          listeners.push(fn);
        },
        close() {
          ws.close();
        },
      });
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) p.rej(new Error(msg.error.message));
        else p.res(msg.result);
      } else {
        listeners.forEach((fn) => fn(msg));
      }
    };
    ws.onerror = () => reject(new Error('WebSocket 连接失败: ' + url));
  });
}

export async function launch(opts = {}) {
  const { width = 1440, height = 900, extraArgs = [] } = opts;
  const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wl-chrome-'));
  const args = [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--hide-scrollbars',
    `--window-size=${width},${height}`,
    '--mute-audio',
    '--autoplay-policy=no-user-gesture-required',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    '--force-device-scale-factor=1',
    ...extraArgs,
    'about:blank',
  ];
  const proc = spawn(findChrome(), args, { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
  const stderr = [];
  const browserWs = await new Promise((resolve, reject) => {
    let buf = '';
    const timer = setTimeout(() => reject(new Error('Chrome 启动超时')), 30000);
    proc.stderr.on('data', (d) => {
      buf += d.toString();
      stderr.push(d.toString());
      const m = buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
    proc.on('error', (e) => {
      clearTimeout(timer);
      reject(e);
    });
    proc.on('exit', (c) => {
      clearTimeout(timer);
      reject(new Error('Chrome 提前退出 (' + c + ')'));
    });
  });
  const port = new URL(browserWs).port;
  let pageWs = null;
  for (let i = 0; i < 60 && !pageWs; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const pg = list.find((t) => t.type === 'page');
      pageWs = pg && pg.webSocketDebuggerUrl;
    } catch {
      /* retry */
    }
    if (!pageWs) await new Promise((r) => setTimeout(r, 150));
  }
  if (!pageWs) throw new Error('未能获取页面调试端点');
  const cdp = await connect(pageWs);
  for (const d of ['Page', 'Runtime', 'Log']) await cdp.send(d + '.enable');
  return {
    cdp,
    proc,
    userDir,
    stderr,
    async goto(url) {
      await cdp.send('Page.navigate', { url });
      for (let i = 0; i < 200; i++) {
        const s = await evaluate(cdp, 'document.readyState', false);
        if (s === 'complete') return;
        await new Promise((r) => setTimeout(r, 100));
      }
      throw new Error('页面加载超时: ' + url);
    },
    async close() {
      try {
        await Promise.race([cdp.send('Browser.close'), new Promise((r) => setTimeout(r, 1500))]);
      } catch {
        /* ignore */
      }
      try {
        wsClose(cdp);
      } catch {
        /* ignore */
      }
      try {
        proc.kill();
      } catch {
        /* ignore */
      }
      await new Promise((r) => setTimeout(r, 400));
      try {
        fs.rmSync(userDir, { recursive: true, force: true });
      } catch {
        /* ignore */
      }
    },
  };
}

function wsClose(cdp) {
  try {
    cdp.ws.close();
  } catch {
    /* ignore */
  }
}

export async function evaluate(cdp, expression, awaitPromise = true) {
  const r = await cdp.send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true });
  if (r.exceptionDetails) {
    const d = r.exceptionDetails;
    throw new Error('页面脚本异常: ' + ((d.exception && d.exception.description) || d.text));
  }
  return r.result.value;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
