import fs from 'node:fs';
import sharp from 'sharp';
import * as icons from 'simple-icons';
import subsetFont from 'subset-font';

const here = new URL('.', import.meta.url);
const root = new URL('../', here);
const cfg = JSON.parse(fs.readFileSync(new URL('config.json', here)));
const dataUrl = new URL('data/github.json', here);
const real = fs.existsSync(dataUrl);
function sample() {
  const days = [], start = Date.UTC(2025, 11, 14);
  for (let i = 0; i < 368; i++)
    days.push({ date: new Date(start + i * 864e5).toISOString().slice(0, 10), contributionCount: (i * 7919) % 11 > 4 ? (i * 31) % 9 : 0 });
  return { commits: 120, prs: 8, issues: 3, stars: 5, repos: 12, languages: { Python: 80, HTML: 12, CSS: 8 }, total: 300, days };
}
const data = real ? JSON.parse(fs.readFileSync(dataUrl)) : sample();

const PAL = ['#1D1D1F', '#2C3E50', '#5E7A8A', '#A7B5BD', '#F5F5F7'];
const themes = {
  light: { card: '#F5F5F7', border: '#C9D0D5', text: '#1D1D1F', sub: '#4F5B63', tile: 'url(#gl)', empty: '#E0E4E7', blob: 0.3, veil: '#FFFFFF', veilO: 0.36,
    acc: ['#5C7A00', '#4C6A7A', '#2C3E50', '#2C3E50', '#3F5866', '#2C3E50', '#3F5866', '#4C6A7A'],
    stops: ['#1D1D1F', '#2C3E50', '#5E7A8A', '#8496A0', '#A7B5BD'] },
  dark: { card: '#0C0C0E', border: '#2E3338', text: '#F5F5F7', sub: '#A7B5BD', tile: 'url(#gl)', empty: '#202429', blob: 0.9, veil: '#08090B', veilO: 0.38,
    acc: ['#D9F94A', '#F5F5F7', '#C5D0D6', '#A7B5BD', '#C5D0D6', '#8FA8B8', '#A7B5BD', '#7F9BAB'],
    stops: ['#52708A', '#6B8797', '#8A9FAB', '#B5C1C8', '#F5F5F7'] },
};
function mix(a, b, k) {
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
  return '#' + [16, 8, 0].map(s => Math.round(((x >> s) & 255) * (1 - k) + ((y >> s) & 255) * k).toString(16).padStart(2, '0')).join('');
}
// Five equal bands, one per palette color, with a short blend between neighbours.
const rainbow = (t, u) => {
  const v = Math.max(0, Math.min(0.9999, u)) * 5, i = Math.floor(v), k = v - i;
  return i < 4 && k > 0.8 ? mix(t.stops[i], t.stops[i + 1], (k - 0.8) * 5) : t.stops[i];
};
const fontFile = fs.readFileSync(new URL('node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2', root));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f = n => +n.toFixed(2);

