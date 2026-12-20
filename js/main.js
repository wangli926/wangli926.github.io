/* =====================================================================
   王莉｜空间规划视觉叙事 — 交互脚本（原生 JS，无依赖）
   滚动系统只做四件事：
   ① 计算每个章节的滚动进度 progress，写入 CSS 变量 --p / --q
   ② 按 progress 切换 data-step 与 .is-active / .is-past / .is-next / .is-dim
   ③ 控制视频播放/暂停与懒加载（同一时间只播放一个视频）
   ④ 控制 Before / After 遮罩线随滚动 scrub（可拖动覆盖）
   不劫持滚轮，保持自然滚动。
   其余：顶栏状态与章节高亮、移动菜单、案例弹层、对比滑块、mailto 表单。
   ===================================================================== */
(() => {
  'use strict';

  /* 联系方式：与 index.html 中 #contact-email 保持一致（占位邮箱，待替换） */
  const CONTACT = { email: 'wangli@example.com' };

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = window.matchMedia('(max-width: 900px)');
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const passive = { passive: true };

  /* ---------- 0. 固定顶栏 ---------- */
  const header = $('#site-header');
  const fab = $('.fab');
  const navLinks = $$('.site-nav a');
  const railLinks = $$('.rail a');

  /* ---------- 1+2. 章节进度 → --p / --q，切 step ---------- */
  const chapters = $$('.chapter[data-steps]').map((el) => ({
    el,
    stage: $('.stage', el),
    n: Number(el.dataset.steps) || 1,
    step: 0,
    p: -1,
    dim: el.hasAttribute('data-dim'),
    items: $$('[data-step-item]', el).map((it) => ({ it, ks: it.dataset.stepItem.split(',').map(Number) })),
  }));
  let currentId = '';

  function applyStep(c, step) {
    if (step === c.step) return;
    c.step = step;
    c.el.dataset.step = String(step);
    for (const { it, ks } of c.items) {
      const active = ks.indexOf(step) !== -1;
      const past = Math.max.apply(null, ks) < step;
      it.classList.toggle('is-active', active);
      it.classList.toggle('is-past', past);
      it.classList.toggle('is-next', !active && !past);
      it.classList.toggle('is-dim', c.dim && !active);
    }
    // 换步骤后，舞台内被拖动过的遮罩线交还给滚动
    $$('.ba-stage[data-drag]', c.el).forEach((b) => { b.removeAttribute('data-drag'); b.style.removeProperty('--pos'); });
  }

  let ticking = false;
  function schedule() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  }

  function update() {
    ticking = false;
    const vh = window.innerHeight;
    let current = '';
    for (const c of chapters) {
      const r = c.el.getBoundingClientRect();
      const travel = c.el.offsetHeight - c.stage.offsetHeight;
      // progress = clamp((scrollY - top) / (height - innerHeight), 0, 1)；无行程的章节用视口高度作分母
      const p = travel > 1 ? clamp01(-r.top / travel) : clamp01(-r.top / vh);
      if (p !== c.p) {
        c.p = p;
        c.el.style.setProperty('--p', p.toFixed(4));
      }
      if (!c.el.classList.contains('is-in') && r.top < vh * 0.4) c.el.classList.add('is-in');
      if (c.el.classList.contains('is-in')) {
        const step = Math.min(c.n, Math.floor(p * c.n) + 1);
        applyStep(c, step);
        c.el.style.setProperty('--q', (p * c.n - (step - 1)).toFixed(4));
      }
      if (r.top <= vh * 0.5 && r.bottom > vh * 0.5) current = c.el.id;
    }
    if (current !== currentId) {
      currentId = current;
      const hash = '#' + current;
      navLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === hash));
      railLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === hash));
      document.body.dataset.theme = current === 'services' || current === 'process' ? 'light' : 'dark';
      // 05/06 章节内已有“发起诊断”入口，悬浮按钮退场避免重叠
      if (fab) fab.classList.toggle('is-hidden', current === 'process' || current === 'contact');
    }
    header.classList.toggle('is-scrolled', window.scrollY > 24);
    syncVideos();
  }

  /* ---------- 3. 视频：静音、单播、懒加载、离屏暂停 ---------- */
  let openDlgEl = null;
  const videos = $$('video[data-video]');

  function syncVideos() {
    const can = !reduceMotion.matches && !mobile.matches && !document.hidden;
    const vh = window.innerHeight;
    for (const v of videos) {
      const dlg = v.closest('dialog');
      let want = false;
      if (can) {
        if (dlg) want = dlg.open;
        else if (!openDlgEl) {
          const host = v.closest('.chapter');
          if (host) {
            const r = host.getBoundingClientRect();
            const scene = v.closest('[data-step-item]');
            const visible = r.top < vh && r.bottom > 0;
            want = visible && (v.dataset.play === 'view' || !!(scene && scene.classList.contains('is-active')));
          }
        }
      }
      if (want && v.paused) {
        const pr = v.play();
        if (pr && pr.catch) pr.catch(() => {});
      } else if (!want && !v.paused) {
        v.pause();
      }
    }
  }

  videos.forEach((v) => {
    v.muted = true;
    v.defaultMuted = true;
    v.setAttribute('muted', '');
    v.addEventListener('error', () => v.classList.add('is-broken'), true);
  });
  if (mobile.matches || reduceMotion.matches) {
    videos.forEach((v) => { v.removeAttribute('autoplay'); v.pause(); });
  }
  if (reduceMotion.addEventListener) {
    reduceMotion.addEventListener('change', () => {
      if (reduceMotion.matches) videos.forEach((v) => { v.removeAttribute('autoplay'); v.pause(); });
      schedule();
    });
  }
  if (mobile.addEventListener) mobile.addEventListener('change', schedule);
  document.addEventListener('visibilitychange', schedule);

  /* ---------- 4. Before / After：弹层内滑块 + 舞台内滚动 scrub ---------- */
  function bindSlider(frame, opts) {
    const handle = $('.ba__handle, .ba-stage__handle', frame);
    if (!handle) return;
    const read = () => parseFloat(getComputedStyle(frame).getPropertyValue('--pos')) || 50;
    const set = (val) => {
      const v = Math.min(100, Math.max(0, val));
      frame.style.setProperty('--pos', v + '%');
      handle.setAttribute('aria-valuenow', String(Math.round(v)));
      if (opts.still) frame.setAttribute('data-drag', '');
    };
    const fromPointer = (e) => {
      const r = frame.getBoundingClientRect();
      set(((e.clientX - r.left) / r.width) * 100);
    };
    let dragging = false;
    let moved = 0;
    frame.addEventListener('pointerdown', (e) => {
      dragging = true;
      moved = 0;
      try { frame.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      fromPointer(e);
      handle.focus({ preventScroll: true });
    });
    frame.addEventListener('pointermove', (e) => { if (dragging) { moved += 1; fromPointer(e); } });
    frame.addEventListener('pointerup', () => { dragging = false; });
    frame.addEventListener('pointercancel', () => { dragging = false; });
    handle.addEventListener('keydown', (e) => {
      let delta = 0;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') delta = -3;
      else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') delta = 3;
      else if (e.key === 'Home') delta = -999;
      else if (e.key === 'End') delta = 999;
      if (!delta) return;
      e.preventDefault();
      set(read() + delta);
    });
    if (!opts.still) set(50);
  }
  $$('[data-ba] .ba__frame').forEach((f) => bindSlider(f, { still: false }));
  $$('.ba-stage').forEach((f) => bindSlider(f, { still: true }));

  /* ---------- 案例索引：点击跳到对应步骤（自然滚动，不劫持） ---------- */
  $$('[data-goto]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const c = chapters.find((x) => x.el === btn.closest('.chapter'));
      if (!c) return;
      const k = Number(btn.dataset.goto);
      const travel = Math.max(0, c.el.offsetHeight - c.stage.offsetHeight);
      const top = c.el.getBoundingClientRect().top + window.scrollY + travel * ((k - 0.5) / c.n);
      window.scrollTo({ top, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    });
  });

  /* ---------- 对比条：点开看完整表 ---------- */
  $$('.strip__bar').forEach((bar) => {
    bar.addEventListener('click', () => {
      const panel = document.getElementById(bar.getAttribute('aria-controls'));
      if (!panel) return;
      const open = panel.hidden;
      panel.hidden = !open;
      bar.setAttribute('aria-expanded', String(open));
    });
  });

  /* ---------- 服务矩阵：移动端点卡片展开 ---------- */
  $$('.tier').forEach((tier) => {
    tier.addEventListener('click', () => {
      if (!mobile.matches) return;
      tier.classList.toggle('is-open');
    });
  });

  /* ---------- 案例弹层（<dialog>） ---------- */
  let lastFocus = null;
  function openDialog(d) {
    if (!d) return;
    lastFocus = document.activeElement;
    if (typeof d.showModal === 'function') { if (!d.open) d.showModal(); } else d.setAttribute('open', '');
    openDlgEl = d;
    const close = $('.dlg__close', d);
    if (close) close.focus({ preventScroll: true });
    syncVideos();
  }
  function closeDialog(d) {
    if (!d) return;
    if (typeof d.close === 'function' && d.open) d.close(); else d.removeAttribute('open');
    openDlgEl = null;
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus({ preventScroll: true });
    syncVideos();
  }
  $$('[data-open]').forEach((btn) => btn.addEventListener('click', () => openDialog(document.getElementById(btn.getAttribute('data-open')))));
  $$('dialog').forEach((d) => {
    d.addEventListener('click', (e) => {
      if (e.target !== d) return;
      const r = d.getBoundingClientRect();
      const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      if (outside) closeDialog(d);
    });
    d.addEventListener('cancel', () => { openDlgEl = null; syncVideos(); });
    d.addEventListener('close', () => {
      openDlgEl = null;
      if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus({ preventScroll: true });
      syncVideos();
    });
  });
  $$('[data-close]').forEach((b) => b.addEventListener('click', () => closeDialog(b.closest('dialog'))));

  /* ---------- 移动端折叠菜单 ---------- */
  const menuToggle = $('#menu-toggle');
  function setMenu(open) {
    header.classList.toggle('is-open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
    document.body.classList.toggle('menu-open', open);
  }
  menuToggle.addEventListener('click', () => setMenu(!header.classList.contains('is-open')));
  navLinks.forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && header.classList.contains('is-open')) { setMenu(false); menuToggle.focus(); }
  });
  if (mobile.addEventListener) mobile.addEventListener('change', (e) => { if (!e.matches) setMenu(false); });

  /* ---------- 图片缺失兜底（不白屏） ---------- */
  $$('img').forEach((img) => {
    img.addEventListener('error', () => {
      const box = img.closest('figure, .media, .mini-ba, .proof__card, .file');
      if (box) box.classList.add('is-missing');
      img.style.visibility = 'hidden';
    });
  });

  /* ---------- 发起诊断表单：mailto + 复制邮箱（无后端，不假装提交） ---------- */
  const form = $('#contact-form');
  const formNote = $('#form-note');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('#f-name').value.trim();
      const mail = $('#f-mail').value.trim();
      if (!name || !mail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) {
        formNote.classList.remove('is-ok');
        formNote.textContent = '请填写单位 / 称呼与有效邮箱（必填项）。';
        return;
      }
      const type = $('#f-type').value;
      const level = $('#f-level').value;
      const brief = $('#f-brief').value.trim() || '（未填写）';
      const subject = '[视觉诊断] ' + name + ' · ' + type;
      const body = ['单位与称呼：' + name, '联系邮箱：' + mail, '项目类型：' + type, '交付级别意向：' + level, '', '项目简述：', brief].join('\n');
      formNote.classList.add('is-ok');
      formNote.textContent = '正在调起邮件客户端……若未弹出，请复制邮箱自行联系。';
      window.location.href = 'mailto:' + CONTACT.email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    });
  }
  const copyBtn = $('[data-copy-email]');
  const copyStatus = $('#copy-status');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      let ok = false;
      try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(CONTACT.email); ok = true; } } catch (err) { ok = false; }
      if (!ok) {
        const ta = document.createElement('textarea');
        ta.value = CONTACT.email; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.left = '-9999px';
        document.body.appendChild(ta); ta.select();
        try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
        document.body.removeChild(ta);
      }
      copyStatus.textContent = ok ? '已复制邮箱' : '复制失败，请手动选中邮箱复制';
    });
  }

  /* ---------- 启动 ---------- */
  window.addEventListener('scroll', schedule, passive);
  window.addEventListener('resize', schedule, passive);
  update();
})();
