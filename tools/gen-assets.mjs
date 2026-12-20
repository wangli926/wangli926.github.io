// tools/gen-assets.mjs — 生成全部占位素材（零依赖：Node + 无头 Chrome；视频编码需本机 ffmpeg）
// 用法：node tools/gen-assets.mjs            生成全部图片（含视频海报）
//       node tools/gen-assets.mjs --only a01_before,a01_after
//       node tools/gen-assets.mjs --video    生成 3 条静音 H.264 循环视频
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, evaluate, fileUrl, resolveFfmpeg, sleep } from './cdp.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const IMG_DIR = path.join(ROOT, 'assets', 'img');
const VID_DIR = path.join(ROOT, 'assets', 'video');
const args = process.argv.slice(2);
const onlyIdx = args.indexOf('--only');
const only = onlyIdx >= 0 ? args[onlyIdx + 1].split(',') : null;
const doVideo = args.includes('--video');
const VIDEO_OUT = { hero: 'hero_loop.mp4', s01: 's01_linfen_loop.mp4', s02: 's02_baotou_loop.mp4' };
const kb = (n) => (n / 1024).toFixed(0) + ' KB';

const chrome = await launch({ width: 1920, height: 1080 });
const report = [];
try {
  await chrome.goto(fileUrl(path.join(ROOT, 'tools', 'lab.html')));
  const fonts = await evaluate(chrome.cdp, 'WL.fontInfo()');
  console.log('字体可用性:', JSON.stringify(fonts));

  if (!doVideo) {
    const names = await evaluate(chrome.cdp, 'WL.IMAGES.slice()');
    for (const n of names) {
      if (only && !only.includes(n)) continue;
      const t0 = Date.now();
      const d = await evaluate(chrome.cdp, `WL.size(${JSON.stringify(n)})`);
      const [iw, ih] = d;
      const data = await evaluate(chrome.cdp, `WL.renderWebP(${JSON.stringify(n)})`);
      const buf = Buffer.from(data.slice(data.indexOf(',') + 1), 'base64');
      fs.writeFileSync(path.join(IMG_DIR, n + '.webp'), buf);
      report.push(`assets/img/${n}.webp  ${iw}x${ih}  ${kb(buf.length)}  (${Date.now() - t0}ms)`);
    }
  }

  if (doVideo) {
    const ff = resolveFfmpeg();
    if (!ff) throw new Error('未找到 ffmpeg：请安装 FFmpeg 并加入 PATH，或设置环境变量 FFMPEG');
    for (const v of Object.keys(VIDEO_OUT)) {
      const info = await evaluate(chrome.cdp, `WL.videoInfo(${JSON.stringify(v)})`);
      const out = path.join(VID_DIR, VIDEO_OUT[v]);
      const t0 = Date.now();
      const ffProc = spawn(ff, ['-hide_banner', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(info.fps), '-i', '-',
        '-c:v', 'h264_mf', '-b:v', '3M', '-maxrate', '5M', '-bufsize', '8M', '-pix_fmt', 'yuv420p', '-an', '-movflags', '+faststart', '-y', out],
        { stdio: ['pipe', 'ignore', 'pipe'] });
      let ffErr = '';
      ffProc.stderr.on('data', (d) => { ffErr += d.toString(); });
      const closed = new Promise((res, rej) => ffProc.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg 退出码 ' + c + ' ' + ffErr)))));
      for (let i = 0; i < info.frames; i++) {
        const data = await evaluate(chrome.cdp, `WL.framePNG(${JSON.stringify(v)}, ${i})`);
        const buf = Buffer.from(data.slice(data.indexOf(',') + 1), 'base64');
        if (!ffProc.stdin.write(buf)) await new Promise((r) => ffProc.stdin.once('drain', r));
        if (i % 48 === 0) console.log(`  ${v}: ${i}/${info.frames} 帧`);
      }
      ffProc.stdin.end();
      await closed;
      const size = fs.statSync(out).size;
      report.push(`assets/video/${VIDEO_OUT[v]}  1920x1080  ${info.frames} 帧 @ ${info.fps}fps  ${kb(size)}  (${Date.now() - t0}ms)`);
    }
  }
} finally {
  await chrome.close();
}
console.log('\n生成完成：\n' + report.join('\n'));
await sleep(100);
process.exit(0);
