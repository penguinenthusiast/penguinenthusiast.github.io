// Sumi ink, brushed into the air.
// No boxes: every block of words is brushed straight onto the night. A soft ink-wash bloom (bokashi) spreads
// behind each block so it stays readable; headings paint in along the brush as the camera arrives; as you
// scroll past, the ink thins, drifts and dissolves like ink dropped in water. A vermilion seal stamps beside
// every project title, and a thin brushed thread runs from the words to the thing in the painting they are
// about (the lantern on the bridge, the unrolled scroll, the kettle, the stars, the little shrine...).
// The ink follows the place: indigo and lantern-gold on the lake, sepia sumi on washi in the scroll archive,
// jade herbal ink in the apothecary, silvered moon-ink on the rooftop, vermilion and black at the fox shrine.
//
// One overlay canvas (under the words, over the painting) draws the washes, flecks and threads. The words stay
// real DOM text; the seals and strokes are aria-hidden decoration.

const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function makeNoise(seed) {
  const r = rng(seed), p = new Uint16Array(512), v = new Float32Array(256), perm = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  for (let i = 0; i < 256; i++) v[i] = r();
  const at = (x, y) => v[p[p[x & 255] + (y & 255)]];
  return (x, y = 0) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), w = yf * yf * (3 - 2 * yf);
    return lerp(lerp(at(xi, yi), at(xi + 1, yi), u), lerp(at(xi, yi + 1), at(xi + 1, yi + 1), u), w);
  };
}
const fbm = (n, x, y) => n(x, y) * 0.57 + n(x * 2.03 + 17, y * 2.03) * 0.28 + n(x * 4.1, y * 4.1 + 31) * 0.15;
const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// The inks. wash: the bloom behind the words; bleed: the colour that creeps out at its edges;
// fleck: what glints around it (lantern sparks, ink spatter, herb motes, stars, foxfire); thread: the brushed line.
// The dark inks are multiplied into the painting (see .l1-wash in the CSS), so they stain it like ink soaking into
// paper: the painting's own lines and colours still show through, only darker. The archive's pale washi is
// laid on top instead, so its dark text has an even ground.
const INK = {
  lake:       { wash: [30, 28, 74],    bleed: [70, 74, 170],  washA: 0.9,  bleedA: 0.5,  grain: 0.10, fleck: [246, 191, 78],  flecks: 9,  mode: 'spark',   thread: [246, 191, 78] },
  archive:    { wash: [236, 223, 194], bleed: [168, 124, 80], washA: 0.88, bleedA: 0.30, grain: 0.30, fleck: [42, 28, 18],    flecks: 18, mode: 'spatter', thread: [246, 220, 168] },
  apothecary: { wash: [20, 58, 52],    bleed: [60, 170, 140], washA: 0.9,  bleedA: 0.45, grain: 0.14, fleck: [140, 236, 206], flecks: 10, mode: 'rise',    thread: [111, 214, 191] },
  roof:       { wash: [28, 34, 80],    bleed: [140, 160, 220], washA: 0.9, bleedA: 0.4,  grain: 0.10, fleck: [236, 243, 255], flecks: 30, mode: 'star',    thread: [214, 228, 255], end: 'stars' },
  shrine:     { wash: [44, 18, 20],    bleed: [210, 60, 36],  washA: 0.92, bleedA: 0.5,  grain: 0.14, fleck: [255, 132, 84],  flecks: 12, mode: 'rise',    thread: [255, 112, 80] },
  bath:       { wash: [25, 20, 54],    bleed: [112, 96, 196], washA: 0.9,  bleedA: 0.46, grain: 0.12, fleck: [201, 189, 245], flecks: 11, mode: 'rise',    thread: [169, 154, 232] },
};
INK.corridor = INK.lake;
// A spirit sigil per project, brushed in light beside its title:
//   Variant      a hitodama, the wandering spirit-flame, curling as it changes (a gene variant)
//   Ligand       a musubi, the sacred binding knot (a compound binding its target)
//   Cohort Atlas the moon with two stars (the rooftop sky, 1,793 patients as stars)
//   Folio        a kitsune mask with foxfire on its brow (the fox that finds the way at the shrine)
//   Bedline      a makura-gaeshi, the pillow-flipper of the sleeping hall, with a dream rising off it
const SIGIL = {
  variant: '<path d="M33 7c-6 9-1 15 3 19 6 6 10 11 9 18a14 14 0 0 1-27 2c-2-8 3-13 7-17"/><path d="M31 46a5 5 0 1 1 6-6c1 5-3 9-8 9"/>',
  ligand: '<path d="M32 30c-6-12-22-12-22-1 0 9 13 8 22 1 9 7 22 8 22-1 0-11-16-11-22 1z"/><path d="M29 33l-7 22M35 33l7 22"/>',
  cohort: '<path d="M37 9a23 23 0 1 0 17 37A18 18 0 1 1 37 9z"/><path d="M51 10v10M46 15h10"/><path d="M13 9v6M10 12h6"/>',
  folio: '<path d="M13 11l12 13h14l12-13-2 22c-3 10-10 18-17 21-7-3-14-11-17-21z"/><path d="M21 34c3-2 6-2 8 1M43 34c-3-2-6-2-8 1"/><path d="M32 29c-3-3-3-7 0-11 3 4 3 8 0 11z"/>',
  bedline: '<path d="M7 40q25-16 50 0 3 12-4 16-21 7-42 0-7-4-4-16z"/><path d="M16 37q16 9 32 0"/><path d="M30 25c-7-5-3-11 1-13 5-3 2-8-2-10"/><circle cx="42" cy="11" r="2.1" fill="currentColor" stroke="none"/>',
};
// where a thread should land when the hotspot's middle isn't the best spot: [u, v, ring radius]
const AIM = { roof: { 'step:2': [0.5, 0.17, 44] } };

