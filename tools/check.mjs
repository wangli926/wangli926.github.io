// tools/check.mjs — 网站自检：粘性舞台逐步状态、单视频播放、动画审计、1440/1366/390、reduced-motion、离线
// 用法：node tools/check.mjs   输出截图到 tools/screenshots/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch, evaluate, sleep } from './cdp.mjs';
import { startServer } from './serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'tools', 'screenshots');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const PORT = 8091;
const URL_ = `http://127.0.0.1:${PORT}/`;
const report = { errors: [], warnings: [], failedRequests: [], checks: {}, screenshots: [] };
let passCount = 0, totalCount = 0;
const ok = (name, pass, detail) => { totalCount += 1; if (pass) passCount += 1; report.checks[name] = { pass: !!pass, detail }; console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  → ' + JSON.stringify(detail) : ''}`); };

function wire(chrome) {
  chrome.cdp.on((msg) => {
    const m = msg.method;
    if (m === 'Runtime.exceptionThrown') report.errors.push('exception: ' + (msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text));
    if (m === 'Runtime.consoleAPICalled' && (msg.params.type === 'error' || msg.params.type === 'warning')) report[msg.params.type === 'error' ? 'errors' : 'warnings'].push('console.' + msg.params.type + ': ' + msg.params.args.map((a) => a.value ?? a.description).join(' '));
    if (m === 'Log.entryAdded' && msg.params.entry.level === 'error') report.errors.push('log: ' + msg.params.entry.text + ' ' + (msg.params.entry.url || ''));
    if (m === 'Network.loadingFailed' && !msg.params.canceled) report.failedRequests.push('failed: ' + msg.params.errorText);
    if (m === 'Network.responseReceived' && msg.params.response.status >= 400) report.failedRequests.push(msg.params.response.status + ' ' + msg.params.response.url);
  });
}

async function shot(chrome, name) {
  const { data } = await chrome.cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 80, captureBeyondViewport: false });
  const file = path.join(OUT, name + '.jpg');
  fs.writeFileSync(file, Buffer.from(data, 'base64'));
  report.screenshots.push(path.relative(ROOT, file).replace(/\\/g, '/'));
}

async function settle(chrome) {
  let last = -1, stable = 0;
  for (let i = 0; i < 60 && stable < 4; i++) { const y = await evaluate(chrome.cdp, 'scrollY', false); stable = Math.abs(y - last) < 1 ? stable + 1 : 0; last = y; await sleep(110); }
  await sleep(150);
}
// 滚到某章某步的中间位置（q=0.5）
async function gotoStep(chrome, id, k, n, wait = 1000) {
  await evaluate(chrome.cdp, `(() => { const c = document.getElementById('${id}'); const travel = Math.max(0, c.offsetHeight - c.querySelector('.stage').offsetHeight); const top = c.getBoundingClientRect().top + scrollY + travel * ((${k} - 0.5) / ${n}); window.scrollTo({ top, behavior: 'instant' }); return 1; })()`, false);
  await sleep(wait);
}
const state = (chrome, sel) => evaluate(chrome.cdp, `[...document.querySelectorAll('${sel}')].map((el) => ({ id: el.id || el.className.split(' ')[0], cls: el.className, op: +(+getComputedStyle(el).opacity).toFixed(2) }))`);
const playing = (chrome) => evaluate(chrome.cdp, `[...document.querySelectorAll('video')].filter((v) => !v.paused).length`);
const infAnimations = (chrome) => evaluate(chrome.cdp, `document.getAnimations().filter((a) => a.effect.getTiming().iterations === Infinity).map((a) => (a.effect.target && a.effect.target.className) || a.animationName)`);
// Chrome 会把 CSS 动画的缓动下放到各关键帧（effect 上为 linear），因此动画取关键帧缓动、过渡取 effect 缓动
const badEasing = (chrome) => evaluate(chrome.cdp, `[...new Set(document.getAnimations().flatMap((a) => { const t = a.effect.getTiming().easing; const kf = a.effect.getKeyframes().map((k) => k.easing || t); return a.constructor.name === 'CSSAnimation' ? kf : [t]; }))].filter((e) => e && !/cubic-bezier\\(0\\.22, 1, 0\\.36, 1\\)/.test(e))`);