// One card: collects squares, text and the keyframes they need. Every element rests in its finished state.
class Card {
  constructor(w, h, t, dur = 12) { Object.assign(this, { w, h, t, dur, body: [], chars: new Set(), anims: new Map() }); }
  anim(kind, delay) {
    const d = Math.round(Math.min(delay, this.dur * 0.3) * 10) / 10;
    const key = `${kind}${Math.round(d * 10)}`;
    if (!this.anims.has(key)) {
      const p = s => f((s / this.dur) * 100), a = p(d), b = p(d + 0.45), c = 92, e = 97;
      const from = { pop: 'opacity:0;transform:scale(.2)', fade: 'opacity:0', drop: 'opacity:0;transform:translateY(-60px)', flip: 'opacity:0;transform:scaleX(0)' }[kind];
      const to = 'opacity:1;transform:none';
      this.anims.set(key, `@keyframes ${key}{0%,${a}%{${from}}${b}%,${c}%{${to}}${e}%,100%{${from}}}.${key}{animation:${key} ${this.dur}s infinite;transform-box:fill-box;transform-origin:center}`);
    }
    return key;
  }
  add(s) { this.body.push(s); }
  sq(x, y, s, fill, kind, delay) {
    this.add(`<rect x="${f(x)}" y="${f(y)}" width="${f(s)}" height="${f(s)}" rx="${f(s * 0.22)}" fill="${fill}"${kind ? ` class="${this.anim(kind, delay)}"` : ''}/>`);
  }
  str(x, y, s, size, fill, extra = '') {
    for (const ch of String(s)) this.chars.add(ch);
    return `<text x="${f(x)}" y="${f(y)}" font-size="${size}" fill="${fill}" ${extra}>${esc(s)}</text>`;
  }
  text(...a) { this.add(this.str(...a)); }
  icon(slug, x, y, size, fill) {
    const ic = slug && icons['si' + slug[0].toUpperCase() + slug.slice(1)];
    if (ic) return `<path transform="translate(${x} ${y}) scale(${f(size / 24)})" fill="${fill}" d="${ic.path}"/>`;
    return `<g transform="translate(${x} ${y}) scale(${f(size / 24)})" fill="none" stroke="${fill}" stroke-width="2"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M8 9l-3 3 3 3M16 9l3 3-3 3"/></g>`;
  }
  async svg(sampled = false) {
    if (sampled && !real) this.text(this.w - 24, 30, 'Sample data', 16, this.t.sub, 'text-anchor="end"');
    let font = '';
    if (this.chars.size) {
      const b = await subsetFont(fontFile, [...this.chars].join(''), { targetFormat: 'woff2' });
      font = `@font-face{font-family:M;src:url(data:font/woff2;base64,${b.toString('base64')}) format("woff2")}text{font-family:M,monospace}`;
    }
    const t = this.t, w = this.w, h = this.h, dk = t === themes.dark, R = Math.max(w / 3.4, h * 0.75);
    const pos = [[0.06, 0.2], [0.28, 0.9], [0.5, 0.05], [0.72, 0.95], [0.95, 0.25]];
    const blobs = PAL.map((col, i) => `<radialGradient id="pb${i}"><stop offset="0" stop-color="${col}" stop-opacity="${col === '#F5F5F7' ? (dk ? 0.26 : 0.9) : t.blob}"/><stop offset=".55" stop-color="${col}" stop-opacity="${col === '#F5F5F7' ? (dk ? 0.1 : 0.5) : f(t.blob * 0.55)}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>`).join('');
    const circles = pos.map(([x, y], i) => `<circle class="bl${i}" cx="${f(w * x)}" cy="${f(h * y)}" r="${f(R)}" fill="url(#pb${i})"/>`).join('');
    const drift = pos.map(([x, y], i) => `@keyframes bl${i}{50%{transform:translate(${f(w * (i % 2 ? -0.09 : 0.09))}px,${f(h * (y > 0.5 ? -0.28 : 0.28))}px)}}.bl${i}{animation:bl${i} ${9 + i * 1.7}s ease-in-out infinite}`).join('')
      + `@keyframes shine{0%,12%{transform:translateX(${f(-w * 0.6)}px) skewX(-18deg)}55%,100%{transform:translateX(${f(w * 1.5)}px) skewX(-18deg)}}.shine{animation:shine 7.5s ease-in-out infinite}`
      + `@keyframes neon{50%{opacity:.35}}.neon{animation:neon 2.6s ease-in-out infinite}`;
    const defs = `<defs>${blobs}<linearGradient id="gl" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="${dk ? 0.2 : 0.78}"/><stop offset=".42" stop-color="#FFFFFF" stop-opacity="${dk ? 0.065 : 0.46}"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="${dk ? 0.12 : 0.62}"/></linearGradient><linearGradient id="rim" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".75"/><stop offset=".35" stop-color="#FFFFFF" stop-opacity=".12"/><stop offset=".7" stop-color="#FFFFFF" stop-opacity=".08"/><stop offset="1" stop-color="#FFFFFF" stop-opacity=".5"/></linearGradient><linearGradient id="top" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="${dk ? 0.17 : 0.55}"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient><linearGradient id="sh"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0"/><stop offset=".5" stop-color="#FFFFFF" stop-opacity="${dk ? 0.14 : 0.5}"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient><clipPath id="bgC"><rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="26"/></clipPath></defs>`;
    const bg = `${defs}<g clip-path="url(#bgC)"><rect width="${w}" height="${h}" fill="${t.card}"/>${circles}<rect width="${w}" height="${h}" fill="${t.veil}" fill-opacity="${t.veilO}"/><rect width="${w}" height="${f(Math.min(90, h * 0.38))}" fill="url(#top)"/></g>`;
    const front = `<g clip-path="url(#bgC)" pointer-events="none"><rect class="shine" x="0" y="0" width="${f(w * 0.22)}" height="${h}" fill="url(#sh)"/></g><rect x="1.5" y="1.5" width="${w - 3}" height="${h - 3}" rx="25.5" fill="none" stroke="url(#rim)" stroke-width="2"/><rect class="neon" x="${f(w * 0.4)}" y="0" width="${f(w * 0.2)}" height="3.5" rx="1.75" fill="#D9F94A"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><style>${font}${drift}${[...this.anims.values()].join('')}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>${bg}${this.body.join('')}${front}</svg>`;
  }
}

const F = {
  A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110', C: '01110 10001 10000 10000 10000 10001 01110',
  D: '11110 10001 10001 10001 10001 10001 11110', E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01110 10001 10000 10111 10001 10001 01110', H: '10001 10001 10001 11111 10001 10001 10001', I: '11111 00100 00100 00100 00100 00100 11111',
  J: '00111 00010 00010 00010 00010 10010 01100', K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 11001 10101 10011 10001 10001 10001', O: '01110 10001 10001 10001 10001 10001 01110',
  P: '11110 10001 10001 11110 10000 10000 10000', Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100', U: '10001 10001 10001 10001 10001 10001 01110',
  V: '10001 10001 10001 10001 10001 01010 00100', W: '10001 10001 10001 10101 10101 10101 01010', X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111',
};