// --- textures, made once ----------------------------------------------------------------------------------
const SPR = 200;
function blotSprite(seed, grain) {   // one soft ink blot: ragged edge, a faint tide line, pigment flow and paper grain
  const c = canvas(SPR, SPR), g = c.getContext('2d'), img = g.createImageData(SPR, SPR), d = img.data, n = makeNoise(seed), r = rng(seed * 7 + 3);
  for (let y = 0; y < SPR; y++) for (let x = 0; x < SPR; x++) {
    const nx = x / SPR * 2 - 1, ny = y / SPR * 2 - 1, rr = Math.hypot(nx, ny), th = Math.atan2(ny, nx);
    const e = 0.72 + 0.24 * (fbm(n, Math.cos(th) * 1.7 + 4, Math.sin(th) * 1.7 + 4) - 0.5) + 0.07 * (n(x * 0.1, y * 0.1) - 0.5);
    const t = rr / e; if (t >= 1.06) continue;
    const core = 1 - smooth(0.38, 1.0, t);
    const rim = Math.exp(-(((t - 0.9) / 0.08) ** 2)) * 0.22;
    const flow = 0.72 + 0.28 * fbm(n, x * 0.03 + 9, y * 0.03);
    const cut = t < 1 ? 1 : 1 - (t - 1) / 0.06;
    const a = clamp((core * 0.95 + rim) * flow * (1 - grain * r()) * cut);
    const k = (y * SPR + x) * 4; d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = a * 255;
  }
  g.putImageData(img, 0, 0); return c;
}
const tint = (src, [r, g, b]) => { const c = canvas(src.width, src.height), x = c.getContext('2d'); x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = `rgb(${r},${g},${b})`; x.fillRect(0, 0, c.width, c.height); return c; };
const glowCache = new Map();
function glowSprite([r, gg, b]) {   // a soft round glow for the brighter flecks
  const key = `${r},${gg},${b}`; if (glowCache.has(key)) return glowCache.get(key);
  const c = canvas(32, 32), x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, `rgba(${r},${gg},${b},0.55)`); gr.addColorStop(0.35, `rgba(${r},${gg},${b},0.16)`); gr.addColorStop(1, `rgba(${r},${gg},${b},0)`);
  x.fillStyle = gr; x.fillRect(0, 0, 32, 32); glowCache.set(key, c); return c;
}
const spriteCache = new Map();
function spritesFor(id) {
  if (spriteCache.has(id)) return spriteCache.get(id);
  const ink = INK[id] ?? INK.lake, base = [11, 23, 37, 59].map((s) => blotSprite(s, ink.grain));
  const out = { wash: base.map((b) => tint(b, ink.wash)), bleed: base.map((b) => tint(b, ink.bleed)) };
  spriteCache.set(id, out); return out;
}
// the brush's leading edge, for painting a heading in: opaque | dry-brush streaks | clear, each a third wide
function wipeURL() {
  const W = 720, H = 90, c = canvas(W, H), g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data, n = makeNoise(11);
  for (let y = 0; y < H; y++) {
    const yy = y / H;
    const e = 0.5 + 0.06 * (n(yy * 3, 1) - 0.5) * 2 + 0.035 * (n(yy * 16, 5) - 0.5) * 2;
    const bristle = n(yy * 26, 9) > 0.64 ? 0.045 * n(yy * 40, 3) : 0;
    for (let x = 0; x < W; x++) {
      const a = 1 - smooth(e - 0.05, e + 0.012 + bristle, x / W);
      const k = (y * W + x) * 4; d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = a * 255;
    }
  }
  g.putImageData(img, 0, 0); return c.toDataURL();
}
// dry-brush texture inside the letters: faint horizontal streaks where the brush ran thin
function grainURL() {
  const W = 360, H = 72, c = canvas(W, H), g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data, n = makeNoise(21), r = rng(5);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const s = n(x * 0.018, y * 0.5);
    let a = 1 - 0.3 * smooth(0.66, 0.92, s);
    if (r() < 0.004) a *= 0.5;
    const k = (y * W + x) * 4; d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = a * 255;
  }
  g.putImageData(img, 0, 0); return c.toDataURL();
}
// one horizontal brush stroke: a pressed, rounded start, a full body, and a dry, streaked tail
function strokeCanvas() {
  const W = 480, H = 120, c = canvas(W, H), g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data, n = makeNoise(31);
  for (let x = 0; x < W; x++) {
    const u = x / W;
    const head = Math.sqrt(smooth(0, 0.07, u)), tail = 1 - 0.72 * smooth(0.74, 1, u);
    const hh = H * 0.37 * head * tail * (1 + 0.1 * (n(u * 7, 2) - 0.5));
    const cy = H * 0.5 + H * 0.05 * Math.sin(u * 3.4 + 0.4), dry = smooth(0.66, 1, u);
    for (let y = 0; y < H; y++) {
      const dy = Math.abs(y - cy) - (n(x * 0.12, y * 0.05 + 7) - 0.5) * 6;
      const edge = clamp(hh - dy + 0.5);
      const streak = n(x * 0.012 + 3, y * 0.34);
      const gap = streak < dry * 0.78 - 0.06 ? 0.12 : 1;
      const a = edge * gap * (0.84 + 0.16 * n(x * 0.05, y * 0.05));
      const k = (y * W + x) * 4; d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = a * 255;
    }
  }
  g.putImageData(img, 0, 0); return c;
}
const rotated = (src) => { const c = canvas(src.height, src.width), g = c.getContext('2d'); g.translate(c.width, 0); g.rotate(Math.PI / 2); g.drawImage(src, 0, 0); return c; };
// --- per-panel state ----------------------------------------------------------------------------------------
const states = new WeakMap();
const sealEl = (key, cls = '') => {
  const s = document.createElement('span'); s.className = `l1-seal ${cls}`; s.setAttribute('aria-hidden', 'true');
  s.innerHTML = `<svg viewBox="0 0 64 64"><g fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">${SIGIL[key].replaceAll('<path ', '<path pathLength="1" ')}</g></svg>`;
  return s;
};
function wrapInk(h, seal) {
  if (h.querySelector('.l1-ink')) return;
  const ink = (text) => { const s = document.createElement('span'); s.className = 'l1-ink'; s.textContent = text; return s; };
  const text = h.textContent, cut = text.trimEnd().lastIndexOf(' ');
  if (!seal || h.children.length) {   // plain: the whole heading is one brush pass
    const s = document.createElement('span'); s.className = 'l1-ink';
    while (h.firstChild) s.append(h.firstChild);
    h.append(s); if (seal) h.append(seal); return;
  }
  // with a seal: the last word and the seal never part, so the seal can't be left alone on a line
  h.textContent = '';
  if (cut > 0) h.append(ink(text.slice(0, cut + 1)));
  const tail = document.createElement('span'); tail.className = 'l1-keep';
  tail.append(ink(text.slice(cut + 1)), seal); h.append(tail);
}

