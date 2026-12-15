// Painted characters as deformable sprites, shared by the 2.5D and 3D scenes.
// One painted pose each, so life comes from the mesh: breathing anchored at the feet,
// floating, bobbing at a waterline, a crane's wingbeat, and a hop on tap. On top of that every
// character has a few "parts" (a tail, arms, a leaf, a flame tip) that move on their own,
// leans toward the cursor, and blinks by swapping in a painted eyes-closed frame.
import * as THREE from 'three';

export const ART = '../art/';
export const MODES = { stand: 0, float: 1, water: 2, koi: 3, crane: 4 };

const loader = new THREE.TextureLoader();
export function loadTexture(file, renderer) {
  return new Promise((ok, fail) => loader.load(ART + file, (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    ok(t);
  }, undefined, fail));
}

const vertex = /* glsl */`
  uniform float time, phase, mode, hop, squash, lean, anchorY, nParts, waterline;
  uniform vec4 pA[4], pB[4], pC[4];   // part: centre + radii | pivot + amplitude + speed | phase, kind
  varying vec2 vUv; varying float vBob;
  #include <fog_pars_vertex>
  void main() {
    vUv = uv; vBob = 0.0;
    vec3 p = position;            // plane 1 x 1, feet at y = 0 (anchor set by the caller)
    float t = time + phase;
    float y01 = uv.y;
    float br = sin(t * 2.1) * 0.022;
    vec2 base = vec2(uv.x - 0.5, uv.y - anchorY);
    for (int i = 0; i < 4; i++) {
      if (float(i) >= nParts) break;
      float w = 1.0 - smoothstep(0.55, 1.0, length((uv - pA[i].xy) / pA[i].zw));
      float kind = pC[i].y, s = sin(t * pB[i].w + pC[i].x), s2 = sin(t * pB[i].w * 2.3 + pC[i].x * 1.7);
      vec2 pv = vec2(pB[i].x - 0.5, pB[i].y - anchorY);
      if (kind < 0.5) {               // swing around a pivot (tails, arms, leaves, ears)
        float a = (s * 0.8 + s2 * 0.2) * pB[i].z * w;
        p.xy = pv + mat2(cos(a), sin(a), -sin(a), cos(a)) * (p.xy - pv);
      } else if (kind < 1.5) {        // flicker: a wave climbing up the part (flames, steam)
        p.x += sin(t * pB[i].w - uv.y * 16.0 + pC[i].x) * pB[i].z * w * smoothstep(pB[i].y, pB[i].y + 0.25, uv.y);
        p.y += s2 * pB[i].z * 0.4 * w;
      } else {                        // bounce: a part hops on its own beat
        float b = abs(sin(t * pB[i].w * 0.5 + pC[i].x));
        p.y += b * pB[i].z * w; p.x += (p.x - pv.x) * (1.0 - b) * 0.06 * w;
      }
    }
    p.x += lean * 0.06 * max(0.0, base.y) * max(0.0, base.y);
    if (mode < 0.5) {             // stand: breathe from the feet, lean a little
      p.y *= 1.0 + br; p.x *= 1.0 - br * 0.7;
      p.x += sin(t * 0.8) * 0.018 * y01 * y01;
    } else if (mode < 1.5) {      // float: drift and sway, softer breathing
      p.y += sin(t * 1.5) * 0.045;
      p.x += sin(t * 1.1 + y01 * 2.0) * 0.02 * y01;
      p.y *= 1.0 + br * 0.6;
    } else if (mode < 2.5) {      // water: bob and rock at the surface; the surface itself stays still
      float wl = waterline > 0.0 ? waterline : 0.3;
      float a = sin(t * 0.9) * 0.05;
      p.xy = mat2(cos(a), -sin(a), sin(a), cos(a)) * (p.xy - vec2(0.0, wl)) + vec2(0.0, wl);
      vBob = sin(t * 1.3) * 0.022;
      p.y += vBob;
    } else if (mode < 3.5) {      // koi: travelling wave down the body, head is the low end of the image
      float b = smoothstep(0.25, 1.0, y01);
      p.x += sin(t * 6.0 - y01 * 6.0) * 0.08 * b * b + sin(t * 1.3) * 0.02;
    } else {                      // crane: wings above the body line flap
      float w = smoothstep(0.5, 0.85, y01);
      float f = 0.5 + 0.5 * sin(t * 3.4);
      p.y = mix(p.y, 0.5 + (p.y - 0.5) * (0.25 + 0.75 * f), w);
      p.y += (1.0 - f) * 0.04;
    }
    p.y *= 1.0 - squash * 0.22; p.x *= 1.0 + squash * 0.16;   // tap: squash then hop
    p.y += hop * 0.32;
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const fragment = /* glsl */`
  uniform sampler2D map, blinkMap;
  uniform float time, phase, glow, waterline, opacity, blink;
  uniform vec4 blinkRect;
  uniform vec3 tint;
  varying vec2 vUv; varying float vBob;
  #include <fog_pars_fragment>
  void main() {
    // under the water the picture wavers sideways, as seen through the surface
    float wl = waterline - vBob + sin(vUv.x * 21.0 + time * 1.7 + phase) * 0.006 + sin(vUv.x * 47.0 - time * 2.9) * 0.0025;
    float under = waterline > 0.0 ? 1.0 - smoothstep(wl - 0.008, wl + 0.008, vUv.y) : 0.0;
    vec2 uv = vUv + vec2(sin(vUv.y * 60.0 + time * 2.2 + phase) * 0.006 * under, 0.0);
    vec4 c = texture2D(map, uv);
    if (blink > 0.0) {            // eyes only: the closed-eye frame is used inside a soft box around the eyes
      vec2 e = smoothstep(blinkRect.xy, blinkRect.xy + 0.02, vUv) * (1.0 - smoothstep(blinkRect.zw - 0.02, blinkRect.zw, vUv));
      c = mix(c, texture2D(blinkMap, uv), blink * e.x * e.y);
    }
    if (waterline > 0.0) {        // below the surface: lake-coloured, fading with depth; a wet lip and a soft shadow at the line
      float deep = clamp((wl - vUv.y) / 0.16, 0.0, 1.0);
      c.rgb = mix(c.rgb, c.rgb * vec3(0.22, 0.42, 0.46) + vec3(0.03, 0.09, 0.1), under * (0.7 + 0.3 * deep));
      c.a *= 1.0 - under * (0.45 + 0.55 * deep);
      float lip = exp(-pow((vUv.y - wl - 0.004) / 0.006, 2.0));
      float shade = exp(-pow((vUv.y - wl - 0.022) / 0.02, 2.0)) * (1.0 - under);
      c.rgb *= 1.0 - shade * 0.28;   // the fruit is darker just above the water, where it is wet
      c.rgb += lip * vec3(0.6, 0.85, 0.9) * 0.4 * step(0.2, c.a);
    }
    c.rgb *= tint;
    c.rgb += glow * vec3(0.4, 0.7, 0.9) * (0.035 + 0.02 * sin(time * 3.0)) * c.a;
    c.a *= opacity;
    if (c.a < 0.02) discard;
    gl_FragColor = c;
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

export function spriteMaterial(map, { mode = 0, phase = Math.random() * 10, waterline = -1, tint = 0xffffff, opacity = 1, fog = false, parts = [], anchorY = 0 } = {}) {
  // parts are given in image coordinates (x right, y DOWN, 0..1) and turned into uv here
  const vec = () => Array.from({ length: 4 }, () => new THREE.Vector4());
  const A = vec(), B = vec(), C = vec();
  const KIND = { swing: 0, flicker: 1, bounce: 2 };
  parts.slice(0, 4).forEach((q, i) => {
    A[i].set(q.at[0], 1 - q.at[1], q.r[0], q.r[1]);
    const pv = q.pivot || q.at; B[i].set(pv[0], 1 - pv[1], q.amp, q.speed);
    C[i].set(q.phase ?? i * 1.7, KIND[q.kind || 'swing'], 0, 0);
  });
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      map: { value: null }, blinkMap: { value: null }, blink: { value: 0 }, blinkRect: { value: new THREE.Vector4(0, 0, 1, 1) },
      time: { value: 0 }, phase: { value: phase }, mode: { value: mode }, lean: { value: 0 }, anchorY: { value: anchorY },
      nParts: { value: Math.min(4, parts.length) }, pA: { value: A }, pB: { value: B }, pC: { value: C },
      hop: { value: 0 }, squash: { value: 0 }, glow: { value: 0 }, waterline: { value: waterline },
      tint: { value: new THREE.Color(tint) }, opacity: { value: opacity },
    }]),
    vertexShader: vertex, fragmentShader: fragment,
    transparent: true, depthWrite: false, fog,
  });
}
// UniformsUtils.merge clones textures, so set the map afterwards.
export function makeSprite(map, opts = {}, anchor = 'feet') {
  const geo = new THREE.PlaneGeometry(1, 1, 32, 32);
  if (anchor === 'feet') geo.translate(0, 0.5, 0);
  const mat = spriteMaterial(map, { ...opts, anchorY: anchor === 'feet' ? 0 : 0.5 });
  mat.uniforms.map.value = map;
  return new THREE.Mesh(geo, mat);
}

