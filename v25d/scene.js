// 2.5D: the painted layers become depth meshes (the lake floor recedes, the poles stand up),
// a real perspective camera moves through them, and shaders keep every surface moving:
// rippling water with a wavering reflection of the bathhouse, a flowing waterfall, swaying maples,
// breathing window light, drifting mist, swinging paper lanterns, fireflies and falling leaves.
import * as THREE from 'three';
import { loadTexture, makeSprite, MODES, reaction, glowSprite, leafTexture, fireflyMaterial, blinker, dragonflyTexture } from '../shared/sprites.js';
import { CAST } from './cast.js';
import { makeCranes } from './crane.js';
import { makeHotspots, hotLabel } from './hotspots.js';
import { createPlace, preloadPlace } from './place.js';
import { PLACE_SCENES, ROPE_SLOTS, slotFor } from './places.js';
import { PLACES, placeOf } from './projects.js';

const ASPECT = 16 / 9;
const FOV = 30;
const T = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const VH = 0.535;           // horizon, as a fraction of the image height from the top
const HOUSE_D = 36;         // depth of the bathhouse layer: where its base meets the lake
const MARGIN = 1.12;        // camera sees a little less than the full painting, so edges never show

const floorDepth = (v) => Math.min(60, Math.max(13, 7.2 / Math.max(0.001, v - VH + 0.02)));
const frameW = (d) => 2 * d * T * ASPECT;
const frameH = (d) => 2 * d * T;
const imgToWorld = (u, v, d) => new THREE.Vector3((u - 0.5) * frameW(d), (0.5 - v) * frameH(d), -d);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Two iron hook posts standing in the water by the bridge, each with a paper lantern on its hook.
// The post art (hook-post.png) is measured in its own pixels: where the post meets the water, the hook, and
// the lantern (a thin rect for its wire, a wider one for its body; neither touches the post or bracket).
const HOOK_POST = { file: 'hook-post.png', w: 229, h: 777, foot: [27, 750], hook: [151, 77], lamp: [[145, 76, 161, 112], [72, 112, 229, 320]] };
// where each post stands (painting fraction, v from the top), its size against the painting's pixels, its depth
const LANTERNS = [
  { foot: [92 / 2048, 1190 / 1152], scale: 0.98, depth: 14.9 },     // far enough left that its lantern clears the kappa
  { foot: [593 / 2048, 952 / 1152], scale: 0.62, depth: 23.2 },
];

// Clickable parts of the lake map, each the way into one kind of place.
const MAP_SPOTS = [
  { place: 'roof',       rect: [0.46, 0.10, 0.70, 0.23], d: HOUSE_D - 0.5, markAt: [0.565, 0.13] },      // the top roof: the rooftop bath
  { place: 'archive',    rect: [0.42, 0.245, 0.70, 0.315], d: HOUSE_D - 0.5, markAt: [0.47, 0.24] },     // the lit top-floor windows: the archive
  { place: 'apothecary', rect: [0.70, 0.36, 0.84, 0.62], d: HOUSE_D - 0.5, markAt: [0.768, 0.33] },      // the side wing with the chimney: the steam room
  { place: 'shrine',     rect: [0.862, 0.50, 0.925, 0.60], d: 44, markAt: [0.893, 0.485] },             // the far stone lantern by the forest path
  { place: 'corridor',   rect: [0.465, 0.53, 0.555, 0.66], d: HOUSE_D - 0.5, markAt: [0.51, 0.52] },     // the front door
];

// Camera stops, one per page section: what it looks at (u, v), how close, and which side the panel is on.
// The bridge gets one stop per lantern, walking toward the door.
const mapStops = (n) => [
  { u: 0.50, v: 0.50, z: 1.0, side: 0 },                 // hero
  { u: 0.40, v: 0.66, z: 1.2, side: 1 },                 // onto the bridge
  ...Array.from({ length: n }, (_, k) => {
    const s = slotFor(k), f = n > 1 ? k / (n - 1) : 0;
    // close in so the lantern fills its side of the screen, its card right beside it (the card sits on the lantern's side)
    // (on narrow screens the card stacks above the scene, so aim straight at the lantern: nu)
    return { u: s.u + (s.side === 'L' ? 0.03 : -0.03), nu: s.u, v: s.v - 0.01, z: 2.1 + f * 0.3, side: s.side === 'L' ? 1 : -1, low: 1, off: -0.07 };
  }),
  { u: 0.11, v: 0.74, z: 1.55, side: 1 },                // About: kappa and the yuzu
  { u: 0.33, v: 0.22, z: 1.25, side: 0 },                // Contact: the moon and the cranes
];

const NOISE = /* glsl */`
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }`;

// A grid mesh over the painting (extended past its edges, which clamp) with a depth for every vertex.
function depthMesh(nx, ny, depthFn, material) {
  const u0 = -0.18, u1 = 1.18, v0 = -0.45, v1 = 1.3;
  const pos = [], iuv = [], idx = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const u = u0 + (u1 - u0) * i / nx, v = v0 + (v1 - v0) * j / ny;
    const p = imgToWorld(u, v, depthFn(u, v)); pos.push(p.x, p.y, p.z); iuv.push(u, v);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('iuv', new THREE.Float32BufferAttribute(iuv, 2));
  g.setIndex(idx);
  return new THREE.Mesh(g, material);
}

