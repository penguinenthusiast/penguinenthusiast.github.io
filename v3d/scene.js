// 3D: the bathhouse, lake and forest are modelled, lit and reflected for real; the camera flies a path
// through the world as you scroll. The painted spirits from Nano Banana live in it as cut-out characters.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadTexture, makeSprite, MODES, reaction, glowSprite, leafTexture, fireflyMaterial } from '../shared/sprites.js';

const C = {
  night: 0x12102b, fog: 0x2a2558, stone: 0x6d7080, woodDark: 0x4a2f22, wood: 0x8a5632, plaster: 0xe6d6b8,
  vermilion: 0xb93a2b, roof: 0x2c6466, roofDark: 0x1d4547, gold: 0xd9a441, rope: 0x3f8c84, bamboo: 0x9c8a4e,
};
const NOISE = /* glsl */`
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }`;

// Camera stops, one per page section: where the camera is, what it looks at.
const STOPS = [
  { pos: [7, 7.5, 50],    look: [-13, 10.5, -30] },  // hero: the whole lake, bathhouse to the right of the name
  { pos: [2.5, 4.4, 46], look: [0, 3.6, 0] },     // selected work: down the boardwalk
  { pos: [4.5, 5.2, 41], look: [1.6, 4.4, 30] },  // Variant: a paper lantern, panel on the right
  { pos: [12, 5, 19],    look: [4.5, 0.2, 4] },     // Ligand: the koi, panel on the left
  { pos: [10, 6, 6],     look: [3, 5.2, -18] }, // Cohort Atlas: the bathhouse door
  { pos: [12.5, 4, 29],  look: [16.4, 2.9, 20.5] },   // Folio: the white fox
  { pos: [-8, 3.2, 25.5], look: [-13.2, 1.1, 15.5] },  // About: kappa and the yuzu
  { pos: [-2, 22, 34],   look: [-30, 40, -200] }, // Contact: up to the moon and the cranes
];
const MOON = new THREE.Vector3(-170, 150, -560);

function catmull(p0, p1, p2, p3, t) {
  const v0 = (p2 - p0) * 0.5, v1 = (p3 - p1) * 0.5, t2 = t * t, t3 = t2 * t;
  return (2 * p1 - 2 * p2 + v0 + v1) * t3 + (-3 * p1 + 3 * p2 - 2 * v0 - v1) * t2 + v0 * t + p1;
}
function pathAt(key, s, out) {
  const n = STOPS.length, i = Math.min(n - 2, Math.max(0, Math.floor(s))), t = s - i;
  const P = (k) => STOPS[Math.min(n - 1, Math.max(0, k))][key];
  for (let c = 0; c < 3; c++) out.setComponent(c, catmull(P(i - 1)[c], P(i)[c], P(i + 1)[c], P(i + 2)[c], t));
  return out;
}

// A Japanese hip-and-gable roof: concave slopes, lifted eaves, corners curling up.
function makeRoof(W, D, H, up, mat) {
  const nx = 48, nz = 30, hw = W / 2, hd = D / 2, r = Math.max(0, hw - hd);
  const pos = [], idx = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = -hw + W * i / nx, z = -hd + D * j / nz;
    const ex = Math.max(0, Math.abs(x) - r) / hd, ez = Math.abs(z) / hd, e = Math.max(ex, ez), s = 1 - e;
    const corner = Math.pow(Math.min(1, Math.abs(x) / hw), 6) * Math.pow(Math.min(1, ez), 6);
    pos.push(x, H * Math.pow(s, 1.55) + up * 0.35 * Math.pow(e, 5) + up * Math.pow(corner, 0.8), z);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const group = new THREE.Group();
  group.add(new THREE.Mesh(g, mat));
  if (r > 0) { const cap = new THREE.Mesh(new THREE.BoxGeometry(r * 2 + 1.2, 0.55, 0.7), new THREE.MeshStandardMaterial({ color: C.roofDark, roughness: 0.8 })); cap.position.y = H + 0.12; group.add(cap); }
  return group;
}