// Blinks: every few seconds, sometimes twice in a row. Returns 0..1 (1 = eyes shut) for time t.
export function blinker(seed = Math.random()) {
  let next = 1 + seed * 4, start = -10, twice = false;
  return (t) => {
    if (t > next) { start = t; twice = Math.random() < 0.25; next = t + 2.5 + Math.random() * 4.5; }
    const k = t - start, one = (x) => (x > 0 && x < 0.16 ? Math.sin(x / 0.16 * Math.PI) : 0);
    return Math.min(1, one(k) + (twice ? one(k - 0.24) : 0)) > 0.35 ? 1 : 0;
  };
}

// Tap reaction: a quick crouch, a hop, a landing squash. Returns [hop, squash] for t seconds since the tap.
export function reaction(t) {
  if (t < 0 || t > 0.95) return [0, 0];
  if (t < 0.12) return [0, Math.sin(t / 0.12 * Math.PI / 2) * 0.7];
  if (t < 0.7) { const k = (t - 0.12) / 0.58; return [Math.sin(k * Math.PI), -0.25 * Math.sin(k * Math.PI)]; }
  const k = (t - 0.7) / 0.25; return [0, Math.sin(k * Math.PI) * 0.45];
}

// Soft round glow, drawn once and shared.
let glowTex;
export function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(0.6, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c); glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}
export function glowSprite(color, size, opacity = 1) {
  const m = new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  const s = new THREE.Sprite(m); s.scale.set(size, size, 1); return s;
}

