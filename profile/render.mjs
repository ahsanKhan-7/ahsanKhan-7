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

const themes = {
  light: { card: '#FBF3EC', border: '#EAD3CC', text: '#1E0B0C', sub: '#7A5E5A', sq: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'] },
  dark: { card: '#140A0B', border: '#2E1A1C', text: '#FBF3EC', sub: '#A98F8B', sq: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'] },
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
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.w} ${this.h}" width="${this.w}" height="${this.h}"><style>${font}${[...this.anims.values()].join('')}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style><rect x="1" y="1" width="${this.w - 2}" height="${this.h - 2}" rx="18" fill="${this.t.card}" stroke="${this.t.border}" stroke-width="2"/>${this.body.join('')}</svg>`;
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
  const { data: px } = await sharp(new URL('avatar.png', here).pathname).resize(40, 40).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const shades = dark
    ? ['#3A0B0E', '#5A0D12', '#7A1015', '#9A1218', '#E1141A', '#FF5A5E', '#FFA0A2']
    : ['#4A0508', '#6E080C', '#9A0B10', '#E1141A', '#EB5A55', '#F08A80', '#F7C6BF'];
  const lum = [];
  for (let i = 0; i < 1600; i++) if (px[i * 4 + 3] > 110) lum.push(0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]);
  const sorted = [...lum].sort((a, b) => a - b);
  let k = 0;
  for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) {
    const i = y * 40 + x;
    let fill = t.sq[0];
    if (px[i * 4 + 3] > 110) {
      const v = lum[k++]; let r = sorted.findIndex(q => q >= v) / sorted.length;
      fill = shades[Math.min(6, Math.floor(r * 7))];
    }
    c.sq(40 + x * 9, 30 + y * 9, 7.6, fill, 'pop', (x + y) * 0.03);
  }
  const name = cfg.name.toUpperCase().replace(/[^A-Z ]/g, '').slice(0, 8);
  const cols = name.length * 6 + 1, rows = 9, step = Math.min(24, 800 / cols), x0 = 430, y0 = 55;
  for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
    const ch = F[name[Math.floor((x - 1) / 6)]], cx = (x - 1) % 6;
    const on = x > 0 && ch && cx < 5 && y > 0 && y < 8 && ch.split(' ')[y - 1][cx] === '1';
    const noise = t.sq[(x * 13 + y * 7 + x * y) % 4];
    c.sq(x0 + x * step, y0 + y * step, step * 0.84, noise);
    c.sq(x0 + x * step, y0 + y * step, step * 0.84, on ? t.sq[3] : t.sq[0], 'fade', 0.8 + x * 0.07);
  }
  const ty = y0 + rows * step + 55;
  c.add(`<g class="${c.anim('fade', 3.6)}">${c.str(x0, ty, cfg.role, 26, t.text)}<rect x="${x0}" y="${ty + 26}" width="14" height="14" rx="3" fill="${t.sq[3]}"/>${c.str(x0 + 26, ty + 39, cfg.location, 22, t.sub)}</g>`);
  c.add(`<defs><linearGradient id="g"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><clipPath id="c"><rect x="${x0}" y="${y0}" width="${cols * step}" height="${rows * step}"/></clipPath></defs><g clip-path="url(#c)"><rect class="sweep" x="${x0 - 200}" y="${y0}" width="180" height="${rows * step}" fill="url(#g)" opacity="0"/></g>`);
  c.anims.set('sweep', `@keyframes sweep{0%,38%{opacity:0;transform:translateX(0)}40%{opacity:1}58%{opacity:1}60%,100%{opacity:0;transform:translateX(1050px)}}.sweep{animation:sweep 14s infinite}`);
  return c.svg();
}