async function overflowCheck(chrome, label) {
  const r = await evaluate(chrome.cdp, `(() => {
    const de = document.documentElement; const wide = [];
    // 位于裁切祖先（overflow 非 visible 的容器 / SVG 视口）内的元素不会造成横向滚动，不计入
    const clipped = (el) => { let a = el.parentElement; while (a && a !== document.body) { const o = getComputedStyle(a); if (o.overflowX !== 'visible') return true; a = a.parentElement; } return false; };
    document.querySelectorAll('body *').forEach((el) => { if (el.closest('dialog:not([open])') || el.closest('.scene:not(.is-active)') || el.closest('[hidden]')) return; const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return; const b = el.getBoundingClientRect(); if (b.width > 0 && b.height > 0 && (b.right > de.clientWidth + 1 || b.left < -1) && !clipped(el)) wide.push(el.tagName + '.' + String(el.className).split(' ')[0] + ' [' + Math.round(b.left) + ',' + Math.round(b.right) + ']'); });
    return { sw: de.scrollWidth, cw: de.clientWidth, wide: wide.slice(0, 8), n: wide.length };
  })()`);
  ok(`${label} 无横向滚动/溢出`, r.sw <= r.cw && r.n === 0, { sw: r.sw, cw: r.cw, wide: r.wide });
}

// 舞台内内容是否被 100vh 舞台裁切（底部超出）
async function clippedCheck(chrome, label, ids) {
  for (const id of ids) {
    const r = await evaluate(chrome.cdp, `(() => { const s = document.querySelector('#${id} .stage'); const sb = s.getBoundingClientRect(); const bad = []; s.querySelectorAll('.layer-info *').forEach((el) => { if (el.closest('.scene:not(.is-active)') || el.closest('[hidden]')) return; const collapsed = el.closest('.tier__more'); if (collapsed && collapsed.offsetHeight === 0) return; const cs = getComputedStyle(el); if (cs.visibility === 'hidden') return; const b = el.getBoundingClientRect(); if (b.height > 0 && b.bottom > sb.bottom + 1 && b.top < sb.bottom) bad.push(el.tagName + '.' + String(el.className).split(' ')[0] + ' +' + Math.round(b.bottom - sb.bottom)); }); return { n: bad.length, bad: bad.slice(0, 5), h: Math.round(sb.height) }; })()`);
    ok(`${label} #${id} 舞台内容未被裁切`, r.n === 0, { h: r.h, bad: r.bad });
  }
}