function setup(el, ctx) {
  const st = { seed: hashStr((el.textContent || '').slice(0, 40) + el.className), css: {}, lay: null, target: null, delay: 0, hero: !!el.parentElement?.classList.contains('hero') };
  if (st.hero) {
    st.delay = { eyebrow: 0, H1: 0.08, P: 0.32, ctas: 0.48, hint: 0.6 }[el.classList[0]] ?? { H1: 0.08, P: 0.32 }[el.tagName] ?? 0.4;
    st.noWash = true;  // One continuous shaded shoreline keeps the painted spirits clear between lines.
  }
  // A masked inline span can lose entire lines when it wraps. Keep the
  // two-line name and result paragraphs in the normal panel fade.
  // seals: beside each project's title, and on the bridge's list of projects
  const key = el.dataset.key ?? (el.closest('#place') ? ctx.view : null);
  el.querySelectorAll(':scope > h2, :scope > b').forEach((h) => {
    const sealed = SIGIL[key] && (h.id === 'place-title' || el.matches('.lantern-card'));
    wrapInk(h, sealed ? sealEl(key) : null);
  });
  el.querySelectorAll('.all-projects a[data-key]').forEach((a) => { if (!a.querySelector('.l1-seal') && SIGIL[a.dataset.key]) a.prepend(sealEl(a.dataset.key, 'mini')); });
  // the brushed thread: from the words to what they're about in the painting
  if (el.matches('.lantern-card')) {
    const c = /#([0-9a-f]{6})/i.exec(el.getAttribute('style') || '');
    if (c) st.fleck = [0, 2, 4].map((i) => parseInt(c[1].slice(i, i + 2), 16));
    // no thread on the bridge: the line to the lantern would cut across the tanuki and the lantern spirit,
    // so the card is tied to its lantern by its colour, its seal and the glints instead
  } else if (ctx.view !== 'map') {
    const sec = el.closest('[data-stop]'), i = ctx.sections.indexOf(sec), story = ctx.placeScene?.story;
    // where the place tells this part with its picture (story in places.js), the thread goes to that thing and it acts it out
    const part = !story ? null : i === 0 ? story.arrive : i === 1 ? story.verdict : i === 2 ? story.numbers?.[[...sec.querySelectorAll('.metric')].indexOf(el)] : null;
    const want = i === 1 ? 'step:1' : i === 2 ? 'step:2' : i === 3 ? 'next' : null;
    const hs = want && ctx.placeScene?.hotspots?.find((h) => h.to === want);
    if (part && !part.aim) st.show = part.show ?? null;
    else if (part?.aim) {
      const [mu, mv, r = 0] = part.aim;
      st.show = part.show ?? null;
      st.target = () => { const c = ctx.projectUV(mu, mv); return c && c.visible ? { x: c.x, y: c.y, r } : null; };
    } else if (hs) {
      const aim = AIM[ctx.placeId]?.[want];
      const [u0, v0, u1, v1] = hs.rect, [mu, mv] = aim ?? hs.markAt ?? [(u0 + u1) / 2, (v0 + v1) / 2];
      st.target = () => {
        const c = ctx.projectUV(mu, mv); if (!c || !c.visible) return null;
        let r = 40;
        if (aim) r = aim[2];
        else if (!hs.markAt) { const a = ctx.projectUV(u0, v0), b = ctx.projectUV(u1, v1); if (a && b) r = clamp(Math.min(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * 0.42, 26, 86); }
        return { x: c.x, y: c.y, r };
      };
    }
  }
  return st;
}

// the bloom behind one block: a jittered grid of big soft blots over the block, a few coloured bleeds at its
// edges, a few droplets thrown clear of it, and flecks around the rim (never under the words)
function layout(st, w, h, ink) {
  const r = rng(st.seed), cell = clamp(Math.min(w, h) * 0.62, 60, 190);
  const cols = Math.max(1, Math.round(w / cell)), rows = Math.max(1, Math.round(h / cell)), blobs = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    blobs.push({ x: (i + 0.5 + (r() - 0.5) * 0.45) / cols, y: (j + 0.5 + (r() - 0.5) * 0.45) / rows, r: cell * (0.74 + r() * 0.28),
      asp: 1.05 + r() * 0.45, rot: (r() - 0.5) * 0.5, spr: (r() * 4) | 0, kind: 'wash', a: 0.82 + r() * 0.18, ph: r() * TAU });
  }
  const ne = 3 + ((r() * 3) | 0);
  for (let k = 0; k < ne; k++) {
    const t = (k + r() * 0.7) / ne * TAU;
    blobs.unshift({ x: 0.5 + Math.cos(t) * 0.5, y: 0.5 + Math.sin(t) * 0.52, r: cell * (0.45 + r() * 0.3), asp: 1.3 + r() * 0.6, rot: t + (r() - 0.5),
      spr: (r() * 4) | 0, kind: 'bleed', a: 0.7 + r() * 0.3, ph: r() * TAU });
  }
  for (const b of blobs) b.dist = clamp(Math.hypot((b.x - 0.08) * 1.2, b.y - 0.12) / 1.25);
  const n = Math.round(ink.flecks * clamp(Math.sqrt(w * h) / 360, 0.6, 1.6)), flecks = [];
  for (let k = 0; k < n; k++) {
    const t = r() * TAU, rho = 0.53 + r() * 0.22;
    flecks.push({ x: 0.5 + Math.cos(t) * rho, y: 0.5 + Math.sin(t) * rho * 1.04, s: 0.6 + r() * r() * 2.2, ph: r() * TAU, sp: 0.5 + r() });
  }
  // ink drops: every few seconds one falls at the rim of the wash and blooms out into it, then soaks away
  const drops = [];
  for (let k = 0; k < 3; k++) {
    const t = (k / 3 + r() * 0.25) * TAU;
    drops.push({ x: 0.5 + Math.cos(t) * (0.42 + r() * 0.12), y: 0.5 + Math.sin(t) * (0.42 + r() * 0.12), r: cell * (0.5 + r() * 0.3),
      per: 7 + r() * 5, ph: r() * 12, spr: (r() * 4) | 0, rot: r() * TAU });
  }
  return { w, h, blobs, flecks, drops };
}