function hash(s) { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0), 16777619); return (h >>> 0).toString(16).padStart(8, '0').slice(0, 7); }
async function about(t) {
  const n = cfg.about.length, c = new Card(1280, 130 + n * 58, t);
  c.text(40, 58, '$ git log --graph', 26, t.sub);
  c.add(`<line class="line" x1="56" y1="112" x2="56" y2="${112 + (n - 1) * 58}" stroke="${t.sq[2]}" stroke-width="4" pathLength="1" stroke-dasharray="1"/>`);
  c.anims.set('line', `@keyframes line{0%,3%{stroke-dashoffset:1}28%,92%{stroke-dashoffset:0}97%,100%{stroke-dashoffset:1}}.line{animation:line 12s infinite}`);
  cfg.about.forEach((a, i) => {
    const y = 112 + i * 58;
    let g = `<rect x="44" y="${y - 12}" width="24" height="24" rx="6" fill="${t.sq[i ? 2 : 3]}"/>` + c.str(94, y + 8, hash(a.msg), 22, t.sq[3]);
    let x = 210;
    if (!i) { g += c.str(x, y + 8, '(HEAD -> main)', 22, t.sq[dark(t) ? 4 : 4]); x += 200; }
    g += c.str(x, y + 8, a.msg, 22, t.text) + c.str(1240, y + 8, a.date, 19, t.sub, 'text-anchor="end"');
    c.add(`<g class="${c.anim('fade', 0.4 + i * 0.6)}">${g}</g>`);
  });
  return c.svg();
}
const dark = t => t === themes.dark;

async function stack(t) {
  const list = cfg.stack.slice(0, 16), rows = Math.ceil(list.length / 8), c = new Card(1280, 90 + rows * 156, t);
  c.text(40, 54, '$ ls ./stack', 26, t.sub);
  list.forEach((s, i) => {
    const x = 40 + (i % 8) * 151, y = 84 + Math.floor(i / 8) * 156;
    c.add(`<g class="${c.anim('flip', 0.3 + i * 0.17)}"><rect x="${x}" y="${y}" width="141" height="142" rx="18" fill="${t.sq[0]}" stroke="${t.border}"/>${c.icon(s.icon, x + 42, y + 24, 56, t.sq[3])}${c.str(x + 70, y + 118, s.name, 18, t.text, 'text-anchor="middle"')}</g>`);
  });
  return c.svg();
}

async function stats(t) {
  const c = new Card(630, 460, t);
  c.text(32, 52, '$ stats', 24, t.sub);
  [['commits', data.commits], ['PRs', data.prs], ['issues', data.issues], ['stars', data.stars], ['repos', data.repos]].forEach(([label, v], i) => {
    const h = v > 0 ? Math.min(10, Math.max(1, Math.round(Math.log2(v + 1) * 1.15))) : 0, x = 52 + i * 112;
    for (let b = 0; b < h; b++) c.sq(x + 20, 370 - b * 27, 24, t.sq[2 + (b % 3 ? 1 : 0)], 'drop', 0.3 + i * 0.3 + b * 0.09), c.sq(x + 47, 370 - b * 27, 24, t.sq[3], 'drop', 0.35 + i * 0.3 + b * 0.09);
    c.add(`<g class="${c.anim('fade', 1.6 + i * 0.3)}">${c.str(x + 45, 383 - h * 27, v, 24, t.text, 'text-anchor="middle"')}</g>`);
    c.text(x + 45, 428, label, 17, t.sub, 'text-anchor="middle"');
  });
  return c.svg(true);
}

async function languages(t) {
  const c = new Card(630, 460, t);
  c.text(32, 52, '$ languages', 24, t.sub);
  const all = Object.entries(data.languages).sort((a, b) => b[1] - a[1]);
  let top = all.slice(0, 4);
  const rest = all.slice(4).reduce((s, e) => s + e[1], 0);
  if (rest) top.push(['Other', rest]);
  const total = top.reduce((s, e) => s + e[1], 0);
  const exact = top.map(e => total ? e[1] / total * 100 : 0), pct = exact.map(Math.floor);
  const order = exact.map((v, i) => [v - pct[i], i]).sort((a, b) => b[0] - a[0]);
  for (let j = 0; total && pct.reduce((a, b) => a + b, 0) < 100; j++) pct[order[j % order.length][1]]++;
  const col = [t.sq[3], t.sq[4], t.sq[2], t.sq[1], t.sub];
  let n = 0;
  top.forEach(([name], i) => {
    if (!pct[i]) return;
    for (let q = 0; q < pct[i]; q++, n++) c.sq(32 + (n % 10) * 33, 88 + Math.floor(n / 10) * 33, 28, col[i], 'pop', 0.2 + n * 0.028);
    c.sq(386, 112 + i * 62, 22, col[i]);
    c.text(420, 130 + i * 62, name.slice(0, 16), 19, t.text);
    c.text(420, 154 + i * 62, pct[i] + '%', 17, t.sub);
  });
  return c.svg(true);
}

