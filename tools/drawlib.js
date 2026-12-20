/* =====================================================================
   drawlib.js — 王莉作品集「占位素材」生成库（浏览器端）
   由 tools/gen-assets.mjs 通过无头 Chrome 调用；不属于网站运行时依赖。
   全部图形均为程序化生成：不联网、不盗图、不含任何真实地理边界。
   ===================================================================== */
(function (global) {
  'use strict';
  const WL = {};

  /* ---------- 色板与字体（与网站 CSS 变量一致） ---------- */
  const PAL = {
    warm: '#F5F3EE', rock: '#D8D4CB', ink: '#16211D', green: '#1F4D3A', gold: '#C8A45C',
    deep: '#0E1614', onDark: '#ECEAE3', line: 'rgba(236,234,227,0.14)',
  };
  const SANS = '"Noto Sans SC","Source Han Sans SC","Microsoft YaHei",sans-serif';
  const MONO = '"Roboto Mono","Consolas","Courier New",monospace';
  const F = (w, s, mono) => w + ' ' + s + 'px ' + (mono ? MONO : SANS);
  const OFFICE_SANS = 'SimHei,"Microsoft YaHei",sans-serif';
  const OFFICE_SERIF = 'SimSun,"Songti SC",serif';

  /* ---------- 基础工具 ---------- */
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function easeIO(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function wrap(ctx, text, maxW) {
    const lines = []; let cur = '';
    for (const ch of text) {
      if (cur && ctx.measureText(cur + ch).width > maxW) { lines.push(cur); cur = ch; } else cur += ch;
    }
    if (cur) lines.push(cur);
    return lines;
  }
  function tag(ctx, W, H, dark, text, topRight) {
    ctx.save();
    ctx.font = F(400, Math.max(14, Math.round(W * 0.011)));
    ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = dark ? 'rgba(236,234,228,0.30)' : 'rgba(22,33,29,0.34)';
    ctx.fillText(text || '示例占位·待替换', W - W * 0.022, topRight ? H * 0.088 : H - H * 0.03);
    ctx.restore();
  }
  function kicker(ctx, text, x, y, color) {
    ctx.save();
    ctx.font = F(500, 22, true); ctx.letterSpacing = '4px'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = color || PAL.gold; ctx.fillText(text, x, y);
    ctx.restore();
  }
  function brackets(ctx, x, y, w, h, len, lw, color) {
    ctx.save(); ctx.lineWidth = lw || 2; ctx.strokeStyle = color || 'rgba(200,164,92,0.9)'; ctx.lineCap = 'square';
    const L = Math.min(len, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x, y + L); ctx.lineTo(x, y); ctx.lineTo(x + L, y);
    ctx.moveTo(x + w - L, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + L);
    ctx.moveTo(x + w, y + h - L); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - L, y + h);
    ctx.moveTo(x + L, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - L);
    ctx.stroke(); ctx.restore();
  }
  function crosshair(ctx, x, y, gap, color, span) {
    ctx.save(); ctx.lineWidth = 1.5; ctx.strokeStyle = color; ctx.lineCap = 'butt';
    const s = span || 220;
    ctx.beginPath();
    ctx.moveTo(x - s, y); ctx.lineTo(x - gap, y); ctx.moveTo(x + gap, y); ctx.lineTo(x + s, y);
    ctx.moveTo(x, y - s); ctx.lineTo(x, y - gap); ctx.moveTo(x, y + gap); ctx.lineTo(x, y + s);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, gap * 0.55, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
    ctx.restore();
  }

  /* ---------- 噪声 / 地形 ---------- */
  function hash2(x, y, s) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function vnoise(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, s, oct) {
    let sum = 0, amp = 0.5, f = 1, norm = 0;
    for (let i = 0; i < (oct || 5); i++) { sum += amp * vnoise(x * f, y * f, s + i * 131); norm += amp; amp *= 0.5; f *= 2.02; }
    return sum / norm;
  }
  function ridged(x, y, s, oct) {
    let sum = 0, amp = 0.5, f = 1, norm = 0, prev = 1;
    for (let i = 0; i < (oct || 5); i++) {
      let n = 1 - Math.abs(2 * vnoise(x * f, y * f, s + i * 197) - 1);
      n = n * n * prev; prev = n; sum += n * amp; norm += amp; amp *= 0.5; f *= 2.03;
    }
    return sum / norm;
  }
  function makeField(nx, ny, o) {
    const k = o.k || 3.2, asp = nx / ny, Fd = new Float32Array(nx * ny);
    let mn = 9, mx = -9;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = (i / (nx - 1)) * k * asp + (o.ox || 0), y = (j / (ny - 1)) * k + (o.oy || 0);
      let v = fbm(x, y, o.seed || 1, o.oct || 5);
      if (o.ridge) v = v * 0.55 + ridged(x, y, o.seed || 1, 5) * 0.45;
      Fd[j * nx + i] = v; if (v < mn) mn = v; if (v > mx) mx = v;
    }
    for (let i = 0; i < Fd.length; i++) Fd[i] = (Fd[i] - mn) / (mx - mn);
    return Fd;
  }
  /* marching squares 等高线 */
  function contour(ctx, Fd, nx, ny, W, H, lv) {
    const sx = W / (nx - 1), sy = H / (ny - 1);
    ctx.beginPath();
    for (let j = 0; j < ny - 1; j++) {
      const y = j * sy, r0 = j * nx, r1 = r0 + nx;
      for (let i = 0; i < nx - 1; i++) {
        const a = Fd[r0 + i], b = Fd[r0 + i + 1], c = Fd[r1 + i + 1], d = Fd[r1 + i];
        const m = (a > lv ? 8 : 0) | (b > lv ? 4 : 0) | (c > lv ? 2 : 0) | (d > lv ? 1 : 0);
        if (m === 0 || m === 15) continue;
        const x = i * sx;
        const T = [x + sx * ((lv - a) / (b - a)), y], R = [x + sx, y + sy * ((lv - b) / (c - b))],
          B = [x + sx * ((lv - d) / (c - d)), y + sy], L = [x, y + sy * ((lv - a) / (d - a))];
        const ln = (p, q) => { ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); };
        switch (m) {
          case 1: case 14: ln(L, B); break;
          case 2: case 13: ln(B, R); break;
          case 3: case 12: ln(L, R); break;
          case 4: case 11: ln(T, R); break;
          case 6: case 9: ln(T, B); break;
          case 7: case 8: ln(T, L); break;
          case 5: ln(T, L); ln(B, R); break;
          case 10: ln(T, R); ln(L, B); break;
          default: break;
        }
      }
    }
    ctx.stroke();
  }
  function drawContours(ctx, w, h, o) {
    const nx = o.nx || Math.round(w / 8), ny = Math.round((nx * h) / w);
    const Fd = makeField(nx, ny, { k: o.k || 3, seed: o.seed || 1, ox: o.ox || 0, oy: o.oy || 0 });
    const n = o.levels || 18;
    for (let l = 1; l < n; l++) {
      const major = l % 5 === 0;
      ctx.lineWidth = major ? (o.majorW || 1.6) : (o.minorW || 1);
      ctx.strokeStyle = major ? (o.major || 'rgba(200,164,92,0.38)') : (o.minor || 'rgba(216,212,203,0.16)');
      contour(ctx, Fd, nx, ny, w, h, l / n);
    }
  }
  function terrainLayer(w, h, o) { const c = mk(w, h); drawContours(c.getContext('2d'), w, h, o); return c; }
  function gridLayer(w, h, step, color) {
    const c = mk(w, h), ctx = c.getContext('2d');
    ctx.strokeStyle = color || 'rgba(200,164,92,0.07)'; ctx.lineWidth = 1;
    for (let x = 0.5 + step; x < w; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0.5 + step; y < h; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    return c;
  }
  function vignette(ctx, W, H, a) {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,' + a + ')');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  function sweep(ctx, W, H, t, alpha) {
    const span = W + H, p = (t * 1.4 - 0.2) * span;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(W / 2, H / 2); ctx.rotate(-0.62); ctx.translate(p - span / 2, 0);
    const g = ctx.createLinearGradient(-320, 0, 320, 0);
    g.addColorStop(0, 'rgba(200,164,92,0)'); g.addColorStop(0.5, 'rgba(200,164,92,' + alpha + ')'); g.addColorStop(1, 'rgba(200,164,92,0)');
    ctx.fillStyle = g; ctx.fillRect(-340, -1700, 680, 3400);
    ctx.restore();
  }
  function cloudLayer(w, h, seed) {
    const c = mk(w, h), ctx = c.getContext('2d'), rnd = mulberry32(seed);
    for (let i = 0; i < 26; i++) {
      const x = rnd() * w, y = rnd() * h, r = 180 + rnd() * 340;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,0.42)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    return c;
  }
  const hsCache = {};
  /* 山体阴影（示意地形，非真实 DEM） */
  function hillshade(w, h, o) {
    o = o || {};
    const key = w + 'x' + h + ':' + (o.seed || 1) + ':' + (o.k || 4.2);
    if (hsCache[key]) return hsCache[key];
    const c = mk(w, h), ctx = c.getContext('2d');
    const ss = o.step || 2, nx = Math.ceil(w / ss) + 2, ny = Math.ceil(h / ss) + 2;
    const Fd = makeField(nx, ny, { k: o.k || 4.2, seed: o.seed || 1, ridge: true, oct: 6 });
    const at = (x, y) => {
      const x0 = Math.min(nx - 2, Math.max(0, Math.floor(x))), y0 = Math.min(ny - 2, Math.max(0, Math.floor(y)));
      const fx = Math.min(1, Math.max(0, x - x0)), fy = Math.min(1, Math.max(0, y - y0));
      const i = y0 * nx + x0;
      const a = Fd[i], b = Fd[i + 1], cc = Fd[i + nx], d = Fd[i + nx + 1];
      return (a * (1 - fx) + b * fx) * (1 - fy) + (cc * (1 - fx) + d * fx) * fy;
    };
    const img = ctx.createImageData(w, h), d = img.data, z = o.relief || 5.5;
    const Lx = 0.55, Ly = -0.6, Lz = 0.58;
    for (let py = 0; py < h; py++) {
      const y = py / ss;
      for (let px = 0; px < w; px++) {
        const x = px / ss;
        const e = at(x, y);
        const dx = (at(x + 0.5, y) - at(x - 0.5, y)) * z, dy = (at(x, y + 0.5) - at(x, y - 0.5)) * z;
        const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
        const shade = Math.max(0, (-dx * Lx - dy * Ly + Lz) * inv);
        const t = Math.pow(e, 1.25), sh = 0.4 + 0.8 * shade;
        let r = lerp(22, 222, t) * sh + 30 * shade * shade * t;
        let g = lerp(40, 216, t) * sh + 22 * shade * shade * t;
        let b = lerp(33, 203, t) * sh + 10 * shade * shade * t;
        const i = (py * w + px) * 4;
        d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    hsCache[key] = c;
    return c;
  }
  function sandboxFinish(ctx, w, h, o) {
    o = o || {};
    ctx.save();
    if (o.contours !== false) {
      ctx.strokeStyle = 'rgba(14,22,20,0.28)'; ctx.lineWidth = 1;
      drawContours(ctx, w, h, { k: 4.2, seed: o.seed || 1, nx: Math.round(w / 7), levels: 26, minor: 'rgba(14,22,20,0.26)', major: 'rgba(14,22,20,0.42)', majorW: 1.2 });
    }
    if (o.sweep !== false) {
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(0, 0, w * 0.7, h);
      g.addColorStop(0.1, 'rgba(200,164,92,0)'); g.addColorStop(0.46, 'rgba(200,164,92,0.20)'); g.addColorStop(0.62, 'rgba(200,164,92,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }
    vignette(ctx, w, h, o.vig == null ? 0.45 : o.vig);
    ctx.restore();
  }

  /* ---------- 深色品牌单页骨架 ---------- */
  function brandSlide(ctx, o) {
    const W = 1920, H = 1080, ts = o.titleSize || 64;
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#121F19'); g.addColorStop(1, '#0A110E');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(236,234,227,0.03)'; ctx.lineWidth = 1;
    for (let x = 120; x < W; x += 140) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    kicker(ctx, o.kicker, 120, 132);
    ctx.fillStyle = PAL.onDark; ctx.font = F(900, ts); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    const lines = wrap(ctx, o.title, o.tw || 1560);
    lines.forEach((ln, i) => ctx.fillText(ln, 120, 230 + i * ts * 1.26));
    const ry = 230 + lines.length * ts * 1.26 - 6;
    ctx.fillStyle = PAL.gold; ctx.fillRect(120, ry, 96, 4);
    ctx.strokeStyle = PAL.line; ctx.beginPath(); ctx.moveTo(120, 992); ctx.lineTo(1800, 992); ctx.stroke();
    ctx.fillStyle = 'rgba(236,234,227,.5)'; ctx.font = F(400, 18);
    ctx.fillText(o.foot, 120, 1032);
    ctx.font = F(500, 20, true); ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(236,234,227,.8)';
    ctx.fillText(o.page, 1800, 1032); ctx.textAlign = 'left';
    tag(ctx, W, H, true, null, true);
    return ry + 56;
  }
  function mapPanel(ctx, x, y, w, h, o) {
    o = o || {};
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.translate(x, y);
    ctx.fillStyle = o.bg || 'rgba(6,12,10,0.6)'; ctx.fillRect(0, 0, w, h);
    drawContours(ctx, w, h, { k: 2.6, seed: o.seed || 3, nx: Math.round(w / 6), levels: 20, minor: 'rgba(150,185,168,0.24)', major: 'rgba(200,164,92,0.5)', minorW: 0.8, majorW: 1.3, ox: o.ox || 0, oy: o.oy || 0 });
    const cx = w * 0.52, cy = h * 0.5, R = Math.min(w, h) * 0.3;
    const blob = (bx, by, rx, ry, seed, fill) => {
      ctx.beginPath();
      for (let a = 0; a <= 64; a++) {
        const th = (a / 64) * Math.PI * 2;
        const r = 0.72 + 0.4 * vnoise(Math.cos(th) * 1.8 + 5, Math.sin(th) * 1.8 + 5, seed);
        const px = bx + Math.cos(th) * rx * r, py = by + Math.sin(th) * ry * r;
        if (a) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    };
    if (o.zones) {
      blob(cx - w * 0.1, cy - h * 0.12, R * 0.75, R * 0.5, 91, 'rgba(200,164,92,0.16)');
      blob(cx + w * 0.12, cy + h * 0.06, R * 0.7, R * 0.45, 92, 'rgba(31,77,58,0.55)');
      blob(cx - w * 0.02, cy + h * 0.22, R * 0.6, R * 0.35, 93, 'rgba(216,212,203,0.10)');
    }
    ctx.beginPath();
    for (let a = 0; a <= 64; a++) {
      const th = (a / 64) * Math.PI * 2;
      const r = R * (0.72 + 0.4 * vnoise(Math.cos(th) * 1.8 + 5, Math.sin(th) * 1.8 + 5, 77));
      const px = cx + Math.cos(th) * r * 1.3, py = cy + Math.sin(th) * r;
      if (a) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = o.fill == null ? 'rgba(200,164,92,0.06)' : o.fill; ctx.fill();
    ctx.setLineDash([12, 8]); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(200,164,92,0.9)'; ctx.stroke(); ctx.setLineDash([]);
    if (o.cross !== false) crosshair(ctx, cx, cy, 28, 'rgba(200,164,92,0.95)', 120);
    ctx.strokeStyle = 'rgba(216,212,203,0.25)'; ctx.lineWidth = 1; ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
    brackets(ctx, 14, 14, w - 28, h - 28, 34, 2, 'rgba(200,164,92,0.85)');
    ctx.font = F(400, 15, true); ctx.fillStyle = 'rgba(236,234,227,.55)'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('N', w - 42, 66); ctx.beginPath(); ctx.moveTo(w - 36, 110); ctx.lineTo(w - 36, 74); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(w - 36, 74); ctx.lineTo(w - 41, 86); ctx.lineTo(w - 31, 86); ctx.closePath(); ctx.fillStyle = 'rgba(236,234,227,.55)'; ctx.fill();
    ctx.fillText('示意边界 / 非真实坐标', 32, h - 30);
    ctx.textAlign = 'right'; ctx.fillText('示意比例尺', w - 32, h - 30); ctx.textAlign = 'left';
    ctx.restore();
  }
  function card(ctx, x, y, w, h, o) {
    o = o || {};
    ctx.fillStyle = o.bg || 'rgba(236,234,227,0.04)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = o.border || 'rgba(236,234,227,0.12)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    if (o.accent !== false) { ctx.fillStyle = o.accentC || PAL.gold; ctx.fillRect(x, y, 44, 3); }
  }

  /* ---------- 图表 ---------- */
  function hbars(ctx, x, y, w, h, items, o) {
    o = o || {};
    const n = items.length, gap = h / n, bh = Math.min(36, gap * 0.46);
    items.forEach((it, i) => {
      const yy = y + i * gap + gap / 2;
      ctx.font = F(400, o.fs || 22); ctx.fillStyle = o.labelC || 'rgba(236,234,227,.72)'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText(it.label, x - 18, yy); ctx.textAlign = 'left';
      ctx.fillStyle = o.track || 'rgba(236,234,227,0.07)'; ctx.fillRect(x, yy - bh / 2, w, bh);
      ctx.fillStyle = it.c || PAL.gold; ctx.fillRect(x, yy - bh / 2, w * it.v, bh);
      if (it.val) { ctx.fillStyle = o.valC || 'rgba(236,234,227,.9)'; ctx.font = F(500, o.fs ? o.fs - 2 : 20, true); ctx.fillText(it.val, x + w * it.v + 14, yy); }
    });
    ctx.textBaseline = 'alphabetic';
  }
  function vbars(ctx, x, y, w, h, items, o) {
    o = o || {};
    const n = items.length, gap = w / n, bw = Math.min(110, gap * 0.5);
    ctx.strokeStyle = o.axis || 'rgba(236,234,227,0.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y + h + 0.5); ctx.lineTo(x + w, y + h + 0.5); ctx.stroke();
    items.forEach((it, i) => {
      const bx = x + i * gap + (gap - bw) / 2, bh = h * it.v;
      ctx.fillStyle = it.c || PAL.gold; ctx.fillRect(bx, y + h - bh, bw, bh);
      ctx.fillStyle = o.labelC || 'rgba(236,234,227,.7)'; ctx.font = F(400, o.fs || 22); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText(it.label, bx + bw / 2, y + h + 18);
      if (it.val) { ctx.font = F(500, o.fs ? o.fs - 2 : 20, true); ctx.fillStyle = o.valC || PAL.onDark; ctx.textBaseline = 'bottom'; ctx.fillText(it.val, bx + bw / 2, y + h - bh - 12); }
    });
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }
  function donut(ctx, cx, cy, r, items, thick) {
    let a = -Math.PI / 2; const th = thick || r * 0.36;
    items.forEach((it) => {
      const a2 = a + it.v * Math.PI * 2;
      ctx.beginPath(); ctx.arc(cx, cy, r - th / 2, a, a2); ctx.lineWidth = th; ctx.strokeStyle = it.c; ctx.stroke();
      a = a2;
    });
  }
  function lineArea(ctx, x, y, w, h, n, seed, color, o) {
    o = o || {};
    const rnd = mulberry32(seed); let v = 0.3; const pts = [];
    for (let i = 0; i < n; i++) { v += (rnd() - 0.4) * 0.12; v = Math.max(0.08, Math.min(0.95, v)); pts.push(v); }
    const X = (i) => x + (w * i) / (n - 1), Y = (p) => y + h * (1 - p);
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(X(i), Y(p)) : ctx.moveTo(X(i), Y(p))));
    ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath();
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, color.replace('A', '0.34')); g.addColorStop(1, color.replace('A', '0'));
    ctx.fillStyle = g; ctx.fill();
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(X(i), Y(p)) : ctx.moveTo(X(i), Y(p))));
    ctx.lineWidth = o.lw || 3; ctx.strokeStyle = color.replace('A', '1'); ctx.lineJoin = 'round'; ctx.stroke();
    return pts.map((p, i) => [X(i), Y(p)]);
  }
  function brandTable(ctx, x, y, w, cols, rows, o) {
    o = o || {};
    const hh = o.hh || 64, rh = o.rh || 60, widths = o.widths || cols.map(() => w / cols.length);
    ctx.fillStyle = o.head || PAL.ink; ctx.fillRect(x, y, w, hh);
    let cx = x;
    cols.forEach((c, i) => {
      ctx.fillStyle = o.headC || PAL.onDark; ctx.font = F(700, o.fs || 22); ctx.textBaseline = 'middle';
      ctx.textAlign = i === 0 ? 'left' : 'right';
      ctx.fillText(c, i === 0 ? cx + 24 : cx + widths[i] - 24, y + hh / 2); cx += widths[i];
    });
    rows.forEach((r, ri) => {
      const ry = y + hh + ri * rh;
      ctx.fillStyle = ri % 2 ? (o.stripe || '#EDEAE3') : (o.row || '#FFFFFF'); ctx.fillRect(x, ry, w, rh);
      cx = x;
      r.forEach((cellV, i) => {
        ctx.fillStyle = o.bodyC || PAL.ink; ctx.font = i === 0 ? F(700, o.fs - 2 || 20) : F(400, o.fs - 2 || 20, i > 0);
        ctx.textBaseline = 'middle'; ctx.textAlign = i === 0 ? 'left' : 'right';
        ctx.fillText(cellV, i === 0 ? cx + 24 : cx + widths[i] - 24, ry + rh / 2); cx += widths[i];
      });
    });
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }

  /* ---------- 办公室风格（Before）骨架 ---------- */
  function officeBase(ctx, o) {
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, 1920, 1080);
    ctx.fillStyle = '#1F1F1F'; ctx.font = 'bold 44px ' + OFFICE_SANS; ctx.textBaseline = 'alphabetic';
    const lines = wrap(ctx, o.title, 1728);
    lines.forEach((ln, i) => ctx.fillText(ln, 96, 104 + i * 56));
    const ry = 104 + lines.length * 56 + 10;
    ctx.fillStyle = '#C00000'; ctx.fillRect(96, ry, 1728, 4);
    tag(ctx, 1920, 1080, false);
    return ry + 4;
  }
  const OFFICE_COLORS = ['#4472C4', '#ED7D31', '#A5A5A5', '#FFC000', '#5B9BD5', '#70AD47'];
  function pie3d(ctx, cx, cy, r, items) {
    let a = 0;
    ctx.beginPath(); ctx.ellipse(cx, cy + 18, r, r * 0.62, 0, 0, Math.PI * 2); ctx.fillStyle = '#9DB7D9'; ctx.fill();
    items.forEach((it) => {
      ctx.beginPath(); ctx.moveTo(cx, cy + 18); ctx.ellipse(cx, cy + 18, r, r * 0.62, 0, a, a + it.v * Math.PI * 2); ctx.closePath(); ctx.fillStyle = '#7F9BC2'; ctx.fill(); a += it.v * Math.PI * 2;
    });
    a = 0;
    items.forEach((it, i) => {
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.ellipse(cx, cy, r, r * 0.62, 0, a, a + it.v * Math.PI * 2); ctx.closePath();
      ctx.fillStyle = OFFICE_COLORS[i % 6]; ctx.fill(); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; ctx.stroke(); a += it.v * Math.PI * 2;
    });
  }
  const FILLER = '荆江段及洪湖流域地处长江中游，是长江大保护的重要组成部分。近年来，流域内水生态环境质量总体改善，但仍存在水源涵养能力不足、湿地功能退化、面源污染、矿山生态破坏等突出问题。项目以山水林田湖草沙一体化保护和修复为主线，统筹上下游、左右岸、干支流，坚持保护优先、自然恢复为主，因地制宜采取保护保育、自然恢复、辅助修复、生态重建等模式。';

  /* ================= 图片定义 ================= */
  const IMG = {};
  const def = (name, w, h, q, fn) => { IMG[name] = { w, h, q, fn }; };

  /* --- 单页：S-01 区位分析 --- */
  def('s01_page_01', 1920, 1080, 0.8, (ctx) => {
    const top = brandSlide(ctx, {
      kicker: '01 / 区位分析 · LOCATION', title: '区位分析：项目区在流域生态格局中的位置',
      foot: '《黄河重点生态区（山西临汾）历史遗留废弃矿山生态修复实施方案》· 脱敏示意', page: '04',
    });
    const rows = [
      ['A1', '流域位置', '地处黄河中游东岸、汾河流域，是区域生态安全格局的重要节点。'],
      ['A2', '生态功能区', '项目区涉及水源涵养与水土保持功能，生态敏感性高。'],
      ['A3', '修复必要性', '历史遗留矿山破坏面集中，修复需求紧迫，示范意义突出。'],
    ];
    rows.forEach((r, i) => {
      const y = top + 30 + i * 180;
      ctx.fillStyle = PAL.gold; ctx.fillRect(120, y + 8, 3, 92);
      ctx.fillStyle = 'rgba(200,164,92,.9)'; ctx.font = F(500, 18, true); ctx.fillText(r[0], 148, y + 4);
      ctx.fillStyle = PAL.onDark; ctx.font = F(700, 30); ctx.fillText(r[1], 148, y + 42);
      ctx.fillStyle = 'rgba(236,234,227,.68)'; ctx.font = F(400, 21);
      wrap(ctx, r[2], 620).slice(0, 2).forEach((ln, k) => ctx.fillText(ln, 148, y + 80 + k * 30));
    });
    mapPanel(ctx, 900, top, 900, 960 - top, { seed: 12 });
  });
  /* --- 单页：S-01 修复格局 --- */
  def('s01_page_02', 1920, 1080, 0.8, (ctx) => {
    const top = brandSlide(ctx, {
      kicker: '02 / 修复格局 · FRAMEWORK', title: '修复格局：以流域为单元，分区分级施策',
      foot: '《黄河重点生态区（山西临汾）历史遗留废弃矿山生态修复实施方案》· 脱敏示意', page: '07',
    });
    ctx.fillStyle = 'rgba(236,234,227,.85)'; ctx.font = F(700, 26); ctx.fillText('修复任务结构（示意）', 120, top + 10);
    hbars(ctx, 250, top + 50, 520, 400, [
      { label: '地质灾害治理', v: 0.82, val: 'XX%', c: PAL.gold },
      { label: '地形地貌重塑', v: 0.66, val: 'XX%', c: '#7A9A8A' },
      { label: '植被恢复', v: 0.9, val: 'XX%', c: PAL.green },
      { label: '水源涵养', v: 0.48, val: 'XX%', c: '#7A9A8A' },
      { label: '监测管护', v: 0.22, val: 'XX%', c: 'rgba(216,212,203,.55)' },
    ], { fs: 21 });
    mapPanel(ctx, 960, top, 840, 960 - top, { seed: 18, zones: true });
  });

  /* --- S-02 沙盘 --- */
  def('s02_sandbox', 2560, 1440, 0.72, (ctx, W, H) => {
    ctx.drawImage(hillshade(W, H, { seed: 7 }), 0, 0);
    sandboxFinish(ctx, W, H, { seed: 7 });
    ctx.strokeStyle = 'rgba(200,164,92,0.45)'; ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 160) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 28); ctx.moveTo(x, H); ctx.lineTo(x, H - 28); ctx.stroke(); }
    for (let y = 0; y < H; y += 160) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(28, y); ctx.moveTo(W, y); ctx.lineTo(W - 28, y); ctx.stroke(); }
    brackets(ctx, 48, 48, W - 96, H - 96, 90, 2.5, 'rgba(200,164,92,0.8)');
    kicker(ctx, '3D TERRAIN MODEL / 三维地形沙盘', 96, 120, 'rgba(236,234,227,.85)');
    ctx.fillStyle = 'rgba(236,234,227,.7)'; ctx.font = F(400, 26);
    ctx.fillText('Blender DEM 地形沙盘 · 示意地形（非项目真实 DEM）· 光效与云层后期合成', 96, H - 96);
    tag(ctx, W, H, true);
  });
  def('s02_before', 1920, 1080, 0.8, (ctx) => {
    const top = officeBase(ctx, { title: '示范工程总体布局及修复任务安排' });
    ctx.fillStyle = '#222'; ctx.font = '22px ' + OFFICE_SERIF;
    wrap(ctx, FILLER.slice(0, 150), 1000).slice(0, 9).forEach((ln, i) => ctx.fillText(ln, 96, top + 56 + i * 36));
    /* 平面色块小图 */
    const x0 = 96, y0 = top + 400, w0 = 440, h0 = 300, rnd = mulberry32(9);
    ctx.fillStyle = '#EFE9D8'; ctx.fillRect(x0, y0, w0, h0);
    for (let j = 0; j < 10; j++) for (let i = 0; i < 14; i++) {
      const r = rnd();
      ctx.fillStyle = r < 0.3 ? '#C5E0B4' : r < 0.5 ? '#FFE699' : r < 0.6 ? '#BDD7EE' : r < 0.66 ? '#F4B084' : '#E2EFDA';
      ctx.fillRect(x0 + i * (w0 / 14), y0 + j * (h0 / 10), w0 / 14, h0 / 10);
    }
    ctx.strokeStyle = '#7F7F7F'; ctx.strokeRect(x0, y0, w0, h0);
    ctx.fillStyle = '#333'; ctx.font = '18px ' + OFFICE_SERIF; ctx.textAlign = 'center'; ctx.fillText('图1 项目区土地利用现状示意图', x0 + w0 / 2, y0 + h0 + 28); ctx.textAlign = 'left';
    pie3d(ctx, 800, top + 540, 170, [{ v: 0.34 }, { v: 0.26 }, { v: 0.18 }, { v: 0.12 }, { v: 0.1 }]);
    ['水生态', '土地', '林草', '矿山', '其他'].forEach((t, i) => {
      ctx.fillStyle = OFFICE_COLORS[i]; ctx.fillRect(1010, top + 450 + i * 36, 18, 18);
      ctx.fillStyle = '#333'; ctx.font = '18px ' + OFFICE_SERIF; ctx.fillText(t, 1040, top + 465 + i * 36);
    });
    ctx.fillStyle = '#333'; ctx.font = '18px ' + OFFICE_SERIF; ctx.textAlign = 'center'; ctx.fillText('图2 修复任务占比', 800, top + 760); ctx.textAlign = 'left';
    const px = 1200, py = top + 60, pw = 620, ph = 640;
    ctx.fillStyle = '#DDE3D0'; ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = '#A9C48E'; ctx.beginPath(); ctx.moveTo(px, py + ph); ctx.lineTo(px + 180, py + 220); ctx.lineTo(px + 300, py + 420); ctx.lineTo(px + 440, py + 150); ctx.lineTo(px + pw, py + ph); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#F2C14E'; ctx.beginPath(); ctx.arc(px + 520, py + 90, 40, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7F7F7F'; ctx.strokeRect(px, py, pw, ph);
    ctx.fillStyle = '#333'; ctx.font = '18px ' + OFFICE_SERIF; ctx.textAlign = 'center'; ctx.fillText('图3 项目区地形示意', px + pw / 2, py + ph + 28); ctx.textAlign = 'left';
  });
  def('s02_after', 1920, 1080, 0.74, (ctx, W, H) => {
    ctx.drawImage(hillshade(W, H, { seed: 7 }), 0, 0);
    const g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, 'rgba(10,17,14,0.92)'); g.addColorStop(0.55, 'rgba(10,17,14,0.35)'); g.addColorStop(1, 'rgba(10,17,14,0.15)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    brackets(ctx, 48, 48, W - 96, H - 96, 90, 2.5, 'rgba(200,164,92,0.8)');
    kicker(ctx, 'KEY VISUAL / 三维沙盘主视觉', 120, 170);
    ctx.fillStyle = PAL.onDark; ctx.font = F(900, 76);
    wrap(ctx, '北方防沙带（包头）历史遗留废弃矿山生态修复示范工程', 760, 3).forEach((ln, i) => ctx.fillText(ln, 120, 290 + i * 100));
    ctx.fillStyle = PAL.gold; ctx.fillRect(120, 590, 96, 4);
    ctx.fillStyle = 'rgba(236,234,227,.72)'; ctx.font = F(400, 24);
    ctx.fillText('Blender DEM 地形沙盘 / AE 光效与云层 / PPT 原生嵌入', 120, 660);
    tag(ctx, W, H, true);
  });

  /* --- A-01 --- */
  def('a01_before', 1920, 1080, 0.8, (ctx) => {
    const top = officeBase(ctx, { title: '关于荆江段及洪湖流域山水林田湖草沙一体化保护和修复项目的情况汇报' });
    ctx.font = '24px ' + OFFICE_SERIF;
    let y = top + 60;
    wrap(ctx, FILLER, 1080).forEach((ln, i) => {
      ctx.fillStyle = '#222'; ctx.fillText(ln, 96, y);
      if (i === 2) { ctx.fillStyle = 'rgba(255,255,0,0.7)'; ctx.fillRect(96, y - 24, ctx.measureText(ln).width, 30); ctx.fillStyle = '#C00000'; ctx.fillText(ln, 96, y); }
      if (i === 5) { ctx.fillStyle = '#0070C0'; ctx.fillText(ln, 96, y); }
      y += 42;
    });
    ctx.fillStyle = '#222'; ctx.font = '24px ' + OFFICE_SERIF;
    wrap(ctx, '下一步，我们将按照省市部署，进一步完善实施方案，强化要素保障，加快推进工程建设。', 1080).forEach((ln) => { ctx.fillText(ln, 96, y); y += 42; });
    const x0 = 1200, y0 = top + 40, w0 = 624, h0 = 380;
    ctx.fillStyle = '#E2EFDA'; ctx.fillRect(x0, y0, w0, h0);
    ctx.fillStyle = '#548235'; ctx.beginPath(); ctx.moveTo(x0, y0 + h0); ctx.lineTo(x0 + 200, y0 + 150); ctx.lineTo(x0 + 330, y0 + 250); ctx.lineTo(x0 + 430, y0 + 90); ctx.lineTo(x0 + w0, y0 + h0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7F7F7F'; ctx.strokeRect(x0, y0, w0, h0);
    ctx.fillStyle = '#333'; ctx.font = '18px ' + OFFICE_SERIF; ctx.textAlign = 'center'; ctx.fillText('图1 项目区范围示意图', x0 + w0 / 2, y0 + h0 + 26);
    pie3d(ctx, x0 + 300, y0 + h0 + 230, 150, [{ v: 0.4 }, { v: 0.3 }, { v: 0.2 }, { v: 0.1 }]);
    ['水生态保护修复', '土地整治', '矿山修复', '其他'].forEach((t, i) => { ctx.fillStyle = OFFICE_COLORS[i]; ctx.fillRect(x0 + 470, y0 + h0 + 160 + i * 32, 18, 18); ctx.fillStyle = '#333'; ctx.font = '16px ' + OFFICE_SERIF; ctx.textAlign = 'left'; ctx.fillText(t, x0 + 496, y0 + h0 + 175 + i * 32); });
    ctx.textAlign = 'left';
  });
  def('a01_after', 1920, 1080, 0.8, (ctx) => {
    const top = brandSlide(ctx, {
      kicker: '02 / 现状诊断 · DIAGNOSIS', title: '四类问题，一条主线：从问题识别到修复路径',
      foot: '《湖北长江荆江段及洪湖流域山水林田湖草沙一体化保护和修复项目》· 脱敏示意', page: '07',
    });
    const probs = [
      ['水生态功能退化', '河湖缓冲带受损，水文连通性下降'],
      ['土地退化与污染', '坡耕地水土流失，面源污染负荷较高'],
      ['林草质量不高', '林分结构单一，生态系统稳定性不足'],
      ['矿山生态破坏', '历史遗留废弃矿山，地形地貌与植被受损'],
    ];
    probs.forEach((p, i) => {
      const x = 120 + (i % 2) * 470, y = top + 20 + Math.floor(i / 2) * 270;
      card(ctx, x, y, 440, 240);
      ctx.fillStyle = 'rgba(200,164,92,.9)'; ctx.font = F(500, 18, true); ctx.fillText('0' + (i + 1), x + 28, y + 52);
      ctx.fillStyle = PAL.onDark; ctx.font = F(700, 30); ctx.fillText(p[0], x + 28, y + 104);
      ctx.fillStyle = 'rgba(236,234,227,.66)'; ctx.font = F(400, 20);
      wrap(ctx, p[1], 380).forEach((ln, k) => ctx.fillText(ln, x + 28, y + 146 + k * 30));
    });
    const sx = 1130, steps = ['问题识别', '空间分区', '工程布局', '效益评估'];
    ctx.fillStyle = 'rgba(236,234,227,.85)'; ctx.font = F(700, 24); ctx.fillText('叙事主线', sx, top + 20);
    ctx.strokeStyle = 'rgba(200,164,92,.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(sx + 14, top + 70); ctx.lineTo(sx + 14, top + 70 + 3 * 130); ctx.stroke();
    steps.forEach((s, i) => {
      const y = top + 70 + i * 130;
      ctx.beginPath(); ctx.arc(sx + 14, y, i === 1 ? 9 : 6, 0, Math.PI * 2); ctx.fillStyle = i === 1 ? PAL.gold : 'rgba(216,212,203,.7)'; ctx.fill();
      ctx.fillStyle = PAL.onDark; ctx.font = F(700, 28); ctx.fillText(s, sx + 48, y + 10);
      ctx.fillStyle = 'rgba(236,234,227,.5)'; ctx.font = F(400, 18); ctx.fillText(['现状本底 → 核心问题', '山水林田湖草沙分区', '任务落到空间', '生态 / 社会 / 经济'][i], sx + 48, y + 40);
    });
  });
  def('a01_page_01', 1920, 1080, 0.8, (ctx) => {
    const top = brandSlide(ctx, { kicker: '01 / 现状本底 · BASELINE', title: '现状本底：摸清家底，才有底气', foot: '《湖北长江荆江段及洪湖流域山水林田湖草沙一体化保护和修复项目》· 脱敏示意', page: '05' });
    ['流域面积', '林草覆盖率', '湿地面积', '矿山破坏面积'].forEach((t, i) => {
      const x = 120 + i * 425;
      card(ctx, x, top, 400, 190);
      ctx.fillStyle = PAL.gold; ctx.font = F(500, 46, true); ctx.fillText('XX', x + 28, top + 92);
      ctx.fillStyle = PAL.onDark; ctx.font = F(700, 24); ctx.fillText(t, x + 28, top + 140);
      ctx.fillStyle = 'rgba(236,234,227,.45)'; ctx.font = F(400, 16); ctx.fillText('数据待填（以甲方/GIS 为准）', x + 28, top + 170);
    });
    mapPanel(ctx, 120, top + 220, 1680, 960 - top - 220, { seed: 21, cross: false });
  });
  def('a01_page_02', 1920, 1080, 0.8, (ctx) => {
    const top = brandSlide(ctx, { kicker: '02 / 总体思路 · STRATEGY', title: '总体思路：问题导向，分区施策，系统修复', foot: '《湖北长江荆江段及洪湖流域山水林田湖草沙一体化保护和修复项目》· 脱敏示意', page: '08' });
    const nodes = ['现状本底', '问题识别', '总体格局', '工程布局', '效益评估'];
    nodes.forEach((n, i) => {
      const x = 120 + i * 345, y = top + 40, w = 290, h = 150;
      card(ctx, x, y, w, h, { bg: i === 2 ? 'rgba(31,77,58,.55)' : 'rgba(236,234,227,.04)' });
      ctx.fillStyle = 'rgba(200,164,92,.9)'; ctx.font = F(500, 18, true); ctx.fillText('0' + (i + 1), x + 24, y + 44);
      ctx.fillStyle = PAL.onDark; ctx.font = F(700, 32); ctx.fillText(n, x + 24, y + 104);
      if (i < nodes.length - 1) { ctx.strokeStyle = 'rgba(200,164,92,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + w + 12, y + h / 2); ctx.lineTo(x + w + 43, y + h / 2); ctx.moveTo(x + w + 36, y + h / 2 - 6); ctx.lineTo(x + w + 43, y + h / 2); ctx.lineTo(x + w + 36, y + h / 2 + 6); ctx.stroke(); }
    });
    [['问题导向', '以流域突出的生态问题为切入点，明确修复的优先序与重点区域。'], ['分区施策', '按山水林田湖草沙要素分区，确定保护保育、自然恢复、辅助修复等措施。'], ['系统修复', '统筹上下游、左右岸、干支流，实现整体保护、系统修复、综合治理。']].forEach((b, i) => {
      const x = 120 + i * 570;
      ctx.fillStyle = PAL.gold; ctx.fillRect(x, top + 270, 40, 3);
      ctx.fillStyle = PAL.onDark; ctx.font = F(700, 28); ctx.fillText(b[0], x, top + 322);
      ctx.fillStyle = 'rgba(236,234,227,.66)'; ctx.font = F(400, 20);
      wrap(ctx, b[1], 510).forEach((ln, k) => ctx.fillText(ln, x, top + 362 + k * 30));
    });
  });
  def('a01_page_03', 1920, 1080, 0.8, (ctx) => {
    const top = brandSlide(ctx, { kicker: '03 / 工程布局 · LAYOUT', title: '工程布局：把修复任务落到空间上', foot: '《湖北长江荆江段及洪湖流域山水林田湖草沙一体化保护和修复项目》· 脱敏示意', page: '11' });
    mapPanel(ctx, 120, top, 1040, 960 - top, { seed: 27, zones: true });
    ctx.fillStyle = 'rgba(236,234,227,.85)'; ctx.font = F(700, 24); ctx.fillText('分区分任务（示意）', 1220, top + 10);
    hbars(ctx, 1390, top + 50, 410, 360, [
      { label: '水生态', v: 0.78, val: 'XX', c: '#7A9A8A' }, { label: '林草', v: 0.9, val: 'XX', c: PAL.green }, { label: '土地', v: 0.56, val: 'XX', c: PAL.gold },
      { label: '矿山', v: 0.34, val: 'XX', c: '#7A9A8A' }, { label: '湿地', v: 0.47, val: 'XX', c: 'rgba(216,212,203,.6)' },
    ], { fs: 20 });
  });

  /* --- A-02 --- */
  def('a02_dna_board', 1920, 1080, 0.8, (ctx, W, H) => {
    ctx.fillStyle = PAL.warm; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(22,33,29,0.06)'; ctx.lineWidth = 1;
    for (let i = 0; i <= 12; i++) { const x = 120 + i * 140; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    kicker(ctx, 'VISUAL DNA / 视觉基因定调', 120, 112, PAL.green);
    ctx.fillStyle = PAL.ink; ctx.font = F(900, 60); ctx.fillText('视觉DNA：墨绿 × 岩灰 × 暖金', 120, 190);
    ctx.fillStyle = PAL.gold; ctx.fillRect(120, 214, 96, 4);
    const sw = [['墨绿', '#1F4D3A', '主色 / 标题与强调'], ['深墨', '#16211D', '正文与深色底'], ['岩灰', '#D8D4CB', '分隔与底色'], ['暖白', '#F5F3EE', '页面底色'], ['暖金', '#C8A45C', '点睛与关键数据']];
    ctx.fillStyle = PAL.ink; ctx.font = F(700, 24); ctx.fillText('色调', 120, 300);
    sw.forEach((s, i) => {
      const x = 120 + i * 204;
      ctx.fillStyle = s[1]; ctx.fillRect(x, 330, 180, 120); ctx.strokeStyle = 'rgba(22,33,29,.12)'; ctx.strokeRect(x + 0.5, 330.5, 179, 119);
      ctx.fillStyle = PAL.ink; ctx.font = F(700, 22); ctx.fillText(s[0], x, 486);
      ctx.fillStyle = 'rgba(22,33,29,.6)'; ctx.font = F(400, 16, true); ctx.fillText(s[1], x, 512);
      ctx.fillStyle = 'rgba(22,33,29,.6)'; ctx.font = F(400, 15); ctx.fillText(s[2], x, 538);
    });
    ctx.fillStyle = PAL.ink; ctx.font = F(700, 24); ctx.fillText('字体', 1240, 300);
    ctx.fillStyle = PAL.ink; ctx.font = F(900, 80); ctx.fillText('山水林田湖草沙', 1240, 400);
    [['思源黑体 Heavy · 标题 64–88px', 700, 22], ['思源黑体 Regular · 正文 18–20px', 400, 22], ['Inter / Roboto Mono · 数字与英文', 500, 18]].forEach((t, i) => {
      ctx.fillStyle = i === 0 ? PAL.ink : 'rgba(22,33,29,.7)'; ctx.font = t[2] === 18 && i === 2 ? F(t[1], t[2], true) : F(t[1], t[2]);
      ctx.fillText(t[0], 1240, 456 + i * 36);
    });
    ctx.fillStyle = PAL.ink; ctx.font = F(700, 24); ctx.fillText('质感', 120, 640);
    ctx.save(); ctx.beginPath(); ctx.rect(120, 670, 560, 290); ctx.clip(); ctx.fillStyle = PAL.deep; ctx.fillRect(120, 670, 560, 290);
    ctx.translate(120, 670);
    drawContours(ctx, 560, 290, { k: 2.4, seed: 5, levels: 18, minor: 'rgba(216,212,203,0.18)', major: 'rgba(200,164,92,0.5)' });
    ctx.restore();
    ctx.fillStyle = PAL.ink; ctx.font = F(700, 24); ctx.fillText('图表', 760, 640);
    hbars(ctx, 880, 710, 260, 200, [{ label: '石漠化', v: 0.72, val: 'XX%', c: PAL.green }, { label: '水土流失', v: 0.5, val: 'XX%', c: PAL.gold }, { label: '耕地', v: 0.3, val: 'XX%', c: '#7A9A8A' }], { labelC: 'rgba(22,33,29,.7)', valC: PAL.ink, track: 'rgba(22,33,29,.08)' });
    ctx.fillStyle = PAL.ink; ctx.font = F(700, 24); ctx.fillText('网格', 1240, 640);
    for (let i = 0; i < 12; i++) { ctx.fillStyle = i % 3 === 1 ? 'rgba(31,77,58,.22)' : 'rgba(22,33,29,.08)'; ctx.fillRect(1240 + i * 47, 680, 38, 280); }
    ctx.fillStyle = 'rgba(22,33,29,.6)'; ctx.font = F(400, 16); ctx.fillText('12 栏 · 版心 1440 · 页面比例 16:9', 1240, 990);
    tag(ctx, W, H, false);
  });
  const CHART_LABELS = ['轻度石漠化', '中度石漠化', '重度石漠化', '潜在石漠化', '无石漠化'];
  def('a02_chart01_before', 1600, 900, 0.8, (ctx) => {
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, 1600, 900);
    ctx.fillStyle = '#1F1F1F'; ctx.font = 'bold 36px ' + OFFICE_SANS; ctx.fillText('各类石漠化土地面积占比情况', 80, 90);
    pie3d(ctx, 520, 470, 260, [{ v: 0.3 }, { v: 0.26 }, { v: 0.2 }, { v: 0.14 }, { v: 0.1 }]);
    CHART_LABELS.forEach((t, i) => { ctx.fillStyle = OFFICE_COLORS[i]; ctx.fillRect(960, 330 + i * 56, 22, 22); ctx.fillStyle = '#333'; ctx.font = '26px ' + OFFICE_SERIF; ctx.fillText(t, 996, 350 + i * 56); });
    tag(ctx, 1600, 900, false);
  });
  def('a02_chart01_after', 1600, 900, 0.8, (ctx, W, H) => {
    ctx.fillStyle = PAL.deep; ctx.fillRect(0, 0, W, H);
    kicker(ctx, 'CHART / 占比结构', 80, 100);
    ctx.fillStyle = PAL.onDark; ctx.font = F(900, 48); ctx.fillText('石漠化土地面积结构', 80, 170);
    hbars(ctx, 300, 250, 1000, 460, CHART_LABELS.map((t, i) => ({ label: t, v: [0.84, 0.7, 0.46, 0.32, 0.2][i], val: 'XX%', c: i === 0 ? PAL.gold : i === 1 ? PAL.green : '#6E8F7F' })), { fs: 26 });
    ctx.fillStyle = 'rgba(236,234,227,.5)'; ctx.font = F(400, 18); ctx.fillText('数据待填（以甲方 / GIS 为准）· 示例占位', 80, 840);
    tag(ctx, W, H, true);
  });
  def('a02_chart02_before', 1600, 900, 0.8, (ctx) => {
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, 1600, 900);
    ctx.fillStyle = '#1F1F1F'; ctx.font = 'bold 36px ' + OFFICE_SANS; ctx.fillText('植被覆盖度与农民收入变化趋势', 80, 90);
    const x = 140, y = 170, w = 1320, h = 560;
    ctx.strokeStyle = '#D9D9D9'; ctx.lineWidth = 1; ctx.font = '18px ' + OFFICE_SANS; ctx.fillStyle = '#595959';
    for (let i = 0; i <= 10; i++) { const yy = y + (h * i) / 10; ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); ctx.stroke(); ctx.textAlign = 'right'; ctx.fillText(String(100 - i * 10), x - 14, yy + 6); }
    const rnd = mulberry32(4);
    ['#4472C4', '#ED7D31'].forEach((c, s) => {
      ctx.beginPath();
      for (let i = 0; i <= 12; i++) { const px = x + (w * i) / 12, v = 0.3 + rnd() * 0.5 + (s ? 0.05 : 0.25); const py = y + h * (1 - v); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2); ctx.fill(); }
      ctx.strokeStyle = c; ctx.lineWidth = 2.5; ctx.stroke();
    });
    ['2014', '2016', '2018', '2020', '2022', '2024'].forEach((t, i) => { ctx.fillStyle = '#595959'; ctx.textAlign = 'center'; ctx.fillText(t, x + (w * (i * 2 + 0)) / 12 + 20, y + h + 36); });
    ctx.textAlign = 'left';
    tag(ctx, 1600, 900, false);
  });
  def('a02_chart02_after', 1600, 900, 0.8, (ctx, W, H) => {
    ctx.fillStyle = PAL.deep; ctx.fillRect(0, 0, W, H);
    kicker(ctx, 'CHART / 趋势', 80, 100);
    ctx.fillStyle = PAL.onDark; ctx.font = F(900, 48); ctx.fillText('植被覆盖度变化趋势', 80, 170);
    const pts = lineArea(ctx, 140, 240, 1320, 480, 40, 8, 'rgba(200,164,92,A)');
    const last = pts[pts.length - 1];
    ctx.beginPath(); ctx.arc(last[0], last[1], 6, 0, Math.PI * 2); ctx.fillStyle = PAL.gold; ctx.fill();
    ctx.fillStyle = PAL.onDark; ctx.font = F(500, 22, true); ctx.fillText('XX%', last[0] - 70, last[1] - 18);
    ctx.strokeStyle = 'rgba(236,234,227,.25)'; ctx.beginPath(); ctx.moveTo(140, 720.5); ctx.lineTo(1460, 720.5); ctx.stroke();
    ctx.fillStyle = 'rgba(236,234,227,.6)'; ctx.font = F(400, 18, true);
    ['2015', '2018', '2021', '2024'].forEach((t, i) => ctx.fillText(t, 140 + i * 440, 756));
    ctx.fillStyle = 'rgba(236,234,227,.5)'; ctx.font = F(400, 18); ctx.fillText('数据待填（以甲方 / GIS 为准）· 示例占位', 80, 840);
    tag(ctx, W, H, true);
  });
  def('a02_page_01', 1920, 1080, 0.8, (ctx) => {
    const top = brandSlide(ctx, { kicker: '04 / 数据可视化 · DATA', title: '让数据自己说话：图表重构后的核心页', foot: '《贵州省南北盘江石漠化区山水林田湖草沙一体化保护和修复工程实施方案》· 脱敏示意', page: '12' });
    ctx.fillStyle = 'rgba(236,234,227,.85)'; ctx.font = F(700, 24); ctx.fillText('分县修复任务（示意）', 120, top + 10);
    vbars(ctx, 160, top + 60, 860, 380, ['县 A', '县 B', '县 C', '县 D', '县 E', '县 F'].map((l, i) => ({ label: l, v: [0.9, 0.62, 0.78, 0.4, 0.55, 0.3][i], val: 'XX', c: i === 0 ? PAL.gold : PAL.green })), { fs: 22 });
    ctx.fillStyle = 'rgba(236,234,227,.85)'; ctx.font = F(700, 24); ctx.fillText('石漠化等级结构', 1180, top + 10);
    donut(ctx, 1460, top + 260, 150, [{ v: 0.3, c: PAL.gold }, { v: 0.26, c: PAL.green }, { v: 0.2, c: '#6E8F7F' }, { v: 0.24, c: 'rgba(216,212,203,.35)' }], 56);
    ctx.fillStyle = PAL.onDark; ctx.font = F(500, 44, true); ctx.textAlign = 'center'; ctx.fillText('XX%', 1460, top + 274); ctx.textAlign = 'left';
    CHART_LABELS.slice(0, 4).forEach((t, i) => { ctx.fillStyle = [PAL.gold, PAL.green, '#6E8F7F', 'rgba(216,212,203,.35)'][i]; ctx.fillRect(1220, top + 450 + i * 34, 14, 14); ctx.fillStyle = 'rgba(236,234,227,.7)'; ctx.font = F(400, 18); ctx.fillText(t, 1244, top + 463 + i * 34); });
  });

  /* --- B-01 --- */
  function tplSlide(ctx, kind) {
    const W = 1920, H = 1080;
    if (kind === 'chapter') {
      ctx.fillStyle = PAL.ink; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = PAL.gold; ctx.font = F(500, 260, true); ctx.fillText('03', 120, 560);
      ctx.fillStyle = PAL.onDark; ctx.font = F(900, 84); ctx.fillText('工程布局与任务分解', 120, 720);
      ctx.fillStyle = PAL.gold; ctx.fillRect(120, 770, 96, 4);
      return;
    }
    ctx.fillStyle = PAL.warm; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = PAL.gold; ctx.fillRect(120, 96, 56, 4);
    if (kind === 'cover') {
      kicker(ctx, 'IMPLEMENTATION PLAN / 实施方案', 120, 190, PAL.green);
      ctx.fillStyle = PAL.ink; ctx.font = F(900, 96);
      ['山西省黄河重点生态区', '吕梁山西麓生态修复工程', '实施方案'].forEach((ln, i) => ctx.fillText(ln, 120, 360 + i * 130));
      ctx.fillStyle = 'rgba(22,33,29,.6)'; ctx.font = F(400, 24); ctx.fillText('汇报稿 · 脱敏示意 · 示例占位', 120, 900);
      return;
    }
    if (kind === 'end') {
      ctx.fillStyle = PAL.ink; ctx.font = F(900, 96); ctx.textAlign = 'center'; ctx.fillText('汇报结束 · 敬请指正', W / 2, 520); ctx.textAlign = 'left';
      kicker(ctx, 'WL / 空间规划视觉叙事', W / 2 - 160, 620, PAL.green);
      return;
    }
    const titles = { toc: '目录 CONTENTS', image: '项目区现状与主要生态问题', table: '投资估算与任务分解（示意）' };
    ctx.fillStyle = PAL.ink; ctx.font = F(900, 60); ctx.fillText(titles[kind] || '', 120, 220);
    ctx.strokeStyle = 'rgba(22,33,29,.15)'; ctx.beginPath(); ctx.moveTo(120, 256); ctx.lineTo(1800, 256); ctx.stroke();
    if (kind === 'toc') {
      ['01 项目背景', '02 现状分析', '03 工程布局与任务分解', '04 投资估算与资金筹措', '05 效益分析与保障措施'].forEach((t, i) => {
        const y = 360 + i * 110;
        ctx.fillStyle = PAL.gold; ctx.font = F(500, 30, true); ctx.fillText(t.slice(0, 2), 120, y);
        ctx.fillStyle = PAL.ink; ctx.font = F(700, 36); ctx.fillText(t.slice(3), 220, y);
      });
    } else if (kind === 'image') {
      ctx.save(); ctx.beginPath(); ctx.rect(120, 320, 1020, 600); ctx.clip();
      drawContours(ctx, 1020, 600, { k: 2.6, seed: 44, levels: 20, minor: 'rgba(22,33,29,0.22)', major: 'rgba(200,164,92,0.9)', majorW: 1.6 });
      ctx.restore();
      brackets(ctx, 134, 334, 992, 572, 50, 2, PAL.gold);
      ['地形起伏较大，水土流失敏感性高', '历史遗留矿山破坏面集中', '林草覆盖结构单一'].forEach((t, i) => { ctx.fillStyle = PAL.green; ctx.fillRect(1220, 350 + i * 90 + 12, 16, 3); ctx.fillStyle = PAL.ink; ctx.font = F(400, 28); ctx.fillText(t, 1256, 360 + i * 90); });
    } else if (kind === 'table') {
      brandTable(ctx, 120, 330, 1680, ['工程类型', '任务量', '投资（万元）', '占比'], [
        ['地形地貌重塑', 'XX 公顷', 'XX', 'XX%'], ['植被恢复', 'XX 公顷', 'XX', 'XX%'], ['配套工程', 'XX 处', 'XX', 'XX%'], ['监测管护', 'XX 年', 'XX', 'XX%'],
      ], { widths: [560, 380, 380, 360], hh: 70, rh: 80, fs: 24 });
      ctx.fillStyle = 'rgba(22,33,29,.5)'; ctx.font = F(400, 18); ctx.fillText('数据为示意，以批复文件为准', 120, 880);
    }
  }
  def('b01_pages_grid', 2560, 1440, 0.74, (ctx, W, H) => {
    ctx.fillStyle = PAL.rock; ctx.fillRect(0, 0, W, H);
    const kinds = ['cover', 'toc', 'chapter', 'image', 'table', 'end'], sw = 760, sh = 428, gx = 56, gy = 56;
    const x0 = (W - (3 * sw + 2 * gx)) / 2, y0 = (H - (2 * sh + gy)) / 2;
    kinds.forEach((k, i) => {
      const x = x0 + (i % 3) * (sw + gx), y = y0 + Math.floor(i / 3) * (sh + gy);
      ctx.save(); ctx.shadowColor = 'rgba(22,33,29,.28)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12; ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x, y, sw, sh); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, sw, sh); ctx.clip(); ctx.translate(x, y); ctx.scale(sw / 1920, sh / 1080); tplSlide(ctx, k); ctx.restore();
    });
    kicker(ctx, 'STANDARD KIT / 全本 60 页标准装配 · 模板体系示意', x0, y0 - 48, 'rgba(22,33,29,.75)');
    tag(ctx, W, H, false);
  });
  def('b01_table_before', 1600, 900, 0.8, (ctx) => {
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, 1600, 900);
    ctx.fillStyle = '#1F1F1F'; ctx.font = 'bold 36px ' + OFFICE_SANS; ctx.fillText('工程任务与投资估算表', 80, 90);
    const cols = [400, 240, 280, 220], x = 80, y = 160, hh = 70, rh = 96;
    let cx = x;
    ctx.fillStyle = '#4472C4'; ctx.fillRect(x, y, cols.reduce((a, b) => a + b, 0), hh);
    ['工程类型', '任务量', '投资（万元）', '占比'].forEach((c, i) => { ctx.fillStyle = '#FFF'; ctx.font = 'bold 24px ' + OFFICE_SANS; ctx.textAlign = i ? 'center' : 'left'; ctx.fillText(c, i ? cx + cols[i] / 2 : cx + 16, y + 45); cx += cols[i]; });
    const rows = [['地形地貌重塑工程', 'XX 公顷', 'XX', 'XX%'], ['植被恢复工程', 'XX 公顷', 'XX', 'XX%'], ['配套工程', 'XX 处', 'XX', 'XX%'], ['监测管护', 'XX 年', 'XX', 'XX%'], ['合计', '—', 'XX', '100%']];
    rows.forEach((r, ri) => {
      cx = x;
      ctx.fillStyle = ri === 4 ? '#FCE4D6' : ri % 2 ? '#F2F2F2' : '#FFF'; ctx.fillRect(x, y + hh + ri * rh, cols.reduce((a, b) => a + b, 0), rh);
      r.forEach((c, i) => {
        ctx.fillStyle = ri === 4 ? '#C00000' : i === 2 && ri % 2 ? '#0070C0' : '#333';
        ctx.font = (ri === 4 || i === 0 ? 'bold ' : '') + (i === 3 ? 'italic ' : '') + '24px ' + (ri % 2 ? OFFICE_SANS : OFFICE_SERIF);
        ctx.textAlign = i ? 'center' : 'left'; ctx.fillText(c, i ? cx + cols[i] / 2 : cx + 16, y + hh + ri * rh + 58); cx += cols[i];
      });
    });
    ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.strokeRect(x, y, cols.reduce((a, b) => a + b, 0), hh + 5 * rh);
    ctx.textAlign = 'left';
    tag(ctx, 1600, 900, false);
  });
  def('b01_table_after', 1600, 900, 0.8, (ctx) => {
    ctx.fillStyle = PAL.warm; ctx.fillRect(0, 0, 1600, 900);
    kicker(ctx, 'TABLE / 规整表格', 80, 90, PAL.green);
    ctx.fillStyle = PAL.ink; ctx.font = F(900, 48); ctx.fillText('工程任务与投资估算', 80, 160);
    brandTable(ctx, 80, 240, 1440, ['工程类型', '任务量', '投资（万元）', '占比'], [
      ['地形地貌重塑工程', 'XX 公顷', 'XX', 'XX%'], ['植被恢复工程', 'XX 公顷', 'XX', 'XX%'], ['配套工程', 'XX 处', 'XX', 'XX%'], ['监测管护', 'XX 年', 'XX', 'XX%'],
    ], { widths: [480, 320, 340, 300], hh: 76, rh: 96, fs: 26 });
    ctx.fillStyle = PAL.ink; ctx.fillRect(80, 240 + 76 + 4 * 96, 1440, 84);
    ctx.font = F(700, 26); ctx.fillStyle = PAL.gold; ctx.fillText('合计', 104, 240 + 76 + 4 * 96 + 52);
    ctx.font = F(500, 24, true); ctx.textAlign = 'right'; ctx.fillText('XX', 80 + 480 + 320 + 340 - 24, 240 + 76 + 4 * 96 + 52); ctx.fillText('100%', 80 + 1440 - 24, 240 + 76 + 4 * 96 + 52); ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(22,33,29,.5)'; ctx.font = F(400, 18); ctx.fillText('数据为示意，以批复文件为准 · 示例占位', 80, 850);
    tag(ctx, 1600, 900, false);
  });

  /* --- 二维码占位 --- */
  def('qr_wechat_placeholder', 600, 600, 0.9, (ctx, W, H) => {
    ctx.fillStyle = PAL.warm; ctx.fillRect(0, 0, W, H);
    const n = 29, q = 36, m = (W - 2 * q) / n, rnd = mulberry32(20261220);
    const cell = (x, y) => { ctx.fillRect(q + x * m, q + y * m, m + 0.5, m + 0.5); };
    ctx.fillStyle = PAL.ink;
    const inFinder = (x, y) => (x < 8 && y < 8) || (x >= n - 8 && y < 8) || (x < 8 && y >= n - 8);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const cx = x - 14, cy = y - 14;
      if (Math.abs(cx) <= 4 && Math.abs(cy) <= 4) continue;
      if (inFinder(x, y)) continue;
      if (y === 6 || x === 6) { if ((x + y) % 2 === 0) cell(x, y); continue; }
      if (rnd() < 0.46) cell(x, y);
    }
    [[0, 0], [n - 7, 0], [0, n - 7]].forEach(([fx, fy]) => {
      ctx.fillRect(q + fx * m, q + fy * m, 7 * m, 7 * m);
      ctx.fillStyle = PAL.warm; ctx.fillRect(q + (fx + 1) * m, q + (fy + 1) * m, 5 * m, 5 * m);
      ctx.fillStyle = PAL.ink; ctx.fillRect(q + (fx + 2) * m, q + (fy + 2) * m, 3 * m, 3 * m);
    });
    const s = 9 * m, sx = q + 10 * m;
    ctx.fillStyle = PAL.ink; ctx.fillRect(sx, sx, s, s); ctx.strokeStyle = PAL.gold; ctx.lineWidth = 3; ctx.strokeRect(sx + 6, sx + 6, s - 12, s - 12);
    ctx.fillStyle = PAL.onDark; ctx.font = F(700, 30); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('微信', sx + s / 2, sx + s / 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(22,33,29,.55)'; ctx.font = F(500, 15, true); ctx.textAlign = 'center'; ctx.fillText('PLACEHOLDER · NOT A VALID QR', W / 2, H - 12); ctx.textAlign = 'left';
  });

  /* ================= 视频 ================= */
  function zoomDraw(ctx, img, W, H, z, tx, ty, ox, oy) {
    const b = Math.max(W / img.width, H / img.height);
    const bw = img.width * b, bh = img.height * b, bx = (W - bw) / 2 + ox, by = (H - bh) / 2 + oy;
    ctx.drawImage(img, tx - (tx - bx) * z, ty - (ty - by) * z, bw * z, bh * z);
    return [bx, by, bw, bh];
  }
  const VIDEOS = {};
  VIDEOS.hero = {
    fps: 24, frames: 240, /* 10s 无缝循环 */
    init() {
      this.far = terrainLayer(2500, 1500, { seed: 11, k: 2.2, levels: 16, minor: 'rgba(216,212,203,0.10)', major: 'rgba(31,77,58,0.6)', majorW: 1.2 });
      this.near = terrainLayer(2500, 1500, { seed: 29, k: 3.4, levels: 22, minor: 'rgba(216,212,203,0.17)', major: 'rgba(200,164,92,0.42)', majorW: 1.5 });
      this.grid = gridLayer(1920, 1080, 120, 'rgba(200,164,92,0.07)');
    },
    draw(ctx, W, H, t) {
      ctx.fillStyle = '#0D1512'; ctx.fillRect(0, 0, W, H);
      const a = t * Math.PI * 2, fx = Math.cos(a) * 90, fy = Math.sin(a) * 55;
      const b = Math.max(W / this.far.width, H / this.far.height), bw = this.far.width * b, bh = this.far.height * b;
      ctx.drawImage(this.far, (W - bw) / 2 + fx * 0.5, (H - bh) / 2 + fy * 0.5, bw, bh);
      ctx.drawImage(this.grid, 0, 0);
      const s = 1.16 + 0.02 * Math.sin(a);
      ctx.drawImage(this.near, (W - bw * s) / 2 + fx, (H - bh * s) / 2 + fy, bw * s, bh * s);
      sweep(ctx, W, H, t, 0.12);
      vignette(ctx, W, H, 0.7);
    },
  };
  VIDEOS.s01 = {
    fps: 24, frames: 360, /* 15s：推近 → 区位锁定 */
    init() {
      this.far = terrainLayer(3200, 1900, { seed: 41, k: 2.0, levels: 14, minor: 'rgba(216,212,203,0.09)', major: 'rgba(31,77,58,0.55)', majorW: 1.2 });
      this.near = terrainLayer(3200, 1900, { seed: 53, k: 3.1, levels: 22, minor: 'rgba(216,212,203,0.20)', major: 'rgba(200,164,92,0.5)', majorW: 1.6 });
    },
    draw(ctx, W, H, t) {
      const T = t * 15;
      ctx.fillStyle = '#0A100E'; ctx.fillRect(0, 0, W, H);
      const tx = W * 0.6, ty = H * 0.48;
      const z = 1.85 - 0.85 * easeIO(clamp01(T / 7.5));
      const drift = Math.sin(T * 0.35) * 30;
      zoomDraw(ctx, this.far, W, H, 1 + (z - 1) * 0.35, tx, ty, drift * 0.4, 0);
      zoomDraw(ctx, this.near, W, H, z, tx, ty, drift, 0);
      const outA = T > 13.2 ? clamp01((15 - T) / 1.2) : 1;
      if (T > 4.2) {
        const k = easeIO(clamp01((T - 4.2) / 4.0)), inset = lerp(110, 300, k);
        ctx.save();
        ctx.globalAlpha = clamp01((T - 4.2) / 1.0) * outA;
        brackets(ctx, inset, inset, W - 2 * inset, H - 2 * inset, 56, 2, 'rgba(200,164,92,0.95)');
        ctx.restore();
        if (T > 7.4) {
          ctx.save();
          ctx.globalAlpha = clamp01((T - 7.4) / 0.8) * outA;
          crosshair(ctx, tx, ty, 70, 'rgba(200,164,92,0.95)');
          ctx.restore();
          for (const t0 of [8.2, 9.6, 11.0]) {
            const p = (T - t0) / 1.4;
            if (p > 0 && p < 1) {
              ctx.save();
              ctx.globalAlpha = (1 - p) * 0.85 * outA;
              ctx.beginPath(); ctx.arc(tx, ty, 70 + 220 * easeOut(p), 0, Math.PI * 2);
              ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(200,164,92,1)'; ctx.stroke();
              ctx.restore();
            }
          }
        }
      }
      if (T > 9.2 && T < 13.6) {
        ctx.save();
        ctx.globalAlpha = Math.min(clamp01((T - 9.2) / 0.8), clamp01((13.6 - T) / 0.6));
        kicker(ctx, 'LOCATION LOCK / 区位锁定 · 示例占位', 320, H - 250, 'rgba(236,234,227,.9)');
        ctx.restore();
      }
      const fa = Math.max(1 - clamp01(T / 1.4), clamp01((T - 13.4) / 1.6));
      if (fa > 0) { ctx.fillStyle = 'rgba(8,12,11,' + fa + ')'; ctx.fillRect(0, 0, W, H); }
    },
  };
  VIDEOS.s02 = {
    fps: 24, frames: 240, /* 10s：光扫 + 云层 */
    init() {
      const c = mk(1920, 1080), x = c.getContext('2d');
      x.drawImage(hillshade(1920, 1080, { seed: 7 }), 0, 0);
      sandboxFinish(x, 1920, 1080, { seed: 7, sweep: false, vig: 0.35 });
      this.base = c;
      this.clouds = cloudLayer(2800, 1600, 5);
    },
    draw(ctx, W, H, t) {
      const a = t * Math.PI * 2;
      ctx.drawImage(this.base, 0, 0);
      ctx.globalAlpha = 0.5;
      ctx.drawImage(this.clouds, -440 + Math.cos(a) * 300, -260 + Math.sin(a) * 200);
      ctx.globalAlpha = 1;
      sweep(ctx, W, H, t, 0.2);
    },
  };

  /* 海报帧 = 视频代表帧 */
  const vdraw = (name, ctx, W, H, t) => { const v = VIDEOS[name]; if (!v._ready) { v.init(); v._ready = true; } v.draw(ctx, W, H, t); };
  def('hero_poster', 1920, 1080, 0.78, (ctx, W, H) => vdraw('hero', ctx, W, H, 0));
  def('s01_poster', 1920, 1080, 0.78, (ctx, W, H) => vdraw('s01', ctx, W, H, 11.5 / 15));
  def('s02_poster', 1920, 1080, 0.78, (ctx, W, H) => vdraw('s02', ctx, W, H, 0.3));

  /* ---------- 对外 API ---------- */
  const stage = mk(1920, 1080);
  WL.IMAGES = Object.keys(IMG);
  WL.VIDEOS = Object.keys(VIDEOS);
  WL.videoInfo = (n) => ({ fps: VIDEOS[n].fps, frames: VIDEOS[n].frames });
  WL.size = (n) => [IMG[n].w, IMG[n].h];
  WL.fontInfo = () => ({ noto: document.fonts.check('900 20px "Noto Sans SC"'), yahei: document.fonts.check('700 20px "Microsoft YaHei"'), simsun: document.fonts.check('20px "SimSun"') });
  WL.renderWebP = (name) => {
    const d = IMG[name];
    stage.width = d.w; stage.height = d.h;
    const ctx = stage.getContext('2d');
    d.fn(ctx, d.w, d.h);
    return stage.toDataURL('image/webp', d.q);
  };
  WL.framePNG = (name, i) => {
    const v = VIDEOS[name];
    if (!v._ready) { v.init(); v._ready = true; }
    stage.width = 1920; stage.height = 1080;
    v.draw(stage.getContext('2d'), 1920, 1080, i / v.frames);
    return stage.toDataURL('image/png');
  };
  global.WL = WL;
})(window);