async function header(t, dark) {
  const c = new Card(1280, 420, t, 14);
  const N = 96, PX = 40, PY = 30, PS = 360, ds = PS / N;
  const { data: px } = await sharp(new URL('portrait.png', here).pathname).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const L = 14, bands = 16, cells = new Map();
  for (let yy = 0; yy < N; yy++) for (let xx = 0; xx < N; xx++) {
    const i = yy * N + xx, v = px[i * 4] / 255;
    let fill;
    if (px[i * 4 + 3] > 120) {
      const q = Math.round(Math.pow(v, dark ? 0.9 : 0.8) * (L - 1)) / (L - 1);
      fill = dark
        ? (q < 0.55 ? mix('#0E1114', '#6B8797', q / 0.55) : mix('#6B8797', '#FFFFFF', (q - 0.55) / 0.45))
        : (q < 0.55 ? mix('#111214', '#5E7A8A', q / 0.55) : mix('#5E7A8A', '#E9EDF0', (q - 0.55) / 0.45));
    } else {
      const d = Math.min(1, Math.hypot(xx / N - 0.5, yy / N - 0.35) / 0.75), q = Math.round(d * 6) / 6;
      fill = dark ? mix('#3E5566', '#171B1F', q) : mix('#C3CDD3', '#E7EAEC', q);
    }
    const b = Math.floor((xx + yy) / (2 * N) * bands), key = b + '|' + fill;
    cells.set(key, (cells.get(key) || '') + `M${f(PX + (xx + 0.5) * ds)} ${f(PY + (yy + 0.5) * ds)}h0`);
  }
  const groups = Array.from({ length: bands }, () => '');
  for (const [key, d] of cells) {
    const [b, fill] = key.split('|');
    groups[b] += `<path d="${d}" fill="none" stroke="${fill}" stroke-width="${f(ds * 0.96)}" stroke-linecap="round"/>`;
  }
  c.add(`<rect x="${PX - 6}" y="${PY - 6}" width="${PS + 12}" height="${PS + 12}" rx="24" fill="${t.tile}" stroke="url(#rim)" stroke-width="2"/>`);
  groups.forEach((g, b) => c.add(`<g class="${c.anim('fade', b * 0.14)}">${g}</g>`));
  const name = cfg.name.toUpperCase().replace(/[^A-Z ]/g, '').slice(0, 8);
  const cols = name.length * 6 + 1, rows = 9, step = Math.min(24, 800 / cols), x0 = 430, y0 = 55;
  for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
    const ch = F[name[Math.floor((x - 1) / 6)]], cx = (x - 1) % 6;
    const on = x > 0 && ch && cx < 5 && y > 0 && y < 8 && ch.split(' ')[y - 1][cx] === '1';
    const noise = mix(t.empty, t.stops[(x * 13 + y * 7 + x * y) % 5], 0.5);
    c.sq(x0 + x * step, y0 + y * step, step * 0.84, noise);
    c.sq(x0 + x * step, y0 + y * step, step * 0.84, on ? t.stops[Math.min(4, Math.floor((x - 1) / 6))] : t.empty, 'fade', 0.8 + x * 0.07);
  }
  const ty = y0 + rows * step + 55;
  c.add(`<g class="${c.anim('fade', 3.6)}">${c.str(x0, ty, cfg.role, 26, t.text)}<rect x="${x0}" y="${ty + 26}" width="14" height="14" rx="3" fill="${t.acc[4]}"/>${c.str(x0 + 26, ty + 39, cfg.location, 22, t.sub)}</g>`);
  c.add(`<defs><linearGradient id="g"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><clipPath id="c"><rect x="${x0}" y="${y0}" width="${cols * step}" height="${rows * step}"/></clipPath></defs><g clip-path="url(#c)"><rect class="sweep" x="${x0 - 200}" y="${y0}" width="180" height="${rows * step}" fill="url(#g)" opacity="0"/></g>`);
  c.anims.set('sweep', `@keyframes sweep{0%,38%{opacity:0;transform:translateX(0)}40%{opacity:1}58%{opacity:1}60%,100%{opacity:0;transform:translateX(1050px)}}.sweep{animation:sweep 14s infinite}`);
  return c.svg();
}

function hash(s) { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0), 16777619); return (h >>> 0).toString(16).padStart(8, '0').slice(0, 7); }
async function about(t) {
  const n = cfg.about.length, c = new Card(1280, 130 + n * 58, t);
  c.text(40, 58, '$ git log --graph', 26, t.acc[5]);
  c.add(`<line class="line" x1="56" y1="112" x2="56" y2="${112 + (n - 1) * 58}" stroke="${t.acc[5]}" stroke-width="4" pathLength="1" stroke-dasharray="1"/>`);
  c.anims.set('line', `@keyframes line{0%,3%{stroke-dashoffset:1}28%,92%{stroke-dashoffset:0}97%,100%{stroke-dashoffset:1}}.line{animation:line 12s infinite}`);
  cfg.about.forEach((a, i) => {
    const y = 112 + i * 58;
    let g = `<rect x="44" y="${y - 12}" width="24" height="24" rx="6" fill="${t.acc[[0, 2, 4, 5, 7, 1][i % 6]]}"/>` + c.str(94, y + 8, hash(a.msg), 22, t.acc[[0, 2, 4, 5, 7, 1][i % 6]]);
    let x = 210;
    if (!i) { g += c.str(x, y + 8, '(HEAD -> main)', 22, t.acc[7]); x += 200; }
    g += c.str(x, y + 8, a.msg, 22, t.text) + c.str(1240, y + 8, a.date, 19, t.sub, 'text-anchor="end"');
    c.add(`<g class="${c.anim('fade', 0.4 + i * 0.6)}">${g}</g>`);
  });
  return c.svg();
}
const dark = t => t === themes.dark;