// --- the look -------------------------------------------------------------------------------------------------
let cv, g, cvW, gw, scale = 1, cw = 0, ch = 0, entry = 0, entryAt = 0, list = [], stroke, place = 'lake', wasClear = false;

function set(el, st, k, v) { if (st.css[k] !== v) { st.css[k] = v; if (k[0] === '-') el.style.setProperty(k, v); else el.style[k] = v; } }

function sizeCanvas() {
  scale = Math.min(1.5, devicePixelRatio || 1);
  cw = innerWidth; ch = innerHeight;
  for (const c of [cv, cvW]) { c.width = Math.round(cw * scale); c.height = Math.round(ch * scale); }
}

function drawBloom(rec, T, fade, calm) {
  const { rect, st, a, l, o } = rec, w = rect.width, h = rect.height;
  if (st.noWash || w < 4 || h < 4 || rect.bottom < -260 || rect.top > ch + 260) return;
  const ink = INK[place] ?? INK.lake, spr = spritesFor(place);
  if (!st.lay || Math.abs(st.lay.w - w) > w * 0.15 || Math.abs(st.lay.h - h) > h * 0.15) st.lay = layout(st, w, h, ink);
  const cx = rect.left + w / 2, cy = rect.top + h / 2, keep = (1 - l) ** 0.85 * fade * (calm ? o : 1);   // the ink outlasts the words a little
  if (keep < 0.005) return;
  // the ink is in water, not glued to the words: when the camera moves it trails behind and catches up
  const moved = st.lastTop == null ? 0 : rect.top - st.lastTop; st.lastTop = rect.top;
  st.vel = calm ? 0 : lerp(st.vel ?? 0, clamp(moved, -60, 60), 0.12);
  const G = gw;
  for (const b of st.lay.blobs) {
    const q = calm ? 1 : clamp((a - b.dist * 0.45) / 0.55); if (q <= 0) continue;
    const e = 1 - (1 - q) ** 3;
    let x = rect.left + b.x * w, y = rect.top + b.y * h, rot = b.rot, asp = b.asp, s = b.r * (0.28 + 0.72 * e);
    if (l > 0) {   // dissolving: the ink spreads, swirls and rises like a drop in water
      const ang = l * 0.75 * (b.ph > Math.PI ? 1 : -1), dx = x - cx, dy = y - cy, k = 1 + 0.4 * l;
      x = cx + (dx * Math.cos(ang) - dy * Math.sin(ang)) * k; y = cy + (dx * Math.sin(ang) + dy * Math.cos(ang)) * k - l * 46;
      s *= 1 + 0.6 * l; asp *= 1 + 1.1 * l; rot += ang * 1.4;
    }
    if (!calm) {   // the ink keeps moving: it breathes, drifts, turns, and lags when the camera moves
      x += Math.sin(T * 0.19 + b.ph) * 9 + Math.sin(T * 0.07 + b.ph * 2) * 5;
      y += Math.cos(T * 0.15 + b.ph * 1.3) * 6 - st.vel * (2 + b.dist * 7);
      s *= 1 + 0.06 * Math.sin(T * 0.23 + b.ph); rot += 0.12 * Math.sin(T * 0.09 + b.ph);
      asp *= 1 + Math.min(0.5, Math.abs(st.vel) * 0.02) * (b.kind === 'bleed' ? 1.4 : 0.6);
    }
    const alpha = (b.kind === 'bleed' ? ink.bleedA : ink.washA) * b.a * q * keep;
    if (alpha < 0.004) continue;
    const img = spr[b.kind][b.spr], D = (s * 2) / 0.8;
    G.globalAlpha = alpha;
    G.setTransform(scale, 0, 0, scale, x * scale, y * scale); G.rotate(rot); G.scale(asp, 1);
    G.drawImage(img, -D / 2, -D / 2, D, D);
  }
  if (!calm && a > 0.6) for (const d of st.lay.drops) {   // a drop lands at the rim and blooms
    const c = ((T + d.ph) / d.per) % 1, e = 1 - (1 - c) ** 2.2, al = Math.sin(Math.PI * Math.min(1, c * 1.15)) ** 1.4 * ink.bleedA * 1.1 * keep * smooth(0.6, 1, a);
    if (al < 0.01) continue;
    const D = (d.r * (0.25 + 0.75 * e) * 2) / 0.8, x = rect.left + d.x * w, y = rect.top + d.y * h - st.vel * 6;
    G.globalAlpha = al; G.setTransform(scale, 0, 0, scale, x * scale, y * scale); G.rotate(d.rot + c * 0.6);
    G.drawImage(spr.bleed[d.spr], -D / 2, -D / 2, D, D);
  }
  G.setTransform(scale, 0, 0, scale, 0, 0);
  // flecks around the rim
  const [fr, fg, fb] = st.fleck ?? ink.fleck, show = calm ? 1 : smooth(0.55, 1, a);
  for (const f of st.lay.flecks) {
    let x = rect.left + f.x * w, y = rect.top + f.y * h, al = 0.75;
    if (!calm) {
      if (ink.mode === 'rise') { const c = (T * 0.12 * f.sp + f.ph / TAU) % 1; y -= c * 46; x += Math.sin(T * 0.7 + f.ph) * 4; al = Math.sin(c * Math.PI); }
      else if (ink.mode === 'star') al = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(T * (0.9 + f.sp) + f.ph)) ** 3;
      else if (ink.mode === 'spark') { al = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(T * 1.1 * f.sp + f.ph)); y -= Math.sin(T * 0.3 + f.ph) * 3; }
    }
    if (l > 0) { y -= l * 60 * f.sp; x += (f.x - 0.5) * l * 80; }
    al *= show * keep; if (al < 0.01) continue;
    g.globalAlpha = al;
    g.fillStyle = `rgb(${fr},${fg},${fb})`;
    g.beginPath(); g.arc(x, y, f.s, 0, TAU); g.fill();
    if (ink.mode !== 'spatter' && f.s > 1.3) { const R = f.s * 5; g.drawImage(glowSprite(st.fleck ?? ink.fleck), x - R, y - R, R * 2, R * 2); }
  }
}