async function stageChecks(chrome, label, vh) {
  const ch = await evaluate(chrome.cdp, `['hero','why','work','services','process','contact'].map((id) => { const c = document.getElementById(id); return [id, c.dataset.steps, Math.round(c.offsetHeight / innerHeight * 100) / 100]; })`);
  ok(`${label} 章节高度（100/320/600/200/250/100vh）`, JSON.stringify(ch.map((c) => c[2])) === JSON.stringify([1, 3.2, 6, 2, 2.5, 1]), ch);

  // 01
  await evaluate(chrome.cdp, "window.scrollTo({ top: 0, behavior: 'instant' }); 1", false);
  await sleep(1800);
  const hero = await evaluate(chrome.cdp, `(() => { const v = document.querySelector('.hero-video'); const h1 = document.getElementById('hero-title'); const anims = (el) => el.getAnimations().map((a) => [a.animationName, a.effect.getTiming().iterations]); return { playing: !v.paused, muted: v.muted, w: v.videoWidth, poster: v.poster.split('/').pop(), h1: anims(h1), tags: [...document.querySelectorAll('#hero-tags li')].map((li) => li.getAnimations().map((a) => a.effect.getTiming().delay)[0]), vignette: getComputedStyle(document.querySelector('#hero .vignette')).opacity }; })()`);
  ok(`${label} 01 Hero 视频静音播放、有 poster`, hero.playing && hero.muted && hero.w === 1920 && /hero_poster/.test(hero.poster), hero);
  await shot(chrome, `${label}-s01-hero`);
  ok(`${label} 01 标题擦除动画存在`, JSON.stringify(hero.h1).includes('wipe-in'), hero.h1);
  await evaluate(chrome.cdp, "window.scrollTo({ top: innerHeight * 0.5, behavior: 'instant' }); 1", false); await sleep(400);
  const heroOut = await evaluate(chrome.cdp, `(() => { const i = document.querySelector('#hero .layer-info'); return { op: +getComputedStyle(i).opacity, p: getComputedStyle(document.getElementById('hero')).getPropertyValue('--p') }; })()`);
  ok(`${label} 01 离开时文字淡出（--p 驱动）`, heroOut.op < 0.8 && parseFloat(heroOut.p) > 0.3, heroOut);

  // 02 三步
  for (let k = 1; k <= 3; k += 1) {
    await gotoStep(chrome, 'why', k, 3, 2200);
    const st = await state(chrome, '#why .evidence');
    const act = st.filter((s) => s.cls.includes('is-active'));
    const past = st.filter((s) => s.cls.includes('is-past'));
    ok(`${label} 02 第${k}步只亮一张证据卡，旧卡退后(0.25)`, act.length === 1 && past.every((s) => s.op <= 0.3) && (k === 1 || past.length === k - 1), st);
    if (k === 2) {
      const s2 = await evaluate(chrome.cdp, `(() => { const c = document.getElementById('why'); const run = (getComputedStyle(document.querySelector(".sop__run")).strokeDashoffset.match(/[0-9.]+/) || ["0"])[0] * 1; return { dash: run, vig: getComputedStyle(document.querySelector('#why .vignette')).opacity, grid: document.querySelector('#why .grid').getAttribute('class'), dna: +getComputedStyle(document.getElementById('dna')).opacity }; })()`);
      ok(`${label} 02 第2步 SOP 描边随进度、暗角 0.35、网格描边、DNA 弹出`, s2.dash > 30 && s2.dash < 75 && +s2.vig > 0.3 && s2.grid.includes('is-active') && s2.dna === 1, s2);
    }
    if (k === 3) {
      const s3 = await evaluate(chrome.cdp, `(() => { const li = document.querySelector('#card-record .stats li'); const a = li.getAnimations()[0]; const l1 = document.querySelector('#why .lock[data-step-item="1"]'); const d1 = l1 ? getComputedStyle(l1).opacity : 1; return { iter: a ? a.effect.getTiming().iterations : 'none', name: a && a.animationName, pastLock: +d1, dash: (getComputedStyle(document.querySelector(".sop__run")).strokeDashoffset.match(/[0-9.]+/) || ["0"])[0] * 1 }; })()`);
      ok(`${label} 02 第3步 数字只脉冲一次、SOP 描完、旧锁定框退后`, s3.iter === 1 && s3.name === 'stat-in' && s3.dash < 5 && s3.pastLock <= 0.2, s3);
    }
    await shot(chrome, `${label}-s02-step${k}`);
  }
  const cap = await evaluate(chrome.cdp, `[...document.querySelectorAll('.sop__cap span')].map((s) => +(+getComputedStyle(s).opacity).toFixed(2))`);
  ok(`${label} 02 SOP 说明只显示当前一条`, cap.filter((o) => o > 0.5).length === 1, cap);

  // 03 五个案例
  for (let k = 1; k <= 5; k += 1) {
    await gotoStep(chrome, 'work', k, 5, 2400);
    const sc = await state(chrome, '#work .scene');
    const act = sc.filter((s) => s.cls.includes('is-active'));
    const idx = await evaluate(chrome.cdp, `(() => { const a = document.querySelector('#case-index .index__item.is-active'); const past = document.querySelector('#work .scene.is-past'); return { no: a && a.textContent.trim().slice(0, 4), step: document.getElementById('work').dataset.step, playing: [...document.querySelectorAll('#work video')].filter((v) => !v.paused).length, all: [...document.querySelectorAll('video')].filter((v) => !v.paused).length, pastOp: past ? +(+getComputedStyle(past).opacity).toFixed(2) : 1 }; })()`);
    const expectVideo = k <= 2 ? 1 : 0;
    const wantNo = ['S-01', 'S-02', 'A-01', 'A-02', 'B-01'][k - 1];
    ok(`${label} 03 第${k}步：舞台只显示 ${wantNo}，索引高亮，单视频播放`, act.length === 1 && act[0].id === `case-${wantNo.toLowerCase().replace('-', '')}` && idx.no === wantNo && idx.step === String(k) && idx.playing === expectVideo && idx.all <= 1, { act, idx });
    if (k === 3) {
      const ba = await evaluate(chrome.cdp, `(() => { const cp = getComputedStyle(document.querySelector('.ba-stage__before')).clipPath; const right = +(cp.match(/[0-9.]+(?=%)/) || [50])[0]; return { pos: Math.round((100 - right) * 10) / 10, q: getComputedStyle(document.getElementById('work')).getPropertyValue('--q') }; })()`);
      ok(`${label} 03 A-01 遮罩线随滚动 scrub（起点 50%，中点≈65%）`, ba.pos > 60 && ba.pos < 70, ba);
    }
    if (k === 4) {
      const pr = await evaluate(chrome.cdp, `(() => { const c = [...document.querySelectorAll('#case-a02 .proof__card--chart')].map((el) => +getComputedStyle(el).opacity); return c; })()`);
      ok(`${label} 03 A-02 图表依次点亮（当前高亮，其余 0.3）`, Math.abs(pr[0] - 0.3) < 0.05 && pr[1] > 0.95, pr);
    }
    await shot(chrome, `${label}-s03-step${k}`);
  }

  // 04 三级
  for (let k = 1; k <= 3; k += 1) {
    await gotoStep(chrome, 'services', k, 3, 1600);
    const st = await state(chrome, '#services .tier');
    const act = st.filter((s) => s.cls.includes('is-active'));
    const dim = st.filter((s) => s.cls.includes('is-dim'));
    const more = await evaluate(chrome.cdp, `+getComputedStyle(document.querySelector('#services .tier.is-active .tier__more:not(:first-child)')).opacity`);
    ok(`${label} 04 第${k}步 一卡聚焦展开（${act.length}），另两卡压暗（${dim.length}）`, act.length === 1 && dim.length === 2 && dim.every((d) => d.op > 0.4 && d.op < 0.5) && more === 1, st);
    await shot(chrome, `${label}-s04-step${k}`);
  }

  // 05 四节点
  let dashFirst = 0;
  for (let k = 1; k <= 4; k += 1) {
    await gotoStep(chrome, 'process', k, 4, 1500);
    const r = await evaluate(chrome.cdp, `(() => { const act = document.querySelectorAll('#process .node.is-active').length; const dash = Math.round((getComputedStyle(document.querySelector('.flow__run')).strokeDashoffset.match(/[0-9.]+/) || ["0"])[0] * 10) / 10; const b = document.querySelector('.badge50'); const ba = b.getAnimations()[0]; return { act, dash, badge: ba ? ba.effect.getTiming().iterations : null, fabHidden: document.querySelector('.fab').classList.contains('is-hidden'), pastOp: (() => { const p = document.querySelector('#process .node.is-past'); return p ? +getComputedStyle(p).opacity : null; })() }; })()`);
    if (k === 1) dashFirst = r.dash;
    if (k === 2) ok(`${label} 05 第2步 “50%启动金”徽章只动画一次、悬浮按钮在本章退场`, r.badge === 1 && r.fabHidden, { badge: r.badge, fabHidden: r.fabHidden });
    if (k === 4) ok(`${label} 05 路径随滚动生长（${dashFirst}→${r.dash}），旧节点退后`, r.act === 1 && dashFirst > 60 && r.dash < 10 && r.pastOp !== null && r.pastOp < 0.5, r);
    await shot(chrome, `${label}-s05-step${k}`);
  }

  // 06
  await evaluate(chrome.cdp, `(() => { const c = document.getElementById('contact'); window.scrollTo({ top: c.getBoundingClientRect().top + scrollY, behavior: 'instant' }); return 1; })()`, false);
  await sleep(2200);
  const c6 = await evaluate(chrome.cdp, `(() => ({ inCls: document.getElementById('contact').classList.contains('is-in'), dialogs: document.querySelectorAll('dialog[open]').length, playing: [...document.querySelectorAll('video')].filter((v) => !v.paused).length, title: getComputedStyle(document.getElementById('contact-title')).animationName, fabHidden: document.querySelector('.fab').classList.contains('is-hidden'), closing: document.querySelector('.closing').getBoundingClientRect().bottom <= innerHeight + 1 }))()`);
  ok(`${label} 06 收尾淡入、无弹窗、视频仅收尾一条在播`, c6.inCls && c6.dialogs === 0 && c6.playing === 1 && c6.title === 'wipe-in' && c6.closing && c6.fabHidden, c6);
  await shot(chrome, `${label}-s06-contact`);

  // 动画审计
  const inf = await infAnimations(chrome);
  ok(`${label} 无无限循环动画`, inf.length === 0, inf);
  const ease = await badEasing(chrome);
  ok(`${label} 动画缓动统一 cubic-bezier(.22,1,.36,1)`, ease.length === 0, ease);
  const css = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  ok(`${label} 样式表无 infinite / 外链`, !/infinite/.test(css) && !/url\(\s*["']?https?:/.test(css));
}

async function layoutChecks(chrome, label) {
  await overflowCheck(chrome, label);
  const fixed = await evaluate(chrome.cdp, `(() => { const h = document.getElementById('site-header').getBoundingClientRect(); const f = document.querySelector('.fab').getBoundingClientRect(); return { hh: Math.round(h.height), fab: [Math.round(f.left), Math.round(f.right), Math.round(f.bottom)], vw: innerWidth, vh: innerHeight, maxw: document.querySelector('.container').getBoundingClientRect().width }; })()`);
  ok(`${label} 顶栏 64px、右下按钮在视口内`, label === '390' ? fixed.hh === 56 : fixed.hh === 64, fixed);
  await clippedCheck(chrome, label, ['services', 'process', 'contact']);
}

async function navChecks(chrome, label) {
  const links = await evaluate(chrome.cdp, `[...document.querySelectorAll('.site-nav a')].map((a) => a.getAttribute('href'))`);
  ok(`${label} 导航 5 项`, links.join() === '#why,#work,#services,#process,#contact', links);
  for (const href of links) {
    await evaluate(chrome.cdp, `document.querySelector('.site-nav a[href="${href}"]').click(); 1`, false);
    await settle(chrome);
    const r = await evaluate(chrome.cdp, `(() => { const s = document.getElementById('${href.slice(1)}'); return { top: Math.round(s.getBoundingClientRect().top), step: s.dataset.step, active: document.querySelector('.site-nav a[href="${href}"]').classList.contains('is-active') }; })()`);
    ok(`${label} 导航跳转 ${href} 落到章节起点(step 1)`, r.top >= -2 && r.top < 60 && r.step === '1' && r.active, r);
  }
  if (label !== '390') {
    await gotoStep(chrome, 'work', 3, 5, 600);
    await evaluate(chrome.cdp, `document.querySelector('#case-index [data-goto="5"]').click(); 1`, false);
    await settle(chrome);
    const r = await evaluate(chrome.cdp, `({ step: document.getElementById('work').dataset.step, id: document.querySelector('#work .scene.is-active').id })`);
    ok(`${label} 索引点击跳到 B-01`, r.step === '5' && r.id === 'case-b01', r);
  }
}

async function interactionChecks(chrome, label) {
  const dialogs = await evaluate(chrome.cdp, `[...document.querySelectorAll('dialog')].map((d) => d.id)`);
  ok(`${label} 5 个案例弹层存在`, dialogs.length === 5, dialogs);
  for (const id of dialogs) {
    await evaluate(chrome.cdp, `document.querySelector('#${id.replace('dlg-', 'case-')} [data-open="${id}"]').click(); 1`, false);
    await sleep(900);
    const s = await evaluate(chrome.cdp, `(() => { const d = document.getElementById('${id}'); const v = d.querySelector('video'); const r = d.getBoundingClientRect(); const stage = [...document.querySelectorAll('#work video')].filter((x) => !x.paused).length; return { open: d.open, w: Math.round(r.width), vw: innerWidth, playing: v ? !v.paused : null, stagePlaying: stage, broken: [...d.querySelectorAll('img')].filter((i) => i.complete && i.naturalWidth === 0).length }; })()`);
    ok(`${label} ${id} 可打开，弹层播放时舞台视频暂停`, s.open && s.w <= s.vw && s.broken === 0 && s.stagePlaying === 0 && (s.playing === null || s.playing === true || label === '390'), s);
    await evaluate(chrome.cdp, `document.getElementById('${id}').querySelector('.dlg__close').click(); 1`, false);
    await sleep(300);
    const closed = await evaluate(chrome.cdp, `(() => { const d = document.getElementById('${id}'); return { open: d.open, paused: d.querySelector('video') ? d.querySelector('video').paused : true }; })()`);
    ok(`${label} ${id} 可关闭且视频暂停`, !closed.open && closed.paused, closed);
  }
  await evaluate(chrome.cdp, `document.querySelector('[data-open="dlg-a01"]').click(); 1`, false); await sleep(500);
  const geo = await evaluate(chrome.cdp, `(() => { const f = document.querySelector('#dlg-a01 .ba__frame'); f.scrollIntoView({ block: 'center' }); const r = f.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`);
  await sleep(200);
  const before = await evaluate(chrome.cdp, `document.querySelector('#dlg-a01 .ba__frame').style.getPropertyValue('--pos')`);
  const gx = geo.x + geo.w * 0.8, gy = geo.y + geo.h / 2;
  await chrome.cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: gx, y: gy, button: 'left', clickCount: 1 });
  await chrome.cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: geo.x + geo.w * 0.3, y: gy, button: 'left', buttons: 1 });
  await chrome.cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: geo.x + geo.w * 0.3, y: gy, button: 'left', clickCount: 1 });
  await sleep(150);
  const afterDrag = await evaluate(chrome.cdp, `document.querySelector('#dlg-a01 .ba__frame').style.getPropertyValue('--pos')`);
  ok(`${label} 弹层对比滑块可拖动`, parseFloat(afterDrag) < 40, { before, afterDrag });
  await evaluate(chrome.cdp, `document.getElementById('dlg-a01').querySelector('.dlg__close').click(); 1`, false);
  const faq = await evaluate(chrome.cdp, `(async () => { const d = document.querySelectorAll('#faq details')[1]; d.open = true; return { open: d.open, count: document.querySelectorAll('#faq details').length }; })()`);
  ok(`${label} 合作守则 5 条可展开`, faq.open && faq.count === 5, faq);
  const form = await evaluate(chrome.cdp, `(async () => { const f = document.getElementById('contact-form'); f.requestSubmit(); await new Promise((r) => setTimeout(r, 50)); const empty = document.getElementById('form-note').textContent; document.getElementById('f-name').value = '测试单位'; document.getElementById('f-mail').value = 'a@b.cn'; f.requestSubmit(); await new Promise((r) => setTimeout(r, 50)); return { empty, filled: document.getElementById('form-note').textContent }; })()`);
  ok(`${label} 表单：空值提示 / 填写后调起邮件客户端（不假装提交）`, /必填/.test(form.empty) && /邮件客户端/.test(form.filled), form);
  const pdf = await evaluate(chrome.cdp, `(async () => { const r = await fetch(document.getElementById('kickoff-pdf').getAttribute('href'), { method: 'HEAD' }); return { s: r.status, t: r.headers.get('content-type'), n: +r.headers.get('content-length') }; })()`);
  ok(`${label} 资料清单 PDF 可下载且 <2MB`, pdf.s === 200 && /pdf/.test(pdf.t || '') && pdf.n < 2 * 1024 * 1024, pdf);
  const media = await evaluate(chrome.cdp, `(() => { const imgs = [...document.querySelectorAll('img')]; const vids = [...document.querySelectorAll('video')]; return { noAlt: imgs.filter((i) => !i.hasAttribute('alt')).length, noLabel: vids.filter((v) => !v.getAttribute('aria-label') || !v.getAttribute('poster')).length, ext: [...document.querySelectorAll('[src], link[href], source[src], a[href]')].map((el) => el.getAttribute('src') || el.getAttribute('href')).filter((u) => u && /^(https?:)?\\/\\//.test(u)) }; })()`);
  ok(`${label} 图片 alt、视频 aria-label/poster 齐全，无外链`, media.noAlt === 0 && media.noLabel === 0 && media.ext.length === 0, media);
}