async function stack(t) {
  const list = cfg.stack.slice(0, 32), rows = Math.ceil(list.length / 8), c = new Card(1280, 90 + rows * 156, t);
  c.text(40, 54, '$ ls ./stack', 26, t.acc[2]);
  list.forEach((s, i) => {
    const x = 40 + (i % 8) * 151, y = 84 + Math.floor(i / 8) * 156;
    c.add(`<g class="${c.anim('flip', 0.3 + i * 0.17)}"><rect x="${x}" y="${y}" width="141" height="142" rx="18" fill="${t.tile}" stroke="${t.acc[(i + Math.floor(i / 8) * 2) % 8]}" stroke-opacity=".55"/>${c.icon(s.icon, x + 42, y + 24, 56, t.acc[(i + Math.floor(i / 8) * 2) % 8])}${c.str(x + 70, y + 118, s.name, 18, t.text, 'text-anchor="middle"')}</g>`);
  });
  return c.svg();
}

async function languages(t) {
  const c = new Card(630, 460, t);
  c.text(32, 52, '$ languages --donut', 24, t.acc[7]);
  const all = Object.entries(data.languages).sort((a, b) => b[1] - a[1]);
  let top = all.slice(0, 4);
  const rest = all.slice(4).reduce((s, e) => s + e[1], 0);
  if (rest) top.push(['Other', rest]);
  const total = top.reduce((s, e) => s + e[1], 0);
  const exact = top.map(e => total ? e[1] / total * 100 : 0), pct = exact.map(Math.floor);
  const order = exact.map((v, i) => [v - pct[i], i]).sort((a, b) => b[0] - a[0]);
  for (let j = 0; total && pct.reduce((a, b) => a + b, 0) < 100; j++) pct[order[j % order.length][1]]++;
  const col = [t.stops[1], t.stops[4], t.stops[2], t.stops[0], t.stops[3]];
  const cx = 198, cy = 270, r = 122, L = 2 * Math.PI * r;
  let at = 0, k = 0;
  c.add(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${t.empty}" stroke-width="46"/>`);
  top.forEach(([name], i) => {
    if (!pct[i]) return;
    const len = L * exact[i] / 100, key = 'dn' + i, s0 = 3 + k * 4;
    c.anims.set(key, `@keyframes ${key}{0%,${s0}%{stroke-dasharray:0 ${f(L)}}${s0 + 9}%,92%{stroke-dasharray:${f(len)} ${f(L)}}97%,100%{stroke-dasharray:0 ${f(L)}}}.${key}{animation:${key} 12s infinite}`);
    c.add(`<circle class="${key}" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${col[i]}" stroke-width="46" stroke-dasharray="${f(len)} ${f(L)}" stroke-dashoffset="${f(-at)}" transform="rotate(-90 ${cx} ${cy})"/>`);
    at += len;
    c.sq(372, 150 + k * 66, 22, col[i]);
    c.text(406, 168 + k * 66, name.slice(0, 16), 19, t.text);
    c.text(406, 192 + k * 66, pct[i] + '%', 17, t.sub);
    k++;
  });
  if (top.length) {
    c.text(cx, cy + 8, pct[0] + '%', 44, t.text, 'text-anchor="middle"');
    c.text(cx, cy + 42, top[0][0].slice(0, 12), 18, t.sub, 'text-anchor="middle"');
  }
  return c.svg(true);
}

async function recent(t) {
  const c = new Card(630, 460, t);
  c.text(32, 52, '$ recently shipped', 24, t.acc[4]);
  const list = data.recent || [{ repo: 'sample-repo', msg: 'sample commit message', date: '2026-01-01' }];
  const cut = (s, n) => s.length > n ? s.slice(0, n - 3) + '...' : s;
  list.slice(0, 5).forEach((r, i) => {
    const y = 108 + i * 70;
    const d = new Date(r.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
    c.add(`<g class="${c.anim('fade', 0.4 + i * 0.55)}"><rect x="32" y="${y - 17}" width="20" height="20" rx="5" fill="${t.acc[[0, 2, 4, 5, 7][i]]}"/>${c.str(68, y, cut(r.repo, 31), 20, t.text)}${c.str(598, y, d, 16, t.sub, 'text-anchor="end"')}${c.str(68, y + 27, cut(r.msg, 48), 16, t.acc[[0, 2, 4, 5, 7][i]])}</g>`);
  });
  c.anims.set('blink', `@keyframes blink{50%{opacity:0}}.blink{animation:blink 1s steps(1) infinite}`);
  c.add(`<rect class="blink" x="290" y="31" width="13" height="25" fill="${t.acc[4]}"/>`);
  return c.svg(true);
}
async function agent(t) {
  const c = new Card(1280, 460, t, 12);
  c.text(40, 54, '$ run hiring-agent --live', 26, t.acc[0]);
  c.text(1240, 54, 'a real LangGraph workflow I built', 19, t.sub, 'text-anchor="end"');
  const N = [['analyze_jd', 40, 140], ['rank', 355, 140], ['critic', 670, 140], ['human_review', 985, 140], ['shortlist', 985, 310], ['interview_plan', 670, 310], ['finalize', 355, 310]];
  const W = 255, H = 78, n = N.length, step = 1.25, T = 12;
  const E = [[295, 179, 355, 179], [610, 179, 670, 179], [925, 179, 985, 179], [1112, 218, 1112, 310], [985, 349, 925, 349], [670, 349, 610, 349]];
  const pc = s => f(s / T * 100);
  E.forEach(([x1, y1, x2, y2], i) => {
    const s0 = 0.6 + i * step + 0.5, k = 'pk' + i;
    c.anims.set(k, `@keyframes ${k}{0%,${pc(s0)}%{opacity:0;transform:translate(0,0)}${pc(s0 + 0.05)}%{opacity:1}${pc(s0 + 0.7)}%{opacity:1;transform:translate(${x2 - x1}px,${y2 - y1}px)}${pc(s0 + 0.76)}%,100%{opacity:0;transform:translate(${x2 - x1}px,${y2 - y1}px)}}.${k}{animation:${k} ${T}s infinite}`);
    c.add(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${t.acc[7 - i]}" stroke-width="3" stroke-dasharray="6 6" class="flow"/><g class="${k}" opacity="0"><circle cx="${x1}" cy="${y1}" r="17" fill="${t.acc[7 - i]}" opacity=".25"/><circle cx="${x1}" cy="${y1}" r="8" fill="${t.acc[7 - i]}"/></g>`);
  });
  c.anims.set('flow', `@keyframes flow{to{stroke-dashoffset:-24}}.flow{animation:flow 1s linear infinite}`);
  N.forEach(([label, x, y], i) => {
    const s0 = 0.6 + i * step, k = 'nd' + i;
    c.anims.set(k, `@keyframes ${k}{0%,${pc(s0)}%{opacity:0}${pc(s0 + 0.35)}%,93%{opacity:1}98%,100%{opacity:0}}.${k}{animation:${k} ${T}s infinite}`);
    c.add(`<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="16" fill="${t.tile}" stroke="${t.border}" stroke-width="2"/><rect class="${k}" x="${x}" y="${y}" width="${W}" height="${H}" rx="16" fill="${t.acc[7 - i]}" fill-opacity=".13" stroke="${t.acc[7 - i]}" stroke-width="3"/><rect x="${x + 22}" y="${y + 30}" width="18" height="18" rx="5" fill="${t.acc[7 - i]}" opacity=".3"/><rect class="${k}" x="${x + 22}" y="${y + 30}" width="18" height="18" rx="5" fill="${t.acc[7 - i]}"/>`);
    c.text(x + 54, y + 47, label, 21, t.text);
  });
  c.text(1240, 270, 'pauses for a human', 17, t.acc[4], 'text-anchor="end" dx="-145"');
  c.text(40, 428, 'LangGraph  +  MCP tool server  +  FastAPI  +  41 tests', 19, t.sub);
  return c.svg();
}
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  return '#' + [16, 8, 0].map(b => Math.round(((n >> b) & 255) * k).toString(16).padStart(2, '0')).join('');
}
async function city(t) {
  const c = new Card(1280, 600, t, 14), days = data.days;
  c.text(40, 54, '$ contributions --3d', 26, t.acc[5]);
  const off = days.length ? new Date(days[0].date + 'T00:00:00Z').getUTCDay() : 0;
  const max = Math.max(1, ...days.map(d => d.contributionCount));
  const A = 17.2, B = 6.6, C = 17.2, D = 9.4, ox = 175, oy = 185;
  const cells = days.map((d, i) => { const p = i + off; return { n: d.contributionCount, w: Math.floor(p / 7), r: p % 7 }; });
  cells.sort((a, b) => (a.w * B + a.r * D) - (b.w * B + b.r * D));
  for (const q of cells) {
    const x = ox + q.w * A - q.r * C, y = oy + q.w * B + q.r * D, k = 0.86;
    const lv = q.n ? Math.min(4, Math.ceil(q.n / max * 4)) : 0;
    const h = q.n ? 16 + Math.sqrt(q.n / max) * 100 : 3;
    const col = q.n ? mix(rainbow(t, q.w / 53), '#FFFFFF', lv * 0.05) : t.empty;
    const a = [x, y], b = [x + A * k, y + B * k], e = [x + (A - C) * k, y + (B + D) * k], g = [x - C * k, y + D * k];
    const P = (pts, up) => pts.map(([px, py], j) => `${f(px)},${f(py - up[j])}`).join(' ');
    const poly = `<polygon points="${P([g, e, e, g], [h, h, 0, 0])}" fill="${shade(col, 0.72)}"/><polygon points="${P([e, b, b, e], [h, h, 0, 0])}" fill="${shade(col, 0.52)}"/><polygon points="${P([a, b, e, g], [h, h, h, h])}" fill="${col}"/>`;
    if (!q.n) { c.add(poly); continue; }
    const key = 'g' + Math.min(40, q.w);
    if (!c.anims.has(key)) {
      const s0 = f(2 + Math.min(40, q.w) * 0.55);
      c.anims.set(key, `@keyframes ${key}{0%,${s0}%{transform:scaleY(.02)}${f(s0 + 6)}%,92%{transform:none}97%,100%{transform:scaleY(.02)}}.${key}{animation:${key} 14s infinite;transform-box:fill-box;transform-origin:50% 100%}`);
    }
    c.add(`<g class="${key}">${poly}</g>`);
  }
  const best = days.reduce((m, d) => d.contributionCount > m ? d.contributionCount : m, 0);
  const rows = [[data.total, 'contributions'], [days.filter(d => d.contributionCount).length, 'active days'], [best, 'best day']];
  rows.forEach(([v, l], i) => { c.text(60, 452 + i * 48, String(v), 34, t.acc[[0, 4, 7][i]], 'font-weight="500"'); c.text(150, 450 + i * 48, l, 19, t.sub); });
  c.text(1240, 112, 'one building = one day', 19, t.sub, 'text-anchor="end"');
  c.text(1240, 140, 'taller = more work', 19, t.sub, 'text-anchor="end"');
  return c.svg(true);
}
async function fish(t) {
  const c = new Card(1280, 330, t), days = data.days, T = 42, S = 22.4, x0 = 47, y0 = 100;
  c.text(40, 54, '$ fish --eat empty-days', 26, t.acc[0]);
  const off = days.length ? new Date(days[0].date + 'T00:00:00Z').getUTCDay() : 0;
  const W = Math.ceil((days.length + off) / 7), span = 0.94 / 7;
  days.forEach((d, i) => {
    const p = i + off, w = Math.floor(p / 7), r = p % 7, x = x0 + w * S, y = y0 + r * S;
    if (d.contributionCount) { c.sq(x, y, 18, dark(t) ? '#D9F94A' : '#7A9E00'); return; }
    c.sq(x, y, 18, dark(t) ? '#232D0E' : '#E3EDC4');
    const u = (r + (r % 2 ? 1 - w / W : w / W)) * span;
    const b = Math.round(u * 300), key = 'e' + b, at = f(b / 3);
    if (!c.anims.has(key)) c.anims.set(key, `@keyframes ${key}{0%,${at}%{opacity:1}${f(at + 0.3)}%,97%{opacity:0}99%,100%{opacity:1}}.${key}{animation:${key} ${T}s linear infinite}`);
    c.add(`<circle class="${key}" cx="${f(x + 9)}" cy="${f(y + 9)}" r="4.2" fill="${dark(t) ? '#A8C634' : '#96B82E'}" fill-opacity=".75"/>`);
  });
  let kf = '';
  for (let r = 0; r < 7; r++) {
    const L = x0 + 9, R = x0 + (W - 1) * S + 9, [a, b] = r % 2 ? [R, L] : [L, R], dir = r % 2 ? -1 : 1, y = y0 + r * S + 9;
    kf += `${f(r * span * 100 + (r ? 0.05 : 0))}%{transform:translate(${f(a)}px,${f(y)}px) scaleX(${dir})}${f((r + 1) * span * 100 - 0.05)}%{transform:translate(${f(b)}px,${f(y)}px) scaleX(${dir})}`;
  }
  c.anims.set('fish', `@keyframes fish{${kf}96%,100%{transform:translate(${x0 + 9}px,${y0 + 9}px) scaleX(1)}}.fish{animation:fish ${T}s linear infinite}@keyframes tail{50%{transform:scaleY(.6)}}.tail{animation:tail .5s infinite;transform-box:fill-box;transform-origin:right center}`);
  c.add(`<g class="fish" transform="translate(${x0 + 9} ${y0 + 9})"><path class="tail" d="M-16 0L-32 -14L-28 0L-32 14Z" fill="#5E7A8A"/><ellipse rx="20" ry="12.5" fill="#F5F5F7"/><path d="M-4 -12Q3 -22 10 -10Z" fill="#5E7A8A"/><circle cx="10" cy="-3" r="3.6" fill="#fff"/><circle cx="11" cy="-3" r="2" fill="#111"/><path d="M14 5Q17 7 20 3" stroke="#1D1D1F" stroke-width="1.6" fill="none"/></g>`);
  c.text(40, 302, 'empty days are food. commit days survive.', 18, t.sub);
  return c.svg(true);
}
function wrap(s, n) {
  const out = [''];
  for (const w of s.split(' ')) { if ((out.at(-1) + ' ' + w).trim().length > n) out.push(w); else out[out.length - 1] = (out.at(-1) + ' ' + w).trim(); }
  return out.slice(0, 3);
}
async function project(t, p) {
  const c = new Card(630, 270, t), ac = t.acc[[0, 4, 2, 7, 5][Math.max(0, cfg.projects.indexOf(p)) % 5]];
  c.add(`<rect x="32" y="76" width="72" height="5" rx="2.5" fill="${ac}"/>`);
  for (let i = 0; i < 6; i++) c.sq(504 + i * 16, 238, 11, rainbow(t, i / 6), 'pop', 0.2 + i * 0.12);
  c.text(32, 58, p.name, 28, ac);
  wrap(p.desc, 46).forEach((l, i) => c.add(`<g class="${c.anim('fade', 0.5 + i * 0.3)}">${c.str(32, 106 + i * 29, l, 19, t.text)}</g>`));
  let x = 32;
  p.tags.forEach((tag, i) => {
    const w = tag.length * 10.3 + 26;
    c.add(`<g class="${c.anim('pop', 1.4 + i * 0.2)}"><rect x="${f(x)}" y="186" width="${f(w)}" height="32" rx="9" fill="${ac}" fill-opacity=".12" stroke="${ac}" stroke-opacity=".5"/>${c.str(x + 13, 208, tag, 17, t.text)}</g>`);
    x += w + 10;
  });
  c.sq(32, 236, 15, ac); c.text(58, 250, p.lang, 17, t.sub);
  return c.svg();
}
async function projectsHead(t) {
  const c = new Card(1280, 92, t);
  c.text(40, 57, '$ ls ./projects', 26, t.acc[1]);
  for (let i = 0; i < 18; i++) c.sq(900 + i * 19, 39, 14, rainbow(t, i / 18), 'pop', i * 0.09);
  return c.svg();
}
async function link(t, l) {
  const c = new Card(300, 84, t, 10);
  const x = (300 - (42 + l.label.length * 13.2)) / 2;
  c.add(`<g class="${c.anim('flip', 0.3)}">${c.icon(l.icon, f(x), 27, 30, t.acc[[5, 7, 4, 0][Math.max(0, cfg.links.indexOf(l)) % 4]])}${c.str(x + 42, 51, l.label, 22, t.text)}</g>`);
  return c.svg();
}
async function footer(t) {
  const c = new Card(1280, 190, t);
  c.text(40, 60, '$ git push origin main', 26, t.text);
  for (let i = 0; i < 48; i++) { c.sq(40 + i * 25, 90, 19, t.empty); c.sq(40 + i * 25, 90, 19, rainbow(t, i / 48), 'pop', 0.4 + i * 0.05); }
  c.add(`<g class="${c.anim('fade', 3.2)}">${c.str(40, 158, 'Everything up-to-date', 24, t.acc[0])}</g>`);
  return c.svg();
}

async function focus(t) {
  const c = new Card(1280, 330, t);
  c.text(40, 54, '$ whoami --focus', 26, t.acc[4]);
  const items = [
    ['AI Agents', 'langgraph', ['LangGraph workflows', 'MCP tool servers', 'human in the loop'], 5],
    ['RAG', 'langchain', ['LangChain + ChromaDB', 'semantic search', 'grounded answers'], 7],
    ['ML and Vision', 'pytorch', ['XGBoost + SHAP', 'SBERT ranking', 'MRI classifier'], 4],
    ['Backend', 'fastapi', ['FastAPI services', 'ONNX inference', 'pytest + Actions'], 0],
  ];
  items.forEach(([title, ic, lines, a], i) => {
    const x = 40 + i * 303, col = t.acc[a], k = 'fl' + i;
    c.anims.set(k, `@keyframes ${k}{0%,100%{transform:translateY(0)}50%{transform:translateY(-9px)}}.${k}{animation:${k} 5s ${f(i * 0.6)}s ease-in-out infinite}`);
    let g = `<rect x="${x}" y="88" width="291" height="214" rx="18" fill="${t.tile}" stroke="${col}" stroke-opacity=".6" stroke-width="2"/><circle cx="${x + 52}" cy="140" r="32" fill="${col}" fill-opacity=".16"/>${c.icon(ic, x + 32, 120, 40, col)}${c.str(x + 98, 149, title, title.length > 10 ? 19 : 23, t.text)}`;
    lines.forEach((l, j) => { g += `<rect x="${x + 24}" y="${203 + j * 34}" width="11" height="11" rx="3" fill="${col}"/>` + c.str(x + 46, 214 + j * 34, l, 17, t.sub); });
    c.add(`<g class="${k}">${g}</g>`);
  });
  return c.svg();
}

async function tiles(t) {
  const c = new Card(1280, 190, t);
  const items = [[data.total, 'contributions / year', 0], [data.days.filter(d => d.contributionCount).length, 'active days', 7], [data.repos, 'public repos', 5], [data.prs, 'pull requests', 4]];
  items.forEach(([v, l, a], i) => {
    const x = 40 + i * 303, col = t.acc[a];
    c.add(`<g class="${c.anim('pop', 0.3 + i * 0.35)}"><rect x="${x}" y="28" width="291" height="134" rx="18" fill="${t.tile}" stroke="${col}" stroke-opacity=".6" stroke-width="2"/>${c.str(x + 145, 103, String(v), 58, col, 'text-anchor="middle"')}${c.str(x + 145, 140, l, 17, t.sub, 'text-anchor="middle"')}</g>`);
  });
  return c.svg(true);
}

async function activity(t) {
  const c = new Card(630, 460, t);
  c.text(32, 52, '$ activity --monthly', 24, t.acc[0]);
  const m = new Map();
  for (const d of data.days) m.set(d.date.slice(0, 7), (m.get(d.date.slice(0, 7)) || 0) + d.contributionCount);
  const rows = [...m].slice(-12), max = Math.max(1, ...rows.map(r => r[1]));
  const X0 = 52, X1 = 590, Y0 = 370, Y1 = 115;
  const pts = rows.map(([k, v], i) => [X0 + i * (X1 - X0) / Math.max(1, rows.length - 1), Y0 - v / max * (Y0 - Y1), k, v]);
  for (let g = 0; g < 4; g++) c.add(`<line x1="${X0}" x2="${X1}" y1="${f(Y1 + g * (Y0 - Y1) / 3)}" y2="${f(Y1 + g * (Y0 - Y1) / 3)}" stroke="${t.border}" stroke-dasharray="3 6"/>`);
  const line = pts.map(([x, y], i) => { if (!i) return `M${f(x)} ${f(y)}`; const [px, py] = pts[i - 1], mx = (px + x) / 2; return `C${f(mx)} ${f(py)} ${f(mx)} ${f(y)} ${f(x)} ${f(y)}`; }).join('');
  c.add(`<defs><linearGradient id="lnG" x1="${X0}" x2="${X1}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${t.acc[0]}"/><stop offset=".5" stop-color="${t.acc[4]}"/><stop offset="1" stop-color="${t.acc[7]}"/></linearGradient><linearGradient id="arG" x2="0" y2="1"><stop offset="0" stop-color="${t.acc[5]}" stop-opacity=".5"/><stop offset="1" stop-color="${t.acc[5]}" stop-opacity="0"/></linearGradient></defs>`);
  c.add(`<path class="${c.anim('fade', 2.2)}" d="${line}L${X1} ${Y0}L${X0} ${Y0}Z" fill="url(#arG)"/><path class="draw" d="${line}" fill="none" stroke="url(#lnG)" stroke-width="5" stroke-linecap="round" pathLength="1" stroke-dasharray="1"/>`);
  c.anims.set('draw', `@keyframes draw{0%,3%{stroke-dashoffset:1}28%,92%{stroke-dashoffset:0}97%,100%{stroke-dashoffset:1}}.draw{animation:draw 12s infinite}`);
  pts.forEach(([x, y, k], i) => {
    c.add(`<circle class="${c.anim('pop', 0.4 + i * 0.25)}" cx="${f(x)}" cy="${f(y)}" r="7" fill="${rainbow(t, i / 12)}"/>`);
    c.text(x, 402, new Date(k + '-15').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }).slice(0, 1), 16, t.sub, 'text-anchor="middle"');
  });
  c.text(598, 52, 'peak ' + max, 18, t.sub, 'text-anchor="end"');
  c.text(32, 436, 'contributions per month, last 12 months', 15, t.sub);
  return c.svg(true);
}