// a brushed thread: a curve from the edge of the words to the thing, ending in an open ink circle (ensō) around it
const tn = makeNoise(77);
function drawThread(rec, T, fade, calm) {
  const { rect, st, a, l, o } = rec;
  if (!st.target || (cw < 700 && rec.el.closest('.arrive'))) return;
  const keep = (1 - l) ** 1.5 * fade * (calm ? o : 1); if (keep < 0.02) return;
  const reach = calm ? 1 : smooth(0.35, 0.95, a), ring = calm ? 1 : smooth(0.72, 1, a);
  if (reach <= 0) return;
  const t = st.target(); if (!t || (cw < 700 && Math.abs(t.y - rect.top) > ch * 0.34)) return;
  if (t.x < 10 || t.x > cw - 10 || t.y < 60 || t.y > ch - 10) return;
  const pad = 12;
  if (t.x > rect.left - pad && t.x < rect.right + pad && t.y > rect.top - pad && t.y < rect.bottom + pad) return;
  const sx = clamp(t.x, rect.left + 24, rect.right - 24), sy = clamp(t.y, rect.top + 24, rect.bottom - 24);
  const a0 = Math.atan2(sy - t.y, sx - t.x), er = t.r > 0 ? t.r : 16, ex = t.x + Math.cos(a0) * er, ey = t.y + Math.sin(a0) * er;
  const dx = ex - sx, dy = ey - sy, L = Math.hypot(dx, dy); if (L < 40) return;
  const nx = -dy / L, ny = dx / L, bend = L * 0.16 * (st.seed & 1 ? 1 : -1);
  const qx = (sx + ex) / 2 + nx * bend, qy = (sy + ey) / 2 + ny * bend;
  const ink = INK[place] ?? INK.lake, [cr, cg, cb] = ink.thread;
  g.strokeStyle = `rgb(${cr},${cg},${cb})`; g.fillStyle = g.strokeStyle; g.lineCap = 'round';
  const steps = Math.max(10, (L / 6) | 0), upto = Math.floor(reach * steps), seed = (st.seed % 97) * 3.1;
  const P = (u) => { const v = 1 - u; return [v * v * sx + 2 * v * u * qx + u * u * ex, v * v * sy + 2 * v * u * qy + u * u * ey]; };
  // where the brush touches down
  const [px0, py0] = P(0); g.globalAlpha = 0.6 * keep; g.beginPath(); g.arc(px0, py0, 3.2, 0, TAU); g.fill();
  for (let b = 0; b < 3; b++) {   // three bristles, the outer two thinner and dry
    const off = (b - 1) * 1.2;
    let [lx, ly] = P(0);
    for (let i = 1; i <= upto; i++) {
      const u = i / steps, [x, y] = P(u);
      const dry = tn(seed + b * 13 + u * 16, b) < u * 0.5 - 0.06 + (b === 1 ? -0.2 : 0.08);
      if (!dry) {
        g.globalAlpha = keep * (b === 1 ? 0.72 : 0.38) * (1 - 0.25 * u);
        g.lineWidth = lerp(2.5, 0.8, u) * (b === 1 ? 1 : 0.55);
        g.beginPath(); g.moveTo(lx + nx * off, ly + ny * off); g.lineTo(x + nx * off, y + ny * off); g.stroke();
      }
      lx = x; ly = y;
    }
  }
  if (t.r <= 0) return;
  if (ring > 0 && ink.end === 'stars') {   // on the rooftop the thread ends in a scatter of stars: one patient, one star
    const R = rng(st.seed ^ 0x5eed), n = 34, gl = glowSprite(ink.thread);
    for (let i = 0; i < n; i++) {
      const ang = R() * TAU, rad = Math.sqrt(R()) * t.r * 1.5, x = t.x + Math.cos(ang) * rad, y = t.y + Math.sin(ang) * rad * 0.8;
      const show = clamp(ring * 1.6 - i / n * 0.6), tw = calm ? 0.8 : 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(T * (1 + R()) + i));
      const s = 0.6 + R() * R() * 1.8; if (show <= 0) { R(); continue; }
      g.globalAlpha = keep * show * tw; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
      if (s > 1.2) g.drawImage(gl, x - s * 5, y - s * 5, s * 10, s * 10);
    }
  } else if (ring > 0) {   // the ensō: one stroke round the thing, starting where the thread arrives, left open at the end
    const sweep = TAU * 0.86 * ring, segs = Math.max(4, Math.ceil(sweep / 0.12)), dir = st.seed & 2 ? 1 : -1;
    let lx = ex, ly = ey;
    for (let i = 1; i <= segs; i++) {
      const u = i / segs, ang = a0 + dir * sweep * u, rr = t.r * (1 + 0.05 * Math.sin(u * 5 + seed));
      const x = t.x + Math.cos(ang) * rr, y = t.y + Math.sin(ang) * rr;
      if (tn(seed + u * 12, 4) > u * 0.6 - 0.1 || u < 0.5) {
        g.globalAlpha = keep * 0.7 * (1 - 0.4 * u * ring);
        g.lineWidth = lerp(2.6, 0.7, u * ring);
        g.beginPath(); g.moveTo(lx, ly); g.lineTo(x, y); g.stroke();
      }
      lx = x; ly = y;
    }
  }
}