async function streak(t) {
  const c = new Card(1280, 310, t, 14), days = data.days;
  c.text(32, 48, '$ contributions --year', 24, t.sub);
  let best = { len: 0, a: -1, b: -1 }, run = 0;
  days.forEach((d, i) => { run = d.contributionCount ? run + 1 : 0; if (run > best.len) best = { len: run, a: i - run + 1, b: i }; });
  let end = days.length - 1;
  if (end >= 0 && !days[end].contributionCount) end--;
  let s = end;
  while (s >= 0 && days[s].contributionCount) s--;
  const cur = end - s;
  const max = Math.max(1, ...days.map(d => d.contributionCount));
  const off = days.length ? new Date(days[0].date + 'T00:00:00Z').getUTCDay() : 0;
  days.forEach((d, i) => {
    const p = i + off, x = 32 + Math.floor(p / 7) * 16.6, y = 86 + (p % 7) * 16.6;
    const lv = d.contributionCount ? Math.min(4, Math.ceil(d.contributionCount / max * 4)) : 0;
    if (i >= best.a && i <= best.b) {
      c.sq(x, y, 13.6, t.sq[0]);
      const at = 30 + (i - best.a) / best.len * 30;
      const key = 'd' + (i - best.a);
      c.anims.set(key, `@keyframes ${key}{0%,${f(at)}%{opacity:0}${f(at + 2)}%,92%{opacity:1}97%,100%{opacity:0}}.${key}{animation:${key} 14s infinite}`);
      c.add(`<rect class="${key}" x="${f(x)}" y="${f(y)}" width="13.6" height="13.6" rx="3" fill="${t.sq[4]}" stroke="${t.text}" stroke-opacity=".55"/>`);
    } else c.sq(x, y, 13.6, t.sq[lv], 'pop', Math.floor(p / 7) * 0.055);
  });
  const fmt = i => new Date(days[i].date + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const rows = [['total contributions', String(data.total), 'last 12 months'],
    ['current streak', cur + (cur === 1 ? ' day' : ' days'), cur ? `${fmt(s + 1)} to ${fmt(end)}` : 'start one today'],
    ['longest streak', best.len + (best.len === 1 ? ' day' : ' days'), best.len ? `${fmt(best.a)} to ${fmt(best.b)}` : '']];
  rows.forEach(([a, b, d], i) => {
    const y = 88 + i * 76;
    c.text(942, y, a, 16, t.sub); c.text(942, y + 31, b, 29, t.sq[3]); c.text(942, y + 52, d, 14, t.sub);
  });
  return c.svg(true);
}

function wrap(s, n) {
  const out = [''];
  for (const w of s.split(' ')) { if ((out.at(-1) + ' ' + w).trim().length > n) out.push(w); else out[out.length - 1] = (out.at(-1) + ' ' + w).trim(); }
  return out.slice(0, 3);
}
async function project(t, p) {
  const c = new Card(630, 270, t);
  for (let i = 0; i < 6; i++) c.sq(504 + i * 16, 238, 11, t.sq[i % 5], 'pop', 0.2 + i * 0.12);
  c.text(32, 58, p.name, 28, t.sq[3]);
  wrap(p.desc, 46).forEach((l, i) => c.add(`<g class="${c.anim('fade', 0.5 + i * 0.3)}">${c.str(32, 106 + i * 29, l, 19, t.text)}</g>`));
  let x = 32;
  p.tags.forEach((tag, i) => {
    const w = tag.length * 10.3 + 26;
    c.add(`<g class="${c.anim('pop', 1.4 + i * 0.2)}"><rect x="${f(x)}" y="186" width="${f(w)}" height="32" rx="9" fill="${t.sq[0]}" stroke="${t.border}"/>${c.str(x + 13, 208, tag, 17, t.sub)}</g>`);
    x += w + 10;
  });
  c.sq(32, 236, 15, t.sq[3]); c.text(58, 250, p.lang, 17, t.sub);
  return c.svg();
}
async function projectsHead(t) {
  const c = new Card(1280, 92, t);
  c.text(40, 57, '$ ls ./projects', 26, t.sub);
  for (let i = 0; i < 18; i++) c.sq(900 + i * 19, 39, 14, t.sq[i % 5], 'pop', i * 0.09);
  return c.svg();
}
async function link(t, l) {
  const c = new Card(300, 84, t, 10);
  const x = (300 - (42 + l.label.length * 13.2)) / 2;
  c.add(`<g class="${c.anim('flip', 0.3)}">${c.icon(l.icon, f(x), 27, 30, t.sq[3])}${c.str(x + 42, 51, l.label, 22, t.text)}</g>`);
  return c.svg();
}
async function footer(t) {
  const c = new Card(1280, 190, t);
  c.text(40, 60, '$ git push origin main', 26, t.text);
  for (let i = 0; i < 48; i++) { c.sq(40 + i * 25, 90, 19, t.sq[0]); c.sq(40 + i * 25, 90, 19, t.sq[i < 12 ? 1 : i < 24 ? 2 : i < 36 ? 3 : 4], 'pop', 0.4 + i * 0.05); }
  c.add(`<g class="${c.anim('fade', 3.2)}">${c.str(40, 158, 'Everything up-to-date', 24, t.sq[3])}</g>`);
  return c.svg();
}

const out = new URL('cards/', here);
fs.mkdirSync(out, { recursive: true });
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const cards = {
  header, about, stack, stats, languages, streak, 'projects-head': projectsHead, footer,
  ...Object.fromEntries(cfg.projects.map(p => [`project-${slug(p.name)}`, t => project(t, p)])),
  ...Object.fromEntries(cfg.links.map(l => [`link-${slug(l.label)}`, t => link(t, l)])),
};
for (const [name, fn] of Object.entries(cards))
  for (const [mode, t] of Object.entries(themes))
    fs.writeFileSync(new URL(`${name}-${mode}.svg`, out), await fn(t, mode === 'dark'));

const pic = (name, alt, width) => `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><img src="profile/cards/${name}-light.svg" width="${width}" alt="${esc(alt)}"></picture>`;
const linked = (url, html) => `<a href="${esc(url)}">${html}</a>`;
const P = cfg.projects.map(p => linked(p.url, pic(`project-${slug(p.name)}`, `${p.name}: ${p.desc}`, '49%')));
const md = [
  pic('header', `${cfg.name}, ${cfg.role}, ${cfg.location}`, '100%'),
  pic('about', 'About me: ' + cfg.about.map(a => a.msg).join('; '), '100%'),
  pic('stack', 'Stack: ' + cfg.stack.map(s => s.name).join(', '), '100%'),
  pic('stats', 'GitHub stats', '49%') + '\n' + pic('languages', 'Most used languages', '49%'),
  pic('streak', 'Contributions and streak', '100%'),
  pic('projects-head', 'Projects', '100%'),
  P.slice(0, 2).join('\n'), P.slice(2, 4).join('\n'),
  cfg.links.map(l => linked(l.url, pic(`link-${slug(l.label)}`, l.label, '23%'))).join('\n'),
  pic('footer', 'git push origin main. Everything up-to-date', '100%'),
].map(x => `<p align="center">\n${x}\n</p>`).join('\n\n');
fs.writeFileSync(new URL('README.md', root), md + '\n');
console.log(`Rendered ${Object.keys(cards).length} cards (${real ? 'real data' : 'sample data'}).`);