async function weekday(t) {
  const c = new Card(630, 460, t);
  c.text(32, 52, '$ when-i-code', 24, t.acc[2]);
  const sum = Array(7).fill(0);
  for (const d of data.days) sum[new Date(d.date + 'T00:00:00Z').getUTCDay()] += d.contributionCount;
  const max = Math.max(1, ...sum), names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  sum.forEach((v, i) => {
    const h = 8 + v / max * 235, x = 46 + i * 78, col = i === sum.indexOf(max) ? (dark(t) ? '#D9F94A' : '#7A9E00') : t.stops[i % 5], k = 'br' + i;
    c.anims.set(k, `@keyframes ${k}{0%,${3 + i * 2}%{transform:scaleY(.02)}${14 + i * 2}%,92%{transform:none}97%,100%{transform:scaleY(.02)}}.${k}{animation:${k} 12s infinite;transform-box:fill-box;transform-origin:50% 100%}`);
    c.add(`<rect class="${k}" x="${x}" y="${f(370 - h)}" width="58" height="${f(h)}" rx="14" fill="${col}"/>`);
    c.text(x + 29, 356 - h, String(v), 17, t.text, 'text-anchor="middle"');
    c.text(x + 29, 402, names[i], 16, t.sub, 'text-anchor="middle"');
  });
  c.text(32, 436, 'contributions by weekday, last 12 months', 15, t.sub);
  return c.svg(true);
}

