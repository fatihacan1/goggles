// Makes pictures of screens that look like desktop apps (dark 3D editors, code editors, settings pages, file lists,
// calculators, terminals, node editors, game libraries, dialogs) with a box for every clickable thing, counted the way
// Windows lists them: buttons, menu items, tabs, list and tree rows, fields, check boxes. Everything is generated
// here: nothing is downloaded and no real screen or personal data is used, so the boxes are always exactly right.
// Usage: node harvest/synth.cjs <out dir> <count> [pro|weak]
// "pro" makes only Photoshop-like and game-engine-like screens; "weak" the kinds of controls r5 still missed
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

// Runs in the page once: the icon-font glyphs that really draw something (no blanks, no "missing" boxes).
async function goodGlyphs() {
  const fam = "20px 'Segoe Fluent Icons','Segoe MDL2 Assets'";
  await document.fonts.load(fam).catch(() => {});
  const cv = document.createElement('canvas'); cv.width = cv.height = 24;
  const g = cv.getContext('2d', { willReadFrequently: true });
  const seen = new Map(), all = [];
  for (let cp = 0xE700; cp <= 0xEDFF; cp++) {
    g.clearRect(0, 0, 24, 24); g.font = fam; g.fillStyle = '#000'; g.textBaseline = 'middle';
    g.fillText(String.fromCharCode(cp), 2, 12);
    const d = g.getImageData(0, 0, 24, 24).data;
    let n = 0, h = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 60) { n++; h = (h * 31 + i) | 0; }
    if (n < 10) continue;
    all.push([cp, h]); seen.set(h, (seen.get(h) || 0) + 1);
  }
  return all.filter(([, h]) => seen.get(h) < 4).map(([cp]) => cp);
}