const layerVertex = /* glsl */`
  attribute vec2 iuv; varying vec2 vI;
  void main() { vI = iuv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const WAVE = /* glsl */`
  float waveAt(float x, float t) { return 0.002 + 0.0022 * sin(x * 160.0 + t * 2.1) + 0.0013 * sin(x * 67.0 - t * 1.4); }`;
const OUT = `
#include <colorspace_fragment>
`;

// Where the bathhouse meets the water: the lowest opaque row of every column, as a 1-row float texture.
function baseLine(img, W = 1024) {
  const H = Math.round(W * img.height / img.width);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data, raw = new Float32Array(W), out = new Float32Array(W * 4);
  for (let x = 0; x < W; x++) { let y = H - 1; while (y >= 0 && d[(y * W + x) * 4 + 3] < 140) y--; raw[x] = y >= 0 ? (y + 1) / H : 0; }
  for (let x = 0; x < W; x++) { const win = []; for (let k = -3; k <= 3; k++) win.push(raw[Math.min(W - 1, Math.max(0, x + k))]); win.sort(); out[x * 4] = win[3]; }
  const t = new THREE.DataTexture(out, W, 1, THREE.RGBAFormat, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
}

export async function createScene(canvas, api) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x12102b);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 200);

  const [bg, house, walk, mask, ...castTex] = await Promise.all([
    loadTexture('bg.jpg', renderer), loadTexture('bathhouse.png', renderer), loadTexture('boardwalk.png', renderer),
    loadTexture('bg-mask.png', renderer), ...Object.values(CAST).map((c) => loadTexture(c.file, renderer)),
    loadTexture('koi-kohaku.png', renderer), loadTexture('koi-gold.png', renderer), loadTexture('koi-showa.png', renderer), loadTexture('crane-flap.png', renderer),
  ]);
  mask.colorSpace = THREE.NoColorSpace;
  const koiTex = castTex.slice(-4, -1), craneTex = castTex[castTex.length - 1];
  const uniforms = { time: { value: 0 } };

  // --- Background: lake, forest, sky ---------------------------------------------------------
  const bgDepth = (u, v) => {
    let d = v > VH ? floorDepth(v) : 60;
    const side = Math.max(smooth(0.26, 0.04, u), smooth(0.7, 0.95, u));
    return d + (44 - d) * side * (1 - smooth(0.42, 0.6, v));
  };
  const bgMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: bg }, mask: { value: mask }, house: { value: house }, baseTex: { value: null }, time: uniforms.time },
    vertexShader: layerVertex,
    fragmentShader: /* glsl */`
      uniform sampler2D map, mask, house, baseTex; uniform float time; varying vec2 vI;
      ${NOISE}
      ${WAVE}
      // past the painting's edges, mirror it rather than stretch the last pixels into streaks
      float mir(float x) { x = abs(x); return clamp(x > 1.0 ? 2.0 - x : x, 0.001, 0.999); }
      vec2 tx(vec2 i) { return vec2(mir(i.x), 1.0 - mir(i.y < 0.0 ? -0.64 * i.y : i.y)); }
      void main() {
        vec2 i = vI; float t = time;
        vec4 m = texture2D(mask, tx(i));
        float water = m.r, fall = m.g, fol = m.b;
        float persp = clamp((i.y - 0.535) / 0.465, 0.0, 1.0);
        vec2 q = vec2(i.x * 1.78, i.y);
        // water: two slow layers of broad ripples, finer toward the horizon (the same water as the place pages)
        vec2 wp = vec2(q.x, q.y / (persp + 0.35) * 0.55);
        float n1 = noise(wp * vec2(9.0, 64.0) + vec2(t * 0.07, t * 0.16));
        float n2 = noise(wp * vec2(17.0, 110.0) - vec2(t * 0.11, -t * 0.12));
        float rip = ((n1 - 0.5) * 0.6 + (n2 - 0.5) * 0.4) * water;
        vec2 off = vec2(rip * 0.006, rip * 0.0018) * (0.35 + persp);
        // maples and cedars sway, more at the top
        off.x += (sin(t * 0.9 + i.y * 9.0 + i.x * 4.0) * 0.0017 + sin(t * 2.3 + i.y * 27.0) * 0.0006) * fol;
        vec3 col = texture2D(map, tx(i + off)).rgb;
        // waterfall: streaks running down, foam pulsing at the base
        float streak = smoothstep(0.5, 1.0, noise(vec2(i.x * 240.0, i.y * 12.0 - t * 2.4)));
        col += fall * (streak * 0.32 + 0.05 * sin(t * 3.0 + i.x * 90.0));
        // reflection of the bathhouse, mirrored at its waterline and broken up by the ripples
        // each column of the bathhouse is mirrored at its own base, so the reflection starts where the stone meets the water
        float base = texture2D(baseTex, vec2(clamp(i.x, 0.0, 1.0), 0.5)).r;
        float hasH = step(0.66, base);
        float below = i.y - base;
        if (hasH > 0.5 && below > -0.012) {
          float calm = smoothstep(0.0, 0.05, below);   // ripples grow away from the wall
          float rr = noise(vec2(q.x * 3.0, q.y * 16.0 / (persp + 0.3)) + vec2(t * 0.06, -t * 0.16)) - 0.5;
          vec2 r = vec2(i.x + rr * 0.018 * (0.25 + persp) * calm, 2.0 * base - i.y + rr * 0.008 * calm);
          vec4 h = (texture2D(house, tx(r)) * 2.0 + texture2D(house, tx(r + vec2(0.0, 0.004))) + texture2D(house, tx(r - vec2(0.0, 0.004)))) / 4.0;
          float fade = 1.0 - smoothstep(0.015, 0.25, below);
          float a = h.a * fade * smoothstep(0.0, 0.004, below + 0.004);
          float warm = smoothstep(0.55, 0.9, h.r) * smoothstep(0.35, 0.6, h.g);
          col = mix(col, h.rgb * vec3(0.32, 0.43, 0.5), a * 0.58);
          col += a * warm * vec3(0.9, 0.55, 0.22) * 0.25 * (0.85 + 0.15 * sin(t * 3.0 + i.x * 30.0));
          // contact shadow under the foundation, and foam lapping along the waterline
          col *= 1.0 - 0.5 * (1.0 - smoothstep(-0.004, 0.04, below));
          float lapY = -waveAt(i.x, t) + 0.0008;
          float lap = exp(-pow((below - lapY) / 0.0026, 2.0)) * (0.45 + 0.55 * noise(vec2(i.x * 110.0, t * 1.7)));
          float lap2 = exp(-pow((below - lapY - 0.008 - 0.002 * sin(i.x * 90.0 + t * 1.3)) / 0.0015, 2.0)) * smoothstep(0.55, 0.9, noise(vec2(i.x * 60.0 - t, t * 0.7)));
          col += (lap * 0.16 + lap2 * 0.1) * vec3(0.62, 0.78, 0.82);
        }
        // moonlight on the water: the painted reflections swell and dim with the ripples, bands of light slide
        // across them, and soft glints catch the moon, most in the column under it
        float lum = dot(col, vec3(0.3, 0.55, 0.15));
        float lit = smoothstep(0.2, 0.65, lum);
        float col1 = exp(-pow((i.x - 0.316) / 0.06, 2.0));
        float band = smoothstep(0.52, 0.85, noise(wp * vec2(6.0, 40.0) + vec2(0.0, t * 0.2)));
        float gl = smoothstep(0.8, 0.96, noise(wp * vec2(24.0, 100.0) + vec2(t * 0.22, t * 0.5)));
        col *= 1.0 + rip * 0.28;
        col += water * band * (0.02 + 0.16 * lit + 0.08 * col1) * vec3(0.75, 0.9, 1.0);
        col += water * gl * (0.06 + 0.4 * lit + 0.35 * col1) * vec3(0.9, 0.97, 1.0);
        gl_FragColor = vec4(col, 1.0);
        ${OUT}
      }`,
    depthWrite: false, depthTest: false,
  });
  const baseTex = baseLine(house.image);
  bgMat.uniforms.baseTex.value = baseTex;
  const bgMesh = depthMesh(90, 90, bgDepth, bgMat); bgMesh.renderOrder = 0; scene.add(bgMesh);

  // --- Mist low over the far water, behind the bathhouse -----------------------------------------
  const mistMat = (alpha, scale, speed, y0, y1) => new THREE.ShaderMaterial({
    uniforms: { time: uniforms.time, alpha: { value: alpha } },
    vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */`
      uniform float time, alpha; varying vec2 vU; ${NOISE}
      void main() {
        float n = fbm(vec2(vU.x * ${scale.toFixed(1)} + time * ${speed.toFixed(3)}, vU.y * 3.0 - time * 0.02));
        float band = smoothstep(${y0.toFixed(2)}, 0.5, vU.y) * (1.0 - smoothstep(0.5, ${y1.toFixed(2)}, vU.y));
        float a = smoothstep(0.35, 0.8, n) * band * alpha;
        gl_FragColor = vec4(vec3(0.80, 0.85, 0.93), a);
        ${OUT}
      }`,
    transparent: true, depthWrite: false,
  });
  const mists = [[50, 0.565, 0.22, 4, 0.012, 0.05, 0.95, 0.08], [41, 0.66, 0.16, 3, -0.018, 0.1, 0.9, 0.11], [22, 0.9, 0.14, 2.2, 0.025, 0.15, 0.85, 0.14]];
  for (const [d, v, alpha, scale, speed, y0, y1, hh] of mists) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(frameW(d) * 1.5, frameH(d) * hh * 2), mistMat(alpha, scale, speed, y0, y1));
    m.position.copy(imgToWorld(0.5, v, d)); m.renderOrder = d === 50 ? 1 : 4;
    scene.add(m);
  }

  // --- Bathhouse: windows breathe, chimney smoke curls ------------------------------------------
  const houseMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: house }, baseTex: { value: null }, time: uniforms.time },
    vertexShader: layerVertex,
    fragmentShader: /* glsl */`
      uniform sampler2D map, baseTex; uniform float time; varying vec2 vI; ${NOISE} ${WAVE}
      void main() {
        vec2 i = vI;
        float smoke = (1.0 - smoothstep(0.0, 0.15, i.y)) * smoothstep(0.55, 0.62, i.x) * (1.0 - smoothstep(0.78, 0.84, i.x));
        i.x += sin(i.y * 34.0 - time * 1.6) * 0.005 * smoke * (1.0 - i.y / 0.15);
        vec4 c = texture2D(map, vec2(clamp(i.x, 0.0, 1.0), 1.0 - clamp(i.y, 0.0, 1.0)));
        if (i.x < 0.0 || i.x > 1.0 || i.y < 0.0 || i.y > 1.0) c.a = 0.0;
        // Above the upper roof, dissolve the edge of the painted smoke into the sky.
        c.a *= smoothstep(0.0, 0.047, i.y);
        // the water laps at the stone: a moving, wavy waterline, wet dark stone and caustic light just above it
        float base = texture2D(baseTex, vec2(clamp(vI.x, 0.0, 1.0), 0.5)).r;
        float hasH = step(0.66, base), above = base - vI.y, w = waveAt(vI.x, time);
        c.a *= mix(1.0, smoothstep(w - 0.0012, w + 0.0012, above), hasH);
        float wet = (1.0 - smoothstep(w, w + 0.03, above)) * hasH;
        c.rgb *= 1.0 - wet * 0.38;
        float caus = noise(vec2(vI.x * 150.0 + time * 0.7, vI.y * 420.0 - time * 1.8));
        c.rgb += wet * smoothstep(0.62, 0.95, caus) * vec3(0.4, 0.62, 0.66) * 0.3 * c.a;
        float warm = smoothstep(0.55, 0.85, c.r) * smoothstep(0.38, 0.62, c.g) * (1.0 - smoothstep(0.55, 0.75, c.b));
        float flick = 0.75 + 0.25 * noise(vec2(i.x * 18.0, time * 1.6)) + 0.1 * sin(time * 7.0 + i.x * 40.0);
        c.rgb *= 1.0 + warm * (flick - 0.8) * 0.9;
        c.rgb += warm * vec3(0.25, 0.12, 0.0) * flick * 0.35;
        if (c.a < 0.01) discard;
        gl_FragColor = c; ${OUT}
      }`,
    transparent: true, depthWrite: false,
  });
  houseMat.uniforms.baseTex.value = baseTex;
  const houseMesh = depthMesh(8, 8, () => HOUSE_D, houseMat); houseMesh.renderOrder = 2; scene.add(houseMesh);

  // --- Boardwalk: the floor recedes, the two poles stand upright ---------------------------------
  const walkDepth = (u, v) => {
    const floor = Math.min(floorDepth(v), HOUSE_D - 0.5);
    // each pole stands at the depth of the plank it is planted in, from its foot to its tip
    const a = smooth(0.225, 0.212, u);                                           // left pole (foot below the frame) and its lantern
    const top = smooth(0.66, 0.645, v);                                          // above the next post: the pole and its lantern
    const b = smooth(0.272, 0.279, u) * (smooth(0.352, 0.347, u) * top + smooth(0.31, 0.30, u) * (1 - top)) * smooth(0.845, 0.825, v); // second pole
    let d = floor; d += (LANTERNS[0].depth - d) * a; d += (LANTERNS[1].depth - d) * b; return d;
  };
  const walkMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: walk } },
    vertexShader: layerVertex,
    fragmentShader: /* glsl */`
      uniform sampler2D map; varying vec2 vI;
      void main() {
        vec2 i = vI;
        vec4 c = texture2D(map, vec2(clamp(i.x, 0.0, 1.0), 1.0 - clamp(i.y, 0.0, 1.0)));
        if (i.y < 0.0 || i.x < 0.0 || i.x > 1.0) c.a = 0.0;
        if (c.a < 0.01) discard;
        gl_FragColor = c; ${OUT}
      }`,
    transparent: true, depthWrite: false,
  });
  const walkMesh = depthMesh(140, 110, walkDepth, walkMat); walkMesh.renderOrder = 5; scene.add(walkMesh);

  // --- Hook posts in the water, each paper lantern swinging on its hook ------------------------------
  const postTex = await loadTexture(HOOK_POST.file, renderer);
  const P = HOOK_POST, lampGLSL = P.lamp.map(([a, b, c, d]) => `(i.x > ${a}.0 && i.x < ${c}.0 && i.y > ${b}.0 && i.y < ${d}.0)`).join(' || ');
  const lanterns = LANTERNS.map((L, k) => {
    const d = L.depth, sk = L.scale * frameH(d) / 1152;        // post pixels to world units at this depth
    const foot = imgToWorld(L.foot[0], L.foot[1], d);
    // the post and bracket: the whole picture less the lantern, planted at its foot, behind the bridge's rail
    const postGeo = new THREE.PlaneGeometry(P.w * sk, P.h * sk);
    postGeo.translate((P.w / 2 - P.foot[0]) * sk, (P.foot[1] - P.h / 2) * sk, 0);
    const postMat = new THREE.ShaderMaterial({
      uniforms: { map: { value: postTex } },
      vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */`
        uniform sampler2D map; varying vec2 vU;
        void main() {
          vec2 i = vec2(vU.x * ${P.w}.0, (1.0 - vU.y) * ${P.h}.0);
          if (${lampGLSL}) discard;
          vec4 c = texture2D(map, vU);
          if (c.a < 0.02) discard;
          c.rgb *= 0.86;                                         // night: lit by its own lantern, not the sun
          gl_FragColor = c; ${OUT}
        }`,
      transparent: true, depthWrite: false,
    });
    const post = new THREE.Mesh(postGeo, postMat); post.position.copy(foot); post.renderOrder = 4.8; scene.add(post);
    // the lantern: cut from the same picture, hung from the hook so it can swing
    const x0 = Math.min(...P.lamp.map((r) => r[0])), y0 = Math.min(...P.lamp.map((r) => r[1]));
    const x1 = Math.max(...P.lamp.map((r) => r[2])), y1 = Math.max(...P.lamp.map((r) => r[3]));
    const w = (x1 - x0) * sk, h = (y1 - y0) * sk;
    const geo = new THREE.PlaneGeometry(w, h);
    geo.translate(((x0 + x1) / 2 - P.hook[0]) * sk, -h / 2 - (y0 - P.hook[1]) * sk, 0);
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: postTex }, time: uniforms.time },
      vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */`
        uniform sampler2D map; uniform float time; varying vec2 vU;
        void main() {
          vec2 i = vec2(mix(${x0}.0, ${x1}.0, vU.x), mix(${y1}.0, ${y0}.0, vU.y));
          if (!(${lampGLSL})) discard;
          vec4 c = texture2D(map, vec2(i.x / ${P.w}.0, 1.0 - i.y / ${P.h}.0));
          float body = smoothstep(0.6, 0.9, c.r) * smoothstep(0.5, 0.8, c.g);
          c.rgb *= 1.0 + body * (0.1 + 0.08 * sin(time * 5.0 + ${k}.0 * 2.0) + 0.05 * sin(time * 13.0));
          if (c.a < 0.02) discard;
          gl_FragColor = c; ${OUT}
        }`,
      transparent: true, depthWrite: false,
    });
    const pivot = new THREE.Group();
    pivot.position.copy(foot).add(new THREE.Vector3((P.hook[0] - P.foot[0]) * sk, (P.foot[1] - P.hook[1]) * sk, 0));
    const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = 6; pivot.add(mesh);
    const glow = glowSprite(0xffc06a, h * 1.6, 0.55); glow.position.set(0, -h * 0.55, 0.05); glow.renderOrder = 7; pivot.add(glow);
    scene.add(pivot);
    return { pivot, glow, phase: k * 1.7, h };
  });
  // moths fluttering round each paper lantern's light
  const MOTHS = 7, mothPos = new Float32Array(lanterns.length * MOTHS * 3), mothSeed = new Float32Array(lanterns.length * MOTHS).map(() => Math.random());
  // (the project lanterns get theirs too; see mothLamps below)
  const mothGeo = new THREE.BufferGeometry();
  mothGeo.setAttribute('position', new THREE.BufferAttribute(mothPos, 3)); mothGeo.setAttribute('seed', new THREE.BufferAttribute(mothSeed, 1));
  const mothMat = fireflyMaterial(110 * renderer.getPixelRatio()); mothMat.uniforms.color.value.set(0xfff1d6);
  const moths = new THREE.Points(mothGeo, mothMat); moths.renderOrder = 8; moths.frustumCulled = false; scene.add(moths);
  const lampPos = new THREE.Vector3();

  // --- Project lanterns: spirit lanterns floating over the bridge's rope railings -------------------
  // One painted paper lantern, reused for every project: tinted its colour, with its name brushed on.
  // They hang from nothing: each one hovers and bobs, a little flame dances inside, and sparks of its
  // colour drift up from it, so they read as magic rather than as lanterns that came loose.
  const paper = await loadTexture('paper-lantern.png', renderer).catch(() => null);
  await document.fonts?.load?.('800 64px "Shippori Mincho"').catch(() => {});
  const lanternFace = (p) => {
    const img = paper?.image, W = 256, Hh = img ? Math.round(W * img.height / img.width) : 340;
    const c = document.createElement('canvas'); c.width = W; c.height = Hh; const g = c.getContext('2d');
    if (img) { g.drawImage(img, 0, 0, W, Hh); g.clearRect(0, 0, W, Hh * 0.18); }   // no hanging loop: nothing holds them up
    else { g.fillStyle = '#2a1a14'; g.fillRect(W * 0.3, 0, W * 0.4, Hh * 0.12); g.fillRect(W * 0.3, Hh * 0.88, W * 0.4, Hh * 0.12); g.fillStyle = '#f6dfa8'; g.beginPath(); g.ellipse(W / 2, Hh / 2, W * 0.42, Hh * 0.4, 0, 0, Math.PI * 2); g.fill(); }
    const words = p.title.split(' ');
    g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgba(64, 30, 22, 0.82)'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = 46; const setF = () => { g.font = `800 ${fs}px "Shippori Mincho", serif`; }; setF();
    while (Math.max(...words.map((w) => g.measureText(w).width)) > W * 0.52 && fs > 16) { fs -= 2; setF(); }
    const lh = fs * 1.05, y0 = Hh * 0.56 - (words.length - 1) * lh / 2;
    words.forEach((w, i) => g.fillText(w, W / 2, y0 + i * lh));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
  };
  const waterY = (d) => (0.5 - VH + 0.02) * 2 * T * d - 14.4 * T;
  const bridgeLanterns = api.projects.map((p, k) => {
    const s = slotFor(k), tex = lanternFace(p), aspect = tex.image.width / tex.image.height;
    const h = Math.max(1.2, 0.12 * frameH(s.d)) * (k >= ROPE_SLOTS.length ? 0.85 : 1), w = h * aspect;   // big enough to read the name
    const geo = new THREE.PlaneGeometry(w, h); geo.translate(0, -h / 2 - h * 0.04, 0);
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, color: { value: new THREE.Color(p.color) }, lit: { value: 0 }, time: uniforms.time, phase: { value: k * 1.3 } },
      vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */`
        uniform sampler2D map; uniform vec3 color; uniform float lit, time, phase; varying vec2 vU;
        void main() {
          vec4 c = texture2D(map, vU);
          float body = smoothstep(0.45, 0.8, c.r) * smoothstep(0.35, 0.7, c.g);
          c.rgb = mix(c.rgb, c.rgb * (0.5 + color * 0.8), body * 0.5);
          c.rgb *= 0.8 + 0.08 * sin(time * 5.0 + phase) + 0.04 * sin(time * 13.0 + phase) + lit * (0.06 + 0.2 * body);
          // the spirit flame inside: a soft core that sways and flickers, in white-gold and the lantern's colour
          vec2 f = vU - vec2(0.5 + 0.03 * sin(time * 2.3 + phase), 0.40);
          float fl = 0.75 + 0.25 * sin(time * 7.0 + phase * 3.0) * sin(time * 4.3 + phase);
          float core = exp(-(f.x * f.x / 0.018 + f.y * f.y / 0.035)) * fl;
          c.rgb += core * body * (vec3(0.55, 0.42, 0.18) + color * 0.45) * (0.85 + lit * 0.25);
          if (c.a < 0.03) discard;
          gl_FragColor = c; ${OUT}
        }`,
      transparent: true, depthWrite: false,
    });
    const order = 8 + Math.round(30 - s.d / 2);
    const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = order;
    const glow = glowSprite(p.color, h * 2.6, 0.35); glow.position.set(0, -h * 0.55, -0.05); glow.renderOrder = order - 1;
    const aura = glowSprite(p.color, h * 4.2, 0.12); aura.position.set(0, -h * 0.55, -0.08); aura.renderOrder = order - 2;   // a wide, slow-breathing halo
    const hit = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.8, h * 1.5).translate(0, -h * 0.55, 0), new THREE.MeshBasicMaterial({ visible: false }));
    hit.userData.lantern = p.key;
    // a ribbon of light trailing under it, waving like a tassel in a breeze
    const tail = new THREE.Mesh(new THREE.PlaneGeometry(h * 0.6, h * 1.25).translate(0, -h * 1.62, 0.02), new THREE.ShaderMaterial({
      uniforms: { color: { value: new THREE.Color(p.color).lerp(new THREE.Color(0xfff1d6), 0.12) }, time: uniforms.time, phase: { value: k * 2.1 }, lit: mat.uniforms.lit },
      vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */`
        uniform vec3 color; uniform float time, phase, lit; varying vec2 vU;
        void main() {
          float down = 1.0 - vU.y;                                   // 0 at the lantern, 1 at the tip
          float x = vU.x - 0.5 - sin(down * 5.0 - time * 2.2 + phase) * 0.18 * down;
          float w = 0.004 + 0.016 * (1.0 - down);
          float a = exp(-x * x / w) * pow(1.0 - down, 0.9) * smoothstep(0.0, 0.06, vU.y) * (1.0 - smoothstep(0.9, 1.0, vU.y + 0.02));
          a *= 0.8 + 0.2 * sin(time * 3.0 + phase - down * 8.0) + 0.3 * lit;
          float core = exp(-x * x / (w * 0.18)) * (1.0 - down);        // a bright thread down the middle
          // painted, not added: light added onto the lamplit planks would just vanish into them
          gl_FragColor = vec4(mix(color, vec3(1.0, 0.98, 0.9), core * 0.7), clamp(a * 0.9, 0.0, 0.92)); ${OUT}
        }`,
      transparent: true, depthWrite: false,
    }));
    tail.renderOrder = order - 1;
    // a spirit flame riding on its cap, in its own colour: the clearest sign that these are not ordinary lanterns
    const crown = new THREE.Mesh(new THREE.PlaneGeometry(h * 0.38, h * 0.5).translate(0, -h * 0.25 + h * 0.25, 0.03), new THREE.ShaderMaterial({
      uniforms: { color: { value: new THREE.Color(p.color) }, time: uniforms.time, phase: { value: k * 1.7 }, lit: mat.uniforms.lit },
      vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */`
        uniform vec3 color; uniform float time, phase, lit; varying vec2 vU;
        void main() {
          float tall = 0.78 + 0.12 * sin(time * 5.3 + phase) + 0.06 * sin(time * 11.0 + phase * 2.0) + 0.1 * lit;
          float y = vU.y / tall; if (y > 1.0) discard;
          float x = vU.x - 0.5 - sin(y * 4.0 - time * 4.5 + phase) * 0.07 * y;
          float r = 0.34 * pow(1.0 - y, 0.85) * (0.45 + 0.55 * smoothstep(0.0, 0.35, y));
          float a = (1.0 - smoothstep(r * 0.5, max(r, 0.0001), abs(x))) * smoothstep(0.0, 0.16, y);
          if (a < 0.01) discard;
          float core = (1.0 - smoothstep(0.0, max(r * 0.55, 0.0001), abs(x))) * (1.0 - smoothstep(0.2, 0.75, y));
          vec3 c = mix(color * 1.1, vec3(1.0, 0.97, 0.86), core * 0.85);
          gl_FragColor = vec4(c, a * 0.95); ${OUT}
        }`,
      transparent: true, depthWrite: false,
    }));
    const crownGlow = glowSprite(p.color, h * 0.8, 0.3); crownGlow.position.set(0, h * 0.05, 0.02);
    const pivot = new THREE.Group(); pivot.position.copy(imgToWorld(s.u, s.v, s.d)); pivot.add(aura, glow, tail, mesh, crownGlow, crown, hit); scene.add(pivot);
    // its light on the water below
    const pool = glowSprite(p.color, h * 2.2, 0.16); pool.position.set(pivot.position.x, waterY(s.d) + 0.03, -s.d); pool.scale.y *= 0.3; pool.renderOrder = 4; scene.add(pool);
    // it floats a little above the rope it used to hang from
    const home = pivot.position.clone(); home.y += h * 0.35;
    return { p, k, s, pivot, mesh, glow, aura, crown, crownGlow, hit, pool, h, lit: 0, hover: 0, launch: null, home };
  });
  // the flames go behind every lantern body, so one never covers the name on the lantern above it
  { const low = Math.min(...bridgeLanterns.map((L) => L.mesh.renderOrder)); bridgeLanterns.forEach((L) => { L.crown.renderOrder = low - 1; L.crownGlow.renderOrder = low - 2; }); }
  const lanternHits = bridgeLanterns.map((L) => L.hit);
  // sparks of each lantern's colour, rising from it, swirling and fading out
  const BM = 14, nM = bridgeLanterns.length * BM;
  const bmPos = new Float32Array(nM * 3), bmSeed = new Float32Array(nM).map(() => Math.random()), bmFade = new Float32Array(nM), bmCol = new Float32Array(nM * 3);
  bridgeLanterns.forEach((L, j) => { const c = new THREE.Color(L.p.color).lerp(new THREE.Color(0xfff1d6), 0.15); for (let m = 0; m < BM; m++) c.toArray(bmCol, (j * BM + m) * 3); });
  const bmGeo = new THREE.BufferGeometry();
  bmGeo.setAttribute('position', new THREE.BufferAttribute(bmPos, 3)); bmGeo.setAttribute('seed', new THREE.BufferAttribute(bmSeed, 1));
  bmGeo.setAttribute('fade', new THREE.BufferAttribute(bmFade, 1)); bmGeo.setAttribute('tint', new THREE.BufferAttribute(bmCol, 3));
  const bmMat = new THREE.ShaderMaterial({
    uniforms: { size: { value: 190 * renderer.getPixelRatio() } },
    vertexShader: /* glsl */`
      uniform float size; attribute float fade; attribute vec3 tint; varying float vA; varying vec3 vC;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vA = fade; vC = tint; gl_PointSize = size * (0.5 + fade * 0.7) / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`
      varying float vA; varying vec3 vC;
      void main() { float d = length(gl_PointCoord - 0.5); float a = (1.0 - smoothstep(0.05, 0.5, d)); a *= a; float core = (1.0 - smoothstep(0.02, 0.16, d));
        gl_FragColor = vec4(mix(vC, vec3(1.0, 0.98, 0.9), core), min(1.0, (a * 0.7 + core) * vA)); ${OUT} }`,
    transparent: true, depthWrite: false,
  });
  const bridgeMoths = new THREE.Points(bmGeo, bmMat); bridgeMoths.renderOrder = 30; bridgeMoths.frustumCulled = false; scene.add(bridgeMoths);

  // --- Clickable scenery on the map: each way leads into a place ------------------------------------
  const firstIn = {}; api.projects.forEach((p) => { const pl = placeOf(p); if (!firstIn[pl]) firstIn[pl] = p; });
  const mapSpots = makeHotspots(scene, MAP_SPOTS.filter((s) => firstIn[s.place]).map((s) => {
    const p = firstIn[s.place];
    return { ...s, id: 'map-' + s.place, label: p.title, sub: PLACES[s.place].name, color: p.color, to: p.key };
  }), { world: imgToWorld, fw: frameW, fh: frameH, order: 60 });

  // --- Balcony runners --------------------------------------------------------------------------------
  // Now and then the bath-day cat, or the penguin chasing a firefly, trots along the lower balcony. They go behind
  // its railing and behind the ridge and crest of the porch roof in front of it: those are cut out of the painting
  // itself and laid back over them, so they vanish exactly behind what is painted and show between the rail's posts.
  // Each arrives out of a soft spirit flame and leaves the same way. They walk on behind the porch roof until just
  // before its peak, then turn into the flame, drift over it, and step out again past the roof on the far side; and
  // they vanish before the corner post, where the balcony turns away.
  // Painting pixels: where the run starts and ends, the balcony floor, the top of the rail, the stretch where the
  // porch roof's grey-green ridge rises above the rail, and the box the cut-out covers. The hop: where they take off
  // going right (just short of the crest at the peak, x 1005-1030: they are 55 wide, so their nose
  // stops before it rather than their head being sliced by it) and where they land, past the roof; going left, the same
  // from the other side.
  // The real floor (547) is hidden behind the railing's solid lower panel, and standing on it only their heads
  // would clear the top rail; so they walk on a line just behind the railing's lower bar (walk, 529), where their
  // feet are still hidden but head and body show above the rail as one.
  const BALCONY = { x0: 830, x1: 1325, hopRight: [975, 1160], hopLeft: [940, 1060], floor: 547, walk: 529, rail: 509, ridge: [880, 1160, 478], box: [790, 476, 1450, 562] };
  const RUN_D = HOUSE_D - 0.4, runK = frameH(RUN_D) / 1152;    // painting pixels to world units on the balcony
  const RUN_H = 54;                                             // how tall they stand, in painting pixels
  const runnerArt = await Promise.all(['runner-cat.png', 'runner-penguin.png'].map((f) => loadTexture(f, renderer)));
  const runners = runnerArt.map((tex, k) => {
    const hPx = RUN_H, wPx = hPx * tex.image.width / tex.image.height;
    const geo = new THREE.PlaneGeometry(wPx * runK, hPx * runK); geo.translate(0, hPx * runK / 2, 0);   // its origin is its feet
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, fade: { value: 0 }, flip: { value: 1 }, glow: { value: 0 } },
      vertexShader: /* glsl */`
        uniform float flip; varying vec2 vU;
        void main() {
          vU = vec2(flip > 0.0 ? uv.x : 1.0 - uv.x, uv.y);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D map; uniform float fade, glow; varying vec2 vU;
        void main() {
          vec4 c = texture2D(map, vU);
          if (c.a < 0.02) discard;
          c.rgb *= vec3(0.8, 0.72, 0.66);                         // backlit by the glowing windows, at night
          c.rgb = mix(c.rgb, vec3(0.86, 0.93, 1.0), glow);        // made of light while arriving or leaving
          c.a *= fade;
          gl_FragColor = c; ${OUT}
        }`,
      transparent: true, depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = 2.5; mesh.visible = false; scene.add(mesh);
    return { mesh, mat, k, speed: k ? 70 : 54 };                  // painting pixels a second: the penguin is in a hurry
  });
  // The railing, the porch roof's ridge and its crest, cut out of the bathhouse painting and drawn again over the
  // runners, on the bathhouse layer itself so they line up exactly. Lit paper between the rail's posts is left out,
  // so a runner shows through there. The colours come from the painting, with the same window flicker.
  {
    const B = BALCONY, [bx0, by0, bx1, by1] = B.box, bw = bx1 - bx0, bh = by1 - by0;
    const sw = house.image.width / 2048;                         // the painting file may be stored at another size
    const c = document.createElement('canvas'); c.width = bw; c.height = bh;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(house.image, bx0 * sw, by0 * sw, bw * sw, bh * sw, 0, 0, bw, bh);
    const img = g.getImageData(0, 0, bw, bh), d = img.data;
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      const i = (y * bw + x) * 4, r = d[i], gg = d[i + 1], b = d[i + 2], px = bx0 + x, py = by0 + y;
      const L = 0.3 * r + 0.59 * gg + 0.11 * b;
      const paper = Math.min(1, Math.max(0, (L - 150) / 40)) * Math.min(1, Math.max(0, (r - b - 40) / 30));
      const band = Math.min(1, Math.max(0, (py - B.rail + 1) / 2));            // the rail and everything below its top
      const ridge = px > B.ridge[0] && px < B.ridge[1] && py > B.ridge[2] && gg >= r - 12 && b >= r - 25 && paper < 0.3 ? 1 : 0;
      const a = (d[i + 3] / 255) * (py >= B.floor - 2 ? 1 : Math.max(band * (1 - paper), ridge));
      d[i] = d[i + 1] = d[i + 2] = d[i + 3] = Math.round(a * 255);
    }
    g.putImageData(img, 0, 0);
    const matte = new THREE.CanvasTexture(c); matte.colorSpace = THREE.NoColorSpace;
    const frontMat = new THREE.ShaderMaterial({
      uniforms: { map: { value: house }, matte: { value: matte }, time: uniforms.time },
      vertexShader: /* glsl */`varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */`
        uniform sampler2D map, matte; uniform float time; varying vec2 vU; ${NOISE}
        void main() {
          float a = texture2D(matte, vU).r;
          if (a < 0.01) discard;
          vec2 i = vec2((${bx0}.0 + vU.x * ${bw}.0) / 2048.0, (${by1}.0 - vU.y * ${bh}.0) / 1152.0);   // painting position
          vec4 c = texture2D(map, vec2(i.x, 1.0 - i.y));
          float warm = smoothstep(0.55, 0.85, c.r) * smoothstep(0.38, 0.62, c.g) * (1.0 - smoothstep(0.55, 0.75, c.b));
          float flick = 0.75 + 0.25 * noise(vec2(i.x * 18.0, time * 1.6)) + 0.1 * sin(time * 7.0 + i.x * 40.0);
          c.rgb *= 1.0 + warm * (flick - 0.8) * 0.9;
          c.rgb += warm * vec3(0.25, 0.12, 0.0) * flick * 0.35;
          gl_FragColor = vec4(c.rgb, a); ${OUT}
        }`,
      transparent: true, depthWrite: false,
    });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(bw / 2048 * frameW(HOUSE_D), bh / 1152 * frameH(HOUSE_D)), frontMat);
    front.position.copy(imgToWorld((bx0 + bw / 2) / 2048, (by0 + bh / 2) / 1152, HOUSE_D));
    front.renderOrder = 2.7; scene.add(front);                    // after the runners, their flame and the firefly
  }
  const firefly = glowSprite(0xe9ff9e, 22 * runK, 0); firefly.renderOrder = 2.6; firefly.visible = false; scene.add(firefly);
  // The spirit flame they arrive out of and leave by: no drawn shape, only soft glows that keep rising, thinning and
  // fading, over a faint halo and a brighter heart, so it flickers like a real flame.
  const wisp = { halo: glowSprite(0x6f9cff, 1, 0), heart: glowSprite(0xeaf4ff, 1, 0), bits: [] };
  for (let i = 0; i < 12; i++) wisp.bits.push(glowSprite(0xc6e0ff, 1, 0));
  const wispAll = [wisp.halo, ...wisp.bits, wisp.heart];
  wispAll.forEach((g) => { g.renderOrder = 2.6; g.visible = false; scene.add(g); });
  const placeWisp = (x, y, size, a, t) => {                      // painting pixels: where its base sits, how big
    const on = a > 0.01 && size > 0.5; wispAll.forEach((g) => { g.visible = on; }); if (!on) return;
    const at = (g, px, py, d, o) => { g.position.copy(imgToWorld(px / 2048, py / 1152, RUN_D - 0.05)); g.scale.set(d * runK, d * runK, 1); g.material.opacity = o; };
    at(wisp.halo, x, y - size * 0.4, size * 4.8, 0.22 * a);
    wisp.bits.forEach((g, i) => {
      const f = (t * 1.3 + i / 12) % 1;                            // each rises, thins and fades, then starts again
      const sway = Math.sin(t * 2.6 + i * 1.7) * size * 0.22 * f + Math.sin(t * 7.1 + i) * size * 0.04;
      g.material.color.setHex(f < 0.35 ? 0xc8e4ff : 0x6ea0ff);
      at(g, x + sway, y - f * size * 1.9, size * (1.24 * (1 - f) + 0.24), a * Math.pow(1 - f, 1.4) * 0.42);
    });
    at(wisp.heart, x, y - size * 0.15, size, 0.55 * a * (0.85 + 0.15 * Math.sin(t * 11)));
  };
  const WISP_IN = 1.5, WISP_OUT = 1.5, WISP_SIZE = 16.5, WISP_LIFT = 0.9;   // seconds, painting pixels, seconds
  const FLAME_UP = 12;                                          // the flame's base above the walking line: its core just under the top rail
  const HOP_V = 125, HOP_RISE = 26;                              // painting pixels a second over the roof; how high it arcs, so it clears the rail
  const run = { who: null, start: 0, dir: 1, next: 7, turn: 0, lift: null, legs: null };
  // A run is three legs, in walking order: trot, hop over the porch roof as a flame, trot.
  const legsFor = (r, dir) => {
    const B = BALCONY, hop = dir > 0 ? B.hopRight : B.hopLeft;
    const legs = [{ a: B.x0, b: hop[0] }, { fly: true, a: hop[0], b: hop[1] }, { a: hop[1], b: B.x1 }];
    legs.forEach((l) => { l.dur = l.fly ? Math.max(1, (l.b - l.a) / HOP_V) : (l.b - l.a) / r.speed; });
    return dir > 0 ? legs : legs.reverse();
  };
  const stepRunners = (t, live) => {
    if (!live) { runners.forEach((r) => { r.mesh.visible = false; }); firefly.visible = false; placeWisp(0, 0, 0, 0, t); run.who = null; run.lift = null; run.next = t + 7; return; }
    const B = BALCONY;
    if (run.lift) {                                               // after a run: the gathered flame lifts away and fades
      const k = Math.min(1, (t - run.lift.t0) / WISP_LIFT);
      placeWisp(run.lift.x + Math.sin(k * 3) * 3, B.walk - FLAME_UP - smooth(0, 1, k) * 30, WISP_SIZE * (1 - k * 0.65), 1 - smooth(0, 1, k), t);
      if (k >= 1) run.lift = null;
    }
    if (!run.who && t > run.next) {                               // take turns, and alternate direction
      run.who = runners[run.turn % 2]; run.dir = run.turn % 4 < 2 ? 1 : -1; run.turn++; run.start = t;
      run.legs = legsFor(run.who, run.dir); run.who.mat.uniforms.flip.value = run.dir;
    }
    const r = run.who; if (!r) return;
    let tr = t - run.start, n = 0;                                // which leg, and how far into it
    while (n < run.legs.length && tr >= run.legs[n].dur) { tr -= run.legs[n].dur; n++; }
    if (n >= run.legs.length) {
      r.mesh.visible = false; firefly.visible = false; run.who = null; run.next = t + 14 + Math.random() * 12;
      run.lift = { t0: t, x: run.dir > 0 ? B.x1 : B.x0 }; return;
    }
    const l = run.legs[n], e = tr / l.dur, x = run.dir > 0 ? l.a + (l.b - l.a) * e : l.b - (l.b - l.a) * e;
    let fade = 1;
    if (l.fly) {                                                  // over the porch roof: only the flame, in a low arc
      r.mesh.visible = false;
      const rise = smooth(0, 0.25, e) * (1 - smooth(0.75, 1, e));  // up quickly, across high, down only at the far side
      placeWisp(x, B.walk - FLAME_UP - rise * HOP_RISE, WISP_SIZE, 0.95, t);
    } else {
      r.mesh.visible = true;
      const step = (t - run.start) * (r.k ? 9 : 7);               // a little trot: bob on every step, lean into it
      const p = imgToWorld(x / 2048, (B.walk - Math.abs(Math.sin(step)) * 3) / 1152, RUN_D);
      r.mesh.position.copy(p); r.mesh.rotation.z = -run.dir * (0.05 + Math.sin(step * 2) * 0.03);
      // stepping out, the flame swells (or is already there, after a hop), the runner shows first as a glowing
      // outline and its colour comes up through the light while the flame fades into it; going is the same reversed
      const inT = Math.min(WISP_IN, l.dur * 0.45), outT = Math.min(WISP_OUT, l.dur * 0.45);
      const ai = Math.min(1, tr / inT), ao = Math.min(1, Math.max(0, l.dur - tr) / outT);
      const show = Math.min(smooth(0.3, 1, ai), smooth(0.3, 1, ao));
      fade = Math.min(1, ai / 0.35, ao / 0.35); r.mat.uniforms.fade.value = fade; r.mat.uniforms.glow.value = (1 - show) * 0.85;
      const ramp = n === 0 ? Math.sin(Math.min(1, ai / 0.4) * Math.PI / 2) : 1;
      const flameIn = ai < 1 ? ramp * (1 - smooth(0.55, 1, ai)) : 0;
      const flameOut = ao < 1 ? Math.sin(Math.min(1, (1 - ao) / 0.6) * Math.PI / 2) : 0;
      const flame = Math.min(1, flameIn + flameOut);
      if (!run.lift) placeWisp(x, B.walk - FLAME_UP, WISP_SIZE * flame, flame * 0.95, t);
    }
    firefly.visible = r.k === 1;
    if (r.k === 1) {                                              // the penguin's firefly, always just out of reach
      firefly.position.copy(imgToWorld((x + run.dir * (36 + Math.sin(t * 2.3) * 8)) / 2048, (B.walk - 58 + Math.sin(t * 3.1) * 6) / 1152, RUN_D - 0.05));
      firefly.material.opacity = Math.max(fade, l.fly ? 1 : 0) * (0.6 + 0.35 * Math.sin(t * 9) * Math.sin(t * 5.3));
    }
  };

  // --- Steady glows: window rows, door, stone lanterns, the moon ---------------------------------
  const glows = [
    [0.53, 0.43, HOUSE_D, 0.22, 0xffb25a, 0.35], [0.54, 0.29, HOUSE_D, 0.17, 0xffb25a, 0.3], [0.515, 0.62, HOUSE_D, 0.12, 0xffc77a, 0.5],
    [0.063, 0.595, floorDepth(0.6), 0.05, 0xffc77a, 0.7], [0.937, 0.715, floorDepth(0.73), 0.06, 0xffc77a, 0.7],
    [0.316, 0.113, 59, 0.12, 0xdfe8ff, 0.5],
  ].map(([u, v, d, s, c, o], k) => {
    const g = glowSprite(c, s * frameW(d), o); g.position.copy(imgToWorld(u, v, d - 0.3)); g.renderOrder = 3; scene.add(g);
    return { g, o, k };
  });

  // --- Characters -------------------------------------------------------------------------------
  // A low soft contact shadow lets the feet meet the painted planks and stone.
  const cast = {};
  Object.entries(CAST).forEach(([id, c], k) => {
    const d = c.depth ?? floorDepth(c.v);
    const size = c.w * frameW(d);
    const mesh = makeSprite(castTex[k], { mode: c.mode, waterline: c.waterline ?? -1, phase: k * 1.3, parts: c.parts });
    mesh.scale.set(size, size, 1);
    const home = imgToWorld(c.u, c.v, d); home.y -= size * (c.sink ? c.waterline : 0.04);
    // spirits in the water are behind the bridge's poles and railings, so the boardwalk is drawn over them
    mesh.position.copy(home); mesh.renderOrder = c.mode === MODES.water ? 4.5 : 8 + Math.round(30 - d / 2);
    const hit = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.8).translate(0, 0.45, 0), new THREE.MeshBasicMaterial({ visible: false }));
    hit.userData.id = id; mesh.add(hit);
    const halo = glowSprite(0x9ee6ff, size * 1.5, 0); halo.position.copy(home).add(new THREE.Vector3(0, size * 0.45, -0.05)); halo.renderOrder = mesh.renderOrder - 1;
    if (c.mode === MODES.stand) {
      const contact = new THREE.Mesh(new THREE.PlaneGeometry(size * 0.86, size * 0.16),
        new THREE.ShaderMaterial({
          vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
          fragmentShader: 'varying vec2 vU; void main(){ vec2 q = (vU - .5) * 2.; gl_FragColor = vec4(.035,.024,.09, .46 * pow(max(0., 1. - dot(q,q)), 2.)); }',
          transparent: true, depthWrite: false,
        }));
      contact.position.copy(home); contact.position.y += size * 0.063;
      contact.renderOrder = mesh.renderOrder - 0.5;
      scene.add(contact);
    }
    scene.add(halo, mesh);
    cast[id] = { mesh, home, size, tapped: -10, d, halo, blink: blinker(k / 7), lean: 0 };
    // eyes-closed frame, swapped in only inside the box around the eyes
    if (c.blinkRect) loadTexture(c.file.replace('.png', '-blink.png'), renderer).then((tex) => {
      mesh.material.uniforms.blinkMap.value = tex; mesh.material.uniforms.blinkRect.value.set(...c.blinkRect);
    }).catch(() => {});
  });
  // fox fire: three little flames circling the fox
  const foxFire = [0, 1, 2].map((k) => { const g = glowSprite(0x9ee6ff, cast.fox.size * 0.22, 0.9); g.renderOrder = 40; scene.add(g); return g; });
  const wispGlow = glowSprite(0x7fd8ff, cast.wisp.size * 1.6, 0.5); wispGlow.renderOrder = 7; scene.add(wispGlow);

  // --- Koi: a bendable strip each, its spine following the path the head has swum -----------------
  // The lake floor is a true plane: image row v at depth d lies at y = A*d + B. Koi swim in (x, d) on it.
  const LA = (0.5 - VH + 0.02) * 2 * T, LB = -14.4 * T;
  const lakePt = (x, d, out = new THREE.Vector3()) => out.set(x, LA * d + LB + 0.02, -d);
  const lakePlane = new THREE.Plane(new THREE.Vector3(0, 1, LA).normalize(), 0); lakePlane.constant = -LB / Math.hypot(1, LA);
  const uvOnLake = (x, d) => [x / frameW(d) + 0.5, VH - 0.02 + 7.2 / d];
  const KOI_U = [0.56, 0.80], KOI_V = [0.755, 0.917];   // right of the boardwalk, short of the rock the fox sits on
  // The mask paints the rocks under the stone lantern (bottom right) as lake, so they are traced here by hand
  // (painting u, v) and count as dry land too.
  const ROCKS = [[0.757, 0.853], [0.771, 0.821], [0.801, 0.800], [0.849, 0.786], [0.890, 0.780], [0.918, 0.767], [1.0, 0.732],
    [1.0, 0.972], [0.945, 0.976], [0.918, 0.967], [0.883, 0.945], [0.859, 0.932], [0.851, 0.901], [0.835, 0.891], [0.808, 0.886], [0.772, 0.878]];
  const onRock = (u, v) => { let inside = false; for (let i = 0, j = ROCKS.length - 1; i < ROCKS.length; j = i++) {
    const [ui, vi] = ROCKS[i], [uj, vj] = ROCKS[j]; if ((vi > v) !== (vj > v) && u < (uj - ui) * (v - vi) / (vj - vi) + ui) inside = !inside; } return inside; };
  // where the water is, read once from the mask's red channel, so the koi never swim up onto the rocks.
  // Read in 4-pixel cells, each water if most of it is, so the odd painted speck in the lake doesn't count as shore.
  const waterAt = (() => {
    const img = mask.image; if (!img?.width) return () => true;
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const px = g.getImageData(0, 0, c.width, c.height).data, S = 4, W = Math.floor(c.width / S), H = Math.floor(c.height / S);
    const cell = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let n = 0; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) n += px[((y * S + j) * c.width + x * S + i) * 4] > 127;
      cell[y * W + x] = n * 2 >= S * S;
    }
    // past the bottom of the painting is more lake; the swimming box keeps them from going there anyway
    return (u, v) => { const x = Math.floor(u * W), y = Math.min(H - 1, Math.floor(v * H)); return x >= 0 && y >= 0 && x < W && cell[y * W + x] === 1 && !onRock(u, v); };
  })();
  // for steering, a thin margin along every shore counts as dry too, so they turn before the edge, not on it
  // Round the rock it is wider still: a koi's body trails a long way behind its head and its fins spread,
  // so the head keeps about a body-width clear, and the tail never sweeps over the stone.
  const RING = Array.from({ length: 10 }, (_, i) => [Math.cos(i / 10 * Math.PI * 2), Math.sin(i / 10 * Math.PI * 2)]);
  const nearRock = (u, v) => onRock(u, v) || RING.some(([a, b]) => onRock(u + a * 0.065, v + b * 0.045));
  // The channel below the fox's rock narrows to less than a body width.
  // Start banking before the nose can get into that pocket.
  const bank = v => 0.80 - 0.078 * smooth(0.75, 0.84, v);
  const openWater = (u, v) => u < bank(v) && waterAt(u, v) && waterAt(u + 0.014, v) && waterAt(u - 0.014, v) && waterAt(u, v + 0.012) && waterAt(u, v - 0.012) && !nearRock(u, v);
  // Koi are painted flat, so the shader gives them a body: rounder in the middle, see-through fins and tail,
  // a wet glint along the back, light from the rippling surface sliding over them, and lake colour with depth.
  // The head steers around shore. Clip any overhanging fins or tail with the
  // same shoreline, including the rock under the fox, in both render passes.
  const shoreData = new Uint8Array(512 * 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 512; x++) {
    shoreData[y * 512 + x] = waterAt(0.5 + (x + 0.5) / 1024, 0.68 + (y + 0.5) / 800) ? 255 : 0;
  }
  const shoreMask = new THREE.DataTexture(shoreData, 512, 256, THREE.RedFormat);
  shoreMask.minFilter = shoreMask.magFilter = THREE.LinearFilter;
  shoreMask.needsUpdate = true;
  const koiVertex = `varying vec2 vU, lakeUV; varying vec3 vW;
    void main() {
      vU = uv; vW = position;
      vec3 world = (modelMatrix * vec4(position, 1.0)).xyz;
      vec2 lake = vec2(0.5, 0.5) + vec2(world.x, -world.y) / (-world.z * vec2(${frameW(1)}, ${frameH(1)}));
      lakeUV = (lake - vec2(0.5, 0.68)) / vec2(0.5, 0.32);
      gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
    }`;
  const koiMat = (map) => new THREE.ShaderMaterial({
    uniforms: { shoreMask: { value: shoreMask }, map: { value: map }, time: uniforms.time, beat: { value: 0 }, depthK: { value: 0 } },
    vertexShader: koiVertex,
    fragmentShader: /* glsl */`
      uniform sampler2D map; uniform float time, beat, depthK; varying vec2 vU, lakeUV; varying vec3 vW; uniform sampler2D shoreMask; ${NOISE}
      // bright vein-like lines of light, as thrown by ripples onto things under water
      float caustic(vec2 p) { float n = noise(p) * 0.6 + noise(p * 2.1 + 3.7) * 0.4; return pow(1.0 - abs(n * 2.0 - 1.0), 3.0); }
      void main() {
        // seen through the surface: slow, gentle bending that belongs to the lake, so the fish swims under it
        vec2 lp = vW.xy * vec2(0.9, 2.2);
        vec2 uv = vU + (vec2(noise(lp + vec2(time * 0.25, 0.0)), noise(lp + vec2(5.2, time * 0.3))) - 0.5) * 0.012;
        // A small paddle at the pectoral fin tips. Keep the roots fixed to the shoulders.
        float paddle = smoothstep(0.22, 0.46, abs(vU.x - 0.5))
                     * smoothstep(0.56, 0.66, vU.y) * (1.0 - smoothstep(0.76, 0.82, vU.y));
        uv.y += 0.018 * paddle * sin(beat - 0.6 + (vU.x - 0.5) * 0.9);
        vec4 c = texture2D(map, uv);
        float across = abs(vU.x - 0.5) * 2.0;                     // 0 on the spine, 1 at the fin tips
        float body = 1.0 - smoothstep(0.32, 0.5, across);         // the body is the middle of the picture; fins stick out past it
        float tail = 1.0 - smoothstep(0.08, 0.3, vU.y);           // head is at the top of the picture, tail at the bottom
        // round the body: lit along the back, falling off toward the flanks
        float round = mix(0.68, 1.08, pow(1.0 - clamp(across / 0.42, 0.0, 1.0), 0.8));
        c.rgb *= mix(1.0, round, body);
        float back = exp(-pow(abs(vU.x - 0.5) / 0.05, 2.0)) * smoothstep(0.2, 0.35, vU.y) * (1.0 - smoothstep(0.75, 0.92, vU.y));
        c.rgb += back * 0.12 * vec3(0.9, 0.96, 1.0);
        // fins and tail are thin: paler and see-through
        float fin = max(1.0 - body, tail * 0.8);
        c.a *= 1.0 - fin * 0.45;
        c.rgb = mix(c.rgb, c.rgb * 0.85 + vec3(0.06, 0.1, 0.12), fin * 0.5);
        // under the surface: lake colour, more with depth, and caustic light drifting over the fish
        c.rgb *= mix(vec3(0.74, 0.88, 0.92), vec3(0.46, 0.63, 0.7), depthK);
        // light from the ripples, fixed to the lake and drifting slowly, so it slides over the fish as it swims
        float ca = caustic(vW.xy * vec2(0.8, 1.9) + vec2(time * 0.12, -time * 0.08));
        c.rgb += ca * (0.12 - depthK * 0.05) * vec3(0.8, 0.95, 1.0) * c.a;
        c.a *= (0.9 - depthK * 0.3) * texture2D(shoreMask, lakeUV).r;
        if (c.a < 0.02) discard;
        gl_FragColor = c; ${OUT}
      }`,
    transparent: true, depthWrite: false, depthTest: false,
  });
  // each koi's soft shadow on the lake bed, a little below and to the right (the moon is up to the left)
  const koiShadowMat = (map) => new THREE.ShaderMaterial({
    uniforms: { shoreMask: { value: shoreMask }, map: { value: map }, depthK: { value: 0 } },
    vertexShader: koiVertex,
    fragmentShader: /* glsl */`
      uniform sampler2D map; uniform float depthK; varying vec2 vU, lakeUV; varying vec3 vW; uniform sampler2D shoreMask;
      void main() {
        // a blurry copy of the fish's outline (a small mipmap level), so it is one soft shape, not streaks
        float a = texture2D(map, vU, 3.5).a * texture2D(shoreMask, lakeUV).r;
        a *= (1.0 - smoothstep(0.32, 0.5, abs(vU.x - 0.5) * 2.0) * 0.6) * (0.42 - depthK * 0.2);
        if (a < 0.01) discard;
        gl_FragColor = vec4(0.02, 0.07, 0.09, a);
      }`,
    transparent: true, depthWrite: false, depthTest: false,
  });
  // Steer in the painting's lake coordinates. A mild foreshortening applies equally
  // to motion and the body, so a fish swimming toward us keeps its proportions.
  const TILT = 0.82, SEG = 32;
  // Quiet mode can hold the opening frame indefinitely. Space the silhouettes in the
  // painting, including their trailing bodies, even when the heads are at different depths.
  const starts = [];
  function startKoi(L, type) {
    // Compose three separate opening silhouettes: below the inn, by the
    // reflection and alongside the boardwalk. Subsequent strokes are free.
    const [homeU, homeV] = [[0.645, 0.79], [0.745, 0.766], [0.665, 0.884]][type];
    let best, score = -Infinity;
    for (let i = 0; i < 96; i++) {
      const d = floorDepth(homeV + (Math.random() - 0.5) * 0.056);
      const u = homeU + (Math.random() - 0.5) * 0.08;
      const v = uvOnLake(0, d)[1], x = (u - 0.5) * frameW(d), th = Math.random() * Math.PI * 2;
      if (!openWater(u, v) || !openWater(u + Math.cos(th) * L * 0.4 / frameW(d), v - Math.sin(th) * L * 0.4 * TILT / frameH(d))) continue;
      const line = [-0.72, -0.36, 0, 0.42, 0.84].map(f => [u - f * L * Math.cos(th) / frameW(d), v + f * L * Math.sin(th) * TILT / frameH(d)]);
      if (line.some(([s, t]) => t > 0.95 || t < 0.735 || !waterAt(s, t) || onRock(s + 0.012, t + 0.012))) continue;
      let gap = 0.105;
      for (const [s, t] of line) for (const [p, q] of starts) gap = Math.min(gap, Math.hypot((s - p) * ASPECT, t - q));
      gap -= 0.35 * Math.hypot((u - homeU) * ASPECT, v - homeV);
      if (gap > score) { best = { x, d, th, line }; score = gap; }
      if (gap > 0.10) break;
    }
    if (!best) {
      const d = floorDepth(homeV);
      return { x: (homeU - 0.5) * frameW(d), d, th: type === 1 ? Math.PI : 0 };
    }
    const { line, ...pose } = best;
    starts.push(...line);
    return pose;
  }
  const koi = [[0, 1.0], [1, 0.82], [2, 0.91]].map(([type, scale]) => {
    const tex = koiTex[type], aspect = tex.image.width / tex.image.height;
    const L = 1.86 * scale, W = L * aspect * 0.95;
    const pos = new Float32Array((SEG + 1) * 2 * 3), uv = [], idx = [];
    for (let i = 0; i <= SEG; i++) { uv.push(0, 1 - i / SEG, 1, 1 - i / SEG); if (i < SEG) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const mesh = new THREE.Mesh(g, koiMat(tex)); mesh.frustumCulled = false; mesh.renderOrder = 4; scene.add(mesh);
    const shadow = new THREE.Mesh(g, koiShadowMat(tex)); shadow.frustumCulled = false; shadow.renderOrder = 3.9;
    shadow.position.set(0.22 * scale, -0.28 * scale, 0); scene.add(shadow);
    const start = startKoi(L, type);
    const spine = new Float64Array(SEG).fill(start.th);
    return { mesh, shadow, pos, L, W, ...start, spine, sp: 0.7, turn: 0, amp: 1, beat: Math.random() * 6, lazy: Math.random() * 6, wander: Math.random() * 100, target: null };
  });
  const steerKoi = (K, dt, t) => {
    // wander, stay in the open water right of the boardwalk, keep apart, and come to food
    const [u, v] = uvOnLake(K.x, K.d);
    let want = K.th + Math.sin(t * 0.37 + K.wander) * 0.9 + Math.sin(t * 0.11 + K.wander * 2) * 0.6;
    const cx = (KOI_U[0] + KOI_U[1]) / 2, cv = (KOI_V[0] + KOI_V[1]) / 2;
    const outsideU = u < KOI_U[0] + 0.04 || u > KOI_U[1] - 0.04;
    const outsideV = v < KOI_V[0] + 0.02 || v > KOI_V[1] - 0.02;
    const fw = frameW(K.d), fh = frameH(K.d) / TILT;
    const wet = (a, r) => {
      const pu = u + Math.cos(a) * r / fw, pv = v - Math.sin(a) * r / fh;
      return pv > 0.743 && pv < KOI_V[1] && pu > 0.565 && openWater(pu, pv);
    };
    const clear = (a, r) => wet(a, r * 0.33) && wet(a, r * 0.66) && wet(a, r);   // every step along the line, so a thin rock can't be skipped
    const reach = K.L * 0.68, aground = !wet(K.th, 0);
    const feeding = K.target && t < K.target.until && !aground;
    let speedWant = 0.44 + 0.31 * (0.5 + 0.5 * Math.sin(t * 0.23 + K.wander));
    if (feeding || aground || outsideU || outsideV) {
      // Return along the nearest bank instead of pulling every fish to one point.
      const tu = feeding ? K.target.at[0] : (aground || outsideU ? cx : u + Math.cos(K.th) / fw);
      const tv = feeding ? K.target.at[1] : (aground || outsideV ? cv : v - Math.sin(K.th) / fh);
      const dx = (tu - u) * fw, dy = (v - tv) * fh;
      want = Math.atan2(dy, dx);
      if (feeding) {
        const dist = Math.hypot(dx, dy);
        speedWant = 0.34 + 0.96 * smooth(0.18, 1.6, dist);
        if (dist < 0.32) K.target = null;
      }
    } else want = K.th + (want - K.th) * (0.5 * K.sp / K.L);
    // Look ahead to the other fish's shoulders. Ease off the stroke and
    // pass to one side before the two painted silhouettes merge.
    const fx = Math.cos(K.th), fy = Math.sin(K.th);
    for (const O of koi) if (O !== K) {
      const [ou, ov] = uvOnLake(O.x, O.d);
      const ahead = (O.sp * 0.85 - 0.32 * O.L) * K.d / O.d;
      const dx = (ou - u) * fw + Math.cos(O.th) * ahead;
      const dy = (v - ov) * fh + Math.sin(O.th) * ahead;
      const along = fx * dx + fy * dy, across = fx * dy - fy * dx;
      if (along < -0.55 || along > 2.6 || Math.abs(across) > 1.25) continue;
      const yieldTo = smooth(-0.55, 0.05, along) * (1 - smooth(0.3, 2.6, along)) * (1 - smooth(0.15, 1.25, Math.abs(across)));
      want -= (across < 0 ? -1 : 1) * yieldTo * (feeding ? 0.8 : 1.65);
      speedWant *= 1 - 0.55 * yieldTo;
    }
    // the shore: if the way it is going, or the way it wants to go, runs onto rock, it takes the nearest
    // heading to the one it wants that stays in open water (food included: it noses along the edge instead)
    let shore = false;
    if (aground || !clear(K.th, reach) || !clear(want, reach)) {
      shore = true; let best = clear(want, reach) ? want : null;
      for (let k = 1; k <= 9 && best === null; k++) for (const sg of [1, -1]) { const a = want + sg * k * 0.35; if (clear(a, reach)) { best = a; break; } }
      want = best ?? Math.atan2((v - cv) * fh, (cx - u) * fw);
      speedWant = Math.min(speedWant, 0.43);
    }
    const diff = Math.atan2(Math.sin(want - K.th), Math.cos(want - K.th));
    const maxTurn = shore ? 1.04 : 0.87;
    const turnGoal = Math.max(-maxTurn, Math.min(maxTurn, diff * 1.8));
    K.turn += (turnGoal - K.turn) * (1 - Math.exp(-dt / (shore ? 0.16 : 0.29)));   // eases into a turn rather than snapping
    // a few beats, then a glide: it coasts on, slowing a little, instead of speeding up with a resting tail
    const glide = Math.sin(t * 0.29 + K.wander * 3) > 0.45 && !shore && !feeding;
    if (glide) speedWant *= 0.78;
    K.th += K.turn * dt; K.sp += (speedWant - K.sp) * (1 - Math.exp(-dt / (shore ? 0.25 : glide ? 1.3 : 0.55)));
    const nu = u + Math.cos(K.th) * K.sp * dt / fw;
    const nv = v - Math.sin(K.th) * K.sp * dt / fh;
    if (waterAt(nu, nv) && nv > 0.73 && nv < 0.96) {
      K.d = floorDepth(nv);
      K.x = (nu - 0.5) * frameW(K.d);
    } else K.sp *= Math.exp(-dt * 7);
    // A turn travels down the fish. Each joint follows the last, with little
    // lag through the skull and more through the flexible back and tail.
    // th is continuous across ±π, so there is no wrap when turning left.
    const lag = Math.min(1.9, K.L / (0.36 + K.sp));
    K.spine[0] = K.th;
    for (let i = 1; i < SEG; i++) {
      const tau = lag * (0.22 + 0.94 * smooth(0.08, 0.36, i / SEG)) / SEG;
      K.spine[i] += (K.spine[i - 1] - K.spine[i]) * dt / (dt + tau);
    }
    // beating harder when it hurries or turns, softly while it glides
    K.amp += ((glide ? 0.35 : 0.6 + 0.4 * Math.min(1, K.sp / 0.9)) - K.amp) * (1 - Math.exp(-dt * 1.2));
    K.beat += dt * (2.0 + K.sp * 2.6 + Math.abs(K.turn) * 1.2) * (0.55 + 0.45 * K.amp);
    K.lazy += dt * 0.7;   // a slow, uneven sway under the beat, so no two strokes look alike
  };
  const ang = new Float64Array(SEG), edge = new THREE.Vector3();
  const buildKoi = (K) => {
    // Add the stroke as a tangent angle, never a stretch of the painted skin.
    // The shoulders stay quiet while a slightly delayed beat fans the tail.
    const ds = K.L / SEG;
    // The inner edge must still advance when a tail beat coincides with a turn.
    const maxBend = 0.82 * ds / (K.W * 0.5);
    for (let i = 0; i < SEG; i++) {
      const f = (i + 0.5) / SEG;
      const flex = smooth(0.14, 1, f);
      ang[i] = K.spine[i] + K.amp * (0.028 + 0.43 * flex * f) * Math.sin(K.beat - 5.9 * f)
             + 0.034 * flex * Math.sin(K.lazy - 2.2 * f);
      if (i) ang[i] = THREE.MathUtils.clamp(ang[i], ang[i - 1] - maxBend, ang[i - 1] + maxBend);
    }
    // Put each edge back on the actual lake plane. The tail stays in the
    // water as the camera moves, instead of hovering at the head's depth.
    const fw = frameW(K.d), fh = frameH(K.d) / TILT;
    let [u, v] = uvOnLake(K.x, K.d);
    for (let i = 0; i <= SEG; i++) {
      const a = i === 0 ? ang[0] : i === SEG ? ang[SEG - 1] : (ang[i - 1] + ang[i]) * 0.5;
      const du = -Math.sin(a) * K.W * 0.5 / fw, dv = -Math.cos(a) * K.W * 0.5 / fh;
      for (let j = 0; j < 2; j++) {
        const side = j ? -1 : 1, d = floorDepth(v + side * dv);
        lakePt((u + side * du - 0.5) * frameW(d), d, edge).toArray(K.pos, i * 6 + j * 3);
      }
      if (i < SEG) { u -= Math.cos(ang[i]) * ds / fw; v += Math.sin(ang[i]) * ds / fh; }
    }
    K.mesh.material.uniforms.beat.value = K.beat;
    K.mesh.geometry.attributes.position.needsUpdate = true;
    K.mesh.material.uniforms.depthK.value = K.shadow.material.uniforms.depthK.value = Math.min(1, Math.max(0, (K.d - 16) / 16));
  };

  // --- Ripple rings on the water ----------------------------------------------------------------
  const ringMat = () => new THREE.ShaderMaterial({
    uniforms: { age: { value: 0 } },
    vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */`
      uniform float age; varying vec2 vU;
      void main() {
        float r = length(vU - 0.5) * 2.0, R = age;
        float a = (1.0 - smoothstep(0.0, 0.06, abs(r - R))) * (1.0 - age) * 0.55 + (1.0 - smoothstep(0.0, 0.05, abs(r - R * 0.6))) * (1.0 - age) * 0.25;
        gl_FragColor = vec4(vec3(0.75, 0.92, 0.95), a);
        ${OUT}
      }`,
    transparent: true, depthWrite: false,
  });
  const rings = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), ringMat()); m.visible = false; m.renderOrder = 4; scene.add(m); return { m, age: 1, life: 2 }; });
  const ripple = (u, v, size = 0.05, life = 2.2) => {
    const r = rings.find((x) => x.age >= 1); if (!r) return;
    const d = floorDepth(v); const s = size * frameW(d);
    r.m.position.copy(imgToWorld(u, v, d)); r.m.scale.set(s, s * 0.26, 1); r.age = 0; r.life = life; r.m.visible = true;
  };

  // --- Lake critters: a heron fishing in the shallows, a frog on its lily pad, a pair of mandarin ducks ---------
  // Each is a flat painted sprite whose origin is where it meets the water. u, v: that spot in the painting;
  // w: its width as a share of the painting's. The heron's art holds two poses side by side, standing and fishing.
  const CRITTERS = {
    heron: { file: 'critter-heron.png', u: 0.862, v: 0.655, w: 0.07, frames: 2, foot: 0.328 },
    frog:  { file: 'critter-frog.png',  u: 0.64,  v: 0.775, w: 0.04, foot: 0.5 },   // open water right of the bridge, clear of the opening text
    ducks: { file: 'critter-ducks.png', u: 0.30,  v: 0.648, w: 0.048, foot: 0.5 },
  };
  const critterTex = await Promise.all(Object.values(CRITTERS).map((c) => loadTexture(c.file, renderer)));
  const critters = {};
  Object.entries(CRITTERS).forEach(([id, c], k) => {
    const tex = critterTex[k], d = floorDepth(c.v), frames = c.frames ?? 1;
    const W = c.w * frameW(d), H = W * (tex.image.height / (tex.image.width / frames));
    const geo = new THREE.PlaneGeometry(W, H); geo.translate((0.5 - c.foot) * W, H / 2, 0);
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, frame: { value: 0 }, frames: { value: frames }, flip: { value: 1 }, puff: { value: 0 } },
      vertexShader: /* glsl */`
        uniform float flip, puff; varying vec2 vU;
        void main() {
          vU = uv;
          vec3 p = position;
          p.y *= 1.0 + puff * smoothstep(0.15, 0.6, uv.y) * (1.0 - smoothstep(0.6, 0.95, uv.y));   // a breath swells the middle
          p.x *= flip;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D map; uniform float frame, frames; varying vec2 vU;
        void main() {
          vec4 c = texture2D(map, vec2((vU.x + frame) / frames, vU.y));
          if (c.a < 0.02) discard;
          c.rgb *= vec3(0.86, 0.84, 0.9);                            // moonlit, a shade cooler than the lantern-lit cast
          gl_FragColor = c; ${OUT}
        }`,
      // the painted background is a bent surface; tested against it a critter can sink into it, so it is simply drawn
      // in order instead: over the lake and the koi, under the posts, bridge, lanterns and spirits, which all come later
      // two-sided, since swimming back the other way mirrors the sprite, which turns its face away from the camera
      transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat); mesh.position.copy(imgToWorld(c.u, c.v, d)); mesh.renderOrder = 4.6;
    scene.add(mesh);
    critters[id] = { mesh, mat, home: mesh.position.clone(), d, W, c };
  });
  const heron = { next: 6, strike: -10 };
  const ducks = { u: CRITTERS.ducks.u, dir: 1, wake: 0 };
  const DUCK_U = [0.282, 0.336];   // the open water below the waterfall, short of the bathhouse
  const stepCritters = (t, dt, live) => {
    const H = critters.heron, F = critters.frog, D = critters.ducks;
    if (!live) { H.mat.uniforms.frame.value = 0; F.mat.uniforms.puff.value = 0; return; }
    // the heron stands still a while, then dips its beak in after a fish and straightens up again
    if (t > heron.next) { heron.strike = t; heron.next = t + 9 + Math.random() * 10; }
    const s = t - heron.strike, down = s >= 0 && s < 1.6;
    H.mat.uniforms.frame.value = down ? 1 : 0;
    if (down && s < dt * 1.5) { const c = CRITTERS.heron; ripple(c.u + c.w * 0.57, c.v - 0.002, 0.03, 1.6); ripple(c.u + c.w * 0.57, c.v - 0.002, 0.018, 1.1); }
    H.mesh.position.y = H.home.y + (down ? 0 : Math.sin(t * 1.1) * H.W * 0.006);
    // the frog's throat puffs, and its pad rocks gently on the water
    F.mat.uniforms.puff.value = 0.035 * Math.max(0, Math.sin(t * 2.4)) ** 3;
    F.mesh.rotation.z = Math.sin(t * 0.8) * 0.025; F.mesh.position.y = F.home.y + Math.sin(t * 0.9) * F.W * 0.01;
    // the ducks paddle slowly one way, then turn round and come back, leaving a small wake
    ducks.u += ducks.dir * dt * 0.0035;
    if (ducks.u > DUCK_U[1] || ducks.u < DUCK_U[0]) { ducks.dir *= -1; ducks.u = Math.min(DUCK_U[1], Math.max(DUCK_U[0], ducks.u)); }
    const c = CRITTERS.ducks, p = imgToWorld(ducks.u, c.v + Math.sin(t * 0.5) * 0.004, D.d);
    D.mesh.position.set(p.x, p.y + Math.sin(t * 1.7) * D.W * 0.012, p.z);
    D.mesh.rotation.z = Math.sin(t * 1.3) * 0.03; D.mat.uniforms.flip.value = ducks.dir;
    ducks.wake -= dt;
    if (ducks.wake < 0) { ducks.wake = 1.4; ripple(ducks.u - ducks.dir * c.w * 0.3, c.v, 0.04, 2.4); }
  };

  // --- Cranes crossing the sky (crane.js) ------------------------------------------------------
  // Their path dips to the top roof, so they're drawn over the bathhouse layer (order 2) rather than behind it:
  // behind it, the roof painted over a bird mid-crossing. Still under the boardwalk, lanterns and spirits.
  const cranes = makeCranes({ scene, tex: craneTex, toWorld: imgToWorld, frameW, flock: [[0, 0.075, 0.11, 56], [1.6, 0.125, 0.085, 58]], order: 2.5 });

  // --- Fireflies --------------------------------------------------------------------------------
  const N = 150, ffPos = new Float32Array(N * 3), ffSeed = new Float32Array(N), ffHome = [];
  for (let k = 0; k < N; k++) {
    const d = 15 + Math.random() * 36;
    const vFloor = Math.min(1.05, VH - 0.02 + 7.2 / d);
    const u = Math.random() * 1.2 - 0.1, v = vFloor - Math.random() * 0.22;
    const p = imgToWorld(u, v, d); ffHome.push(p); ffSeed[k] = Math.random();
    ffPos.set([p.x, p.y, p.z], k * 3);
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  ffGeo.setAttribute('seed', new THREE.BufferAttribute(ffSeed, 1));
  const ffMat = fireflyMaterial(300 * renderer.getPixelRatio());
  const ff = new THREE.Points(ffGeo, ffMat); ff.renderOrder = 50; scene.add(ff);
  const ffOff = ffHome.map(() => new THREE.Vector3());

  // --- Maple leaves drifting down from the corner trees -----------------------------------------
  const leafTex = leafTexture();
  const leafColors = [0xe2432c, 0xf07a32, 0xc8322a, 0xf6a03c];
  const leaves = Array.from({ length: 22 }, (_, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: leafTex, color: leafColors[k % 4], transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.renderOrder = 45; scene.add(m);
    const L = { m, t: -Math.random() * 12 };
    return L;
  });
  const spawnLeaf = (L) => {
    const right = Math.random() < 0.6;
    L.u = right ? 0.72 + Math.random() * 0.28 : Math.random() * 0.22; L.v = 0.02 + Math.random() * 0.25;
    L.d = 20 + Math.random() * 14; L.t = 0; L.speed = 0.035 + Math.random() * 0.03; L.spin = (Math.random() - 0.5) * 3; L.ph = Math.random() * 6;
    const s = (0.008 + Math.random() * 0.006) * frameW(L.d); L.m.scale.set(s, s, 1);
  };
  leaves.forEach((L) => { spawnLeaf(L); L.t = Math.random() * 14; });

  // --- Dragonflies: hover, then dart somewhere new -----------------------------------------------
  const dfTex = dragonflyTexture();
  const dragonflies = [[0.18, 0.7], [0.7, 0.8]].map(([u, v], k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: dfTex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.renderOrder = 44; scene.add(m);
    const D = { m, home: [u, v], at: [u, v], from: [u, v], to: [u, v], k: 1, wait: 1 + k, head: 0 };
    return D;
  });
  const dfStep = (D, dt, t) => {
    if (D.k < 1) D.k = Math.min(1, D.k + dt / 0.45);
    else if ((D.wait -= dt) < 0) {
      D.from = D.at.slice(); D.k = 0; D.wait = 0.6 + Math.random() * 2.2;
      D.to = [Math.min(0.97, Math.max(0.03, D.home[0] + (Math.random() - 0.5) * 0.22)), Math.min(0.97, Math.max(0.6, D.home[1] + (Math.random() - 0.5) * 0.14))];
      D.head = Math.atan2(-(D.to[1] - D.from[1]), D.to[0] - D.from[0]) - Math.PI / 2;
    }
    const e = 1 - Math.pow(1 - D.k, 3);
    D.at = [D.from[0] + (D.to[0] - D.from[0]) * e + Math.sin(t * 7 + D.home[0] * 9) * 0.0015, D.from[1] + (D.to[1] - D.from[1]) * e + Math.sin(t * 5.3) * 0.0012];
    const d = floorDepth(D.at[1] + 0.03), s = 0.018 * frameW(d);
    D.m.position.copy(imgToWorld(D.at[0], D.at[1], d)); D.m.position.y += s * 0.6;
    D.m.rotation.set(-1.0, 0, D.head);   // tilted toward the camera so it reads as seen from above
    D.m.scale.set(s * (0.85 + 0.15 * Math.sin(t * 60)), s, 1);
  };

  // --- Camera ------------------------------------------------------------------------------------
  let viewAspect = 1;
  const resize = () => {
    const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); viewAspect = w / h; camera.aspect = viewAspect;
  };
  resize(); addEventListener('resize', resize);

  const lerpStops = (S, s) => {
    const i = Math.min(S.length - 2, Math.max(0, Math.floor(s))), t = Math.min(1, Math.max(0, s - i));
    const e = t * t * (3 - 2 * t), a = S[i], b = S[i + 1];
    const low = (a.low ?? 0) + ((b.low ?? 0) - (a.low ?? 0)) * e;
    const off = (a.off ?? 0.22) + ((b.off ?? 0.22) - (a.off ?? 0.22)) * e;   // how far the subject sits from the card's side
    const nu = (a.nu ?? a.u) + ((b.nu ?? b.u) - (a.nu ?? a.u)) * e;
    return { u: a.u + (b.u - a.u) * e, nu, v: a.v + (b.v - a.v) * e, z: a.z + (b.z - a.z) * e, side: a.side + (b.side - a.side) * e, low, off };
  };
  const MAP_STOPS = mapStops(api.projects.length);
  const look = new THREE.Vector3();
  const placeCamera = (time) => {
    const k = lerpStops(MAP_STOPS, api.stop), p = api.pointer;
    const wide = viewAspect > 1.1;
    const z = k.z;
    // how much of the painting is in view at this zoom; on tall screens show more width and let sky and water run past the edges
    const hFrac = Math.max(Math.min(1, ASPECT / viewAspect) / MARGIN, 0.3 * ASPECT / viewAspect);
    const aw = hFrac * viewAspect / ASPECT / z, ah = hFrac / z;
    // narrow screens stack the card over the scene: most cards sit low, so aim high; a lantern's card sits at the top, so put the lantern low
    let u = wide ? k.u + k.side * aw * k.off : k.nu, v = k.v + (wide ? 0 : ah * (0.12 - 0.34 * k.low));
    const entrance = 1 - smooth(0, 1, api.stop);
    u += (wide ? -0.017 : 0.053) * entrance;
    if (wide) v -= 0.019 * entrance;
    u = Math.min(0.975 - aw / 2, Math.max(aw / 2 + 0.025, u));
    // never show below the painting's bottom edge; on tall screens let the sky run past the top instead
    const vLo = ah / 2 - (wide ? 0 : 0.2), vHi = 0.99 - ah / 2;
    v = vLo > vHi ? vHi : Math.min(vHi, Math.max(vLo, v));
    const D = Math.min(HOUSE_D, floorDepth(v + 0.05));
    const P = imgToWorld(u, v, D);
    const dolly = Math.min(5.5, D * (1 - 1 / z) * 0.4);
    const drift = new THREE.Vector3(Math.sin(time * 0.13) * 0.22, Math.sin(time * 0.17) * 0.08, 0);
    camera.position.set(P.x * 0.1 + p.x * 0.4 + drift.x, P.y * 0.05 - p.y * 0.18 + drift.y, -dolly);
    look.copy(P); camera.lookAt(look);
    // cover the viewport with the painting, then zoom the rest of the way with the lens
    const coverTan = T * hFrac;
    const dist = camera.position.distanceTo(P);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(coverTan * D / (z * dist)));
    camera.updateProjectionMatrix();
  };

  // --- The places: one is built when its address is opened, and freed when you leave -----------------
  let place = null, placeKey = null;
  const nextOf = (key) => { const i = api.projects.findIndex((p) => p.key === key); return api.projects[(i + 1) % api.projects.length]; };
  const cfgFor = (key) => {
    const p = api.projects.find((x) => x.key === key), base = PLACE_SCENES[placeOf(p)], next = nextOf(key);
    const hotspots = (base.hotspots || []).map((h) => h.to === 'next' ? { ...h, to: next.key, label: `Next lantern: ${next.title}`, sub: PLACES[placeOf(next)].name, color: next.color }
      : h.to === 'map' ? { label: 'Back to the bridge', sub: 'The lake', ...h } : { color: p.color, ...h });
    return { ...base, id: placeOf(p), hotspots, project: p };
  };
  const preload = (key) => { if (key && key !== 'map') preloadPlace(cfgFor(key), renderer).catch(() => {}); };
  async function setView(view) {
    label.show(null); hoverSpot = hoverLantern = null; canvas.style.cursor = '';
    if (view === 'map') {
      bridgeLanterns.forEach((L) => { L.launch = null; });
      if (place) { place.dispose(); place = null; placeKey = null; }
      return;
    }
    if (placeKey === view) return;
    const cfg = cfgFor(view), next = await createPlace(renderer, api, cfg);
    place?.dispose(place.cfg.id === cfg.id); place = next; placeKey = view;
  }

  // --- Picking: spirits give tokens, lanterns and scenery lead to places, the water feeds the koi ----
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const hits = Object.values(cast).map((c) => c.mesh.children[0]);
  const aim = (e) => { ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); return ndc; };
  const pickMap = (e) => {
    aim(e);
    const h = ray.intersectObjects(hits, false)[0]; if (h) return { spirit: h.object.userData.id };
    const l = ray.intersectObjects(lanternHits, false)[0]; if (l) { const L = bridgeLanterns.find((x) => x.p.key === l.object.userData.lantern); return { lantern: L, spot: { id: 'lantern-' + L.p.key, label: L.p.title, sub: `${L.p.field} · ${PLACES[placeOf(L.p)].name}`, to: L.p.key } }; }
    const s = ray.intersectObjects(mapSpots.meshes, false)[0]; if (s) return { spot: mapSpots.byId(s.object.userData.spot) };
    return null;
  };
  const pickAny = (e) => (api.view === 'map' ? pickMap(e) : (place ? place.pickAt(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1) : null));
  const label = hotLabel();
  let hoverSpot = null, hoverLantern = null;
  addEventListener('pointermove', (e) => {
    if (e.target !== canvas) { label.show(null); hoverSpot = hoverLantern = null; place?.hover(null); return; }
    const h = pickAny(e);
    canvas.style.cursor = h ? 'pointer' : '';
    hoverSpot = h?.spot && !h.lantern ? h.spot.id : null; hoverLantern = h?.lantern?.p.key ?? null;
    if (api.view !== 'map') place?.hover(h?.spot ?? null);
    label.show(h?.spot ?? null, e.clientX, e.clientY);
    if (h?.spot?.to && h.spot.to !== 'map' && !String(h.spot.to).startsWith('step:')) preload(h.spot.to);
  }, { passive: true });
  const lakeHit = new THREE.Vector3();
  addEventListener('click', (e) => {
    if (e.target !== canvas) return;
    const h = pickAny(e);
    if (h?.spirit) { api.pick(h.spirit); return; }
    if (h?.lantern) { label.show(null); api.open(h.lantern.p.key); return; }
    if (h?.spot) { label.show(null); api.act(h.spot); return; }
    if (api.view !== 'map') return;
    // tapping the water drops a crumb: a ripple, and the nearest koi swim over to it
    aim(e);
    if (!ray.ray.intersectPlane(lakePlane, lakeHit)) return;
    const x = lakeHit.x, d = -lakeHit.z, [u, v] = uvOnLake(x, d);
    if (u < KOI_U[0] - 0.03 || u > KOI_U[1] || v < KOI_V[0] - 0.02 || v > 1) return;
    ripple(u, v, 0.05); ripple(u, v, 0.03, 1.4);
    const fw = frameW(d), fh = frameH(d) / TILT;
    koi.map(K => {
      const [ku, kv] = uvOnLake(K.x, K.d);
      return [Math.hypot((ku - u) * fw, (kv - v) * fh), K];
    }).sort((a, b) => a[0] - b[0]).slice(0, 3).forEach(([, K], i) => {
      K.target = { at: [u + (i - 1) * 0.52 / fw, v - (i % 2) * 0.45 / fh], until: api.time + 4 + i };
    });
  });

  // --- Steam: rises over the screen between the map and a place ---------------------------------------
  const steamScene = new THREE.Scene(), steamCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const steamMat = new THREE.ShaderMaterial({
    uniforms: { amount: { value: 0 }, time: { value: 0 }, aspect: { value: 1 } },
    vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float amount, time, aspect; varying vec2 vU; ${NOISE}
      void main() {
        vec2 p = vec2(vU.x * aspect, vU.y);
        float n = fbm(p * 2.2 + vec2(0.0, -time * 0.35)) * 0.65 + fbm(p * 5.0 + vec2(time * 0.1, -time * 0.7)) * 0.35;
        float rise = (1.0 - vU.y) * 0.35;   // the steam comes up from below first
        float a = clamp((n * 0.9 + rise + amount * 1.6 - 1.05) * 3.0, 0.0, 1.0) * smoothstep(0.0, 0.12, amount);
        vec3 c = mix(vec3(0.56, 0.54, 0.72), vec3(0.93, 0.91, 0.97), n) + vec3(0.14, 0.07, 0.0) * (1.0 - vU.y) * 0.5;
        gl_FragColor = vec4(c, a); ${OUT}
      }`,
    transparent: true, depthTest: false, depthWrite: false,
  });
  steamScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), steamMat));
  const drawSteam = () => {
    const a = api.steam || 0; if (a <= 0.001) return;
    steamMat.uniforms.amount.value = a; steamMat.uniforms.time.value = performance.now() / 1000; steamMat.uniforms.aspect.value = innerWidth / innerHeight;
    renderer.autoClear = false; renderer.render(steamScene, steamCam); renderer.autoClear = true;
  };

  // --- Frame loop ----------------------------------------------------------------------------------
  let rippleClock = 0;
  const tmp = new THREE.Vector3(), closest = new THREE.Vector3();
  let preloaded = -1;
  function render(dt) {
    if (api.view !== 'map') {
      if (place) place.render(dt); else renderer.clear();
      drawSteam(); return;
    }
    const t = api.time; const live = !api.quiet;
    uniforms.time.value = t;
    placeCamera(t);
    stepRunners(t, live);

    // the project lanterns: the one you are walking past lights up; a clicked one lifts away
    const now = performance.now() / 1000;
    bridgeLanterns.forEach((L, j) => {
      const focus = Math.max(0, 1 - Math.abs(api.stop - (2 + L.k)) * 1.3);
      L.hover += ((hoverLantern === L.p.key ? 1 : 0) - L.hover) * (1 - Math.exp(-dt * 10));
      L.lit += (Math.max(focus, L.hover) - L.lit) * (1 - Math.exp(-dt * 6));
      L.mesh.material.uniforms.lit.value = L.lit;
      L.glow.material.opacity = (0.26 + 0.2 * L.lit) * (0.92 + 0.08 * Math.sin(t * 5 + L.k));   // lighting up is a gentle lift, not a flare
      L.pool.material.opacity = 0.1 + 0.1 * L.lit;
      const breathe = 0.5 + 0.5 * Math.sin(t * 0.9 + L.k * 2.1);
      L.aura.material.opacity = (0.15 + 0.1 * breathe) * (1 + 0.3 * L.lit); L.aura.scale.setScalar(L.h * (3.6 + breathe * 0.6 + L.lit * 0.4));
      if (L.launch !== null) {
        const k = Math.min(1, (now - L.launch) / 1.1), e = k * k;
        L.pivot.position.set(L.home.x * (1 - e * 0.6), L.home.y + e * 2.4, L.home.z + e * L.s.d * 0.35);
        L.pivot.rotation.z = Math.sin(k * 9) * 0.12 * (1 - k);
        L.glow.material.opacity = 0.8; L.glow.scale.setScalar(L.h * (2.6 + e * 3));
      } else {
        // hover: a slow bob and drift, and a lazy tilt, never in step with the others
        const bob = live ? Math.sin(t * 0.85 + L.k * 1.9) * 0.09 + Math.sin(t * 0.37 + L.k * 2.7) * 0.05 : 0;
        L.pivot.position.set(L.home.x + (live ? Math.sin(t * 0.31 + L.k * 1.3) * L.h * 0.06 : 0), L.home.y + bob * L.h, L.home.z);
        L.glow.scale.setScalar(L.h * (2.3 + L.lit * 0.5));
        L.pivot.rotation.z = live ? Math.sin(t * 0.7 + L.k * 1.9) * 0.05 + Math.sin(t * 0.29 + L.k) * 0.025 : 0;
      }
      L.glow.getWorldPosition(lampPos);
      for (let m = 0; m < BM; m++) {
        // each spark loops: born low on the lantern, spirals up past its top, fades as it goes
        const q = j * BM + m, sd = bmSeed[q], life = 2.6 + sd * 1.6, age = ((t + sd * 17) % life) / life;
        const a = t * (1.2 + sd) * (sd > 0.5 ? 1 : -1) + sd * 40, r = L.h * (0.18 + 0.32 * age) * (0.7 + 0.3 * Math.sin(sd * 31));
        bmPos[q * 3] = lampPos.x + Math.cos(a) * r; bmPos[q * 3 + 1] = lampPos.y - L.h * 0.3 + age * L.h * 1.6; bmPos[q * 3 + 2] = lampPos.z + Math.sin(a) * r * 0.5 + 0.05;
        bmFade[q] = Math.sin(age * Math.PI) * (0.5 + 0.5 * L.lit + 0.3 * Math.sin(t * 6 + sd * 50));
      }
    });
    bmGeo.attributes.position.needsUpdate = true; bmGeo.attributes.fade.needsUpdate = true;
    mapSpots.update(t, hoverSpot, live);
    // start fetching the place of the lantern you are walking past
    const near = Math.round(api.stop) - 2;
    if (near >= 0 && near < bridgeLanterns.length && near !== preloaded) { preloaded = near; preload(bridgeLanterns[near].p.key); }

    lanterns.forEach((L, j) => {
      L.glow.getWorldPosition(lampPos);
      for (let m = 0; m < MOTHS; m++) {
        const q = j * MOTHS + m, sd = mothSeed[q], a = t * (1.6 + sd * 1.4) * (sd > 0.5 ? 1 : -1) + sd * 40, r = L.h * (0.32 + 0.22 * Math.sin(t * 2.7 + sd * 9));
        mothPos[q * 3] = lampPos.x + Math.cos(a) * r + Math.sin(t * 9 + sd * 30) * L.h * 0.03;
        mothPos[q * 3 + 1] = lampPos.y + Math.sin(a * 1.3) * r * 0.8 + Math.sin(t * 11 + sd * 20) * L.h * 0.04;
        mothPos[q * 3 + 2] = lampPos.z + Math.sin(a) * r * 0.6;
      }
    });
    mothGeo.attributes.position.needsUpdate = true; mothMat.uniforms.time.value = t * 3;
    lanterns.forEach((L) => { L.pivot.rotation.z = Math.sin(t * 1.25 + L.phase) * 0.045 + Math.sin(t * 0.47 + L.phase) * 0.025; L.glow.material.opacity = 0.45 + 0.12 * Math.sin(t * 5 + L.phase) + 0.05 * Math.sin(t * 13); });
    glows.forEach(({ g, o, k }) => { g.material.opacity = o * (0.85 + 0.15 * Math.sin(t * (1.3 + k * 0.4) + k)); });

    for (const [id, c] of Object.entries(cast)) {
      const u = c.mesh.material.uniforms; u.time.value = t;
      const [hop, sq] = reaction(t - c.tapped); u.hop.value = hop; u.squash.value = sq;
      u.glow.value = api.found.has(id) ? 1 : 0;
      if (u.blinkMap.value) u.blink.value = live ? c.blink(t) : 0;
      // lean toward the cursor, more when it is close
      tmp.copy(c.mesh.position).project(camera);
      const dx = api.pointer.x - tmp.x, near = Math.exp(-(dx * dx + (api.pointer.y + tmp.y) ** 2) * 6);
      c.lean += ((live ? Math.max(-1, Math.min(1, dx * 2)) * (0.3 + near) : 0) - c.lean) * Math.min(1, dt * 3);
      u.lean.value = c.lean;
      c.halo.material.opacity = api.found.has(id) ? 0.32 + 0.1 * Math.sin(t * 2.2 + c.d) : 0;
      c.halo.position.set(c.mesh.position.x, c.mesh.position.y + c.size * (0.45 + u.hop.value * 0.32), c.mesh.position.z - 0.05);
    }
    // the flame spirit leans toward the cursor
    const wp = cast.wisp; wp.mesh.position.set(wp.home.x + api.pointer.x * 1.1 + Math.sin(t * 0.7) * 0.5, wp.home.y - api.pointer.y * 0.5 + Math.sin(t * 1.1) * 0.3, wp.home.z);
    wispGlow.position.copy(wp.mesh.position).add(tmp.set(0, wp.size * 0.45, 0.1)); wispGlow.material.opacity = 0.45 + 0.15 * Math.sin(t * 6);
    const fx = cast.fox; foxFire.forEach((g, k) => { const a = t * 1.2 + k * 2.09; g.position.set(fx.home.x + Math.cos(a) * fx.size * 0.55, fx.home.y + fx.size * (0.55 + 0.12 * Math.sin(a * 1.7)), fx.home.z + Math.sin(a) * 1.2); g.material.opacity = 0.55 + 0.35 * Math.sin(t * 7 + k); });

    koi.forEach((K) => { if (live) steerKoi(K, Math.min(dt, 0.05), t); buildKoi(K); });
    if (live) dragonflies.forEach((D) => dfStep(D, Math.min(dt, 0.05), t));
    rings.forEach((r) => { if (r.age < 1) { r.age = Math.min(1, r.age + dt / r.life); r.m.material.uniforms.age.value = r.age; r.m.visible = r.age < 1; } });
    stepCritters(t, dt, live);
    if (live) {
      rippleClock -= dt;
      if (rippleClock < 0) {
        rippleClock = 0.5 + Math.random() * 0.6;
        const pick = Math.random();
        if (pick < 0.25) ripple(CAST.kappa.u, CAST.kappa.v - 0.01, 0.07);
        else if (pick < 0.45) ripple(CAST.yuzu.u, CAST.yuzu.v, 0.07);
        else if (pick < 0.7) { const K = koi[Math.floor(Math.random() * koi.length)]; const [u, v] = uvOnLake(K.x, K.d); ripple(u, v, 0.04); }
        else ripple(0.15 + Math.random() * 0.75, 0.6 + Math.random() * 0.38, 0.03 + Math.random() * 0.03, 2.8);
      }
    }

    cranes.update(t, dt, live);

    // fireflies wander, and drift toward the cursor's ray
    ndc.set(api.pointer.x, -api.pointer.y); ray.setFromCamera(ndc, camera);
    for (let k = 0; k < N; k++) {
      const h = ffHome[k], s = ffSeed[k], o = ffOff[k];
      const wx = Math.sin(t * (0.3 + s * 0.4) + s * 20) * 1.1, wy = Math.sin(t * (0.5 + s * 0.3) + s * 9) * 0.45, wz = Math.cos(t * 0.25 + s * 13) * 1.0;
      tmp.set(h.x + wx, h.y + wy, h.z + wz);
      ray.ray.closestPointToPoint(tmp, closest);
      const dist = closest.distanceTo(tmp);
      if (live && dist < 5) o.lerp(closest.sub(tmp).multiplyScalar(0.55 * (1 - dist / 5)), 0.04); else o.multiplyScalar(0.97);
      ffPos[k * 3] = tmp.x + o.x; ffPos[k * 3 + 1] = tmp.y + o.y; ffPos[k * 3 + 2] = tmp.z + o.z;
    }
    ffGeo.attributes.position.needsUpdate = true; ffMat.uniforms.time.value = t;

    leaves.forEach((L) => {
      if (live) L.t += dt;
      const v = L.v + L.t * L.speed, u = L.u + Math.sin(L.t * 1.3 + L.ph) * 0.02 - L.t * 0.004;
      const p = imgToWorld(u, v, L.d); L.m.position.copy(p);
      L.m.rotation.set(Math.sin(L.t * 2 + L.ph) * 0.9, L.t * 0.6, L.t * L.spin);
      const fade = 1 - smooth(0.62, 0.8, v); L.m.material.opacity = fade * Math.min(1, L.t * 2);
      if (v > 0.8) spawnLeaf(L);
    });

    renderer.render(scene, camera);
    drawSteam();
  }

  const proj = new THREE.Vector3();
  return {
    render,
    setView,
    mapStopCount: MAP_STOPS.length,
    launch(key) { const L = bridgeLanterns.find((x) => x.p.key === key); if (!api.quiet && L && L.launch === null) L.launch = performance.now() / 1000; },
    react(id) {
      if (api.view !== 'map') { place?.react(id); return; }
      const c = cast[id]; if (!c) return;
      c.tapped = api.time;
      if (api.quiet) c.tapped = -10;
      const src = CAST[id]; if (src.mode === MODES.water) { ripple(src.u, src.v - 0.01, 0.1, 1.6); ripple(src.u, src.v - 0.01, 0.06, 1.2); }
    },
    // a point of the current place's painting -> screen position (null on the map)
    projectUV(u, v) { return api.view !== 'map' ? place?.projectUV(u, v) ?? null : null; },
    // a bridge lantern -> screen position (map only)
    projectLantern(key) {
      const L = bridgeLanterns.find((x) => x.p.key === key); if (!L || api.view !== 'map') return null;
      // the middle of the lantern's body, where it hangs in the world now (the mesh sits inside a swaying pivot)
      L.mesh.localToWorld(proj.set(0, -L.mesh.geometry.parameters.height * 0.54, 0)).project(camera);
      return { x: (proj.x + 1) / 2 * innerWidth, y: (1 - proj.y) / 2 * innerHeight, visible: Math.abs(proj.x) < 1 && Math.abs(proj.y) < 1 && proj.z < 1 };
    },
    project(id) {
      if (api.view !== 'map') return place?.project(id) ?? null;
      const c = cast[id]; if (!c) return null;
      proj.copy(c.mesh.position); proj.y += c.size * 0.92; proj.project(camera);
      return { x: (proj.x + 1) / 2 * innerWidth, y: (1 - proj.y) / 2 * innerHeight, visible: Math.abs(proj.x) < 1 && Math.abs(proj.y) < 1 && proj.z < 1 };
    },
  };
}