// The picture acting out the words (story in places.js). While a part is being read its thing is lit, the rest of
// the painting dims a little around it, and the marks come on one by one, then replay when you come back to it.
//   glow:  a soft light on one thing             at: [[u, v, size]]
//   count: marks on things, the first `lit` lit   at: [[u, v]], off: what the rest show ('cross', 'faint' or nothing)
//   swarm: n tiny lights scattered over areas    rects: [[u0, v0, u1, v1], ...]
// Sizes are fractions of the painting's width, so a mark keeps to its thing however near the camera is.
const under = (rec, x, y, pad = 14) => x > rec.rect.left - pad && x < rec.rect.right + pad && y > rec.rect.top - pad && y < rec.rect.bottom + pad;   // never mark over the words
const showVis = (rec, fade) => smooth(0.6, 0.95, rec.a) * (1 - smooth(0.05, 0.4, rec.l)) * fade;
function showClock(rec, vis, calm) {
  const st = rec.st, now = performance.now() / 1000;
  if (vis > 0.5 && st.t0 == null) st.t0 = now;
  if (vis < 0.05) st.t0 = null;
  return calm ? 99 : now - (st.t0 ?? now);
}
function pxPerU(ctx, u, v) {   // how many screen pixels one painting-width is, here
  const a = ctx.projectUV(u, v), b = ctx.projectUV(u + 0.02, v);
  return a && b ? Math.hypot(b.x - a.x, b.y - a.y) / 0.02 : 0;
}
function drawSpot(rec, fade, ctx) {   // dims the painting around the thing (on the wash canvas, which darkens it)
  const S = [].concat(rec.st.show ?? []).find((x) => x.kind !== 'swarm' && !x.noSpot); if (!S) return;
  const vis = showVis(rec, fade); if (vis <= 0.01) return;
  const uv = S.at ?? S.lines.flatMap(([a, b, c, d]) => [[a, b], [c, d]]);
  const pts = uv.map(([u, v]) => ctx.projectUV(u, v)).filter(Boolean); if (!pts.length) return;
  const k = pxPerU(ctx, uv[0][0], uv[0][1]);
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length, cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  const R = Math.max(...pts.map((p) => Math.hypot(p.x - cx, p.y - cy))) + k * (uv[0][2] ?? S.size ?? 0.02) * 2.2 + 30;
  gw.save();
  gw.globalAlpha = 0.42 * vis; gw.fillStyle = 'rgb(10,8,22)'; gw.fillRect(0, 0, cw, ch);
  gw.globalAlpha = 1; gw.globalCompositeOperation = 'destination-out';
  const gr = gw.createRadialGradient(cx, cy, R * 0.55, cx, cy, R * 1.5);
  gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  gw.fillStyle = gr; gw.fillRect(cx - R * 1.6, cy - R * 1.6, R * 3.2, R * 3.2);
  gw.restore();
}
function drawShow(rec, T, fade, calm, ctx) {
  const shows = [].concat(rec.st.show ?? []); if (!shows.length) return;
  const vis = showVis(rec, fade), age = showClock(rec, vis, calm); if (vis <= 0.01) return;
  shows.forEach((S, n) => drawOne(S, rec, T, vis, age - (S.delay ?? 0), calm, ctx, n));
}
const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
function brush(x0, y0, x1, y1, w, seed, cx = g) {   // one dry brushed line, thick at the start
  const L = Math.hypot(x1 - x0, y1 - y0), steps = Math.max(6, (L / 5) | 0); let lx = x0, ly = y0;
  for (let i = 1; i <= steps; i++) {
    const u = i / steps, x = lerp(x0, x1, u), y = lerp(y0, y1, u) + Math.sin(u * 7 + seed) * 0.6;
    if (u < 0.8 || tn(seed + u * 9, 3) > (u - 0.8) * 2.5) { cx.lineWidth = lerp(w, w * 0.45, u); cx.beginPath(); cx.moveTo(lx, ly); cx.lineTo(x, y); cx.stroke(); }
    lx = x; ly = y;
  }
}
function cross(x, y, d, w) { g.lineWidth = w; g.beginPath(); g.moveTo(x - d, y - d); g.lineTo(x + d, y + d); g.moveTo(x + d, y - d); g.lineTo(x - d, y + d); g.stroke(); }
function drawOne(S, rec, T, vis, age, calm, ctx, n) {
  const col = S.color ?? (INK[place] ?? INK.lake).thread, gl = glowSprite(col);
  g.lineCap = 'round';
  if (S.kind === 'swarm') {
    // each area's corners are found on screen once, and the lights placed between them (fast enough for thousands)
    const R = rng(rec.st.seed ^ 0xf1ef ^ n), area = S.rects.map((r) => (r[2] - r[0]) * (r[3] - r[1])), all = area.reduce((a, b) => a + b, 0);
    const corners = S.rects.map(([u0, v0, u1, v1]) => [ctx.projectUV(u0, v0), ctx.projectUV(u1, v0), ctx.projectUV(u0, v1), ctx.projectUV(u1, v1)]);
    const k = clamp(pxPerU(ctx, 0.5, 0.3) / 1400, 0.8, 1.6), dot = S.dot ?? 1;
    g.fillStyle = rgb(col);
    for (let j = 0; j < S.n; j++) {
      let pick = R() * all, ri = 0; while (pick > area[ri] && ri < area.length - 1) pick -= area[ri++];
      const a = R(), b = R(), sz = (0.9 + R() * R() * 2.2) * k * dot, ph = R() * TAU, sp = 0.6 + R() * 1.4;
      const on = smooth(0, 0.5, age * 0.9 - j / S.n * 1.6); if (on <= 0) continue;
      const [p00, p10, p01, p11] = corners[ri]; if (!p00 || !p10 || !p01 || !p11) continue;
      const fa = clamp(a + Math.sin(T * 0.3 * sp + ph) * (S.wander ?? 0.01)), fb = clamp(b + Math.cos(T * 0.23 * sp + ph) * (S.wander ?? 0.01));
      const x = lerp(lerp(p00.x, p10.x, fa), lerp(p01.x, p11.x, fa), fb), y = lerp(lerp(p00.y, p10.y, fa), lerp(p01.y, p11.y, fa), fb);
      if (x < 0 || x > cw || y < 0 || y > ch || under(rec, x, y)) continue;
      const tw = calm ? 0.75 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(T * sp * 1.7 + ph));
      g.globalAlpha = vis * on * tw; g.beginPath(); g.arc(x, y, sz, 0, TAU); g.fill();
      if (sz > 1.4) g.drawImage(gl, x - sz * 6, y - sz * 6, sz * 12, sz * 12);
    }
    return;
  }
  if (S.kind === 'line') {   // brushed level marks, one after another (a fill line on a jar, a waterline)
    S.lines.forEach(([u0, v0, u1, v1], i) => {
      const a = ctx.projectUV(u0, v0), b = ctx.projectUV(u1, v1); if (!a || !b || !a.visible || under(rec, a.x, a.y)) return;
      const on = smooth(0, 0.45, age - 0.3 - i * (S.step ?? 0.25)); if (on <= 0) return;
      const c = S.colors?.[i] ?? col, x1 = lerp(a.x, b.x, on), y1 = lerp(a.y, b.y, on), w = S.width ?? 3;
      const gc = glowSprite(c), m = Math.hypot(b.x - a.x, b.y - a.y) * 0.5;
      g.globalAlpha = vis * on * (S.ink ? 0.45 : 0.8); g.drawImage(gc, (a.x + b.x) / 2 - m * 1.1, (a.y + b.y) / 2 - m * 0.22, m * 2.2, m * 0.44);
      if (!S.ink) { g.strokeStyle = rgb(c); g.globalAlpha = vis; brush(a.x, a.y, x1, y1, w, i * 3.7 + n); }
      if (S.ink) {   // on something pale (glass) a light line vanishes: mark it in ink on the wash, which darkens
        gw.strokeStyle = rgb(S.ink); gw.globalAlpha = vis * 0.9; gw.lineCap = 'round'; brush(a.x, a.y, x1, y1, w, i * 3.7 + n, gw);
      } else { g.strokeStyle = '#fff8ec'; g.globalAlpha = vis * 0.8; brush(a.x, a.y, x1, y1, w * 0.35, i * 3.7 + n); }
    });
    return;
  }
  const pts = S.at.map(([u, v]) => ctx.projectUV(u, v));
  const k = pxPerU(ctx, S.at[0][0], S.at[0][1]);
  if (S.kind === 'pairs') {   // every pair joined by a faint arc, each arc crossed out: none of them is close
    let p = 0;
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++, p++) {
      const A = pts[i], B = pts[j]; if (!A || !B || !A.visible || !B.visible) continue;
      const on = smooth(0, 0.4, age - 0.4 - p * (S.step ?? 0.3)); if (on <= 0) continue;
      const lift = Math.hypot(B.x - A.x, B.y - A.y) * 0.32, mx = (A.x + B.x) / 2, my = Math.min(A.y, B.y) - lift;
      g.strokeStyle = rgb(col); g.globalAlpha = vis * 0.85 * on; g.lineWidth = 2;
      g.beginPath(); g.moveTo(A.x, A.y); g.quadraticCurveTo(mx, my, B.x, B.y); g.stroke();
      const cx = 0.25 * A.x + 0.5 * mx + 0.25 * B.x, cy = 0.25 * A.y + 0.5 * my + 0.25 * B.y, oc = S.offColor ?? [255, 96, 60];
      g.strokeStyle = rgb(oc); g.globalAlpha = vis * smooth(0.5, 1, on); cross(cx, cy, 6.5, 2.6);
      g.globalAlpha = vis * smooth(0.5, 1, on) * 0.5; g.drawImage(glowSprite(oc), cx - 16, cy - 16, 32, 32);
    }
  }
  S.at.forEach(([u, v, size], i) => {
    const c = pts[i]; if (!c || !c.visible || under(rec, c.x, c.y)) return;
    const on = smooth(0, 0.35, age - 0.3 - i * (S.step ?? 0.2)); if (on <= 0) return;
    const R = Math.max(3, k * (size ?? S.size ?? 0.02)), lit = S.kind === 'glow' || S.kind === 'pairs' || i < (S.lit ?? S.at.length);
    const mc = S.colors?.[i] ?? col, mg = S.colors ? glowSprite(mc) : gl;
    const breath = calm ? 1 : 0.8 + 0.2 * Math.sin(T * 1.8 + i * 1.3);
    if (S.kind === 'glow') {
      g.globalAlpha = vis * on * breath; g.drawImage(mg, c.x - R * 1.5, c.y - R * 1.5, R * 3, R * 3);
      g.drawImage(mg, c.x - R * 0.8, c.y - R * 0.8, R * 1.6, R * 1.6);
    } else if (lit) {
      g.globalAlpha = vis * on * breath; g.drawImage(mg, c.x - R * 2.6, c.y - R * 2.6, R * 5.2, R * 5.2); g.drawImage(mg, c.x - R, c.y - R, R * 2, R * 2);
      g.globalAlpha = vis * on; g.fillStyle = '#fff6e4'; g.beginPath(); g.arc(c.x, c.y, Math.max(1.4, R * 0.22), 0, TAU); g.fill();
    } else if (S.off === 'faint') {   // an unlit one: a cold ember, so the count can still be read
      g.globalAlpha = vis * on * 0.5; g.fillStyle = 'rgb(150,160,190)'; g.beginPath(); g.arc(c.x, c.y, Math.max(1.2, R * 0.16), 0, TAU); g.fill();
    } else if (S.off === 'cross') {   // an honest 'not found': a small brushed cross
      const oc = S.offColor ?? [255, 96, 60];
      g.globalAlpha = vis * on * 0.85; g.strokeStyle = rgb(oc); cross(c.x, c.y, R * 0.42 * on, Math.max(1.4, R * 0.14));
      g.globalAlpha = vis * on * 0.35; g.drawImage(glowSprite(oc), c.x - R * 1.8, c.y - R * 1.8, R * 3.6, R * 3.6);
    }
  });
}