// Runs in the page: builds one screen of the given kind.
function scene({ seed, glyphs, app }) {
  let s = seed >>> 0;
  const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = a => a[Math.floor(rnd() * a.length)];
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const chance = p => rnd() < p;
  const W = innerWidth, H = innerHeight;

  const THEMES = [
    { bg: '#303030', panel: '#2b2b2b', head: '#3d3d3d', field: '#545454', field2: '#1d1d1d', text: '#e6e6e6', dim: '#9a9a9a', acc: '#4772b3', line: '#232323' },
    { bg: '#1e1e1e', panel: '#252526', head: '#333333', field: '#3c3c3c', field2: '#313131', text: '#cccccc', dim: '#8b8b8b', acc: '#007acc', line: '#2b2b2b' },
    { bg: '#f3f3f3', panel: '#ffffff', head: '#e9e9e9', field: '#ffffff', field2: '#fafafa', text: '#1b1b1b', dim: '#5f5f5f', acc: '#0067c0', line: '#d6d6d6' },
    { bg: '#202020', panel: '#2c2c2c', head: '#1c1c1c', field: '#383838', field2: '#2d2d2d', text: '#ffffff', dim: '#a0a0a0', acc: '#60cdff', line: '#3a3a3a' },
    { bg: '#383838', panel: '#3e3e3e', head: '#282828', field: '#2a2a2a', field2: '#202020', text: '#d2d2d2', dim: '#8f8f8f', acc: '#3a79bb', line: '#191919' },
    { bg: '#1b2838', panel: '#16202d', head: '#171a21', field: '#2a3f5a', field2: '#101822', text: '#c7d5e0', dim: '#8f98a0', acc: '#66c0f4', line: '#0e141b' },
  ];
  function randomTheme() {
    const h = int(0, 359), sat = int(0, 18), dark = chance(0.65), L = dark ? int(9, 24) : int(88, 97);
    const c = dl => `hsl(${h} ${sat}% ${Math.min(100, Math.max(0, L + (dark ? dl : -dl)))}%)`;
    return { bg: c(0), panel: c(3), head: c(7), field: c(14), field2: c(-3), text: dark ? `hsl(${h} 10% ${int(80, 95)}%)` : `hsl(${h} 10% ${int(8, 20)}%)`, dim: dark ? `hsl(${h} 8% 60%)` : `hsl(${h} 8% 40%)`, acc: `hsl(${int(0, 359)} ${int(50, 90)}% ${int(42, 58)}%)`, line: c(-4) };
  }
  const T = chance(0.35) ? randomTheme() : pick(THEMES);
  const font = pick(['Segoe UI', 'Segoe UI', 'Arial', 'Tahoma', 'Verdana', 'Calibri', 'Trebuchet MS', 'Consolas']);
  const fs0 = int(11, 14);
  document.body.style.cssText = `margin:0;width:${W}px;height:${H}px;overflow:hidden;background:${T.bg};color:${T.text};font:${fs0}px '${font}',sans-serif;position:relative`;

  const WORDS = ('File Edit View Select Add Object Render Window Help Tools Options Settings Layer Mesh Material Texture Camera Light Scene Collection Modifier Transform Location Rotation Scale Dimensions Visibility Display Export Import Save Open Close Undo Redo Copy Paste Cut Delete Rename Properties Outliner Timeline Console Output Debug Run Build Terminal Problems Search Filter Sort Group Snap Origin Pivot Overlay Shading Wireframe Solid Preview Animation Modeling Sculpting Compositing Scripting Layout Physics Constraints Particles Data World Mode Frame Start End Keying Playback Marker Channel Key Insert Clear Apply Reset Cancel Next Back Finish Browse Account Profile Library Store Friends Community Downloads Network Sound Video Privacy Update Language Theme Fonts Keyboard Mouse Power Storage Bluetooth Devices Apps Accounts Gaming Accessibility Brush Stroke Falloff Symmetry Vertex Edge Face Normals Origin Cursor Viewport Lighting Color Opacity Blend Shader Node Value Factor Strength Radius Samples Bounces Format Resolution Encoding Audio Project Branch Commit Push Pull Fetch History Changes Stash Dosya Düzen Görünüm Ekle Seç Nesne Ayarlar Yardım Kaydet Aç Kapat Ara Filtre Sırala Bearbeiten Ansicht Datei Hilfe Einstellungen Fenster').split(' ');
  const word = () => pick(WORDS);
  const words = (a, b) => Array.from({ length: int(a, b) }, word).join(' ');
  const num = () => chance(0.5) ? String(int(0, 999)) : (rnd() * 20 - 10).toFixed(pick([1, 2, 3])) + pick(['', '', ' m', '°', ' px', '%']);
  const SYMS = ['▶', '■', '●', '◆', '▲', '▼', '◀', '✕', '✓', '✎', '⚙', '☰', '⟳', '↶', '↷', '⊕', '⊖', '⌂', '★', '♥', '⚑', '⧉', '⤢', '⇆', '⇅', '✂', '⏵', '⏸', '⏹', '⏺', '⏭', '⏮', '☐', '✚', '✖', '➜', '⬆', '⬇', '⬅', '➡', '◐', '☀', '☾', '⌘', '⏏'];
  const COLORS = ['#e8a33d', '#5b9bd5', '#6cc070', '#d9534f', '#b37fe0', '#e0c341'];

  const el = (tag, css, parent) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (parent) parent.appendChild(e); return e; };
  const mark = (e, c, named) => { e.dataset.c = c; if (named) e.dataset.n = '1'; return e; };
  const label = (parent, text, css = '') => { const t = el('span', `white-space:nowrap;${css}`, parent); t.textContent = text; return t; };
  const spacer = parent => el('div', 'flex:1', parent);

  function svgIcon(color) {
    const cols = chance(0.4) ? [color, pick(COLORS)] : [color];
    let p = '';
    for (let i = 0, n = int(1, 3); i < n; i++) {
      const c = pick(cols), sw = pick([1.2, 1.5, 2]), f = chance(0.35) ? c : 'none', t = rnd();
      if (t < 0.25) p += `<circle cx="${int(5, 11)}" cy="${int(5, 11)}" r="${int(2, 6)}" stroke="${c}" stroke-width="${sw}" fill="${f}"/>`;
      else if (t < 0.5) { const x = int(1, 8), y = int(1, 8); p += `<rect x="${x}" y="${y}" width="${int(4, 15 - x)}" height="${int(4, 15 - y)}" rx="${int(0, 3)}" stroke="${c}" stroke-width="${sw}" fill="${f}"/>`; }
      else if (t < 0.75) p += `<path d="M${int(1, 15)} ${int(1, 15)} L${int(1, 15)} ${int(1, 15)} L${int(1, 15)} ${int(1, 15)}${chance(0.5) ? ' Z' : ''}" stroke="${c}" stroke-width="${sw}" fill="${f}" stroke-linejoin="round"/>`;
      else p += `<line x1="${int(1, 15)}" y1="${int(1, 15)}" x2="${int(1, 15)}" y2="${int(1, 15)}" stroke="${c}" stroke-width="${sw}" stroke-linecap="round"/>`;
    }
    return `<svg viewBox="0 0 16 16" width="100%" height="100%">${p}</svg>`;
  }
  // a picture of a thing (not clickable by itself)
  function icon(size, color) {
    const k = rnd();
    const sp = el('span', `display:inline-flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;flex:none;line-height:1;color:${color}`);
    if (k < 0.45 && glyphs.length) { sp.textContent = String.fromCharCode(pick(glyphs)); sp.style.font = `${Math.round(size * pick([0.75, 0.85, 1]))}px 'Segoe Fluent Icons','Segoe MDL2 Assets'`; }
    else if (k < 0.6) { sp.textContent = pick(SYMS); sp.style.font = `${Math.round(size * 0.85)}px 'Segoe UI Symbol'`; }
    else sp.innerHTML = svgIcon(color);
    return sp;
  }
  function iconBtn(parent, size, o = {}) {
    const b = el('div', `display:inline-flex;align-items:center;justify-content:center;width:${size}px;height:${o.h || size}px;flex:none;border-radius:${pick([0, 2, 3, 4, 6])}px;${o.frame ? `background:${T.field};` : ''}${o.on ? `background:${T.acc};` : ''}`, parent);
    b.appendChild(icon(Math.round(Math.min(size, o.h || size) * pick([0.55, 0.65, 0.75])), o.on ? '#fff' : (chance(0.8) ? T.text : T.dim)));
    return mark(b, 'btn', chance(0.6));
  }
  function textBtn(parent, text, o = {}) {
    const b = el('div', `display:inline-flex;align-items:center;gap:5px;height:${o.h || int(20, 30)}px;padding:0 ${int(6, 14)}px;flex:none;white-space:nowrap;border-radius:${pick([0, 2, 3, 4, 5])}px;${o.frame ? `background:${T.field};${chance(0.4) ? `border:1px solid ${T.line};` : ''}` : ''}${o.primary ? `background:${T.acc};color:#fff;` : ''}`, parent);
    if (o.icon) b.appendChild(icon(int(12, 16), T.text));
    label(b, text);
    if (o.drop) label(b, '▾', `font-size:9px;color:${T.dim}`);
    return mark(b, 'btn', true);
  }
  function field(parent, w, o = {}) {
    const f = el('div', `display:inline-flex;align-items:center;gap:4px;justify-content:${o.center ? 'center' : 'flex-start'};width:${w}px;height:${o.h || int(18, 26)}px;padding:0 6px;box-sizing:border-box;flex:none;background:${o.dark ? T.field2 : T.field};border-radius:${pick([0, 2, 3, 4])}px;${chance(0.35) ? `border:1px solid ${T.line};` : ''}white-space:nowrap;overflow:hidden`, parent);
    if (o.lead) f.appendChild(icon(12, T.dim));
    label(f, o.text ?? (chance(0.6) ? num() : (chance(0.5) ? words(1, 2) : '')), o.text === '' ? `color:${T.dim}` : '');
    if (o.drop) { spacer(f); label(f, '▾', `font-size:9px;color:${T.dim}`); }
    return mark(f, 'input', true);
  }
  function check(parent, text) {
    const wrap = el('div', 'display:inline-flex;align-items:center;gap:6px;flex:none', parent);
    const sz = int(12, 16), on = chance(0.5), radio = chance(0.25);
    const box = el('div', `width:${sz}px;height:${sz}px;border-radius:${radio ? '50%' : pick([0, 2, 3]) + 'px'};background:${on ? T.acc : T.field};${on ? '' : `border:1px solid ${T.dim};`}box-sizing:border-box;display:flex;align-items:center;justify-content:center;color:#fff;font-size:${sz - 4}px;line-height:1;flex:none`, wrap);
    if (on && !radio) box.textContent = '✓';
    if (text) label(wrap, text);
    mark(text && chance(0.5) ? wrap : box, 'toggle');
    return wrap;
  }
  function toggle(parent) {
    const on = chance(0.5);
    const t = el('div', `width:40px;height:20px;border-radius:10px;box-sizing:border-box;${on ? `background:${T.acc}` : `border:1px solid ${T.dim}`};position:relative;flex:none`, parent);
    el('div', `position:absolute;top:${on ? 4 : 3}px;${on ? 'right:4px' : 'left:4px'};width:12px;height:12px;border-radius:50%;background:${on ? '#fff' : T.dim}`, t);
    return mark(t, 'toggle');
  }
  function link(parent, text) { const a = label(parent, text, `color:${T.acc};${chance(0.5) ? 'text-decoration:underline;' : ''}`); return mark(a, 'link', true); }

  function titleBar(parent, tabs) {
    const h = int(28, 36);
    const bar = el('div', `display:flex;align-items:center;height:${h}px;background:${T.head};padding-left:8px;gap:8px;flex:none;overflow:hidden`, parent);
    if (chance(0.7)) bar.appendChild(icon(16, chance(0.5) ? T.acc : T.text));
    if (tabs) {
      for (let i = 0, n = int(1, 5); i < n; i++) { const t = textBtn(bar, words(1, 3), { h: h - 6, icon: chance(0.5) }); if (!i) t.style.background = T.bg; if (chance(0.7)) iconBtn(t, 16); }
      iconBtn(bar, h - 10); if (chance(0.6)) iconBtn(bar, h - 10);
    } else label(bar, words(1, 4) + (chance(0.5) ? ' — ' + words(1, 2) : ''), `color:${T.dim}`);
    spacer(bar);
    for (let i = 0; i < 3; i++) iconBtn(bar, int(40, 46), { h });
  }
  function menuBar(parent) {
    const bar = el('div', `display:flex;align-items:center;height:${int(20, 28)}px;background:${pick([T.head, T.bg, T.panel])};padding:0 4px;gap:${int(0, 4)}px;flex:none;overflow:hidden`, parent);
    if (chance(0.3)) iconBtn(bar, 20);
    for (let i = 0, n = int(3, 9); i < n; i++) textBtn(bar, word(), { h: int(18, 24) });
    if (chance(0.5)) { spacer(bar); for (let i = 0, n = int(1, 6); i < n; i++) chance(0.5) ? textBtn(bar, word(), { h: 20, frame: chance(0.5), icon: chance(0.4) }) : iconBtn(bar, 20); }
  }
  function toolbar(parent) {
    const sz = int(20, 34);
    const bar = el('div', `display:flex;align-items:center;height:${sz + int(4, 10)}px;background:${pick([T.head, T.panel, T.bg])};padding:0 6px;gap:${int(1, 6)}px;flex:none;overflow:hidden`, parent);
    for (let g = 0, ng = int(2, 6); g < ng; g++) {
      for (let i = 0, n = int(1, 6); i < n; i++) {
        const r = rnd();
        if (r < 0.7) iconBtn(bar, sz, { frame: chance(0.3), on: chance(0.08) });
        else if (r < 0.85) textBtn(bar, word(), { h: sz, drop: chance(0.5), frame: chance(0.5), icon: chance(0.5) });
        else field(bar, int(60, 180), { h: sz - 4, drop: chance(0.5) });
      }
      el('div', `width:1px;height:${sz - 6}px;background:${T.line};margin:0 ${int(2, 8)}px;flex:none`, bar);
    }
    if (chance(0.4)) { spacer(bar); field(bar, int(120, 260), { h: sz - 4, text: chance(0.5) ? '' : word(), lead: true }); }
  }
  function statusBar(parent) {
    const bar = el('div', `display:flex;align-items:center;gap:14px;height:${int(20, 26)}px;padding:0 8px;background:${pick([T.head, T.panel, T.bg])};color:${T.dim};flex:none;font-size:${fs0 - 1}px;overflow:hidden`, parent);
    for (let i = 0, n = int(2, 7); i < n; i++) chance(0.3) ? textBtn(bar, words(1, 2), { h: 18 }) : label(bar, chance(0.5) ? words(1, 3) : `${word()}: ${num()}`);
  }
  function iconColumn(parent) {
    const sz = int(24, 40);
    const col = el('div', `display:flex;flex-direction:column;align-items:center;gap:${int(0, 6)}px;padding:4px 0;width:${sz + 8}px;background:${pick([T.head, T.panel, T.bg])};flex:none;overflow:hidden`, parent);
    for (let i = 0, n = int(4, 16); i < n; i++) iconBtn(col, sz, { on: !i && chance(0.5) });
  }
  function tree(box) {
    const rh = int(18, 26), ind = int(10, 18);
    let depth = 0;
    for (let i = 0, n = int(6, 40); i < n; i++) {
      depth = Math.max(0, Math.min(5, depth + pick([-1, 0, 0, 1])));
      const row = el('div', `display:flex;align-items:center;height:${rh}px;padding-left:${4 + depth * ind}px;gap:4px;flex:none;${chance(0.07) ? `background:color-mix(in srgb, ${T.acc} 40%, transparent);` : (i % 2 && chance(0.4) ? `background:${T.bg};` : '')}`, box);
      if (chance(0.5)) { const ex = el('div', `width:${rh - 8}px;height:${rh - 8}px;display:flex;align-items:center;justify-content:center;color:${T.dim};font-size:10px;flex:none`, row); ex.textContent = pick(['▸', '▾', '›', '⌄']); mark(ex, 'btn'); }
      if (chance(0.8)) row.appendChild(icon(rh - 8, pick([T.text, T.dim, ...COLORS])));
      label(row, words(1, 2) + (chance(0.3) ? '.' + String(int(1, 9)).padStart(3, '0') : ''));
      if (chance(0.5)) { spacer(row); for (let k = 0, m = int(1, 3); k < m; k++) iconBtn(row, rh - 4); el('div', 'width:4px;flex:none', row); }
      mark(row, 'btn', true);
    }
  }
  function props(box) {
    for (let sct = 0, ns = int(1, 5); sct < ns; sct++) {
      const head = el('div', `display:flex;align-items:center;gap:6px;height:${int(20, 28)}px;padding:0 6px;background:${pick([T.head, T.panel])};flex:none`, box);
      label(head, pick(['▾', '▸', '⌄', '›']), `font-size:10px;color:${T.dim}`);
      if (chance(0.4)) head.appendChild(icon(14, T.dim));
      label(head, words(1, 2), 'font-weight:600');
      mark(head, 'btn', true);
      if (chance(0.3)) { spacer(head); iconBtn(head, 16); }
      for (let i = 0, n = int(1, 8); i < n; i++) {
        const row = el('div', `display:flex;align-items:center;gap:6px;min-height:${int(20, 28)}px;padding:2px 8px;flex:none`, box);
        label(row, word() + (chance(0.4) ? ' ' + pick(['X', 'Y', 'Z']) : ''), `width:${int(60, 120)}px;text-align:${pick(['left', 'right'])};color:${T.dim};overflow:hidden;flex:none`);
        const r = rnd();
        if (r < 0.45) for (let k = 0, m = pick([1, 1, 3]); k < m; k++) field(row, int(50, 160), { center: chance(0.5), dark: chance(0.5) });
        else if (r < 0.6) field(row, int(90, 200), { drop: true, text: word() });
        else if (r < 0.75) check(row, chance(0.6) ? words(1, 2) : '');
        else if (r < 0.82) toggle(row);
        else if (r < 0.9) mark(el('div', `width:${int(60, 160)}px;height:18px;border-radius:3px;flex:none;background:hsl(${int(0, 359)} ${int(20, 80)}% ${int(30, 70)}%)`, row), 'btn');
        else textBtn(row, words(1, 2), { frame: true, h: int(20, 26) });
        if (chance(0.15)) iconBtn(row, 18);
      }
    }
  }
  function panel(parent, w, fill, side = 'right') {
    const p = el('div', `display:flex;flex-direction:column;${w ? `width:${w}px;flex:none` : 'flex:1;min-width:0;min-height:0'};background:${T.panel};${chance(0.7) ? `border-${side}:1px solid ${T.line};` : ''}overflow:hidden;position:relative`, parent);
    if (chance(0.6)) {
      const h = el('div', `display:flex;align-items:center;gap:4px;height:${int(22, 30)}px;padding:0 6px;background:${T.head};flex:none;overflow:hidden`, p);
      if (chance(0.5)) for (let i = 0, n = int(1, 4); i < n; i++) textBtn(h, word(), { h: 20 });
      else label(h, words(1, 2).toUpperCase(), `font-size:${fs0 - 1}px;color:${T.dim};font-weight:600`);
      spacer(h);
      for (let i = 0, n = int(0, 4); i < n; i++) iconBtn(h, 18);
    }
    if (chance(0.35)) { const f = el('div', 'padding:4px 6px;flex:none', p); field(f, (w || 260) - 12, { h: 22, text: '', lead: true }); }
    const inner = el('div', 'flex:1;min-height:0;overflow:hidden;display:flex;flex-direction:column;position:relative', p);
    fill(inner);
    return p;
  }
  function gridBg(box) {
    box.style.background = chance(0.7) ? `linear-gradient(${pick([T.bg, '#3a3a3a', '#404040', '#2a2a2a'])}, ${pick(['#2a2a2a', '#353535', '#1f1f1f', T.bg])})` : T.bg;
    el('div', `position:absolute;inset:0;background-image:linear-gradient(${T.line} 1px, transparent 1px),linear-gradient(90deg, ${T.line} 1px, transparent 1px);background-size:${int(20, 80)}px ${int(20, 80)}px;opacity:${(0.3 + rnd() * 0.5).toFixed(2)};pointer-events:none`, box);
  }
  function viewport(box) {
    gridBg(box);
    el('div', `position:absolute;left:0;right:0;top:${int(40, 80)}%;height:2px;background:#a33c3c;opacity:.8;pointer-events:none`, box);
    if (chance(0.6)) el('div', `position:absolute;top:0;bottom:0;left:${int(30, 70)}%;width:2px;background:#6a9a2c;opacity:.8;pointer-events:none`, box);
    for (let i = 0, n = int(0, 5); i < n; i++) el('div', `position:absolute;left:${int(10, 80)}%;top:${int(15, 75)}%;width:${int(40, 220)}px;height:${int(40, 220)}px;background:${pick(['#7a7a7a', '#9a9a9a', '#5a5a5a', '#b0b0b0', '#8a6f4a'])};border:${chance(0.4) ? '2px solid #ffa030' : 'none'};border-radius:${chance(0.3) ? '50%' : int(0, 10) + 'px'};transform:rotate(${int(0, 60)}deg) skew(${int(-20, 20)}deg);box-shadow:inset ${int(-30, 30)}px ${int(-30, 30)}px 40px rgba(0,0,0,.4);pointer-events:none`, box);
    const info = el('div', `position:absolute;left:${int(50, 70)}px;top:${int(36, 60)}px;line-height:1.5;opacity:.85;pointer-events:none`, box);
    info.innerHTML = `${pick(['User Perspective', 'Top Orthographic', 'Camera Perspective', 'Front Orthographic'])}<br>(${int(1, 250)}) ${word()} | ${word()}`;
    const head = el('div', `position:absolute;left:0;right:0;top:0;display:flex;align-items:center;gap:${int(2, 6)}px;height:${int(24, 30)}px;padding:0 6px;background:${chance(0.5) ? 'transparent' : T.head};overflow:hidden`, box);
    textBtn(head, word() + ' ' + word(), { h: 22, drop: true, frame: true, icon: chance(0.5) });
    for (let i = 0, n = int(2, 6); i < n; i++) textBtn(head, word(), { h: 22 });
    spacer(head);
    for (let i = 0, n = int(3, 12); i < n; i++) iconBtn(head, int(18, 24), { frame: chance(0.5), on: chance(0.1) });
    if (chance(0.7)) { const col = el('div', `position:absolute;left:6px;top:${int(40, 70)}px;display:flex;flex-direction:column;gap:${int(0, 4)}px;padding:3px;border-radius:4px;background:${T.head}`, box); for (let i = 0, n = int(4, 14); i < n; i++) iconBtn(col, int(22, 30), { on: !i }); }
    if (chance(0.7)) { const gz = el('div', `position:absolute;right:${int(20, 60)}px;top:${int(40, 70)}px;width:80px;height:80px;pointer-events:none`, box); [['#e04b4b', 'X'], ['#7bbf3a', 'Y'], ['#4c8bf5', 'Z']].forEach(([c, t], i) => { const d = el('div', `position:absolute;left:${[56, 30, 34][i]}px;top:${[38, 10, 56][i]}px;width:18px;height:18px;border-radius:50%;background:${c};color:#000;font:bold 11px Arial;display:flex;align-items:center;justify-content:center`, gz); d.textContent = t; }); }
    if (chance(0.6)) { const col = el('div', `position:absolute;right:${int(8, 24)}px;top:${int(130, 170)}px;display:flex;flex-direction:column;gap:6px`, box); for (let i = 0, n = int(2, 4); i < n; i++) iconBtn(col, int(24, 30), { frame: true }); }
  }
  function timeline(parent) {
    const t = el('div', `display:flex;flex-direction:column;height:${int(90, 180)}px;background:${T.panel};border-top:1px solid ${T.line};flex:none;overflow:hidden`, parent);
    const head = el('div', `display:flex;align-items:center;gap:4px;height:26px;padding:0 6px;background:${T.head};flex:none;overflow:hidden`, t);
    for (let i = 0, n = int(2, 4); i < n; i++) textBtn(head, word(), { h: 20, drop: chance(0.5) });
    spacer(head);
    for (let i = 0, n = int(4, 7); i < n; i++) iconBtn(head, 20);
    spacer(head);
    for (let i = 0; i < 2; i++) { label(head, pick(['Start', 'End', 'Frame']), `color:${T.dim}`); field(head, int(40, 70), { h: 20, center: true, text: String(int(1, 250)) }); }
    const ruler = el('div', `position:relative;height:22px;flex:none;border-bottom:1px solid ${T.line}`, t);
    const step = int(40, 90), mul = pick([10, 12, 20, 24]);
    for (let x = 10, k = 0; x < W; x += step, k++) label(ruler, String(k * mul), `position:absolute;left:${x}px;top:3px;color:${T.dim};font-size:${fs0 - 1}px`);
    const area = el('div', 'position:relative;flex:1', t);
    for (let i = 0, n = int(0, 20); i < n; i++) el('div', `position:absolute;left:${int(10, W - 20)}px;top:${int(5, 60)}px;width:8px;height:8px;background:${pick(['#e0c341', '#d0d0d0'])};transform:rotate(45deg)`, area);
    el('div', `position:absolute;left:${int(50, W - 50)}px;top:0;bottom:0;width:2px;background:${T.acc}`, area);
  }
  function code(box) {
    const tabs = el('div', `display:flex;height:${int(28, 36)}px;background:${T.head};flex:none;overflow:hidden`, box);
    for (let i = 0, n = int(1, 7); i < n; i++) { const tb = textBtn(tabs, word().toLowerCase() + pick(['.rs', '.ts', '.py', '.json', '.md', '.cs']), { icon: chance(0.7) }); tb.style.height = '100%'; tb.style.borderRadius = '0'; if (!i) tb.style.background = T.bg; if (chance(0.7)) iconBtn(tb, 16); }
    const ed = el('div', `display:flex;flex:1;min-height:0;font:${fs0}px Consolas,'Courier New',monospace;line-height:${fs0 + int(5, 8)}px;overflow:hidden;padding-top:4px;background:${T.bg}`, box);
    const gut = el('div', `width:${int(36, 60)}px;text-align:right;padding-right:12px;color:${T.dim};flex:none`, ed);
    gut.innerHTML = Array.from({ length: 80 }, (_, i) => i + 1).join('<br>');
    const txt = el('div', 'flex:1;white-space:pre;overflow:hidden', ed);
    const kw = ['fn', 'let', 'const', 'if', 'else', 'return', 'for', 'import', 'def', 'class', 'pub', 'use', 'match', 'async', 'await'];
    for (let i = 0; i < 80; i++) {
      const parts = [];
      for (let k = 0, n = int(0, 7); k < n; k++) parts.push(`<span style="color:${pick(['#569cd6', '#c586c0', '#ce9178', '#9cdcfe', '#dcdcaa', '#4ec9b0', T.text, '#6a9955'])}">${chance(0.3) ? pick(kw) : word().toLowerCase() + pick(['', '()', '.', ' =', ',', ';', ' {', '}'])}</span>`);
      el('div', '', txt).innerHTML = ' '.repeat(int(0, 4) * 2) + (parts.join(' ') || ' ');
    }
  }
  function terminal(box) {
    box.style.cssText += `;font:${fs0}px Consolas,'Cascadia Mono',monospace;padding:8px;line-height:${fs0 + 6}px;background:${pick(['#0c0c0c', '#1e1e1e', T.bg])}`;
    for (let i = 0; i < 70; i++) { const d = el('div', `white-space:pre;color:${pick([T.text, T.text, '#3fb950', '#e5c07b', '#61afef', '#e06c75', T.dim])}`, box); d.textContent = chance(0.2) ? `PS C:\\${word()}> ${word().toLowerCase()} ${word().toLowerCase()}` : words(2, 10); }
  }
  function settings(box) {
    box.style.cssText += `;padding:${int(16, 32)}px ${int(20, 48)}px;gap:${int(2, 8)}px;background:${T.bg}`;
    label(box, words(1, 3), `font-size:${int(20, 28)}px;font-weight:600;margin-bottom:12px`);
    for (let i = 0, n = int(4, 12); i < n; i++) {
      const card = el('div', `display:flex;align-items:center;gap:14px;min-height:${int(44, 68)}px;padding:0 16px;background:${T.panel};border-radius:${int(3, 8)}px;flex:none`, box);
      card.appendChild(icon(int(18, 24), T.text));
      const tx = el('div', 'display:flex;flex-direction:column;gap:2px', card); label(tx, words(1, 3)); if (chance(0.7)) label(tx, words(3, 7), `color:${T.dim};font-size:${fs0 - 1}px`);
      spacer(card);
      const r = rnd();
      if (r < 0.35) toggle(card);
      else if (r < 0.55) field(card, int(120, 220), { drop: true, text: word(), h: 30 });
      else if (r < 0.7) textBtn(card, word(), { frame: true, h: 30 });
      else { label(card, '›', `font-size:18px;color:${T.dim}`); mark(card, 'btn', true); }
    }
    if (chance(0.5)) { const l = el('div', 'display:flex;gap:16px;margin-top:12px', box); for (let i = 0, n = int(1, 3); i < n; i++) link(l, words(2, 4)); }
  }
  function nav(box) {
    const rh = int(30, 40);
    for (let i = 0, n = int(5, 14); i < n; i++) { const r = el('div', `display:flex;align-items:center;gap:12px;height:${rh}px;padding:0 12px;margin:1px 4px;border-radius:4px;flex:none;${!i ? `background:${T.head};` : ''}`, box); r.appendChild(icon(int(16, 20), T.text)); label(r, words(1, 2)); mark(r, 'btn', true); }
  }
  function table(box) {
    const widths = Array.from({ length: int(2, 5) }, (_, i) => i ? int(80, 180) : int(200, 380));
    const head = el('div', `display:flex;height:${int(24, 30)}px;align-items:center;border-bottom:1px solid ${T.line};color:${T.dim};flex:none`, box);
    widths.forEach(w => label(head, word(), `width:${w}px;padding-left:8px;box-sizing:border-box;display:inline-block`));
    const rh = int(22, 34);
    for (let i = 0, n = int(5, 40); i < n; i++) {
      const row = el('div', `display:flex;align-items:center;height:${rh}px;flex:none;${chance(0.06) ? `background:color-mix(in srgb, ${T.acc} 30%, transparent);` : ''}`, box);
      if (chance(0.12)) check(el('div', 'padding-left:6px;display:flex', row), '');
      widths.forEach((w, k) => { const c = el('div', `width:${w}px;padding-left:8px;box-sizing:border-box;display:flex;align-items:center;gap:6px;overflow:hidden;white-space:nowrap;flex:none;${k ? `color:${T.dim}` : ''}`, row); if (!k && chance(0.8)) c.appendChild(icon(rh - 10, pick(['#e8b93d', '#5b9bd5', T.text]))); c.append(k ? (chance(0.5) ? num() : words(1, 2)) : words(1, 3) + pick(['', '.png', '.txt', '.blend', '.json', ''])); });
      mark(row, 'btn', true);
    }
  }
  function cards(box) {
    box.style.cssText += `;flex-direction:row;flex-wrap:wrap;align-content:flex-start;gap:${int(8, 20)}px;padding:${int(10, 24)}px;background:${T.bg}`;
    const cw = int(110, 240), ch = Math.round(cw * pick([0.56, 1, 1.4, 1.5]));
    for (let i = 0, n = int(6, 30); i < n; i++) {
      const c = el('div', `display:flex;flex-direction:column;width:${cw}px;gap:4px;flex:none`, box);
      el('div', `height:${ch}px;border-radius:${int(0, 8)}px;background:linear-gradient(${int(0, 360)}deg,hsl(${int(0, 359)} ${int(20, 70)}% ${int(20, 60)}%),hsl(${int(0, 359)} ${int(20, 70)}% ${int(20, 60)}%))`, c);
      if (chance(0.8)) label(c, words(1, 3), 'overflow:hidden;text-overflow:ellipsis');
      mark(c, 'btn', true);
    }
  }
  function nodeEditor(box) {
    gridBg(box);
    const bw = box.clientWidth, bh = box.clientHeight;
    for (let i = 0, n = int(2, 6); i < n; i++) {
      const nd = el('div', `position:absolute;left:${int(2, 75)}%;top:${int(8, 65)}%;width:${int(140, 220)}px;background:${T.panel};border-radius:5px;box-shadow:0 2px 8px rgba(0,0,0,.5);overflow:hidden`, box);
      const hd = el('div', `display:flex;align-items:center;gap:4px;height:22px;padding:0 6px;background:hsl(${pick([0, 120, 200, 280, 30])} 35% 35%);color:#eee`, nd);
      iconBtn(hd, 14); label(hd, words(1, 2));
      for (let k = 0, m = int(1, 5); k < m; k++) {
        const row = el('div', 'display:flex;align-items:center;gap:6px;padding:3px 8px;position:relative', nd);
        el('div', `position:absolute;${chance(0.5) ? 'left' : 'right'}:0;top:8px;width:8px;height:8px;border-radius:50%;background:${pick(['#c7c729', '#a1a1a1', '#6363c7', '#63c763'])}`, row);
        const r = rnd(); if (r < 0.4) field(row, int(100, 180), { h: 20, center: true }); else if (r < 0.6) check(row, word()); else label(row, word());
      }
    }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('style', 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none');
    let p = '';
    for (let i = 0, n = int(1, 6); i < n; i++) p += `<path d="M${int(0, bw)} ${int(0, bh)} C ${int(0, bw)} ${int(0, bh)}, ${int(0, bw)} ${int(0, bh)}, ${int(0, bw)} ${int(0, bh)}" stroke="${pick(['#c7c729', '#a1a1a1', '#6363c7'])}" stroke-width="2" fill="none"/>`;
    svg.innerHTML = p; box.appendChild(svg);
  }
  function calc(box) {
    box.style.cssText += ';padding:6px;gap:4px;background:' + T.bg;
    const disp = el('div', `text-align:right;font-size:${int(36, 56)}px;font-weight:600;padding:12px 8px;flex:none`, box); disp.textContent = String(int(0, 99999));
    const mem = el('div', 'display:flex;gap:2px;flex:none', box); for (const t of ['MC', 'MR', 'M+', 'M-', 'MS']) textBtn(mem, t, { h: 30 });
    const grid = el('div', `display:grid;grid-template-columns:repeat(4,1fr);gap:${int(2, 4)}px;flex:1;min-height:0`, box);
    for (const t of ['%', 'CE', 'C', '⌫', '1/x', 'x²', '√x', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '+/−', '0', ',', '=']) { const b = textBtn(grid, t, { frame: true }); b.style.height = 'auto'; b.style.justifyContent = 'center'; if (t === '=') b.style.background = T.acc; }
  }
  function dialog(box) {
    box.style.cssText += `;padding:${int(16, 28)}px;gap:${int(8, 14)}px;background:${T.panel}`;
    label(box, words(2, 4), `font-size:${fs0 + 3}px;font-weight:600`);
    for (let i = 0, n = int(2, 6); i < n; i++) {
      const row = el('div', 'display:flex;align-items:center;gap:10px;flex:none', box);
      const r = rnd();
      if (r < 0.5) { label(row, word() + ':', `width:${int(70, 120)}px;flex:none`); field(row, int(150, 300), { h: int(24, 30), drop: chance(0.3) }); if (chance(0.3)) textBtn(row, '...', { frame: true, h: 26 }); }
      else if (r < 0.8) check(row, words(2, 5));
      else link(row, words(2, 4));
    }
    spacer(box);
    const btns = el('div', 'display:flex;justify-content:flex-end;gap:8px;flex:none', box);
    for (const [t, i] of [[pick(['OK', 'Save', 'Apply', 'Tamam', 'Kaydet']), 0], [pick(['Cancel', 'İptal', 'Close']), 1]]) { const b = textBtn(btns, t, { frame: true, primary: !i, h: int(26, 32) }); b.style.minWidth = '80px'; b.style.justifyContent = 'center'; }
  }
  function doc(box) {
    box.style.cssText += ';background:' + T.bg + ';align-items:center;padding-top:20px';
    const pg = el('div', `width:${Math.min(W - 80, int(600, 820))}px;flex:1;background:${pick(['#ffffff', T.panel])};color:${pick(['#222', T.text])};padding:40px 48px;box-sizing:border-box;line-height:1.6;overflow:hidden`, box);
    for (let i = 0, n = int(3, 10); i < n; i++) el('p', 'margin:0 0 12px', pg).textContent = words(10, 40) + '.';
  }
  function popupMenu() {
    const m = el('div', `position:absolute;left:${int(20, Math.max(30, W - 320))}px;top:${int(30, Math.max(40, H - 400))}px;min-width:${int(160, 260)}px;padding:4px;background:${T.panel};border:1px solid ${T.line};border-radius:${int(0, 8)}px;box-shadow:0 6px 18px rgba(0,0,0,.45);z-index:10`, document.body);
    for (let i = 0, n = int(4, 14); i < n; i++) {
      if (chance(0.15)) { el('div', `height:1px;background:${T.line};margin:4px 2px`, m); continue; }
      const it = el('div', `display:flex;align-items:center;gap:8px;height:${int(22, 28)}px;padding:0 8px;border-radius:3px;${chance(0.08) ? `background:${T.acc};color:#fff;` : ''}`, m);
      if (chance(0.5)) it.appendChild(icon(14, T.dim));
      label(it, words(1, 3)); spacer(it);
      if (chance(0.5)) label(it, pick(['Ctrl Z', 'Ctrl S', 'Shift A', 'F2', 'Del', 'Ctrl Shift Z', 'Tab', '▸']), `color:${T.dim};font-size:${fs0 - 1}px`);
      mark(it, 'btn', true);
    }
  }

  // Photoshop / Unreal / Unity style pieces: very dense, small icons, docked panels with tabs
  function denseBar(parent, sz, rows = 1) {
    for (let r = 0; r < rows; r++) {
      const bar = el('div', `display:flex;align-items:center;height:${sz + int(4, 10)}px;background:${pick([T.head, T.panel])};border-bottom:1px solid ${T.line};padding:0 4px;gap:${int(0, 3)}px;flex:none;overflow:hidden`, parent);
      for (let x = 0; x < W * (0.4 + rnd() * 0.6);) {
        const k = rnd();
        if (k < 0.68) { for (let i = 0, n = int(2, 8); i < n; i++) { iconBtn(bar, sz, { on: chance(0.06), frame: chance(0.1) }); x += sz + 2; } }
        else if (k < 0.8) { label(bar, word() + ':', `color:${T.dim};margin-left:6px`); field(bar, int(44, 90), { h: sz - 4, drop: chance(0.5) }); x += 130; }
        else if (k < 0.9) { textBtn(bar, words(1, 2), { h: sz, drop: chance(0.6), icon: chance(0.6), frame: chance(0.5) }); x += 110; }
        else { check(bar, words(1, 2)); x += 100; }
        el('div', `width:1px;height:${sz - 6}px;background:${T.line};margin:0 ${int(2, 6)}px;flex:none`, bar);
      }
    }
  }
  function toolStrip(parent, sz) {
    const cols = pick([1, 1, 2]);
    const st = el('div', `display:grid;grid-template-columns:repeat(${cols},${sz}px);align-content:start;gap:${int(0, 3)}px;padding:4px ${int(2, 5)}px;background:${T.panel};border-right:1px solid ${T.line};flex:none;overflow:hidden`, parent);
    for (let i = 0, n = int(14, 28) * cols; i < n; i++) iconBtn(st, sz, { on: i === 2 });
  }
  function dockTabs(parent) {
    const h = el('div', `display:flex;align-items:center;height:${int(20, 26)}px;background:${T.head};flex:none;overflow:hidden`, parent);
    for (let i = 0, n = int(1, 4); i < n; i++) { const t = textBtn(h, words(1, 2), { h: 22, icon: chance(0.3) }); if (!i) t.style.background = T.panel; if (chance(0.3)) iconBtn(t, 13); }
    spacer(h); iconBtn(h, 18); if (chance(0.3)) iconBtn(h, 18);
  }
  function layers(box) {
    const top = el('div', 'display:flex;align-items:center;gap:3px;padding:3px 5px;flex:none;overflow:hidden', box);
    field(top, int(70, 110), { h: 20, drop: true, text: word() }); for (let i = 0; i < int(3, 6); i++) iconBtn(top, 18);
    const row2 = el('div', 'display:flex;align-items:center;gap:4px;padding:3px 5px;flex:none;overflow:hidden', box);
    field(row2, int(80, 130), { h: 20, drop: true, text: word() }); label(row2, word() + ':', `color:${T.dim}`); field(row2, 54, { h: 20, text: int(1, 100) + '%', drop: true });
    const rh = int(24, 42), list = el('div', 'flex:1;min-height:0;overflow:hidden;display:flex;flex-direction:column', box);
    for (let i = 0, n = int(4, 22); i < n; i++) {
      const r = el('div', `display:flex;align-items:center;gap:5px;height:${rh}px;padding:0 4px;border-bottom:1px solid ${T.line};flex:none;${i === 1 ? `background:${T.field};` : ''}`, list);
      iconBtn(r, 18); if (chance(0.3)) iconBtn(r, 14);
      const th = el('div', `width:${rh - 8}px;height:${rh - 8}px;background:hsl(${int(0, 359)} ${int(0, 60)}% ${int(20, 80)}%);border:1px solid ${T.line};flex:none`, r); mark(th, 'btn');
      label(r, words(1, 2)); if (chance(0.3)) { spacer(r); iconBtn(r, 14); }
      mark(r, 'btn', true);
    }
    const bot = el('div', `display:flex;align-items:center;justify-content:center;gap:${int(4, 10)}px;height:24px;background:${T.head};flex:none`, box);
    for (let i = 0, n = int(5, 8); i < n; i++) iconBtn(bot, 18);
  }
  function swatches(box) {
    const z = int(12, 20), g = el('div', `display:flex;flex-wrap:wrap;gap:${int(1, 3)}px;padding:6px;flex:none`, box);
    for (let i = 0, n = int(16, 70); i < n; i++) mark(el('div', `width:${z}px;height:${z}px;background:hsl(${int(0, 359)} ${int(0, 100)}% ${int(5, 95)}%);flex:none`, g), 'btn');
  }
  function iconGrid(box) {
    const z = int(20, 30), g = el('div', `display:flex;flex-wrap:wrap;gap:${int(1, 5)}px;padding:6px;flex:none`, box);
    for (let i = 0, n = int(10, 30); i < n; i++) iconBtn(g, z, { frame: chance(0.2) });
  }
  function photo(box) {
    box.style.background = pick(['#1e1e1e', '#282828', '#535353', '#b8b8b8', T.bg]);
    const p = el('div', `position:absolute;left:${int(5, 20)}%;top:${int(5, 15)}%;width:${int(50, 75)}%;height:${int(55, 80)}%;overflow:hidden;pointer-events:none;background:${chance(0.4) ? '#fff' : `linear-gradient(${int(0, 360)}deg,hsl(${int(0, 359)} 50% 60%),hsl(${int(0, 359)} 50% 30%))`}`, box);
    for (let i = 0, n = int(0, 14); i < n; i++) el('div', `position:absolute;left:${int(0, 90)}%;top:${int(0, 90)}%;width:${int(10, 260)}px;height:${int(10, 260)}px;border-radius:${pick(['0', '50%', '30% 60% 40% 70%'])};background:hsl(${int(0, 359)} ${int(10, 80)}% ${int(15, 85)}%);transform:rotate(${int(0, 180)}deg)`, p);
    if (chance(0.3)) el('div', `position:absolute;left:30%;top:40%;font-size:${int(30, 90)}px;font-weight:700`, p).textContent = words(1, 2);
  }
  function assets(box) {
    const bar = el('div', 'display:flex;align-items:center;gap:4px;height:28px;padding:0 6px;flex:none;overflow:hidden', box);
    textBtn(bar, word(), { h: 22, icon: true, frame: true }); textBtn(bar, word(), { h: 22, icon: true }); iconBtn(bar, 20); iconBtn(bar, 20);
    for (let i = 0, n = int(1, 4); i < n; i++) { textBtn(bar, word(), { h: 20 }); label(bar, '›', `color:${T.dim}`); }
    field(bar, int(140, 300), { h: 20, text: '', lead: true }); spacer(bar); iconBtn(bar, 20);
    const row = el('div', 'display:flex;flex:1;min-height:0', box);
    const l = el('div', `display:flex;flex-direction:column;width:${int(140, 240)}px;flex:none;overflow:hidden;border-right:1px solid ${T.line}`, row); tree(l);
    cards(el('div', 'display:flex;flex:1;min-width:0;overflow:hidden', row));
  }

  // What r5 still missed: plain menus with submenus, list boxes, spreadsheets, floating windows, rows with tiny icons
  function plainMenu(x, y, deep) {
    const tight = chance(0.5), rh = tight ? int(16, 21) : int(22, 30), icons = chance(0.3), r = pick([0, 0, 4, 6, 10]);
    const m = el('div', `position:absolute;left:${x}px;top:${y}px;min-width:${int(130, 300)}px;padding:${int(2, 6)}px ${r ? int(0, 5) : 0}px;background:${pick([T.panel, T.panel, T.bg, T.field2])};${chance(0.6) ? `border:1px solid ${T.line};` : ''}border-radius:${r}px;box-shadow:0 5px 16px rgba(0,0,0,.4);z-index:${deep ? 22 : 20}`, document.body);
    const n = int(3, 18), hot = int(0, n - 1); let hotEl = null;
    for (let i = 0; i < n; i++) {
      if (i && chance(0.15)) el('div', `height:1px;background:${T.line};margin:${int(2, 5)}px ${int(0, 10)}px`, m);
      const off = chance(0.12), it = el('div', `display:flex;align-items:center;gap:6px;height:${rh}px;padding:0 ${int(6, 10)}px 0 ${icons ? 6 : int(8, 24)}px;${off ? `color:${T.dim};` : ''}${i === hot && chance(0.7) ? `background:${pick([T.acc, T.field])};` : ''}`, m);
      if (icons && chance(0.7)) it.appendChild(icon(14, T.text)); else if (chance(0.06)) label(it, '✓');
      label(it, words(1, 4) + (chance(0.2) ? '...' : '')); spacer(it); el('div', 'width:14px;flex:none', it);
      if (chance(0.35)) label(it, pick(['⌘C', '⌘V', '⌘1', '⇧⌘F', '⌃⌘T', 'Ctrl+N', 'Ctrl+Shift+N', 'F5', 'Del']), `color:${T.dim}`);
      if (chance(0.2) || (i === hot && !deep)) label(it, pick(['▸', '›', '▶']), `color:${T.dim};font-size:10px`);
      mark(it, 'btn', true); if (i === hot) hotEl = it;
    }
    if (!deep && chance(0.6)) { const q = hotEl.getBoundingClientRect(); if (q.right + 200 < W) plainMenu(q.right - int(0, 4), Math.min(q.top, H - 220), true); }
  }
  function listBox(box) {
    const rh = int(15, 26);
    const l = el('div', `display:flex;flex-direction:column;margin:${int(4, 12)}px;background:${pick([T.field2, T.bg])};border:1px solid ${T.line};overflow:hidden;flex:${chance(0.5) ? '1' : 'none'};min-height:0`, box);
    for (let i = 0, n = int(4, 20), hot = int(0, 8); i < n; i++) { const r = el('div', `display:flex;align-items:center;gap:6px;height:${rh}px;padding:0 ${int(4, 10)}px;flex:none;${i === hot ? `background:${T.acc};color:#fff;` : ''}`, l); if (chance(0.15)) r.appendChild(icon(12, T.text)); label(r, words(1, 3)); mark(r, 'btn', true); }
  }
  function valueRows(box) { // effect controls, inspectors: a fold arrow, a name, a value, small icons at the end
    const rh = int(18, 28), gap = int(80, 170);
    for (let i = 0, n = int(8, 34); i < n; i++) {
      const r = el('div', `display:flex;align-items:center;gap:6px;height:${rh}px;padding:0 6px 0 ${6 + int(0, 2) * 12}px;flex:none;${chance(0.3) ? `border-bottom:1px solid ${T.line};` : ''}`, box);
      if (chance(0.7)) { const a = label(r, pick(['›', '▸', '▾', '⌄']), `width:14px;text-align:center;color:${T.dim}`); a.style.display = 'inline-block'; mark(a, 'btn'); }
      if (chance(0.5)) iconBtn(r, 14);
      label(r, words(1, 2), `width:${gap}px;overflow:hidden`);
      const k = rnd();
      if (k < 0.6) for (let j = 0, m = pick([1, 1, 2]); j < m; j++) mark(label(r, num(), `color:${chance(0.6) ? T.acc : T.text};padding:1px 3px`), 'input', true);
      else if (k < 0.75) check(r, chance(0.5) ? word() : ''); else if (k < 0.9) field(r, int(70, 140), { h: rh - 4, drop: true, text: word() });
      spacer(r); for (let j = 0, m = int(0, 3); j < m; j++) iconBtn(r, 16);
    }
  }
  function sheet(box) {
    const bar = el('div', 'display:flex;align-items:center;gap:4px;height:26px;padding:0 4px;flex:none', box); field(bar, 80, { h: 22, text: 'S' + int(1, 99), drop: true }); iconBtn(bar, 18); iconBtn(bar, 18); iconBtn(bar, 18); field(bar, Math.max(200, box.clientWidth - 200), { h: 22, text: '' });
    const rh = int(17, 24), cw = int(64, 110), cols = Math.min(26, Math.ceil(box.clientWidth / cw)), line = T.line;
    const hd = el('div', `display:flex;height:${rh}px;background:${T.head};flex:none`, box); el('div', 'width:34px;flex:none', hd);
    for (let c = 0; c < cols; c++) { const h = el('div', `width:${cw}px;box-sizing:border-box;border-right:1px solid ${line};text-align:center;line-height:${rh}px;flex:none`, hd); h.textContent = String.fromCharCode(65 + c); mark(h, 'btn', true); }
    for (let r = 1; r * rh < H; r++) {
      const row = el('div', `display:flex;height:${rh}px;flex:none`, box);
      const g = el('div', `width:34px;box-sizing:border-box;background:${T.head};border-bottom:1px solid ${line};text-align:center;line-height:${rh}px;color:${T.dim};flex:none`, row); g.textContent = r; mark(g, 'btn', true);
      for (let c = 0; c < cols; c++) { const d = el('div', `width:${cw}px;box-sizing:border-box;border-right:1px solid ${line};border-bottom:1px solid ${line};padding:0 4px;line-height:${rh}px;overflow:hidden;white-space:nowrap;flex:none`, row); if (r < 24 && chance(0.6)) d.textContent = chance(0.6) ? num() : words(1, 3); }
    }
  }
  function floatWin(z) {
    const w = int(260, Math.min(760, W - 80)), h = int(200, Math.min(640, H - 80)), mac = chance(0.45), rad = mac ? 10 : pick([0, 0, 8]);
    const f = el('div', `position:absolute;left:${int(10, W - w - 10)}px;top:${int(30, H - h - 10)}px;width:${w}px;height:${h}px;display:flex;flex-direction:column;background:${T.panel};border:1px solid ${T.line};border-radius:${rad}px;box-shadow:0 8px 30px rgba(0,0,0,.5);overflow:hidden;z-index:${z}`, document.body);
    const th = int(24, 34), bar = el('div', `display:flex;align-items:center;gap:8px;height:${th}px;padding-left:10px;background:${chance(0.3) ? T.acc : T.head};flex:none`, f);
    if (mac) for (const c of ['#ff5f57', '#febc2e', '#28c840']) mark(el('div', `width:12px;height:12px;border-radius:50%;background:${c};flex:none`, bar), 'btn');
    if (mac) spacer(bar); label(bar, words(1, 3), 'font-weight:600'); spacer(bar);
    if (!mac) { const old = chance(0.4); for (const t of ['–', '□', '✕'].slice(chance(0.3) ? 2 : 0)) { const b = el('div', `display:flex;align-items:center;justify-content:center;width:${old ? 26 : 42}px;height:${old ? 18 : th}px;${old ? `border:1px solid ${T.line};margin-right:2px;background:${t === '✕' ? '#c75050' : T.field};` : ''}flex:none`, bar); b.textContent = t; mark(b, 'btn'); } }
    if (chance(0.5)) { const tb = el('div', 'display:flex;align-items:center;gap:2px;padding:6px 8px 0;flex:none;overflow:hidden', f); for (let i = 0, n = int(2, 6); i < n; i++) textBtn(tb, word(), { h: 24, frame: !i }); }
    const c = el('div', 'display:flex;flex-direction:column;flex:1;min-height:0;overflow:hidden', f);
    pick([listBox, valueRows, tree, props, props, dialog])(c);
    if (chance(0.6)) { const ft = el('div', `display:flex;justify-content:flex-end;gap:8px;padding:8px 10px;flex:none`, f); if (chance(0.4)) { textBtn(ft, words(1, 2), { h: 24, frame: true }); spacer(ft); } for (let i = 0, n = int(1, 3); i < n; i++) textBtn(ft, pick(['OK', 'Cancel', 'Apply', 'Help', 'Close', 'Next']), { h: 24, frame: true, primary: !i }); }
  }

  const root = el('div', `display:flex;flex-direction:column;width:${W}px;height:${H}px`, document.body);
  const lw = int(170, 320), rw = int(220, 380);
  const fillBody = (cls = '') => el('div', `display:flex;flex:1;min-height:0;${cls}`, root);
  const column = (parent, css = '') => el('div', `display:flex;flex-direction:column;flex:1;min-width:0;min-height:0;overflow:hidden;position:relative;${css}`, parent);
  switch (app) {
    case 'weak': {
      if (chance(0.5)) titleBar(root, chance(0.3)); menuBar(root); for (let i = 0, n = int(0, 2); i < n; i++) chance(0.5) ? denseBar(root, int(16, 24)) : toolbar(root);
      const body = fillBody();
      if (chance(0.4)) toolStrip(body, int(18, 28));
      if (chance(0.6)) panel(body, lw, pick([tree, tree, listBox, nav]));
      const mid = column(body); pick([sheet, sheet, code, nodeEditor, table, photo, valueRows])(column(mid));
      if (chance(0.5)) panel(body, rw, pick([valueRows, valueRows, props, listBox]), 'left');
      if (chance(0.4)) statusBar(root);
      for (let i = 0, n = pick([0, 0, 1, 1, 2]); i < n; i++) floatWin(10 + i);
      if (chance(0.65)) plainMenu(int(5, Math.max(6, W - 340)), int(24, Math.max(25, H - 420)), false);
      break;
    }
    case 'photo': case 'engine': {
      const sz = int(16, 28), eng = app === 'engine';
      if (chance(0.6)) titleBar(root); menuBar(root); denseBar(root, sz + (eng ? int(0, 8) : 0), eng ? 1 : pick([1, 1, 2]));
      const body = fillBody();
      if (!eng || chance(0.3)) toolStrip(body, sz + int(0, 6));
      if (eng && chance(0.7)) { const p = el('div', `display:flex;flex-direction:column;width:${lw}px;flex:none;overflow:hidden;background:${T.panel}`, body); dockTabs(p); chance(0.6) ? tree(p) : iconGrid(p); }
      const mid = column(body); dockTabs(mid);
      if (eng) viewport(column(mid)); else photo(column(mid));
      if (eng && chance(0.8)) { const b = el('div', `display:flex;flex-direction:column;height:${int(22, 38)}%;flex:none;overflow:hidden;background:${T.panel};border-top:1px solid ${T.line}`, mid); dockTabs(b); assets(b); }
      if (!eng && chance(0.4)) toolStrip(body, sz);
      const side = el('div', `display:flex;flex-direction:column;width:${rw}px;flex:none;min-height:0;background:${T.panel};border-left:1px solid ${T.line}`, body);
      for (let i = 0, n = int(2, 4); i < n; i++) {
        const p = el('div', `display:flex;flex-direction:column;flex:${int(1, 3)} 1 0;min-height:0;overflow:hidden;border-bottom:2px solid ${T.line}`, side); dockTabs(p);
        const inner = el('div', 'display:flex;flex-direction:column;flex:1;min-height:0;overflow:hidden', p);
        pick(eng ? [tree, props, props, iconGrid] : [layers, layers, swatches, iconGrid, props])(inner);
      }
      if (!eng && chance(0.2)) timeline(root);
      if (chance(0.7)) statusBar(root);
      break;
    }
    case 'editor3d': {
      if (chance(0.8)) titleBar(root); if (chance(0.85)) menuBar(root); if (chance(0.4)) toolbar(root);
      const body = fillBody();
      if (chance(0.4)) iconColumn(body);
      if (chance(0.4)) panel(body, lw, tree);
      viewport(column(body));
      const right = el('div', `display:flex;flex-direction:column;width:${rw}px;flex:none;min-height:0`, body);
      panel(right, 0, tree, 'left').style.flex = `0 0 ${int(30, 50)}%`;
      panel(right, 0, inner => { const row = el('div', 'display:flex;flex:1;min-height:0', inner); if (chance(0.7)) iconColumn(row); props(column(row)); }, 'left');
      if (chance(0.7)) timeline(root);
      break;
    }
    case 'code': {
      if (chance(0.8)) titleBar(root); if (chance(0.8)) menuBar(root); if (chance(0.3)) toolbar(root);
      const body = fillBody();
      if (chance(0.7)) iconColumn(body);
      panel(body, lw, tree);
      const mid = column(body);
      code(column(mid));
      if (chance(0.5)) { const bottom = el('div', `display:flex;flex-direction:column;height:${int(25, 40)}%;flex:none;border-top:1px solid ${T.line};overflow:hidden`, mid); const tabs = el('div', `display:flex;gap:8px;align-items:center;height:28px;padding:0 8px;flex:none`, bottom); for (let i = 0, n = int(2, 5); i < n; i++) textBtn(tabs, word().toUpperCase(), { h: 24 }); spacer(tabs); for (let i = 0, n = int(1, 4); i < n; i++) iconBtn(tabs, 20); terminal(column(bottom)); }
      break;
    }
    case 'settings': {
      if (chance(0.8)) titleBar(root);
      const body = fillBody();
      panel(body, lw, nav);
      settings(column(body));
      break;
    }
    case 'files': {
      if (chance(0.8)) titleBar(root); if (chance(0.5)) menuBar(root);
      const addr = el('div', `display:flex;align-items:center;gap:4px;height:${int(34, 44)}px;padding:0 8px;background:${T.head};flex:none`, root);
      for (let i = 0; i < 4; i++) iconBtn(addr, int(26, 32));
      field(addr, int(300, Math.max(320, W - 420)), { h: 28, text: 'C:\\' + words(1, 3).replace(/ /g, '\\') });
      field(addr, int(160, 260), { h: 28, text: '', lead: true });
      if (chance(0.6)) toolbar(root);
      const body = fillBody();
      panel(body, lw, tree);
      table(column(body, `background:${T.bg}`));
      if (chance(0.6)) statusBar(root);
      break;
    }
    case 'media': {
      if (chance(0.7)) titleBar(root);
      const top = el('div', `display:flex;align-items:center;gap:${int(10, 24)}px;height:${int(40, 56)}px;padding:0 16px;background:${T.head};flex:none;overflow:hidden`, root);
      for (let i = 0, n = int(3, 7); i < n; i++) textBtn(top, word().toUpperCase(), { h: 30 });
      spacer(top); for (let i = 0, n = int(1, 4); i < n; i++) iconBtn(top, 28);
      const body = fillBody();
      panel(body, lw, tree);
      cards(column(body));
      break;
    }
    case 'nodes': {
      if (chance(0.7)) titleBar(root); if (chance(0.8)) menuBar(root);
      const body = fillBody();
      if (chance(0.4)) panel(body, lw, tree);
      nodeEditor(column(body));
      panel(body, rw, props, 'left');
      if (chance(0.4)) timeline(root);
      break;
    }
    case 'calc': {
      if (chance(0.8)) titleBar(root);
      calc(column(root));
      break;
    }
    case 'terminal': {
      titleBar(root, true);
      terminal(column(root));
      break;
    }
    case 'dialog': {
      titleBar(root);
      dialog(column(root));
      break;
    }
    case 'doc': {
      if (chance(0.8)) titleBar(root); menuBar(root); toolbar(root); if (chance(0.5)) toolbar(root);
      doc(column(root));
      if (chance(0.7)) statusBar(root);
      break;
    }
  }
  if (app !== 'calc' && app !== 'weak' && chance(0.22)) popupMenu();
}

// Runs in the page: every marked clickable thing that can be seen, with its class, the way the desktop test counts it.
function collect() {
  const W = innerWidth, H = innerHeight, out = [];
  for (const e of document.querySelectorAll('[data-c]')) {
    const r = e.getBoundingClientRect();
    let x0 = r.left, y0 = r.top, x1 = r.right, y1 = r.bottom;
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') { const q = p.getBoundingClientRect(); x0 = Math.max(x0, q.left); y0 = Math.max(y0, q.top); x1 = Math.min(x1, q.right); y1 = Math.min(y1, q.bottom); }
    }
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W, x1); y1 = Math.min(H, y1);
    const w = x1 - x0, h = y1 - y0;
    if (w < 6 || h < 6 || w > W * 0.9 || h > H * 0.6 || w * h < 0.6 * r.width * r.height) continue;
    const hit = document.elementFromPoint((x0 + x1) / 2, (y0 + y1) / 2);
    if (!hit || !(hit === e || e.contains(hit))) continue;
    const c = e.dataset.c;
    const cls = c === 'btn' ? ((w <= 48 && h <= 48) || !e.dataset.n ? 'icon' : 'button') : c;
    out.push({ cls, box: [x0, y0, w, h] });
  }
  return out;
}

(async () => {
  const [outDir, countArg] = process.argv.slice(2);
  const count = +countArg || 50;
  const imgDir = path.join(outDir, 'images');
  fs.mkdirSync(imgDir, { recursive: true });
  const annFile = path.join(outDir, 'boxes.jsonl');
  const APPS = process.argv[4] === 'weak' ? { weak: 1 } : process.argv[4] === 'pro' ? { photo: 3, engine: 2 } : { editor3d: 6, code: 3, settings: 2, files: 2, media: 2, nodes: 2, calc: 1, terminal: 1, dialog: 1, doc: 1 };
  const bag = Object.entries(APPS).flatMap(([k, n]) => Array(n).fill(k));
  const SIZES = {
    calc: [[320, 500], [360, 560], [420, 640]],
    dialog: [[420, 320], [520, 420], [640, 480], [800, 600]],
    terminal: [[900, 560], [1129, 635], [1280, 720]],
    photo: [[1600, 900], [1920, 1080], [1920, 1080], [2560, 1400], [2560, 1440]],
    engine: [[1600, 900], [1920, 1080], [1920, 1080], [2560, 1400], [2560, 1440]],
    any: [[1024, 768], [1100, 700], [1100, 900], [1280, 720], [1280, 800], [1366, 768], [1440, 900], [1600, 900], [1920, 1080], [2560, 1400]],
  };
  const pickN = a => a[Math.floor(Math.random() * a.length)];
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const pages = {};
  let glyphs = null, made = 0, tries = 0;
  while (made < count && tries < count * 3) {
    tries++;
    const app = pickN(bag);
    const [w, h] = pickN(SIZES[app] || SIZES.any);
    const dpr = pickN([1, 1, 1, 1.25, 1.5]);
    if (!pages[dpr]) { const ctx = await browser.newContext({ deviceScaleFactor: dpr, viewport: { width: w, height: h } }); pages[dpr] = await ctx.newPage(); }
    const page = pages[dpr];
    await page.setViewportSize({ width: w, height: h });
    await page.setContent('<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>');
    if (!glyphs) glyphs = await page.evaluate(goodGlyphs);
    try { await page.evaluate(scene, { seed: Math.floor(Math.random() * 2 ** 31), glyphs, app }); }
    catch (e) { console.error(app, e.message.split('\n')[0]); continue; }
    const items = await page.evaluate(collect);
    if (items.length < 4) continue;
    const name = `syn-${Date.now()}-${made}.png`;
    await page.screenshot({ path: path.join(imgDir, name) });
    const k = v => Math.round(v * dpr * 10) / 10;
    fs.appendFileSync(annFile, JSON.stringify({ image: name, width: Math.round(w * dpr), height: Math.round(h * dpr), app, items: items.map(it => ({ cls: it.cls, box: it.box.map(k) })) }) + '\n');
    made++;
    if (made % 100 === 0) console.log(`${made}/${count}`);
  }
  console.log(`done: ${made} screens (${glyphs ? glyphs.length : 0} icon glyphs)`);
  await browser.close();
})();