const out = new URL('cards/v9/', here);
fs.mkdirSync(out, { recursive: true });
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const cards = {
  header, tiles, focus, about, agent, stack, activity, weekday, languages, shipped: recent, city, fish, 'projects-head': projectsHead, footer,
  ...Object.fromEntries(cfg.projects.map(p => [`project-${slug(p.name)}`, t => project(t, p)])),
  ...Object.fromEntries(cfg.links.map(l => [`link-${slug(l.label)}`, t => link(t, l)])),
};
for (const [name, fn] of Object.entries(cards))
  for (const [mode, t] of Object.entries(themes))
    fs.writeFileSync(new URL(`${name}-${mode}.svg`, out), await fn(t, mode === 'dark'));

const pic = (name, alt, width) => `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/v9/${name}-dark.svg"><img src="profile/cards/v9/${name}-light.svg" width="${width}" alt="${esc(alt)}"></picture>`;
const linked = (url, html) => `<a href="${esc(url)}">${html}</a>`;
const P = cfg.projects.map(p => linked(p.url, pic(`project-${slug(p.name)}`, `${p.name}: ${p.desc}`, '49%')));
const md = [
  pic('header', `${cfg.name}, ${cfg.role}, ${cfg.location}`, '100%'),
  pic('tiles', 'Contributions, active days, public repos and pull requests', '100%'),
  pic('focus', 'Focus: AI agents, RAG, ML and vision, backend', '100%'),
  pic('about', 'About me: ' + cfg.about.map(a => a.msg).join('; '), '100%'),
  pic('agent', 'Animated run of the hiring-agent LangGraph workflow', '100%'),
  pic('stack', 'Stack: ' + cfg.stack.map(s => s.name).join(', '), '100%'),
  pic('languages', 'Most used languages', '49%') + '\n' + pic('shipped', 'Recently shipped work, updated daily', '49%'),
  pic('activity', 'Contributions per month', '49%') + '\n' + pic('weekday', 'Contributions by weekday', '49%'),
  pic('city', '3D city of contributions over the last year', '100%'),
  pic('fish', 'A fish eating the empty days of the contribution graph', '100%'),
  pic('projects-head', 'Projects', '100%'),
  ...P.reduce((r, x, i) => (i % 2 ? r[r.length - 1] += '\n' + x : r.push(x), r), []),
  cfg.links.map(l => linked(l.url, pic(`link-${slug(l.label)}`, l.label, '23%'))).join('\n'),
  pic('footer', 'git push origin main. Everything up-to-date', '100%'),
].map(x => `<p align="center">\n${x}\n</p>`).join('\n\n');
fs.writeFileSync(new URL('README.md', root), md + '\n');
console.log(`Rendered ${Object.keys(cards).length} cards (${real ? 'real data' : 'sample data'}).`);