export default {
  name: 'Sumi ink',
  blurb: 'No boxes: the words are brushed onto the night over a soft ink wash, and dissolve like ink in water as you pass.',

  init(ctx) {
    const body = document.body;
    stroke = strokeCanvas();
    body.style.setProperty('--l1-wipe', `url(${wipeURL()})`);
    body.style.setProperty('--l1-grain', `url(${grainURL()})`);
    body.style.setProperty('--l1-stroke', `url(${stroke.toDataURL()})`);
    body.style.setProperty('--l1-vstroke', `url(${rotated(stroke).toDataURL()})`);
    // two canvases: the wash is multiplied into the painting (it stains it), the lights on top are screened (they glow in it)
    cvW = document.createElement('canvas'); cvW.className = 'l1-wash'; cvW.setAttribute('aria-hidden', 'true');
    cv = document.createElement('canvas'); cv.className = 'l1-layer'; cv.setAttribute('aria-hidden', 'true');
    (document.querySelector('.shade') ?? document.getElementById('scene')).after(cvW, cv);
    g = cv.getContext('2d'); gw = cvW.getContext('2d');
    sizeCanvas(); addEventListener('resize', sizeCanvas);
    spritesFor('lake');
  },

  view(ctx) {
    place = ctx.placeId in INK ? ctx.placeId : 'lake';
    document.body.dataset.l1 = place;
    spritesFor(place);
    entryAt = performance.now(); entry = 0; list = [];
  },

  panel(el, info, ctx) {
    let st = states.get(el);
    if (!st) { st = setup(el, ctx); states.set(el, st); }
    const calm = ctx.quiet;
    let a, l;
    if (st.hero) { a = calm ? 1 : clamp((entry - 0.35 - st.delay) / 0.9); l = 1 - info.o; }
    else {
      const d = info.d;
      a = d > 0 ? 1 - smooth(0.08, 0.6, d) : 1;
      l = d < 0 ? smooth(0.1, 0.62, -d) : 0;
      if (!calm) a = Math.min(a, clamp((entry - 0.15) / 1.1));
    }
    const r = calm ? 1 : smooth(0.12, 0.8, a);
    const bodyIn = calm ? 1 : smooth(0.18, 0.82, a);
    const op = calm ? info.o : clamp(a * 2.4) * (1 - l) ** 1.15;
    const blur = calm ? 0 : l * 1.4;
    const ty = calm ? 0 : st.hero ? -l * 34 : info.d * -28 - l * 18;
    set(el, st, 'opacity', op.toFixed(3));
    set(el, st, 'visibility', op < 0.01 ? 'hidden' : 'visible');
    set(el, st, 'transform', ty ? `translateY(${ty.toFixed(1)}px)` : 'none');
    set(el, st, 'filter', blur > 0.15 ? `blur(${blur.toFixed(1)}px)` : 'none');
    set(el, st, '--l1-r', r.toFixed(3));
    set(el, st, '--l1-b', bodyIn.toFixed(2));
    set(el, st, '--l1-s', smooth(0.8, 1, r).toFixed(2));
    if (op > 0.005 && !st.hero) list.push({ el, st, rect: info.rect, a, l, o: info.o });
    return true;
  },

  frame(ctx, dt) {
    if (!g) return;
    const calm = ctx.quiet;
    if (document.body.dataset.l1calm !== (calm ? '1' : '0')) document.body.dataset.l1calm = calm ? '1' : '0';   // quiet mode stills the CSS motion too
    // the paint-in after arriving runs on the wall clock, so a slow first frame can't stall it
    entry = calm ? 99 : (performance.now() - entryAt) / 1000;
    if (cv.width !== Math.round(innerWidth * Math.min(1.5, devicePixelRatio || 1))) sizeCanvas();
    const fade = 1 - clamp(ctx.steam * 1.6);
    if (!list.length || fade <= 0) {
      if (!wasClear) { for (const x of [g, gw]) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); } wasClear = true; }
      list = []; return;
    }
    wasClear = false;
    for (const x of [g, gw]) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.clearRect(0, 0, cv.width, cv.height); x.setTransform(scale, 0, 0, scale, 0, 0); }
    const T = calm ? 0 : ctx.time;
    for (const rec of list) drawSpot(rec, fade, ctx);
    for (const rec of list) drawBloom(rec, T, fade, calm);
    for (const rec of list) drawThread(rec, T, fade, calm);
    for (const rec of list) drawShow(rec, T, fade, calm, ctx);
    g.globalAlpha = 1; gw.globalAlpha = 1;
    list = [];
  },
};