// A small maple leaf, for leaves drifting down.
export function leafTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.translate(32, 34); g.fillStyle = '#fff'; g.beginPath();
  const R = [28, 13, 19, 12, 19, 13]; for (let i = 0; i <= 30; i++) { const a = -Math.PI / 2 + i * Math.PI / 15; const r = i % 3 === 0 ? (i % 6 === 0 ? 28 : 24) * (i === 15 ? 0.4 : 1) : 12; g.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.95); }
  g.fill(); g.fillRect(-1.5, 8, 3, 22);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Soft firefly points with per-point flicker.
export function fireflyMaterial(size) {
  return new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, size: { value: size }, color: { value: new THREE.Color(0xffd98a) } },
    vertexShader: /* glsl */`
      uniform float time, size; attribute float seed; varying float vA;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vA = pow(0.5 + 0.5 * sin(time * (1.3 + seed * 1.7) + seed * 40.0), 2.0);
        gl_PointSize = size * (0.6 + vA * 0.6) / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 color; varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d); a = a * a;
        float core = smoothstep(0.12, 0.0, d);
        gl_FragColor = vec4(color * (a + core * 1.5), (a * 0.9 + core) * (0.25 + vA * 0.75));
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}

// A small dragonfly seen from above, drawn once: a slim body and four clear wings.
export function dragonflyTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.translate(64, 64);
  g.fillStyle = 'rgba(200,235,255,0.35)'; g.strokeStyle = 'rgba(220,245,255,0.7)'; g.lineWidth = 1.2;
  for (const [y, len, w] of [[-10, 52, 9], [4, 46, 8]]) for (const sgn of [-1, 1]) {
    g.beginPath(); g.ellipse(sgn * len / 2, y, len / 2, w, sgn * 0.12, 0, Math.PI * 2); g.fill(); g.stroke();
  }
  const body = g.createLinearGradient(0, -24, 0, 50); body.addColorStop(0, '#5fd3c8'); body.addColorStop(1, '#1f5f78');
  g.fillStyle = body; g.beginPath(); g.ellipse(0, -16, 6, 7, 0, 0, Math.PI * 2); g.fill();
  g.fillRect(-2.5, -12, 5, 62);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
