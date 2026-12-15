// One project's place: a painted room or glade made into a living 2.5D scene, built from a short settings
// entry in places.js. The painting becomes a depth mesh (the floor recedes), a foreground cut-out stands in
// front of it, and the shader and particles keep it moving: lamp flicker, swaying hanging things, rippling
// water, steam, dust in the moonbeams, stars, fox-fire, fireflies, leaves. The spirits walk their paths.
import * as THREE from 'three';
import { loadTexture, makeSprite, MODES, reaction, glowSprite, leafTexture, fireflyMaterial, blinker } from '../shared/sprites.js';
import { CAST } from './cast.js';
import { makeHotspots } from './hotspots.js';
import { makeCranes } from './crane.js';

const ASPECT = 16 / 9, FOV = 30, MARGIN = 1.1;
const T = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const frameW = (d) => 2 * d * T * ASPECT, frameH = (d) => 2 * d * T;
const imgToWorld = (u, v, d) => new THREE.Vector3((u - 0.5) * frameW(d), (0.5 - v) * frameH(d), -d);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const OUT = `
#include <colorspace_fragment>
`;
const NOISE = /* glsl */`
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }`;
const layerVertex = /* glsl */`
  attribute vec2 iuv; varying vec2 vI;
  void main() { vI = iuv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// A grid over the painting (a little past its edges, which mirror) with a depth for every vertex.
function depthMesh(nx, ny, depthFn, material, pad = 0.12, box = null) {
  const [u0, v0, u1, v1] = box || [-pad, -pad, 1 + pad, 1 + pad];
  const pos = [], iuv = [], idx = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const u = u0 + (u1 - u0) * i / nx, v = v0 + (v1 - v0) * j / ny;
    const p = imgToWorld(u, v, depthFn(u, v)); pos.push(p.x, p.y, p.z); iuv.push(u, v);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('iuv', new THREE.Float32BufferAttribute(iuv, 2)); g.setIndex(idx);
  return new THREE.Mesh(g, material);
}

// Which pixels of the painting are water: blue-leaning pixels inside the place's water boxes, holes from
// painted reflections closed, specks of sky or stone dropped, edges softened. Built once per painting.
// A water box is [u0, v0, u1, v1, darkest blue allowed (0..255, optional)].
const maskCache = new Map();
function waterMask(img, boxes, key) {
  if (maskCache.has(key)) return maskCache.get(key);
  const W = 384, H = Math.round(W * img.height / img.width);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data;
  let m = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H, box = boxes.find((b) => u >= b[0] && u <= b[2] && v >= b[1] && v <= b[3]);
    if (!box) continue;
    const k = (y * W + x) * 4, r = d[k], gg = d[k + 1], b = d[k + 2];
    m[y * W + x] = b > r + 14 && b >= gg - 10 && b > (box[4] ?? 0) ? 1 : 0;
  }
  const morph = (src, rad, grow) => {
    const o = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let v = grow ? 0 : 1;
      for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
        if (dx * dx + dy * dy > rad * rad) continue;
        const s = src[Math.min(H - 1, Math.max(0, y + dy)) * W + Math.min(W - 1, Math.max(0, x + dx))];
        v = grow ? Math.max(v, s) : Math.min(v, s);
      }
      o[y * W + x] = v;
    }
    return o;
  };
  m = morph(morph(m, 2, true), 2, false); m = morph(morph(m, 2, false), 2, true);
  const blur = (src) => { const o = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; s += src[Y * W + X]; n++; } o[y * W + x] = s / n; } return o; };
  m = blur(blur(m));
  const px = new Uint8Array(W * H * 4); for (let i = 0; i < W * H; i++) px[i * 4] = Math.round(m[i] * 255);
  const t = new THREE.DataTexture(px, W, H); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;   // row 0 is the top of the painting
  maskCache.set(key, t); return t;
}

const rects = (list = [], n = 4) => Array.from({ length: n }, (_, i) => new THREE.Vector4(...(list[i] || [2, 2, 2, 2])));

// Textures are fetched once per place and kept until the place is freed, so a lantern can start them early.
const pending = new Map();
export function preloadPlace(cfg, renderer) {
  if (!pending.has(cfg.id)) {
    // a place whose own painting is missing still opens, on the lake painting
    const bg = loadTexture(cfg.bg, renderer).catch(() => { console.warn(`missing ${cfg.bg}; using the lake`); cfg.missing = true; return loadTexture('bg.jpg', renderer); });
    const fg = cfg.fg ? bg.then(() => (cfg.missing ? null : loadTexture(cfg.fg, renderer).catch(() => null))) : null;
    pending.set(cfg.id, Promise.all([
      bg, fg,
      ...cfg.spirits.map((s) => loadTexture(CAST[s.id].file, renderer)),
      Promise.all((cfg.extras || []).map((x) => loadTexture(x.file, renderer).catch(() => null))),
      cfg.cranes ? loadTexture('crane-gouache.png', renderer).catch(() => null) : null,
    ]).catch((e) => { pending.delete(cfg.id); throw e; }));
  }
  return pending.get(cfg.id);
}

export async function createPlace(renderer, api, cfg) {
  const loaded = await preloadPlace(cfg, renderer);
  const [bg, fg] = loaded, spiritTex = loaded.slice(2, -2), extraTex = loaded[loaded.length - 2], craneTex = loaded[loaded.length - 1];
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 200);
  const time = { value: 0 };
  const H = cfg.horizon ?? 0.6, NEAR = cfg.near ?? 12, FAR = cfg.far ?? 34;
  const K = NEAR * (1 - H + 0.03);
  const floorD = (v) => (v > H ? Math.min(FAR, Math.max(NEAR, K / (v - H + 0.03))) : FAR);
  const depth = cfg.depth || ((u, v) => floorD(Math.max(v, cfg.wall ?? 0)));
  const disposables = [];
  const keep = (...xs) => { disposables.push(...xs); return xs[0]; };

  // --- The painting ------------------------------------------------------------------------------
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); blank.needsUpdate = true;
  const bgMat = keep(new THREE.ShaderMaterial({
    uniforms: {
      map: { value: bg }, fg: { value: fg || blank }, hasFg: { value: fg && !cfg.clean ? 1 : 0 }, /* a clean painting has nothing behind the cut-out to hide */ fgRect: { value: new THREE.Vector4(...(cfg.fgRect || [0, 0, 1, 1])) }, time,
      sway: { value: rects(cfg.sway) }, swayAmp: { value: cfg.swayAmp ?? 0.004 },
      water: { value: rects((cfg.water || []).map((w) => w.slice(0, 4)), 2) }, flicker: { value: cfg.flicker ?? 1 },
      wmask: { value: cfg.water?.length ? waterMask(bg.image, cfg.water, cfg.bg) : blank }, hasWater: { value: cfg.water?.length ? 1 : 0 },
      flow: { value: [0, 1].map((k) => new THREE.Vector2(...(cfg.waterFlow?.[k] || [0, 0]))) },
      skyRect: { value: new THREE.Vector4(...(cfg.sky?.rect || [0, 0, 0, 0])) }, hasSky: { value: cfg.sky ? 1 : 0 },
      moon: { value: new THREE.Vector3(...(cfg.sky?.moon || [-1, -1, 0])) },
    },
    vertexShader: layerVertex,
    fragmentShader: /* glsl */`
      uniform sampler2D map, fg, wmask; uniform float time, hasFg, swayAmp, flicker, hasWater; uniform vec4 sway[4], water[2], fgRect; uniform vec2 flow[2]; uniform vec4 skyRect; uniform float hasSky; uniform vec3 moon; varying vec2 vI;
      ${NOISE}
      float mir(float x) { x = abs(x); return clamp(x > 1.0 ? 2.0 - x : x, 0.001, 0.999); }
      vec2 tx(vec2 i) { return vec2(mir(i.x), 1.0 - mir(i.y)); }
      float fgA(vec2 i) { vec2 f = (i - fgRect.xy) / (fgRect.zw - fgRect.xy); if (f.x < 0.0 || f.x > 1.0 || f.y < 0.0 || f.y > 1.0) return 0.0; return texture2D(fg, vec2(f.x, 1.0 - f.y)).a; }
      float inR(vec4 r, vec2 i, float soft) { return smoothstep(r.x - soft, r.x + soft, i.x) * (1.0 - smoothstep(r.z - soft, r.z + soft, i.x)) * smoothstep(r.y - soft, r.y + soft, i.y) * (1.0 - smoothstep(r.w - soft, r.w + soft, i.y)); }
      void main() {
        vec2 i = vI; float t = time; vec2 off = vec2(0.0);
        // hanging things and leaves sway, more toward their lower ends
        for (int k = 0; k < 4; k++) {
          float w = inR(sway[k], i, 0.01); if (w <= 0.0) continue;
          float hang = clamp((i.y - sway[k].y) / max(0.001, sway[k].w - sway[k].y), 0.0, 1.0);
          off.x += (sin(t * 1.2 + i.x * 11.0 + float(k)) * 0.8 + sin(t * 2.7 + i.y * 23.0) * 0.2) * swayAmp * w * (0.25 + hang);
        }
        // water, only where the painting shows water: slow ripples, drifting with the current where there is one
        float wm = hasWater > 0.5 ? texture2D(wmask, clamp(i, 0.0, 1.0)).r : 0.0;
        vec2 drift = vec2(0.0);
        for (int k = 0; k < 2; k++) drift += flow[k] * inR(water[k], i, 0.01);
        vec2 wp = vec2(i.x * 1.78, i.y) - drift * t;
        float rip = 0.0;
        if (wm > 0.002) {
          float n1 = noise(wp * vec2(14.0, 64.0) + vec2(t * 0.07, t * 0.16));
          float n2 = noise(wp * vec2(26.0, 110.0) - vec2(t * 0.11, -t * 0.12));
          rip = (n1 - 0.5) * 0.6 + (n2 - 0.5) * 0.4;
          off += vec2(rip * 0.004, rip * 0.0012) * wm;
        }
        // a cloudy sky: the clouds billow slowly (the moon and the clear sky round it hold still)
        float sk = hasSky > 0.5 ? inR(skyRect, i, 0.03) : 0.0;
        float still = smoothstep(moon.z, moon.z * 1.8, length((i - moon.xy) * vec2(1.78, 1.0)));
        if (sk > 0.0) off += (vec2(noise(vec2(i.x * 3.0 + t * 0.03, i.y * 7.0)), noise(vec2(i.x * 4.0 - t * 0.025, i.y * 9.0 + 3.0))) - 0.5) * vec2(0.006, 0.003) * sk * still;
        vec3 col = texture2D(map, tx(i + off)).rgb;
        // stars peeking between the clouds twinkle: small points brighter than what is round them
        if (sk > 0.0) {
          vec3 ring = (texture2D(map, tx(i + off + vec2(0.003, 0.0))).rgb + texture2D(map, tx(i + off - vec2(0.003, 0.0))).rgb
                     + texture2D(map, tx(i + off + vec2(0.0, 0.005))).rgb + texture2D(map, tx(i + off - vec2(0.0, 0.005))).rgb) * 0.25;
          float pt = smoothstep(0.06, 0.2, dot(col - ring, vec3(0.33))) * sk * still;
          float tw = sin(t * (2.0 + 3.0 * fract(i.x * 91.7)) + i.y * 400.0 + i.x * 270.0);
          col += pt * col * (0.6 * tw + 0.35);
        }
        // where the foreground cut-out stands, soften the painted copy behind it so parallax never shows a double edge
        if (hasFg > 0.5) {
          float a = 0.0;
          for (int k = 0; k < 6; k++) { float an = float(k) * 1.0472; a = max(a, fgA(i + vec2(cos(an), sin(an)) * 0.012)); }
          a = max(a, fgA(i));
          if (a > 0.05) {
            vec3 blur = (texture2D(map, tx(i + vec2(0.02, 0.0))).rgb + texture2D(map, tx(i - vec2(0.02, 0.0))).rgb + texture2D(map, tx(i + vec2(0.0, 0.02))).rgb + texture2D(map, tx(i - vec2(0.0, 0.02))).rgb) * 0.25;
            col = mix(col, blur * 0.8, smoothstep(0.05, 0.6, a));
          }
        }
        // the painted reflections shimmer: bands of light slide across them, and a few soft glints catch the moon
        if (wm > 0.002) {
          float lum = dot(col, vec3(0.3, 0.55, 0.15));
          float lit = smoothstep(0.28, 0.7, lum);
          vec2 q = wp - drift * t * 0.4;
          float band = smoothstep(0.52, 0.85, noise(q * vec2(8.0, 48.0) + vec2(0.0, t * 0.2)));
          float gl = smoothstep(0.8, 0.96, noise(q * vec2(30.0, 105.0) + vec2(t * 0.22, t * 0.5)));
          col *= 1.0 + rip * 0.28 * wm;
          col += wm * band * (0.025 + 0.2 * lit) * vec3(0.75, 0.9, 1.0);
          col += wm * gl * (0.1 + 0.45 * lit) * vec3(0.9, 0.97, 1.0);
        }
        // warm lights breathe
        float warm = smoothstep(0.62, 0.92, col.r) * smoothstep(0.42, 0.7, col.g) * (1.0 - smoothstep(0.55, 0.8, col.b));
        float fl = 0.75 + 0.25 * noise(vec2(i.x * 14.0, t * 1.7)) + 0.08 * sin(t * 7.0 + i.x * 40.0);
        col *= 1.0 + warm * (fl - 0.8) * 0.8 * flicker;
        col += warm * vec3(0.22, 0.1, 0.0) * fl * 0.3 * flicker;
        gl_FragColor = vec4(col, 1.0); ${OUT}
      }`,
    depthWrite: false, depthTest: false,
  }));
  const bgMesh = depthMesh(70, 70, depth, bgMat); bgMesh.renderOrder = 0; scene.add(bgMesh); keep(bgMesh.geometry);

  // the cut-out stands where its object stands on the floor: a little above its lowest edge
  const fr = cfg.fgRect || [0, 0, 1, 1];
  const fgD = cfg.fgDepth ?? depth((fr[0] + fr[2]) / 2, fr[3] - 0.04) - 0.2;
  let fgMesh = null;
  if (fg) {
    const fgMat = keep(new THREE.ShaderMaterial({
      uniforms: { map: { value: fg }, time, sway: { value: rects(cfg.fgSway) }, swayAmp: { value: cfg.swayAmp ?? 0.004 }, fgRect: { value: new THREE.Vector4(...(cfg.fgRect || [0, 0, 1, 1])) } },
      vertexShader: layerVertex,
      fragmentShader: /* glsl */`
        uniform sampler2D map; uniform float time, swayAmp; uniform vec4 sway[4], fgRect; varying vec2 vI;
        ${NOISE}
        float inR(vec4 r, vec2 i) { return step(r.x, i.x) * step(i.x, r.z) * step(r.y, i.y) * step(i.y, r.w); }
        void main() {
          vec2 i = vI;
          for (int k = 0; k < 4; k++) { float w = inR(sway[k], i); float hang = clamp((i.y - sway[k].y) / max(0.001, sway[k].w - sway[k].y), 0.0, 1.0); i.x += sin(time * 1.3 + float(k) * 2.0) * swayAmp * 1.5 * w * hang; }
          vec2 f = (i - fgRect.xy) / (fgRect.zw - fgRect.xy);
          if (f.x < 0.0 || f.x > 1.0 || f.y < 0.0 || f.y > 1.0) discard;
          vec4 c = texture2D(map, vec2(f.x, 1.0 - f.y));
          float warm = smoothstep(0.62, 0.92, c.r) * smoothstep(0.42, 0.7, c.g) * (1.0 - smoothstep(0.55, 0.8, c.b));
          float fl = 0.78 + 0.22 * noise(vec2(i.x * 14.0, time * 1.9));
          c.rgb *= 1.0 + warm * (fl - 0.8) * 0.8;
          if (c.a < 0.02) discard;
          gl_FragColor = c; ${OUT}
        }`,
      transparent: true, depthWrite: false, depthTest: false,
    }));
    fgMesh = depthMesh(8, 8, () => fgD, fgMat, 0, cfg.fgRect || [0, 0, 1, 1]); fgMesh.renderOrder = 70; scene.add(fgMesh); keep(fgMesh.geometry);
  }
  const at = (u, v, dz = 0) => imgToWorld(u, v, depth(u, Math.max(v, 0)) + dz);

  // --- Light beams with dust turning in them -----------------------------------------------------------
  const beams = (cfg.beams || []).map((b, k) => {
    const d = b.d ?? depth(b.from[0], b.to[1]) - 1;
    const p0 = imgToWorld(...b.from, d), p1 = imgToWorld(...b.to, d);
    const len = p0.distanceTo(p1), w = b.w * frameW(d);
    const mat = keep(new THREE.ShaderMaterial({
      uniforms: { time, color: { value: new THREE.Color(b.color ?? 0x9fb8ff) }, strength: { value: b.strength ?? 0.22 } },
      vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */`
        uniform float time, strength; uniform vec3 color; varying vec2 vU; ${NOISE}
        void main() {
          float across = 1.0 - pow(abs(vU.x - 0.5) * 2.0, 1.6);
          float along = smoothstep(0.0, 0.25, vU.y) * smoothstep(1.0, 0.55, vU.y);
          float n = 0.75 + 0.25 * noise(vec2(vU.x * 6.0 + time * 0.1, vU.y * 3.0 - time * 0.05));
          gl_FragColor = vec4(color, across * along * n * strength * (0.85 + 0.15 * sin(time * 0.4 + ${k}.0)));
          ${OUT}
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(w, len)), mat);
    m.position.copy(p0).add(p1).multiplyScalar(0.5);
    m.rotation.z = Math.atan2(p1.y - p0.y, p1.x - p0.x) - Math.PI / 2 + Math.PI;
    m.renderOrder = 30; scene.add(m);
    return { m, d, from: b.from, to: b.to, w: b.w };
  });

  // --- Points: dust, fireflies, fox-fire, stars --------------------------------------------------------
  const pointSets = [];
  const addPoints = ({ n, rect, color, size, d0, d1, drift = 0.3, rise = 0, order = 50, twinkle = false, inBeam = null }) => {
    const pos = new Float32Array(n * 3), seed = new Float32Array(n), home = [];
    for (let k = 0; k < n; k++) {
      let u = rect[0] + Math.random() * (rect[2] - rect[0]), v = rect[1] + Math.random() * (rect[3] - rect[1]);
      if (inBeam) { const f = Math.random(); u = inBeam.from[0] + (inBeam.to[0] - inBeam.from[0]) * f + (Math.random() - 0.5) * inBeam.w; v = inBeam.from[1] + (inBeam.to[1] - inBeam.from[1]) * f; }
      const d = inBeam ? inBeam.d + (Math.random() - 0.5) * 2 : d0 + Math.random() * (d1 - d0);
      home.push(imgToWorld(u, v, d)); seed[k] = Math.random();
    }
    const geo = keep(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    const mat = keep(fireflyMaterial(size * renderer.getPixelRatio())); mat.uniforms.color.value.set(color);
    const pts = new THREE.Points(geo, mat); pts.renderOrder = order; pts.frustumCulled = false; scene.add(pts);
    const set = { pos, seed, home, geo, mat, n, drift, rise, twinkle, span: frameH((d0 + d1) / 2 || 20) * (rect[3] - rect[1] || 0.3) };
    pointSets.push(set); return set;
  };
  if (cfg.dust) for (const b of beams) addPoints({ n: cfg.dust, rect: [0, 0, 0, 0], color: 0xdfe8ff, size: 60, inBeam: b, drift: 0.12, order: 31 });
  if (cfg.fireflies) addPoints({ ...cfg.fireflies, color: cfg.fireflies.color ?? 0xffd98a, size: 260, d0: cfg.fireflies.d0 ?? NEAR + 2, d1: cfg.fireflies.d1 ?? FAR, drift: 0.9 });
  if (cfg.foxfire) addPoints({ ...cfg.foxfire, color: 0x9ee6ff, size: 520, d0: cfg.foxfire.d0 ?? NEAR + 4, d1: cfg.foxfire.d1 ?? FAR - 4, drift: 1.4, rise: 0.15 });
  for (const st of [].concat(cfg.stars || [])) addPoints({ ...st, color: 0xe8efff, size: 95, d0: 60, d1: 61, drift: 0, twinkle: true, order: 2 });

  // shooting stars: a short bright streak now and then
  const shooting = cfg.shootingStars ? Array.from({ length: 2 }, () => {
    const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(1, 1)), keep(new THREE.ShaderMaterial({
      uniforms: { age: { value: 1 } },
      vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform float age; varying vec2 vU; void main(){ float a = smoothstep(0.0, 1.0, vU.x) * (1.0 - smoothstep(0.0, 0.5, abs(vU.y - 0.5) * 2.0)) * sin(age * 3.1416); gl_FragColor = vec4(vec3(0.95, 0.97, 1.0), a * 0.9); ${OUT} }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    })));
    m.renderOrder = 3; m.visible = false; scene.add(m);
    return { m, age: 1, wait: 2 + Math.random() * 6, from: null, dir: null };
  }) : [];

  // --- Steam: soft puffs rising and spreading -------------------------------------------------------
  const steamTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    for (let k = 0; k < 7; k++) { const x = 40 + Math.random() * 48, y = 40 + Math.random() * 48, r = 26 + Math.random() * 24; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return keep(t);
  })();
  const puffs = [];
  for (const s of cfg.steam || []) {
    const d = s.d ?? depth(s.at[0], s.at[1]) - 0.5, base = imgToWorld(s.at[0], s.at[1], d), sz = s.size * frameW(d);
    for (let k = 0; k < (s.n ?? 8); k++) {
      const m = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: steamTex, color: s.color ?? 0xdfe6f5, transparent: true, depthWrite: false, opacity: 0 })));
      m.renderOrder = s.order ?? 40; scene.add(m);
      puffs.push({ m, base, sz, rise: s.rise ?? 1.6, life: s.life ?? 4, age: k / (s.n ?? 8) * (s.life ?? 4), spread: s.spread ?? 1, op: s.opacity ?? 0.5, seed: Math.random() * 10 });
    }
  }

  // --- Lamp glows that flicker -------------------------------------------------------------------------
  const lights = (cfg.lights || []).map(([u, v, s, color, o = 0.5], k) => {
    const d = depth(u, Math.max(v, H + 0.01)) - 0.4, g = glowSprite(color ?? 0xffc06a, s * frameW(d), o);
    g.position.copy(imgToWorld(u, v, d)); g.renderOrder = 35; scene.add(g); keep(g.material);
    return { g, o, k };
  });

  // --- Falling leaves or petals -------------------------------------------------------------------------
  const leafTex = cfg.leaves ? keep(leafTexture()) : null;
  const leaves = cfg.leaves ? Array.from({ length: cfg.leaves.n }, (_, k) => {
    const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(1, 1)), keep(new THREE.MeshBasicMaterial({ map: leafTex, color: cfg.leaves.colors[k % cfg.leaves.colors.length], transparent: true, depthWrite: false, side: THREE.DoubleSide })));
    m.renderOrder = 60; scene.add(m); return { m, t: -Math.random() * 10 };
  }) : [];
  const spawnLeaf = (L) => {
    const r = cfg.leaves.rect; L.u = r[0] + Math.random() * (r[2] - r[0]); L.v = r[1] + Math.random() * 0.1; L.d = NEAR + 2 + Math.random() * (FAR - NEAR - 4);
    L.t = 0; L.speed = 0.03 + Math.random() * 0.03; L.spin = (Math.random() - 0.5) * 3; L.ph = Math.random() * 6; L.end = r[3];
    const s = (0.007 + Math.random() * 0.005) * frameW(L.d); L.m.scale.set(s, s, 1);
  };
  leaves.forEach((L) => { spawnLeaf(L); L.t = Math.random() * 12; });

  // --- Bubbles rising in jars ------------------------------------------------------------------------------
  const bubbles = [];
  for (const j of cfg.bubbles || []) {
    const d = depth((j.rect[0] + j.rect[2]) / 2, j.rect[3]) - 0.3;
    for (let k = 0; k < 6; k++) {
      const g = glowSprite(j.color ?? 0xffffff, 0.006 * frameW(d), 0.6); g.renderOrder = 36; scene.add(g); keep(g.material);
      bubbles.push({ g, j, d, t: Math.random() * 2, x: Math.random() });
    }
  }

  // --- How the spirits move ---------------------------------------------------------------------------
  // A walking path is a smooth curve through its points (Catmull-Rom), measured along its length, so a
  // spirit walks round bends instead of along straight segments with a corner at each point.
  const ASPECT_V = 0.6;   // a step down the painting is shorter than one across it (the floor is foreshortened)
  function smoothPath(pts) {
    if (pts.length < 2) return null;
    const P = [pts[0], ...pts, pts[pts.length - 1]], out = [];
    for (let i = 1; i < P.length - 2; i++) for (let k = 0; k < 16; k++) {
      const t = k / 16, t2 = t * t, t3 = t2 * t, a = P[i - 1], b = P[i], c = P[i + 1], d = P[i + 2];
      const f = (j) => 0.5 * (2 * b[j] + (-a[j] + c[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (-a[j] + 3 * b[j] - 3 * c[j] + d[j]) * t3);
      out.push([f(0), f(1)]);
    }
    out.push(pts[pts.length - 1]);
    const cum = [0]; for (let i = 1; i < out.length; i++) cum.push(cum[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], (out[i][1] - out[i - 1][1]) * ASPECT_V));
    const len = cum[cum.length - 1];
    const at = (x) => {   // the point x along the curve, and which way it is heading across the picture there
      x = Math.min(len, Math.max(0, x)); let i = 1; while (i < cum.length - 1 && cum[i] < x) i++;
      const f = (x - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1), A = out[i - 1], B = out[i];
      return [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, Math.sign(B[0] - A[0])];
    };
    return { len, at };
  }
  // Turning round: a flat painted character can't rotate, and squeezing it to nothing reads as a sheet of
  // paper flipping. Instead it gives a little hop: it narrows only to about half, flips at the top of the
  // hop, and lands facing the other way. Returns the signed width and how far up the hop it is.
  const TURN = 0.34;
  const turnStep = (o, want, dt, live) => {
    if (o.turnT == null && want !== o.face) { o.turnFrom = o.face; o.face = want; o.turnT = live ? 0 : TURN; }
    if (o.turnT != null) { o.turnT += live ? dt : TURN; if (o.turnT >= TURN) o.turnT = null; }
    if (o.turnT == null) return { sx: o.face, pop: 0 };
    const k = o.turnT / TURN;
    const p = Math.sin(Math.PI * k) ** 2;   // soft at the start, the top and the landing
    return { sx: (k < 0.5 ? o.turnFrom : o.face) * (1 - 0.52 * p), pop: p };
  };

  // --- Spirits who live here -------------------------------------------------------------------------
  const cast = {};
  cfg.spirits.forEach((s, k) => {
    const c = CAST[s.id], tex = spiritTex[k];
    const mesh = makeSprite(tex, { mode: MODES[s.mode] ?? (s.float ? MODES.float : MODES.stand), waterline: s.mode === "water" ? (c.waterline ?? -1) : -1, phase: k * 1.7, parts: c.parts });
    mesh.material.side = THREE.DoubleSide; keep(mesh.geometry, mesh.material);
    const hit = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.62, 0.8).translate(0, 0.45, 0)), keep(new THREE.MeshBasicMaterial({ visible: false })));
    hit.userData.id = s.id; mesh.add(hit); scene.add(mesh);
    const halo = glowSprite(0x9ee6ff, 1, 0); halo.renderOrder = 44; scene.add(halo); keep(halo.material);
    if (c.blinkRect) loadTexture(c.file.replace('.png', '-blink.png'), renderer).then((b) => {
      keep(b); mesh.material.uniforms.blinkMap.value = b; mesh.material.uniforms.blinkRect.value.set(...c.blinkRect);
    }).catch(() => {});
    const path = s.path.map(([u, v]) => [u, v]), curve = smoothPath(path);
    cast[s.id] = { s, mesh, halo, path, curve, at: 0, goal: curve ? curve.len : 0, vel: 0, gait: 0, dir: 1, seg: k, wait: 1 + k, face: 1, flip: 1, turnT: null, tapped: -10, lean: 0, rot: 0, blink: blinker(k / 5 + 0.1), hit };
  });
  const hits = Object.values(cast).map((c) => c.hit);

  // cranes crossing the sky, as over the lake (crane.js); they fly in front of the painted sky, behind everything else
  const cranes = craneTex ? makeCranes({ scene, tex: craneTex, toWorld: imgToWorld, frameW, flock: cfg.cranes.flock, period: cfg.cranes.period ?? 46, order: 2 }) : null;

  // --- Background spirits: they live here but aren't part of the token game --------------------------
  // peek: hides behind an edge (the part past clipU is cut away) and now and then leans out for a look.
  //   clipSide 1 hides it left of the edge and it leans out to the right; -1 the other way round.
  // perch: sits still on a branch, breathing, tilting its head now and then, blinking, sometimes looking the other way.
  // hover: bobs and wanders round a spot, sometimes dipping out of sight behind the cut-out.
  // drift: crosses the sky slowly, fading in and out at the ends, then comes round again.
  // hop: hops from point to point along a path, rests, and turns back at the ends.
  const extraMat = (tex, x) => keep(new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, blinkMap: { value: blank }, blink: { value: 0 }, clipX: { value: 0 }, clipOn: { value: x.clipU != null ? 1 : 0 }, clipSide: { value: x.clipSide ?? 1 }, clipSoft: { value: 0.001 }, opacity: { value: 1 }, tint: { value: x.tint ?? 0.9 }, time },
    vertexShader: `varying vec2 vU; varying float vX; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.0); vX = w.x; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D map, blinkMap; uniform float blink, clipX, clipOn, clipSide, clipSoft, opacity, tint, time; varying vec2 vU; varying float vX;
      void main() {
        float hid = clipOn > 0.5 ? (vX - clipX) * clipSide : 1.0;
        if (hid < 0.0) discard;
        vec4 c = texture2D(map, vU);
        c.a *= smoothstep(0.0, clipSoft, hid);   // a soft edge where it goes behind the trunk, leaves or stone
        if (blink > 0.0) c = mix(c, texture2D(blinkMap, vU), blink);   // the same picture with its eyes shut
        c.rgb *= tint; c.a *= opacity;
        if (c.a < 0.02) discard;
        gl_FragColor = c; ${OUT}
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }));
  const extras = (cfg.extras || []).map((x, k) => {
    const tex = extraTex[k]; if (!tex) return null;
    const mesh = new THREE.Mesh(keep(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0)), extraMat(tex, x));
    const d = x.depth ?? depth(x.at[0], x.at[1]) - 0.3;
    mesh.renderOrder = x.order ?? (fg && d < fgD ? 72 + Math.round(30 - d) : 40 + Math.min(29, Math.max(0, Math.round(60 - d))));
    scene.add(mesh);
    const halo = x.glow ? glowSprite(x.glow, 1, 0) : null; if (halo) { halo.renderOrder = mesh.renderOrder - 1; scene.add(halo); keep(halo.material); }
    if (x.blink) loadTexture(x.blink, renderer).then((b) => { keep(b); mesh.material.uniforms.blinkMap.value = b; }).catch(() => {});
    return { x, mesh, halo, d, k, seg: 0, f: 0, dir: 1, wait: 1 + k, face: 1, flip: 1, hopT: 0, nextBlink: 2 + k };
  }).filter(Boolean);
  const placeExtra = (E, t, dt, live) => {
    const x = E.x, d = E.d, size = x.w * frameW(d), ph = x.phase ?? E.k * 3.1;
    let u = x.at[0], v = x.at[1], lift = 0, rot = 0, op = 1, face = x.facing ?? 1;
    if (x.kind === 'peek') {
      // a loop: hidden, lean out, look about, duck back, wait
      // each look is a little different: how far it leans out, and a quick duck-and-look-again some times
      const P = x.period ?? 12, n = Math.floor((t + ph) / P), c = ((t + ph) % P) / P, side = x.clipSide ?? 1;
      const r1 = Math.abs(Math.sin(n * 12.9898 + E.k * 78.233)) % 1, r2 = Math.abs(Math.sin(n * 39.346 + E.k * 11.135)) % 1;
      const q = c + 0.05 * Math.sin(4.73 * n + ph), retreat = 0.69 + 0.07 * r2;   // the timing shifts a little each time, while it's hidden
      let out = smooth(0.30, 0.40, q) * (1 - smooth(retreat, retreat + 0.055, q)) * (0.75 + 0.25 * r1);   // a quick, shy retreat
      if (r2 > 0.55) out *= 1 - 0.7 * smooth(0.5, 0.53, q) * (1 - smooth(0.58, 0.62, q));   // ducks back for a moment, then looks again
      const look = smooth(0.42, 0.48, q) * (1 - smooth(0.62, 0.70, q));              // notices something and leans closer
      const edge = imgToWorld(x.clipU, v, d).x;
      E.mesh.material.uniforms.clipX.value = edge;
      E.mesh.material.uniforms.clipSoft.value = (x.soft ?? 0.03) * size;
      const p = imgToWorld(u, v, d);
      p.x = edge + side * (-0.55 + (x.reach ?? 0.5) * out) * size;
      rot = -side * out * (0.065 + 0.055 * look);
      lift = 0.018 * size * out * look;
      face = side * (x.facing ?? 1);
      E.mesh.position.set(p.x, p.y + lift, p.z);
      E.glowK = out;   // only its glow fades; the fox itself slides out from behind the edge
    } else if (x.kind === 'perch') {
      // sits on its branch: breathing, a slow head tilt now and then, and now and then it looks the other way
      const P = x.period ?? 9, n = Math.floor((t + ph) / P), c = ((t + ph) % P) / P;
      const tilt = Math.sin(n * 7.31 + E.k) > 0 ? 1 : -1;
      const angle = 0.07 + 0.035 * (0.5 + 0.5 * Math.sin(5.7 * n + ph)), release = 0.48 + 0.09 * Math.sin(2.31 * n + ph);
      rot = tilt * angle * smooth(0.20, 0.28, c) * (1 - smooth(release, release + 0.10, c));
      face = Math.sin(n * 0.9 + ph) > -0.2 ? (x.facing ?? 1) : -(x.facing ?? 1);
      if (live && t > E.nextBlink) { E.blinkAt = t; E.nextBlink = t + 2.5 + Math.random() * 4; }
      const bk = E.blinkAt != null ? (t - E.blinkAt) / 0.22 : 2;
      E.mesh.material.uniforms.blink.value = bk < 1 ? Math.sin(Math.PI * bk) : 0;
      E.breath = 1 + Math.sin(t * 1.4 + ph) * 0.018;
      E.mesh.position.copy(imgToWorld(u, v, d));
    } else if (x.kind === 'hover') {
      const a = t * (x.speed ?? 0.25) + ph + 0.16 * Math.sin(0.41 * t + ph);   // an uneven pace, so no two crossings match
      u += Math.sin(a) * (x.roam ?? 0.04);
      const vx = Math.cos(a);
      if (Math.abs(vx) > 0.04) E.face = Math.sign(vx);   // turns once it's really heading back
      face = E.face * (x.facing ?? 1);
      rot = -vx * 0.08;
      const P = x.period ?? 14, c = ((t + ph) % P) / P;
      const dip = x.dip ? smooth(0.55, 0.65, c) * (1 - smooth(0.78, 0.9, c)) * x.dip : 0;   // sinks behind the cut-out, then rises again
      v += Math.sin(t * 1.1 + ph) * 0.008 + dip;
      E.mesh.position.copy(imgToWorld(u, v, d)); rot += Math.sin(t * 1.3 + ph) * 0.04;
    } else if (x.kind === 'drift') {
      const clock = t + 1.1 * Math.sin(0.13 * t + ph), span = (x.to ?? 1.15) - (x.from ?? -0.15), c = ((clock * (x.speed ?? 0.006) + ph * 0.1) % span + span) % span;
      u = (x.from ?? -0.15) + c; v += Math.sin(t * 0.4 + ph) * 0.01;
      op = smooth(0, 0.08, c) * (1 - smooth(span - 0.08, span, c));
      E.mesh.position.copy(imgToWorld(u, v, d)); face = (x.speed ?? 0.006) >= 0 ? 1 : -1; rot = -0.035 * Math.cos(t * 0.4 + ph - 0.2) * face;
    } else if (x.kind === 'hop') {
      const path = x.path;
      if (live) {
        if (E.wait > 0) {
          E.wait -= dt;
          const nb = path[Math.min(path.length - 1, Math.max(0, E.seg + E.dir))], na = path[E.seg];
          if (E.wait < 0.5) E.face = Math.sign(nb[0] - na[0]) || E.face;   // turns round before the next hop
        } else {
          const a = path[E.seg], b = path[E.seg + E.dir];
          E.f += dt / (x.hopTime ?? 0.55);
          if (E.f >= 1) {
            E.f = 0; E.seg += E.dir; E.landed = t;
            if (E.seg + E.dir < 0 || E.seg + E.dir >= path.length) { E.dir = -E.dir; E.wait = 2 + Math.random() * 3; }
            else E.wait = 0.15 + Math.random() * 0.25;
          }
          E.face = Math.sign(b[0] - a[0]) || E.face;
        }
      }
      const a = path[E.seg], b = path[Math.min(path.length - 1, Math.max(0, E.seg + E.dir))], f = E.wait > 0 ? 0 : E.f;
      u = a[0] + (b[0] - a[0]) * f; v = a[1] + (b[1] - a[1]) * f;
      const air = 4 * f * (1 - f), age = t - (E.landed ?? -10);
      const hit = smooth(0, 0.04, age) * (1 - smooth(0.04, 0.15, age));                     // the landing
      const prep = E.wait > 0 ? 1 - smooth(0, 0.12, E.wait) : 1 - smooth(0, 0.16, f);      // the crouch before the jump
      const sy = 1 - Math.max(0.065 * hit, 0.04 * prep) + 0.025 * air;
      lift = air * size * (x.hopHeight ?? 0.35);
      const p = imgToWorld(u, v, d); E.mesh.position.set(p.x, p.y + lift, p.z);
      rot = E.wait > 0 ? 0 : Math.sin(f * Math.PI * 2) * 0.12 * E.face; face = E.face * (x.facing ?? 1);
      E.mesh.scale.set(size / sy, size * sy, 1);
    }
    // turning round: the same little hop as the walkers (see turnStep), not a squeeze to nothing
    if (E.tf == null) E.tf = { face, turnT: null };
    const tr = x.kind === 'peek' ? { sx: face, pop: 0 } : turnStep(E.tf, face, dt, live);
    if (x.kind === 'hover' || x.kind === 'perch') { tr.sx = Math.sign(tr.sx) * (1 - (x.kind === 'hover' ? 0.25 : 0.12) * tr.pop); tr.pop = 0; }
    E.flip = tr.sx;
    if (x.kind !== 'hop') E.mesh.scale.set(size * E.flip * (2 - (E.breath ?? 1)), size * (1 + tr.pop * 0.06) * (E.breath ?? 1), 1);
    else E.mesh.scale.x *= E.flip;
    if (tr.pop) E.mesh.position.y += tr.pop * 0.07 * size;
    E.rot = (E.rot ?? 0) + ((live ? rot : 0) - (E.rot ?? 0)) * (1 - Math.exp(-dt * 8));
    E.mesh.rotation.z = E.rot;
    E.mesh.material.uniforms.opacity.value = op;
    if (E.halo) { E.halo.position.set(E.mesh.position.x, E.mesh.position.y + size * 0.45, E.mesh.position.z - 0.05); E.halo.scale.setScalar(size * 1.8); E.halo.material.opacity = (x.glowStrength ?? 0.25) * op * (E.glowK ?? 1) * (0.85 + 0.15 * Math.sin(t * 2 + ph)); }
  };
  const placeSpirit = (c, t, dt, live) => {
    const s = c.s, c0 = CAST[s.id]; let u, v, rot = 0, lift = 0, sy = 1, want = c.face, walkK = 0;
    const max = s.speed ?? 0.025;
    if (!c.curve || s.float) {
      [u, v] = c.path[0];
      if (s.float) {   // floating: a slow, looping drift, banking into the way it's going
        const ph = c.seg * 1.7, r = s.roam ?? 0.03;
        u += r * (Math.sin(t * 0.4 + ph) * 0.8 + Math.sin(t * 0.17 + ph * 2.3) * 0.35);
        v += Math.sin(t * 0.7 + ph) * 0.01 + Math.sin(t * 0.29 + ph) * 0.006;
        const vx = r * (0.4 * 0.8 * Math.cos(t * 0.4 + ph) + 0.17 * 0.35 * Math.cos(t * 0.17 + ph * 2.3));
        rot = Math.max(-0.16, Math.min(0.16, -vx * 9));
        sy = 1 + Math.cos(t * 0.7 + ph) * 0.02;
      }
    } else {
      // walking: speeds up from a standstill, slows into each stop, pauses, and turns round at the ends
      if (live) {
        if (c.wait > 0) {
          c.wait -= dt; c.vel = 0; c.accel = 0;
          if (c.wait < 0.55) want = c.curve.at(c.at + c.dir * 0.002)[2] * c.dir || c.face;   // turn just before setting off
        } else {
          const left = Math.abs(c.goal - c.at), A = max * max / (2 * 0.014);
          const target = Math.min(max, Math.sqrt(2 * A * left));
          const v0 = c.vel;
          c.vel = Math.min(target, v0 + (max - v0) * (1 - Math.exp(-3 * dt)));
          const ds = Math.min(left, c.vel * dt);
          c.at += c.dir * ds;
          c.gait += ds / (s.w * 0.22);   // the feet move only as far as the body does
          c.accel = (c.vel - v0) / Math.max(dt, 0.001);
          if (left - ds < 0.00001) {   // arrived
            c.at = c.goal; c.vel = 0;
            const end = c.at <= 0.0001 || c.at >= c.curve.len - 0.0001;
            if (end) { c.dir = -c.dir; c.wait = 1.6 + Math.random() * 2.4; }
            else c.wait = 0.7 + Math.random() * 1.3;
            // the next stop: usually the far end, sometimes somewhere along the way
            const far = c.dir > 0 ? c.curve.len : 0, mid = c.at + c.dir * (0.25 + Math.random() * 0.5) * Math.abs(far - c.at);
            c.goal = Math.random() < 0.3 && Math.abs(far - c.at) > 0.06 ? mid : far;
          } else want = c.curve.at(c.at)[2] * c.dir || c.face;
        }
      }
      [u, v] = c.curve.at(c.at);
      walkK = c.wait > 0 ? 0 : Math.min(1, c.vel / max);
      const g = c.gait * Math.PI, step = Math.sin(g) ** 2;
      lift = step * 0.032 * walkK;                                             // a bob each step, soft at the bottom
      sy = 1 - 0.035 * Math.cos(g - 0.16) ** 2 * walkK;                        // settling just after each foot lands
      rot = Math.sin(g) * 0.035 * walkK                                        // a little sway, side to side
        - c.face * (s.facing ?? 1) * Math.max(-0.06, Math.min(0.08, 0.05 * walkK + (c.accel ?? 0) * 0.6));   // leaning into the walk, and into speeding up
    }
    const tr = turnStep(c, live ? want : c.face, dt, live);
    const d = (s.depth ?? depth(u, v)) - 0.3, size = s.w * frameW(d);
    const p = imgToWorld(u, v, d);
    p.y += (lift + tr.pop * 0.07) * size - size * (s.mode === 'water' && c0.sink ? c0.waterline : 0.03);
    c.mesh.position.copy(p);
    c.flip = tr.sx * (s.facing ?? 1);
    c.mesh.scale.set(size * c.flip * (1 + (1 - sy) * 0.6), size * sy * (1 + tr.pop * 0.06), 1);
    c.rot += ((live ? rot : 0) - c.rot) * (1 - Math.exp(-dt * 8));                 // eased, so nothing snaps
    c.mesh.rotation.z = c.rot;
    // behind the cut-out unless the spirit stands nearer than it
    c.mesh.renderOrder = fg && d < fgD ? 72 + Math.round(30 - d) : 40 + Math.min(29, Math.max(0, Math.round(60 - d)));
    c.size = size;
    c.halo.position.set(p.x, p.y + size * 0.45, p.z - 0.05); c.halo.scale.set(size * 1.5, size * 1.5, 1);
  };

  // --- Clickable scenery ------------------------------------------------------------------------------
  const spots = makeHotspots(scene, (cfg.hotspots || []).map((h, k) => ({ id: `${cfg.id}-${k}`, d: depth((h.rect[0] + h.rect[2]) / 2, h.rect[3]) - 0.6, ...h })), { world: imgToWorld, fw: frameW, fh: frameH, surface: (u, v) => depth(u, Math.max(v, 0)) - 0.3 });

  // --- Camera ------------------------------------------------------------------------------------------
  let viewAspect = 1;
  const look = new THREE.Vector3(), drift = new THREE.Vector3();
  const lerpStops = (S, s) => {
    const i = Math.min(S.length - 2, Math.max(0, Math.floor(s))), f = Math.min(1, Math.max(0, s - i));
    const e = f * f * (3 - 2 * f), a = S[i], b = S[i + 1];
    return { u: a.u + (b.u - a.u) * e, v: a.v + (b.v - a.v) * e, z: a.z + (b.z - a.z) * e, side: a.side + (b.side - a.side) * e };
  };
  const placeCamera = (t) => {
    const k = lerpStops(cfg.stops, api.stop), p = api.pointer, wide = viewAspect > 1.1;
    const hFrac = Math.max(Math.min(1, ASPECT / viewAspect) / MARGIN, 0.32 * ASPECT / viewAspect);
    const aw = hFrac * viewAspect / ASPECT / k.z, ah = hFrac / k.z;
    let u = k.u + (wide ? k.side * aw * 0.22 : 0), v = k.v + (wide ? 0 : ah * 0.2);   // on a phone the subject sits above the text
    u = Math.min(0.97 - aw / 2, Math.max(aw / 2 + 0.03, u));
    // Leave clear sky below the navigation around the moon in the first rooftop view.
    if (wide && cfg.id === 'roof') v -= 0.092 * (1 - smooth(0, 1, api.stop));
    const vLo = ah / 2 + 0.02, vHi = 0.98 - ah / 2; v = vLo > vHi ? 0.5 : Math.min(vHi, Math.max(vLo, v));
    const D = Math.min(FAR, depth(u, Math.max(v + 0.08, H + 0.02)));
    const P = imgToWorld(u, v, D);
    const dolly = Math.min(4, D * (1 - 1 / k.z) * 0.35);
    drift.set(Math.sin(t * 0.13) * 0.18, Math.sin(t * 0.17) * 0.07, 0);
    camera.position.set(P.x * 0.1 + p.x * 0.35 + drift.x, P.y * 0.05 - p.y * 0.16 + drift.y, -dolly);
    look.copy(P); camera.lookAt(look);
    const dist = camera.position.distanceTo(P);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(T * hFrac * D / (k.z * dist)));
    camera.updateProjectionMatrix();
  };

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), tmp = new THREE.Vector3();
  const raycast = (x, y) => { ndc.set(x, y); ray.setFromCamera(ndc, camera); };
  // where the last ray meets the painting, as a point of the picture [u, v]: the cut-out in front where it is
  // solid, otherwise the painting behind
  const toImage = (p) => { const d = -p.z; return [p.x / frameW(d) + 0.5, 0.5 - p.y / frameH(d)]; };
  const fgAlpha = (() => {
    const img = fg?.image; if (!fgMesh || !img?.width) return null;
    const c = document.createElement('canvas'); c.width = 256; c.height = Math.max(1, Math.round(256 * img.height / img.width));
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, c.width, c.height);
    const px = g.getImageData(0, 0, c.width, c.height).data, R = cfg.fgRect || [0, 0, 1, 1];
    return ([u, v]) => { const x = Math.floor((u - R[0]) / (R[2] - R[0]) * c.width), y = Math.floor((v - R[1]) / (R[3] - R[1]) * c.height);
      return x >= 0 && y >= 0 && x < c.width && y < c.height ? px[(y * c.width + x) * 4 + 3] : 0; };
  })();
  const paintingAt = () => {
    const f = fgAlpha && ray.intersectObject(fgMesh, false)[0];
    if (f) { const uv = toImage(f.point); if (fgAlpha(uv) > 40) return uv; }
    const b = ray.intersectObject(bgMesh, false)[0];
    return b ? toImage(b.point) : null;
  };

  function render(dt) {
    const t = api.time, live = !api.quiet;
    time.value = t;
    camera.aspect = viewAspect = innerWidth / innerHeight;
    placeCamera(t);

    for (const set of pointSets) {
      for (let k = 0; k < set.n; k++) {
        const h = set.home[k], s = set.seed[k];
        const a = set.drift, ry = set.rise ? ((t * set.rise * (0.5 + s) + s * 10) % 1) * set.span - set.span * 0.5 : 0;
        set.pos[k * 3] = h.x + Math.sin(t * (0.2 + s * 0.3) + s * 20) * a;
        set.pos[k * 3 + 1] = h.y + Math.sin(t * (0.3 + s * 0.25) + s * 9) * a * 0.5 + ry;
        set.pos[k * 3 + 2] = h.z + Math.cos(t * 0.21 + s * 13) * a * 0.6;
      }
      set.geo.attributes.position.needsUpdate = true; set.mat.uniforms.time.value = set.twinkle ? t * 0.6 : t;
    }
    for (const S of shooting) {
      if (!live) { S.m.visible = false; continue; }
      if (S.age >= 1) { S.wait -= dt; if (S.wait < 0) {
        const r = cfg.shootingStars; const u = r[0] + Math.random() * (r[2] - r[0]), v = r[1] + Math.random() * (r[3] - r[1]);
        S.from = imgToWorld(u, v, 58); S.dir = new THREE.Vector3(-1, -0.45, 0).normalize(); S.age = 0; S.wait = 5 + Math.random() * 9; S.m.visible = true;
      } }
      else {
        S.age = Math.min(1, S.age + dt / 0.9);
        const len = frameW(58) * 0.08; S.m.scale.set(len, len * 0.025, 1);
        S.m.position.copy(S.from).addScaledVector(S.dir, frameW(58) * 0.12 * S.age); S.m.rotation.z = Math.atan2(S.dir.y, S.dir.x) + Math.PI;
        S.m.material.uniforms.age.value = S.age; if (S.age >= 1) S.m.visible = false;
      }
    }
    for (const P of puffs) {
      if (live) P.age += dt; const k = (P.age % P.life) / P.life;
      P.m.position.set(P.base.x + Math.sin(P.seed + t * 0.6) * P.sz * 0.25 * k * P.spread, P.base.y + k * P.sz * P.rise, P.base.z);
      const s = P.sz * (0.45 + k * 1.1 * P.spread); P.m.scale.set(s, s, 1);
      P.m.material.opacity = P.op * Math.sin(k * Math.PI) * (live ? 1 : 0.6); P.m.material.rotation = P.seed + k * 0.8;
    }
    for (const L of lights) L.g.material.opacity = L.o * (0.82 + 0.12 * Math.sin(t * (2 + L.k * 0.7) + L.k) + 0.06 * Math.sin(t * 11 + L.k));
    for (const L of leaves) {
      if (live) L.t += dt;
      const v = L.v + L.t * L.speed, u = L.u + Math.sin(L.t * 1.3 + L.ph) * 0.02;
      L.m.position.copy(imgToWorld(u, v, L.d)); L.m.rotation.set(Math.sin(L.t * 2 + L.ph) * 0.9, L.t * 0.6, L.t * L.spin);
      L.m.material.opacity = Math.min(1, L.t * 2) * (1 - smooth(L.end - 0.1, L.end, v)); if (v > L.end) spawnLeaf(L);
    }
    for (const B of bubbles) {
      if (live) B.t += dt * (0.4 + B.x * 0.3); const k = B.t % 1, r = B.j.rect;
      B.g.position.copy(imgToWorld(r[0] + (r[2] - r[0]) * (0.25 + 0.5 * B.x) + Math.sin(B.t * 6) * 0.002, r[3] - (r[3] - r[1]) * k, B.d));
      B.g.material.opacity = 0.55 * Math.sin(k * Math.PI);
    }

    cranes?.update(t, dt, live);
    for (const E of extras) placeExtra(E, t, dt, live);
    raycast(api.pointer.x, -api.pointer.y);
    for (const [id, c] of Object.entries(cast)) {
      placeSpirit(c, t, dt, live);
      const u = c.mesh.material.uniforms; u.time.value = t;
      const [hop, sq] = reaction(t - c.tapped); u.hop.value = hop; u.squash.value = sq;
      u.glow.value = api.found.has(id) ? 1 : 0;
      if (u.blinkMap.value) u.blink.value = live ? c.blink(t) : 0;
      tmp.copy(c.mesh.position).project(camera);
      const dx = api.pointer.x - tmp.x, near = Math.exp(-(dx * dx + (api.pointer.y + tmp.y) ** 2) * 6);
      c.lean += ((live ? Math.max(-1, Math.min(1, dx * 2)) * (0.3 + near) * Math.sign(c.flip || 1) : 0) - c.lean) * Math.min(1, dt * 3);
      u.lean.value = c.lean;
      c.halo.material.opacity = api.found.has(id) ? 0.3 + 0.1 * Math.sin(t * 2.2) : 0;
    }
    spots.update(t, hoverSpot, live);
    renderer.render(scene, camera);
  }

  let hoverSpot = null;
  const proj = new THREE.Vector3();
  return {
    cfg, camera,
    render,
    // what is under the pointer: a spirit, a clickable spot, or nothing
    // a point of the painting [u, v] -> where it is on screen right now (for text that points at the scenery)
    projectUV(u, v) {
      proj.copy(imgToWorld(u, v, depth(u, Math.max(v, 0)))).project(camera);
      return { x: (proj.x + 1) / 2 * innerWidth, y: (1 - proj.y) / 2 * innerHeight, visible: Math.abs(proj.x) < 1 && Math.abs(proj.y) < 1 && proj.z < 1 };
    },
    pickAt(x, y) {
      raycast(x, y);
      const h = ray.intersectObjects(hits, false)[0]; if (h) return { spirit: h.object.userData.id };
      const l = ray.intersectObjects(spots.list.map((q) => q.lightHit), false)[0]; if (l) return { spot: spots.byId(l.object.userData.spot) };
      // everything else is found on the painting itself: which spot of the picture is under the pointer, then
      // which clickable area holds it. (A flat target at one depth slides off a painting that bends back in depth
      // whenever the camera sits off-centre, as it does on a narrow screen.)
      const at = paintingAt(); if (!at) return null;
      const [u, v] = at, inside = spots.list.filter((q) => u >= q.rect[0] && u <= q.rect[2] && v >= q.rect[1] && v <= q.rect[3]);
      const area = (q) => (q.rect[2] - q.rect[0]) * (q.rect[3] - q.rect[1]);
      const best = inside.sort((a, b) => area(a) - area(b))[0];   // the most specific one, where areas overlap
      return best ? { spot: best } : null;
    },
    hover(spot) { hoverSpot = spot?.id ?? null; },
    react(id) {
      const c = cast[id]; if (!c) return; c.tapped = api.quiet ? -10 : api.time;
    },
    project(id) {
      const c = cast[id]; if (!c) return null;
      proj.copy(c.mesh.position); proj.y += c.size * 0.92; proj.project(camera);
      return { x: (proj.x + 1) / 2 * innerWidth, y: (1 - proj.y) / 2 * innerHeight, visible: Math.abs(proj.x) < 1 && Math.abs(proj.y) < 1 && proj.z < 1 };
    },
    has: (id) => !!cast[id],
    // keepArt: the next place shares this one's painting, so its textures stay loaded
    dispose(keepArt = false) {
      spots.dispose();
      for (const x of disposables) x?.dispose?.();
      cranes?.dispose();
      blank.dispose();
      if (!keepArt) { bg.dispose(); fg?.dispose(); spiritTex.forEach((t) => t.dispose()); extraTex.forEach((t) => t?.dispose()); craneTex?.dispose(); pending.delete(cfg.id); }
    },
  };
}