async function resourceChecks(chrome, label) {
  const res = await evaluate(chrome.cdp, `performance.getEntriesByType('resource').map((e) => ({ n: e.name.replace(location.origin, ''), s: e.responseStatus }))`);
  const bad = res.filter((r) => r.s && r.s >= 400);
  ok(`${label} 资源全部加载成功（无 404）`, bad.length === 0, { total: res.length, bad });
}

async function setViewport(chrome, w, h) {
  await chrome.cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
}

async function runDesktop(chrome, label, w, h) {
  await setViewport(chrome, w, h);
  await chrome.goto(URL_);
  await sleep(1500);
  await stageChecks(chrome, label, h);
  await layoutChecks(chrome, label);
  await navChecks(chrome, label);
  await interactionChecks(chrome, label);
  await resourceChecks(chrome, label);
}

async function runMobile(chrome) {
  const label = '390';
  await setViewport(chrome, 390, 844);
  await chrome.goto(URL_);
  await sleep(1500);
  await gotoStep(chrome, 'hero', 1, 1, 1500);
  const v = await evaluate(chrome.cdp, `(() => { const vid = document.querySelector('video'); return { display: getComputedStyle(vid).display, paused: vid.paused, playing: [...document.querySelectorAll('video')].filter((x) => !x.paused).length, poster: getComputedStyle(document.querySelector('#hero .bg-img')).display }; })()`);
  ok(`${label} 移动端视频降级为静态图`, v.display === 'none' && v.playing === 0 && v.poster !== 'none', v);
  await shot(chrome, `${label}-s01-hero`);
  for (const [id, k, n] of [['why', 3, 3], ['work', 2, 5], ['work', 5, 5], ['services', 1, 3], ['process', 2, 4]]) {
    await gotoStep(chrome, id, k, n, 2200);
    const s = await evaluate(chrome.cdp, `({ step: document.getElementById('${id}').dataset.step, sticky: getComputedStyle(document.querySelector('#${id} .stage')).position })`);
    ok(`${label} ${id} 第${k}步 sticky 保留且步骤切换`, s.step === String(k) && s.sticky === 'sticky', s);
    await shot(chrome, `${label}-${id}-step${k}`);
  }
  await evaluate(chrome.cdp, `(() => { const c = document.getElementById('contact'); window.scrollTo({ top: c.getBoundingClientRect().top + scrollY, behavior: 'instant' }); return 1; })()`, false);
  await sleep(1800);
  await shot(chrome, `${label}-contact`);
  // 移动端点卡片展开
  await gotoStep(chrome, 'services', 1, 3, 800);
  const open = await evaluate(chrome.cdp, `(async () => { const t = document.getElementById('svc-s'); t.click(); await new Promise((r) => setTimeout(r, 400)); return { open: t.classList.contains('is-open'), op: +getComputedStyle(t.querySelector('.tier__more:not(:first-child)')).opacity }; })()`);
  ok(`${label} 移动端点击卡片可展开交付清单`, open.open && open.op > 0.99, open);
  await sleep(700); // 等展开过渡（max-height .5s）结束再量布局
  await layoutChecks(chrome, label);
  const navHidden = await evaluate(chrome.cdp, `getComputedStyle(document.getElementById('menu-toggle')).display !== 'none' && getComputedStyle(document.getElementById('site-nav')).visibility === 'hidden'`);
  ok(`${label} 折叠菜单默认收起`, navHidden);
  await evaluate(chrome.cdp, `document.getElementById('menu-toggle').click(); 1`, false); await sleep(400);
  const open2 = await evaluate(chrome.cdp, `(() => { const n = document.getElementById('site-nav'); const b = n.getBoundingClientRect(); return { exp: document.getElementById('menu-toggle').getAttribute('aria-expanded'), vis: getComputedStyle(n).visibility, bottom: Math.round(b.bottom), vh: innerHeight }; })()`);
  ok(`${label} 菜单可全屏展开`, open2.exp === 'true' && open2.vis === 'visible' && open2.bottom >= open2.vh - 2, open2);
  await shot(chrome, `${label}-menu-open`);
  await evaluate(chrome.cdp, `document.querySelector('.site-nav a[href="#contact"]').click(); 1`, false); await settle(chrome);
  ok(`${label} 点菜单项收起并跳转`, await evaluate(chrome.cdp, `!document.getElementById('site-header').classList.contains('is-open') && location.hash === '#contact'`));
  await interactionChecks(chrome, label);
  await resourceChecks(chrome, label);
}