// The arched karahafu gable over the entrance.
function makeKarahafu(w, d, mat) {
  const nx = 40, nz = 8, pos = [], idx = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = -w / 2 + w * i / nx, z = d * j / nz, k = x / (w / 2);
    const y = 1.9 * Math.exp(-k * k * 2.6) + 0.55 * Math.pow(Math.abs(k), 5) - 0.9 * (z / d) * (1 - 0.4 * Math.exp(-k * k * 2.6));
    pos.push(x, y, z - d * 0.5);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, dd = c + 1; idx.push(a, c, b, b, c, dd); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

function shojiTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 192; const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 96, 10, 64, 96, 120); grad.addColorStop(0, '#fff1c8'); grad.addColorStop(1, '#f2b95e');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 192);
  g.strokeStyle = '#3b2418'; g.lineWidth = 5;
  for (let x = 0; x <= 128; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 192); g.stroke(); }
  for (let y = 0; y <= 192; y += 38) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); }
  g.lineWidth = 10; g.strokeRect(0, 0, 128, 192);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function paperLanternTexture(base) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 64, 128);
  g.strokeStyle = 'rgba(120,60,20,.35)'; g.lineWidth = 2;
  for (let y = 6; y < 128; y += 10) { g.beginPath(); g.moveTo(0, y); g.lineTo(64, y); g.stroke(); }
  g.fillStyle = '#7a1f17'; g.fillRect(0, 0, 64, 8); g.fillRect(0, 120, 64, 8);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export async function createScene(canvas, api) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(C.fog, 0.0062);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.3, 2000);
  const time = { value: 0 };

  const castFiles = { tanuki: 'tanuki.png', lantern: 'lantern.png', kappa: 'kappa.png', yuzu: 'yuzu.png', fox: 'fox.png', bucket: 'bucket.png', wisp: 'wisp.png' };
  const texList = await Promise.all([...Object.values(castFiles), 'koi.png', 'crane.png'].map((f) => loadTexture(f, renderer)));
  const tex = Object.fromEntries([...Object.keys(castFiles), 'koi', 'crane'].map((k, i) => [k, texList[i]]));

  // --- Sky, stars, moon ----------------------------------------------------------------------------
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { time, moon: { value: MOON.clone().normalize() } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`
      uniform float time; uniform vec3 moon; varying vec3 vD; ${NOISE}
      void main() {
        float h = vD.y;
        vec3 top = vec3(0.025, 0.02, 0.09), mid = vec3(0.12, 0.08, 0.3), low = vec3(0.42, 0.24, 0.48);
        vec3 col = mix(low, mid, smoothstep(-0.02, 0.18, h)); col = mix(col, top, smoothstep(0.18, 0.7, h));
        float m = max(dot(vD, moon), 0.0);
        col += vec3(0.5, 0.55, 0.8) * pow(m, 60.0) * 0.5 + vec3(0.25, 0.22, 0.45) * pow(m, 6.0) * 0.25;
        vec2 sp = vec2(atan(vD.z, vD.x) * 260.0, vD.y * 420.0);
        float s = step(0.9972, hash(floor(sp))) * smoothstep(0.05, 0.3, h);
        col += s * (0.6 + 0.4 * sin(time * 2.0 + hash(floor(sp)) * 50.0)) * vec3(0.9, 0.92, 1.0);
        float cloud = fbm(vec2(atan(vD.z, vD.x) * 3.0 + time * 0.004, h * 9.0)) * smoothstep(0.06, 0.2, h) * (1.0 - smoothstep(0.3, 0.5, h));
        col = mix(col, vec3(0.3, 0.26, 0.5), smoothstep(0.55, 0.8, cloud) * 0.45);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  scene.add(sky);
  const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(16, 48), new THREE.MeshBasicMaterial({ color: 0xfff6dc, fog: false }));
  moonDisc.position.copy(MOON); moonDisc.lookAt(0, 0, 0); scene.add(moonDisc);
  const moonHalo = glowSprite(0xc9d4ff, 90, 0.35); moonHalo.material.fog = false; moonHalo.position.copy(MOON); scene.add(moonHalo);

  // --- Lights ----------------------------------------------------------------------------------------
  scene.add(new THREE.HemisphereLight(0x7b74c8, 0x14241f, 0.9));
  const moonLight = new THREE.DirectionalLight(0xc8d4ff, 1.1); moonLight.position.copy(MOON).normalize().multiplyScalar(100); scene.add(moonLight);
  const warmLights = [];
  const warm = (x, y, z, i = 40, d = 30) => { const l = new THREE.PointLight(0xffa04a, i, d, 1.6); l.position.set(x, y, z); scene.add(l); warmLights.push({ l, i, ph: Math.random() * 6 }); return l; };

  // --- Lake ------------------------------------------------------------------------------------------
  const water = new Reflector(new THREE.PlaneGeometry(900, 900), {
    clipBias: 0.003, textureWidth: Math.floor(innerWidth * 0.6), textureHeight: Math.floor(innerHeight * 0.6), color: 0x7f9aa8,
    shader: {
      name: 'LakeShader',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, time },
      vertexShader: /* glsl */`
        uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
        #include <common>
        #include <logdepthbuf_pars_vertex>
        void main() { vUv = textureMatrix * vec4(position, 1.0); vW = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 color; uniform sampler2D tDiffuse; uniform float time; varying vec4 vUv; varying vec3 vW;
        #include <logdepthbuf_pars_fragment>
        ${NOISE}
        void main() {
          #include <logdepthbuf_fragment>
          vec2 p = vW.xz;
          float n = fbm(p * 0.11 + vec2(time * 0.06, time * 0.04)) + 0.5 * fbm(p * 0.45 + vec2(-time * 0.12, time * 0.09));
          float n2 = fbm(p * 0.11 + vec2(3.1, 1.7) + vec2(-time * 0.05, time * 0.05));
          vec2 dist = vec2(n - 0.72, n2 - 0.48) * 0.045;
          vec4 uv = vUv; uv.xy += dist * uv.w;
          vec3 refl = texture2DProj(tDiffuse, uv).rgb;
          vec3 V = normalize(cameraPosition - vW);
          float fres = 0.32 + 0.68 * pow(1.0 - max(V.y, 0.0), 4.0);
          vec3 deep = vec3(0.02, 0.07, 0.085);
          vec3 col = mix(deep, refl * color, fres);
          float gl = pow(noise(p * 1.4 + vec2(time * 0.5, time * 0.9)), 30.0);
          vec3 toMoon = normalize(vec3(-0.27, 0.24, -0.93));
          float spec = pow(max(dot(reflect(-V, normalize(vec3(dist.x * 3.0, 1.0, dist.y * 3.0))), toMoon), 0.0), 160.0);
          col += (gl * 0.7 + spec * 0.6) * vec3(0.8, 0.9, 1.0);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
  });
  water.rotation.x = -Math.PI / 2; scene.add(water);

  // --- Shore, mountains --------------------------------------------------------------------------
  const lake = new THREE.Shape(); lake.moveTo(-400, -400); lake.lineTo(400, -400); lake.lineTo(400, 400); lake.lineTo(-400, 400); lake.lineTo(-400, -400);
  const hole = new THREE.Path();
  for (let k = 0; k <= 64; k++) { const a = k / 64 * Math.PI * 2; const r = 1 + 0.08 * Math.sin(a * 3) + 0.05 * Math.sin(a * 7 + 1); hole.lineTo(Math.cos(a) * 125 * r, Math.sin(a) * 92 * r - 18); }
  lake.holes.push(hole);
  const shoreGeo = new THREE.ShapeGeometry(lake, 1); shoreGeo.rotateX(-Math.PI / 2);
  const shore = new THREE.Mesh(shoreGeo, new THREE.MeshStandardMaterial({ color: 0x1d3328, roughness: 1 })); shore.position.y = 0.35; scene.add(shore);
  const inLake = (x, z) => { const a = Math.atan2((z + 18) / 92, x / 125); const r = 1 + 0.08 * Math.sin(a * 3) + 0.05 * Math.sin(a * 7 + 1); return (x / 125) ** 2 + ((z + 18) / 92) ** 2 < r * r; };

  const ridge = (z, w, h, color, seed) => {
    const g = new THREE.PlaneGeometry(w, h * 2, 160, 1); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { const x = p.getX(i) / w; p.setY(i, h * (0.45 + 0.35 * Math.sin(x * 9 + seed) + 0.2 * Math.sin(x * 23 + seed * 2) + 0.12 * Math.sin(x * 51 + seed * 3)) * (1 - Math.abs(x) * 0.6)); }
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color })); m.position.set(0, -2, z); scene.add(m);
  };
  ridge(-360, 1400, 90, 0x2c2c62, 1); ridge(-260, 1000, 55, 0x232a4e, 4); ridge(-190, 760, 34, 0x1b2a3a, 7);

  // --- Forest: instanced cedars and maples that sway ---------------------------------------------
  const sway = (mat, amount) => { mat.onBeforeCompile = (sh) => { sh.uniforms.time = time; sh.vertexShader = 'uniform float time;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float sw = max(position.y - 2.0, 0.0) * ${amount.toFixed(3)};
      vec4 ip = instanceMatrix[3];
      transformed.x += sin(time * 0.9 + ip.x * 0.13 + ip.z * 0.07) * sw;
      transformed.z += cos(time * 0.7 + ip.z * 0.11) * sw * 0.6;`); }; return mat; };
  const tint = (g0, color) => { const geo = g0.index ? g0.toNonIndexed() : g0; const c = new THREE.Color(color); const n = geo.attributes.position.count; const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; };
  const cedarGeo = mergeGeometries([
    tint(new THREE.CylinderGeometry(0.35, 0.5, 4, 6).translate(0, 2, 0), 0x3d2a20),
    tint(new THREE.ConeGeometry(3.4, 6, 8).translate(0, 5.5, 0), 0x1f4a3a),
    tint(new THREE.ConeGeometry(2.7, 5, 8).translate(0, 8.6, 0), 0x245442),
    tint(new THREE.ConeGeometry(1.8, 4.4, 8).translate(0, 11.4, 0), 0x2a5e4a),
  ]);
  const mapleGeo = mergeGeometries([
    tint(new THREE.CylinderGeometry(0.3, 0.45, 4.5, 6).translate(0, 2.2, 0), 0x3d2a20),
    tint(new THREE.IcosahedronGeometry(2.6, 1).translate(0, 5.6, 0), 0xc8402a),
    tint(new THREE.IcosahedronGeometry(2.1, 1).translate(1.8, 6.6, 0.6), 0xe0602e),
    tint(new THREE.IcosahedronGeometry(1.9, 1).translate(-1.6, 6.9, -0.4), 0xb53326),
  ]);
  const placeTrees = (geo, count, test, scaleRange) => {
    const mat = sway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }), 0.022);
    const im = new THREE.InstancedMesh(geo, mat, count); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color();
    let n = 0, guard = 0;
    while (n < count && guard++ < count * 40) {
      const pt = test(); if (!pt) continue;
      const k = scaleRange[0] + Math.random() * (scaleRange[1] - scaleRange[0]);
      p.set(pt[0], 0.3, pt[1]); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * 6.28); s.set(k, k * (0.85 + Math.random() * 0.35), k);
      im.setMatrixAt(n, m.compose(p, q, s)); im.setColorAt(n, col.setHSL(0, 0, 0.75 + Math.random() * 0.4)); n++;
    }
    im.count = n; scene.add(im); return im;
  };
  placeTrees(cedarGeo, 420, () => {
    const a = Math.random() * Math.PI * 2, r = 1.02 + Math.random() * 1.1; const x = Math.cos(a) * 125 * r, z = Math.sin(a) * 92 * r - 18;
    if (inLake(x, z) || (z > 50 && Math.abs(x) < 46)) return null; return [x, z];
  }, [0.9, 2.1]);
  placeTrees(mapleGeo, 60, () => {
    const a = Math.random() * Math.PI * 2, r = 1.0 + Math.random() * 0.18; const x = Math.cos(a) * 125 * r, z = Math.sin(a) * 92 * r - 18;
    if (inLake(x, z) || (z > 55 && Math.abs(x) < 30)) return null; return [x, z];
  }, [0.9, 1.5]);
  // maples framing the camera's start, near the shore
  const frame = placeTrees(mapleGeo, 6, (() => { const spots = [[-26, 70], [-34, 58], [-20, 82], [27, 72], [36, 62], [22, 86]]; let i = 0; return () => spots[i++]; })(), [1.4, 1.9]);

  // shore rocks and stone lanterns
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x5a5e6e, roughness: 0.9, flatShading: true });
  const rock = (x, y, z, s) => { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMat); m.position.set(x, y, z); m.scale.y = 0.55; m.rotation.set(Math.random(), Math.random() * 3, 0); scene.add(m); return m; };
  [[17, 0.2, 20, 3.2], [20.5, 0, 23, 2.2], [14.5, 0, 22.5, 1.6], [-21, 0, 12, 2.0], [-24, 0, 17, 2.6], [-15, -0.3, 9, 1.4]].forEach((r) => rock(...r));
  const stoneLantern = (x, z) => {
    const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: 0x7a7c86, roughness: 0.9 });
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 1.6, 6).translate(0, 0.8, 0), m));
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.1).translate(0, 2.05, 0), new THREE.MeshStandardMaterial({ color: 0xffd18a, emissive: 0xffa040, emissiveIntensity: 2.2 })); g.add(box);
    g.add(new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.8, 4).rotateY(Math.PI / 4).translate(0, 2.9, 0), m));
    g.position.set(x, 0.3, z); scene.add(g); warm(x, 2.4, z, 18, 14);
  };
  stoneLantern(20.5, 25.6); stoneLantern(-26, 20); stoneLantern(46, -4);

  // waterfall on the far-left cliff
  const cliff = new THREE.Mesh(new THREE.BoxGeometry(30, 34, 16), rockMat); cliff.position.set(-108, 15, -62); cliff.rotation.y = 0.5; scene.add(cliff);
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(8, 33, 1, 1), new THREE.ShaderMaterial({
    uniforms: { time }, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */`uniform float time; varying vec2 vU; ${NOISE}
      void main(){ float s = noise(vec2(vU.x * 18.0, vU.y * 3.0 + time * 2.2)); float edge = smoothstep(0.0, 0.2, vU.x) * smoothstep(1.0, 0.8, vU.x);
        vec3 c = mix(vec3(0.55, 0.7, 0.8), vec3(1.0), smoothstep(0.4, 0.9, s)); gl_FragColor = vec4(c * 0.85, edge * (0.35 + 0.35 * s));
        #include <colorspace_fragment>
      }`,
  }));
  fall.position.set(-96, 16.5, -50); fall.rotation.y = 0.5; scene.add(fall);

  // --- The bathhouse ---------------------------------------------------------------------------------
  const house = new THREE.Group(); house.position.set(0, 0, -30); scene.add(house);
  const M = {
    stone: new THREE.MeshStandardMaterial({ color: C.stone, roughness: 0.95 }),
    woodDark: new THREE.MeshStandardMaterial({ color: C.woodDark, roughness: 0.85 }),
    wood: new THREE.MeshStandardMaterial({ color: C.wood, roughness: 0.8 }),
    plaster: new THREE.MeshStandardMaterial({ color: C.plaster, roughness: 0.9 }),
    red: new THREE.MeshStandardMaterial({ color: C.vermilion, roughness: 0.6 }),
    roof: new THREE.MeshStandardMaterial({ color: C.roof, roughness: 0.55, metalness: 0.15, side: THREE.DoubleSide }),
    gold: new THREE.MeshStandardMaterial({ color: C.gold, roughness: 0.35, metalness: 0.6 }),
  };
  const shoji = shojiTexture();
  const windowMats = [0, 1, 2].map(() => new THREE.MeshStandardMaterial({ map: shoji, emissive: 0xffb060, emissiveMap: shoji, emissiveIntensity: 1.5, roughness: 1 }));
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); house.add(m); return m; };
  const windowsOn = (w, d, y, h, count, mat, spacing = 1) => {
    const ww = (w / count) * 0.62 * spacing;
    for (let k = 0; k < count; k++) {
      const x = -w / 2 + (k + 0.5) * (w / count);
      if (mat.userData.door && Math.abs(x) < 3) continue;
      const f = new THREE.Mesh(new THREE.PlaneGeometry(ww, h), mat); f.position.set(x, y, d / 2 + 0.03); house.add(f);
      const b = f.clone(); b.position.z = -d / 2 - 0.03; b.rotation.y = Math.PI; house.add(b);
    }
    const sc = Math.max(1, Math.round(count * d / w));
    for (let k = 0; k < sc; k++) {
      const z = -d / 2 + (k + 0.5) * (d / sc);
      for (const sx of [-1, 1]) { const f = new THREE.Mesh(new THREE.PlaneGeometry((d / sc) * 0.6, h), mat); f.position.set(sx * (w / 2 + 0.03), y, z); f.rotation.y = sx * Math.PI / 2; house.add(f); }
    }
  };
  const pillars = (w, d, y0, h, n) => {
    const g = new THREE.CylinderGeometry(0.32, 0.36, h, 10);
    for (let k = 0; k <= n; k++) for (const z of [-d / 2, d / 2]) { const m = new THREE.Mesh(g, M.red); m.position.set(-w / 2 + w * k / n, y0 + h / 2, z); house.add(m); }
    for (let k = 1; k < Math.round(n * d / w); k++) for (const x of [-w / 2, w / 2]) { const m = new THREE.Mesh(g, M.red); m.position.set(x, y0 + h / 2, -d / 2 + d * k / Math.round(n * d / w)); house.add(m); }
  };
  const railing = (w, d, y) => {
    for (const z of [-d / 2, d / 2]) { box(w, 0.18, 0.18, M.red, 0, y + 1, z); box(w, 0.12, 0.12, M.red, 0, y + 0.45, z); }
    for (const x of [-w / 2, w / 2]) { box(0.18, 0.18, d, M.red, x, y + 1, 0); box(0.12, 0.12, d, M.red, x, y + 0.45, 0); }
    for (let k = 0; k <= Math.round(w / 1.4); k++) for (const z of [-d / 2, d / 2]) box(0.1, 1, 0.1, M.red, -w / 2 + k * w / Math.round(w / 1.4), y + 0.5, z);
  };
  // stilts and stone base rising out of the water
  box(34, 3.2, 22, M.stone, 0, 1.0, 0);
  for (let k = 0; k <= 8; k++) box(0.6, 2.2, 0.6, M.woodDark, -17 + k * 4.25, 1.2, 12.5);
  box(38, 0.45, 26, M.wood, 0, 2.85, 0);            // veranda
  railing(37, 25, 3.05);
  // ground floor
  box(28, 6, 18, M.plaster, 0, 6.1, 0); box(28.4, 0.6, 18.4, M.woodDark, 0, 3.4, 0); box(28.4, 0.5, 18.4, M.woodDark, 0, 8.9, 0);
  windowMats[0].userData.door = true; windowsOn(28, 18, 6.3, 3.4, 7, windowMats[0]);
  pillars(28, 18, 3.1, 6, 7);
  // the glowing entrance, noren curtains and the arched gable
  const door = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 4.6), new THREE.MeshStandardMaterial({ color: 0x5a3a20, emissive: 0xffa850, emissiveIntensity: 1.1 })); door.position.set(0, 5.4, 9.04); house.add(door);
  const noren = [-1.7, 0, 1.7].map((x) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.2, 1, 6), new THREE.MeshStandardMaterial({ color: 0x24305e, roughness: 1, side: THREE.DoubleSide })); m.geometry.translate(0, -1.1, 0); m.position.set(x, 7.6, 9.25); house.add(m); return m; });
  const kara = makeKarahafu(11, 6, M.roof); kara.position.set(0, 9.6, 11.6); house.add(kara);
  box(10.6, 0.35, 0.35, M.gold, 0, 9.25, 14.5);
  for (const x of [-4.4, 4.4]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 6.5, 10), M.red); m.position.set(x, 6.2, 14.2); house.add(m); }
  const r1 = makeRoof(36, 25, 5.4, 1.6, M.roof); r1.position.y = 9.1; house.add(r1);
  // second floor with balcony
  box(22, 5, 14, M.plaster, 0, 13.6, 0); box(22.4, 0.5, 14.4, M.woodDark, 0, 16.0, 0);
  box(26, 0.35, 18, M.wood, 0, 11.35, 0); railing(25.6, 17.6, 11.5);
  windowsOn(22, 14, 13.7, 3.1, 6, windowMats[1]); pillars(22, 14, 11.2, 5, 6);
  const r2 = makeRoof(29, 20, 4.6, 1.4, M.roof); r2.position.y = 16.2; house.add(r2);
  // top floor
  box(14, 4.4, 9, M.plaster, 0, 20.6, 0); windowsOn(14, 9, 20.7, 2.7, 4, windowMats[2]); pillars(14, 9, 18.4, 4.4, 4);
  const r3 = makeRoof(20, 13.5, 5.6, 1.6, M.roof); r3.position.y = 22.8; house.add(r3);
  for (const x of [-3.6, 3.6]) { const o = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.6, 6), M.gold); o.position.set(x, 28.9, 0); o.rotation.z = x > 0 ? -0.5 : 0.5; house.add(o); }
  // side annex and chimney
  box(13, 5, 12, M.plaster, 21, 5.6, -2); windowsOn(13, 12, 5.8, 3, 3, windowMats[0]);
  const r4 = makeRoof(17, 15.5, 4.2, 1.1, M.roof); r4.position.set(21, 8.1, -2); house.add(r4);
  box(2, 14, 2, M.stone, 13, 22, -5); box(2.6, 0.6, 2.6, M.woodDark, 13, 29.2, -5);
  // hanging red lanterns along the eaves, each on its own pivot
  const redLanternMat = new THREE.MeshStandardMaterial({ map: paperLanternTexture('#ff6a3d'), emissive: 0xff4a1e, emissiveMap: paperLanternTexture('#ff8a50'), emissiveIntensity: 2.2 });
  const hanging = [];
  const hang = (parent, x, y, z, mat, s = 1) => {
    const pivot = new THREE.Group(); pivot.position.set(x, y, z);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42 * s, 0.42 * s, 1.0 * s, 16, 1).scale(1, 1, 1), mat);
    body.geometry = new THREE.SphereGeometry(0.5 * s, 16, 12).scale(1, 1.25, 1); body.position.y = -0.95 * s;
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4 * s), M.woodDark); cord.position.y = -0.2 * s;
    pivot.add(body, cord); parent.add(pivot); hanging.push({ pivot, ph: Math.random() * 6, amp: 0.05 + Math.random() * 0.04 });
    return pivot;
  };
  for (let x = -15; x <= 15; x += 5) hang(house, x, 8.4, 12.6, redLanternMat);
  for (let x = -12; x <= 12; x += 6) hang(house, x, 15.6, 10.2, redLanternMat);
  for (const x of [-8, 8]) hang(house, x, 22.2, 6.8, redLanternMat);
  warm(0, 6, -15, 60, 26); warm(-10, 8, -16, 30, 20); warm(10, 8, -16, 30, 20); warm(0, 14, -19, 30, 20);

  // --- Boardwalk from the near shore to the veranda ------------------------------------------------
  const walkX = (z) => 2.4 * Math.sin((z + 17) / 80 * Math.PI) * 0.8;
  const plankGeo = new THREE.BoxGeometry(4.2, 0.16, 0.5);
  const planks = new THREE.InstancedMesh(plankGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), 150);
  { const m = new THREE.Matrix4(), col = new THREE.Color(); let n = 0;
    for (let z = -17; z < 66 && n < 150; z += 0.56, n++) {
      m.makeRotationY((Math.random() - 0.5) * 0.04); m.setPosition(walkX(z), 1.05 + Math.random() * 0.03, z);
      planks.setMatrixAt(n, m); planks.setColorAt(n, col.set(C.wood).multiplyScalar(0.7 + Math.random() * 0.45));
    } planks.count = n; }
  scene.add(planks);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x5b4030, roughness: 0.9 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: C.rope, roughness: 0.7 });
  let prev = null;
  for (let z = -14; z < 66; z += 6.5) {
    const tops = [-1, 1].map((sd) => { const x = walkX(z) + sd * 2.25; const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 3.4, 8), postMat); p.position.set(x, 0.6, z); scene.add(p); return new THREE.Vector3(x, 2.15, z); });
    if (prev) tops.forEach((t, k) => { const a = prev[k], mid = a.clone().lerp(t, 0.5); mid.y -= 0.55; scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, t), 12, 0.07, 6), ropeMat)); });
    prev = tops;
  }
  // bamboo poles with paper lanterns that swing
  const paperMat = new THREE.MeshStandardMaterial({ map: paperLanternTexture('#ffe3a8'), emissive: 0xffc070, emissiveMap: paperLanternTexture('#ffe9b8'), emissiveIntensity: 1.05 });
  const bambooMat = new THREE.MeshStandardMaterial({ color: C.bamboo, roughness: 0.7 });
  const walkLanterns = [];
  [[52, -1], [34, -1], [16, 1], [-2, -1]].forEach(([z, sd]) => {
    const x = walkX(z) + sd * 3.1;
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, 6.6, z), new THREE.Vector3(x - sd * 1.6, 6.1, z));
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.12, 6), bambooMat));
    const pv = hang(scene, x - sd * 1.6, 5.9, z, paperMat, 1.25);
    const g = glowSprite(0xffc070, 4, 0.22); g.position.set(0, -1.2, 0); pv.add(g);
    walkLanterns.push({ pv, g, l: warm(x - sd * 1.6, 4.6, z, 22, 16) });
  });

  // --- Mist drifting over the water ----------------------------------------------------------------
  const mistMat = (alpha, seed) => new THREE.ShaderMaterial({
    uniforms: { time, alpha: { value: alpha } }, transparent: true, depthWrite: false, fog: false,
    vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */`uniform float time, alpha; varying vec2 vU; ${NOISE}
      void main(){ float n = fbm(vec2(vU.x * 3.0 + time * 0.02 + ${seed.toFixed(1)}, vU.y * 1.5));
        float a = smoothstep(0.35, 0.75, n) * smoothstep(0.0, 0.35, vU.y) * smoothstep(1.0, 0.5, vU.y) * smoothstep(0.0, 0.15, vU.x) * smoothstep(1.0, 0.85, vU.x) * alpha;
        gl_FragColor = vec4(0.78, 0.82, 0.94, a);
        #include <colorspace_fragment>
      }`,
  });
  const mists = [[0, -70, 260, 14, 0.22], [-50, -34, 120, 8, 0.13], [60, -24, 140, 9, 0.13], [0, -6, 160, 5, 0.08], [-92, -54, 50, 16, 0.16]].map(([x, z, w, h, a], k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mistMat(a, k * 3.7)); m.position.set(x, h * 0.42, z); scene.add(m); return m;
  });

  // --- Characters ------------------------------------------------------------------------------------
  const CAST = {
    tanuki:  { at: [-1.1, 1.13, 27], size: 2.7, mode: MODES.stand },
    lantern: { at: [1.4, 2.0, 18], size: 2.1, mode: MODES.float },
    kappa:   { at: [-14.5, -0.75, 14], size: 2.6, mode: MODES.water, waterline: 0.3 },
    yuzu:    { at: [-18, -0.62, 18.5], size: 2.2, mode: MODES.water, waterline: 0.3 },
    fox:     { at: [17.2, 1.45, 20.2], size: 2.8, mode: MODES.stand },
    bucket:  { at: [3.6, 3.05, -16.2], size: 1.7, mode: MODES.stand },
    wisp:    { at: [12, 7, -6], size: 2.4, mode: MODES.float },
  };
  const cast = {};
  Object.entries(CAST).forEach(([id, c], k) => {
    const mesh = makeSprite(tex[id], { mode: c.mode, waterline: c.waterline ?? -1, phase: k * 1.3, fog: true });
    mesh.scale.set(c.size, c.size, 1); mesh.position.set(...c.at);
    const hit = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.8).translate(0, 0.45, 0), new THREE.MeshBasicMaterial({ visible: false })); hit.userData.id = id; mesh.add(hit);
    const halo = glowSprite(0x9ee6ff, c.size * 1.6, 0);
    scene.add(halo, mesh);
    cast[id] = { mesh, home: mesh.position.clone(), size: c.size, tapped: -10, halo, c };
  });
  const foxFire = [0, 1, 2].map(() => { const g = glowSprite(0x9ee6ff, 0.9, 0.9); scene.add(g); return g; });
  const wispLight = new THREE.PointLight(0x7fd8ff, 25, 14, 1.6); scene.add(wispLight);
  const wispGlow = glowSprite(0x7fd8ff, 5, 0.5); scene.add(wispGlow);

  // koi lie just under the surface
  const koi = [[3.5, 7, 3.4, 2.4, 0.22, 0], [7.5, 2.5, 3, 2.2, -0.18, 2], [0.5, 3.5, 3.2, 2, 0.16, 4]].map(([cx, cz, rx, rz, sp, ph], k) => {
    const mesh = makeSprite(tex.koi, { mode: MODES.koi, tint: 0xd2e2dc, opacity: 0.8, phase: k * 2 }, 'center');
    mesh.scale.set(4.4, 4.4, 1); const g = new THREE.Group(); g.add(mesh); mesh.rotation.x = -Math.PI / 2; scene.add(g);
    return { g, mesh, cx, cz, rx, rz, sp, ph };
  });
  // ripple rings
  const ringMat = () => new THREE.ShaderMaterial({ uniforms: { age: { value: 1 } }, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float age; varying vec2 vU; void main(){ float r = length(vU - 0.5) * 2.0; float a = smoothstep(0.05, 0.0, abs(r - age)) * (1.0 - age) * 0.6 + smoothstep(0.04, 0.0, abs(r - age * 0.62)) * (1.0 - age) * 0.3; gl_FragColor = vec4(0.8, 0.95, 1.0, a);
      #include <colorspace_fragment>
    }` });
  const rings = Array.from({ length: 16 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), ringMat()); m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); return { m, age: 1, life: 2 }; });
  const ripple = (x, z, size = 3, life = 2.2) => { const r = rings.find((q) => q.age >= 1); if (!r) return; r.m.position.set(x, 0.06, z); r.m.scale.set(size, size, 1); r.age = 0; r.life = life; r.m.visible = true; };

  const cranes = [[0, 62, -160], [14, 70, -190]].map(([delay, y, z], k) => { const m = makeSprite(tex.crane, { mode: MODES.crane, phase: k }, 'center'); m.scale.set(16, 16, 1); scene.add(m); return { m, delay, y, z }; });

  // fireflies
  const N = 320, ffPos = new Float32Array(N * 3), ffSeed = new Float32Array(N), ffHome = [];
  for (let k = 0; k < N; k++) {
    let x, z; do { x = (Math.random() - 0.5) * 220; z = -90 + Math.random() * 170; } while (Math.random() < 0.5 && inLake(x, z) && Math.hypot(x, z - 10) > 40);
    const p = new THREE.Vector3(x, 0.6 + Math.random() * 8, z); ffHome.push(p); ffSeed[k] = Math.random(); ffPos.set([p.x, p.y, p.z], k * 3);
  }
  const ffGeo = new THREE.BufferGeometry(); ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3)); ffGeo.setAttribute('seed', new THREE.BufferAttribute(ffSeed, 1));
  const ffMat = fireflyMaterial(520 * renderer.getPixelRatio()); scene.add(new THREE.Points(ffGeo, ffMat));
  const ffOff = ffHome.map(() => new THREE.Vector3());

  // chimney smoke puffs
  const smokeMat = () => new THREE.SpriteMaterial({ map: glowSprite(0xffffff, 1).material.map, color: 0x58567a, transparent: true, opacity: 0, depthWrite: false });
  const smoke = Array.from({ length: 14 }, (_, k) => { const s = new THREE.Sprite(smokeMat()); scene.add(s); return { s, t: k / 14 }; });

  // maple leaves drifting down near the camera's start
  const leafTex = leafTexture(); const leafCols = [0xe2432c, 0xf07a32, 0xc8322a, 0xf6a03c];
  const leaves = Array.from({ length: 40 }, (_, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshStandardMaterial({ map: leafTex, color: leafCols[k % 4], transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, emissive: leafCols[k % 4], emissiveIntensity: 0.25 })); scene.add(m); return { m, t: 0 }; });
  const spawnLeaf = (L) => { const spot = [[-26, 70], [-34, 58], [27, 72], [36, 62], [-20, 82], [22, 86]][Math.floor(Math.random() * 6)]; L.x = spot[0] + (Math.random() - 0.5) * 8; L.z = spot[1] + (Math.random() - 0.5) * 8; L.y = 9 + Math.random() * 3; L.t = 0; L.spin = (Math.random() - 0.5) * 4; L.ph = Math.random() * 6; L.drift = 1 + Math.random(); };
  leaves.forEach((L) => { spawnLeaf(L); L.t = Math.random() * 8; });

  // --- Post-processing: bloom makes the lanterns, windows and moon glow -----------------------------
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.5, 0.5, 0.82);
  composer.addPass(bloom); composer.addPass(new OutputPass());

  const resize = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer.setSize(w, h); camera.aspect = w / h; camera.fov = w / h < 1 ? 62 : 45; camera.updateProjectionMatrix(); };
  resize(); addEventListener('resize', resize);

  // --- Picking -----------------------------------------------------------------------------------------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const hits = Object.values(cast).map((c) => c.mesh.children[0]);
  const hitAt = (e) => { ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); return ray.intersectObjects(hits, false)[0]; };
  addEventListener('pointermove', (e) => { if (e.target === canvas) canvas.style.cursor = hitAt(e) ? 'pointer' : ''; }, { passive: true });
  addEventListener('click', (e) => { if (e.target !== canvas) return; const h = hitAt(e); if (h) api.pick(h.object.userData.id); });

  // --- Frame loop ------------------------------------------------------------------------------------
  const pos = new THREE.Vector3(), look = new THREE.Vector3(), right = new THREE.Vector3(), tmp = new THREE.Vector3(), closest = new THREE.Vector3();
  let rippleClock = 0;
  function render(dt) {
    const t = api.time, live = !api.quiet, p = api.pointer;
    time.value = t;
    pathAt('pos', api.stop, pos); pathAt('look', api.stop, look);
    const tall = camera.aspect < 1;
    if (tall) pos.lerp(look, -0.12);
    right.subVectors(look, pos).cross(camera.up).normalize();
    pos.addScaledVector(right, p.x * 1.4 + Math.sin(t * 0.13) * 0.3).add(tmp.set(0, -p.y * 0.7 + Math.sin(t * 0.17) * 0.15, 0));
    camera.position.copy(pos); camera.lookAt(look);

    windowMats.forEach((m, k) => { m.emissiveIntensity = 1.35 + 0.25 * Math.sin(t * (1.1 + k * 0.4) + k) + 0.08 * Math.sin(t * 9 + k * 3); });
    warmLights.forEach((w) => { w.l.intensity = w.i * (0.88 + 0.12 * Math.sin(t * 5 + w.ph) + 0.05 * Math.sin(t * 13 + w.ph)); });
    hanging.forEach((h) => { h.pivot.rotation.z = Math.sin(t * 1.2 + h.ph) * h.amp; h.pivot.rotation.x = Math.sin(t * 0.8 + h.ph * 2) * h.amp * 0.6; });
    noren.forEach((n, k) => { n.rotation.x = -0.08 - 0.07 * Math.sin(t * 1.4 + k * 0.6); });

    for (const [id, c] of Object.entries(cast)) {
      const u = c.mesh.material.uniforms; u.time.value = t;
      const [hop, sq] = reaction(t - c.tapped); u.hop.value = hop; u.squash.value = sq; u.glow.value = api.found.has(id) ? 1 : 0;
      c.mesh.rotation.y = Math.atan2(camera.position.x - c.mesh.position.x, camera.position.z - c.mesh.position.z);
      c.halo.position.set(c.mesh.position.x, c.mesh.position.y + c.size * (0.45 + hop * 0.32), c.mesh.position.z - 0.1);
      c.halo.material.opacity = api.found.has(id) ? 0.3 + 0.1 * Math.sin(t * 2.2 + c.size) : 0;
    }
    const W = cast.wisp; W.mesh.position.set(W.home.x + p.x * 1.6 + Math.sin(t * 0.6) * 1.2, W.home.y - p.y * 0.8 + Math.sin(t * 1.1) * 0.5, W.home.z + Math.cos(t * 0.5) * 0.8);
    wispGlow.position.copy(W.mesh.position).add(tmp.set(0, W.size * 0.45, 0)); wispLight.position.copy(wispGlow.position); wispGlow.material.opacity = 0.45 + 0.15 * Math.sin(t * 6);
    const F = cast.fox; foxFire.forEach((g, k) => { const a = t * 1.2 + k * 2.09; g.position.set(F.home.x + Math.cos(a) * 1.6, F.home.y + F.size * (0.6 + 0.12 * Math.sin(a * 1.7)), F.home.z + Math.sin(a) * 1.6); g.material.opacity = 0.55 + 0.35 * Math.sin(t * 7 + k); });

    koi.forEach((K) => {
      const a = t * K.sp + K.ph; const x = K.cx + Math.cos(a) * K.rx, z = K.cz + Math.sin(a) * K.rz;
      K.g.position.set(x, 0.04, z);
      const vx = -Math.sin(a) * K.rx * K.sp, vz = Math.cos(a) * K.rz * K.sp;
      K.g.rotation.y = Math.atan2(-vx, -vz) + 0.217; K.mesh.material.uniforms.time.value = t;
    });
    rings.forEach((r) => { if (r.age < 1) { r.age = Math.min(1, r.age + dt / r.life); r.m.material.uniforms.age.value = r.age; r.m.visible = r.age < 1; } });
    if (live && (rippleClock -= dt) < 0) {
      rippleClock = 0.45 + Math.random() * 0.5; const q = Math.random();
      if (q < 0.25) ripple(CAST.kappa.at[0], CAST.kappa.at[2], 3.4); else if (q < 0.45) ripple(CAST.yuzu.at[0], CAST.yuzu.at[2], 3);
      else if (q < 0.7) { const K = koi[Math.floor(Math.random() * 3)]; ripple(K.g.position.x, K.g.position.z, 2.6); }
      else ripple((Math.random() - 0.5) * 80, -10 + Math.random() * 60, 1.5 + Math.random() * 2, 2.8);
    }
    cranes.forEach((Cr) => { const k = ((t + Cr.delay) % 40) / 40; Cr.m.position.set(160 - k * 320, Cr.y + Math.sin(k * 6.28) * 6, Cr.z); Cr.m.material.uniforms.time.value = t; Cr.m.quaternion.copy(camera.quaternion); });

    ndc.set(p.x, -p.y); ray.setFromCamera(ndc, camera);
    for (let k = 0; k < N; k++) {
      const h = ffHome[k], s = ffSeed[k], o = ffOff[k];
      tmp.set(h.x + Math.sin(t * (0.3 + s * 0.4) + s * 20) * 2, h.y + Math.sin(t * (0.5 + s * 0.3) + s * 9) * 0.8, h.z + Math.cos(t * 0.25 + s * 13) * 2);
      ray.ray.closestPointToPoint(tmp, closest); const dist = closest.distanceTo(tmp);
      if (live && dist < 6) o.lerp(closest.sub(tmp).multiplyScalar(0.5 * (1 - dist / 6)), 0.04); else o.multiplyScalar(0.97);
      ffPos[k * 3] = tmp.x + o.x; ffPos[k * 3 + 1] = tmp.y + o.y; ffPos[k * 3 + 2] = tmp.z + o.z;
    }
    ffGeo.attributes.position.needsUpdate = true; ffMat.uniforms.time.value = t;

    smoke.forEach((S) => { const k = (S.t + t * 0.05) % 1; S.s.position.set(-30 + 0 + 13 + Math.sin(k * 6 + t * 0.3) * k * 3 + k * 6, 0 + 30 + k * 16, -35 - k * 2); S.s.position.x = 13 + Math.sin(k * 6 + t * 0.3) * k * 3 + k * 6; S.s.position.z = -35 - k * 2; const sc = 2 + k * 9; S.s.scale.set(sc, sc, 1); S.s.material.opacity = Math.sin(k * Math.PI) * 0.12; });

    leaves.forEach((L) => {
      if (live) L.t += dt;
      L.m.position.set(L.x + Math.sin(L.t * 1.3 + L.ph) * 1.2 + L.t * 0.4 * L.drift, L.y - L.t * 0.9, L.z + Math.cos(L.t + L.ph) * 0.6);
      L.m.rotation.set(Math.sin(L.t * 2 + L.ph) * 1.1, L.t * 0.7, L.t * L.spin);
      if (L.m.position.y < 0.2) spawnLeaf(L);
    });

    composer.render(dt);
  }

  const proj = new THREE.Vector3();
  return {
    render,
    react(id) {
      const c = cast[id]; if (!c) return;
      c.tapped = api.quiet ? -10 : api.time;
      if (c.c.mode === MODES.water) { ripple(c.home.x, c.home.z, 5, 1.6); ripple(c.home.x, c.home.z, 3, 1.2); }
    },
    project(id) {
      const c = cast[id]; if (!c) return null;
      proj.copy(c.mesh.position); proj.y += c.size * 0.95; proj.project(camera);
      return { x: (proj.x + 1) / 2 * innerWidth, y: (1 - proj.y) / 2 * innerHeight, visible: Math.abs(proj.x) < 1 && Math.abs(proj.y) < 1 && proj.z < 1 };
    },
  };
}