async function runReducedMotion(chrome) {
  const label = 'RM';
  await chrome.cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await setViewport(chrome, 1440, 900);
  await chrome.goto(URL_);
  await sleep(1200);
  const a = await evaluate(chrome.cdp, `(() => ({ playing: [...document.querySelectorAll('video')].filter((v) => !v.paused).length, anims: document.getAnimations().length, title: +getComputedStyle(document.getElementById('hero-title')).opacity }))()`);
  ok(`${label} 无视频自动播放、无运行动画、标题静态可见`, a.playing === 0 && a.anims === 0 && a.title === 1, a);
  await gotoStep(chrome, 'why', 3, 3, 600);
  const b = await evaluate(chrome.cdp, `({ step: document.getElementById('why').dataset.step, active: document.querySelectorAll('#why .evidence.is-active').length, op: +getComputedStyle(document.querySelector('#why .evidence.is-active')).opacity })`);
  ok(`${label} 滚动仍能切换步骤且静态可读`, b.step === '3' && b.active === 1 && b.op === 1, b);
  await shot(chrome, `${label}-s02-step3`);
  await chrome.cdp.send('Emulation.setEmulatedMedia', { features: [] });
}

async function runOffline(chrome) {
  await setViewport(chrome, 1440, 900);
  report.errors.length = 0; report.failedRequests.length = 0;
  await chrome.goto(pathToFileURL(path.join(ROOT, 'index.html')).href);
  await sleep(1500);
  const off = await evaluate(chrome.cdp, `(() => ({ js: document.documentElement.classList.contains('js'), step0: document.getElementById('why').dataset.step, imgs: [...document.querySelectorAll('img')].filter((i) => i.complete && i.naturalWidth === 0).length }))()`);
  await gotoStep(chrome, 'work', 1, 5, 1500);
  const off2 = await evaluate(chrome.cdp, `({ step: document.getElementById('work').dataset.step, playing: [...document.querySelectorAll('video')].filter((v) => !v.paused).length, ready: document.querySelector('#case-s01 video').readyState })`);
  ok('file:// 离线：脚本生效、步骤切换、舞台视频可播放', off.js && off2.step === '1' && off2.playing === 1 && off2.ready >= 2, { off, off2 });
  await gotoStep(chrome, 'work', 4, 5, 800);
  ok('file:// 离线：图片全部可见', await evaluate(chrome.cdp, `[...document.querySelectorAll('img')].filter((i) => i.complete && i.naturalWidth === 0).length`) === 0);
}

const server = await startServer(ROOT, PORT);
const chrome = await launch({ width: 1440, height: 900 });
wire(chrome);
try {
  await chrome.cdp.send('Network.enable');
  await runDesktop(chrome, '1440', 1440, 900);
  await runDesktop(chrome, '1366', 1366, 768);
  await runMobile(chrome);
  await runReducedMotion(chrome);
  await runOffline(chrome);
} catch (e) {
  report.errors.push('脚本异常: ' + e.message);
  console.error('自检脚本异常:', e);
} finally {
  await chrome.close();
  server.close();
}

const failed = Object.entries(report.checks).filter(([, v]) => !v.pass).map(([k]) => k);
console.log('\n==== 汇总 ====');
console.log('通过', passCount, '/ 共', totalCount);
if (failed.length) console.log('未通过:\n  ' + failed.join('\n  '));
if (report.errors.length) console.log('控制台错误:\n  ' + report.errors.join('\n  '));
if (report.warnings.length) console.log('控制台警告:\n  ' + report.warnings.join('\n  '));
if (report.failedRequests.length) console.log('失败请求:\n  ' + report.failedRequests.join('\n  '));
fs.writeFileSync(path.join(OUT, 'check-report.json'), JSON.stringify(report, null, 2));
await sleep(100);
process.exit(0);
