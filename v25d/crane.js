import * as THREE from 'three';

const NOISE = /* glsl */`
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;
const OUT = `
#include <colorspace_fragment>
`;

// Cranes crossing a night sky, shared by the lake map and any place with open sky (Cohort Atlas's roof).
// The wingbeat is painted: crane-flap.png is a strip of FRAMES storybook gouache frames of one crane flying left
// (wings raised, sweeping down, fully down, lifting back), and the bird steps through them like hand-drawn
// animation. A beat is quick down, slow up; now and then the pair glide on outspread wings.
// (Earlier the single painted crane was cut into wing and body pieces and bent, which tore along the cuts on the downstroke.)
// The colour is graded to the night: a little moonlit, under a veil of night air.
export const FRAMES = 4;
// share of one beat spent on each frame: raised, sweeping down, down, lifting back
const HOLD = [0.3, 0.16, 0.22, 0.32];
const GLIDE_FRAME = 1;
const craneVertex = /* glsl */`
  varying vec2 vI;
  void main() {
    vI = vec2(uv.x, 1.0 - uv.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const craneFragment = /* glsl */`
  uniform sampler2D map; uniform float frame; varying vec2 vI; ${NOISE}
  void main() {
    vec2 i = vI;
    vec4 c = texture2D(map, vec2((frame + i.x) / ${FRAMES}.0, 1.0 - i.y), 0.4);   // a touch soft, like paint, not ink
    // moonlit: cooled a little, warm white kept where the paint is brightest (the painting has its own grain)
    float l = dot(c.rgb, vec3(0.3, 0.59, 0.11));
    c.rgb = mix(c.rgb * vec3(0.78, 0.84, 0.96), c.rgb * vec3(0.97, 0.96, 0.93), smoothstep(0.7, 0.95, l));
    c.rgb *= 0.97 + 0.05 * noise(i * 70.0) - 0.03 * noise(i * 9.0 + 4.0);   // a faint uneven wash
    c.rgb = mix(c.rgb, vec3(0.17, 0.21, 0.4), 0.12);                        // night air between us and it
    if (c.a < 0.03) discard;
    gl_FragColor = c; ${OUT}
  }`;

// which painted frame a beat phase (radians) shows
const frameAt = (beat) => {
  let f = (beat / (Math.PI * 2)) % 1; if (f < 0) f += 1;
  for (let k = 0; k < FRAMES; k++) { if (f < HOLD[k]) return k; f -= HOLD[k]; }
  return FRAMES - 1;
};

// flock: [start delay s, height v (painting fraction), width w (fraction of the frame), depth d] per bird.
// toWorld(u, v, d) and frameW(d) map painting fractions into the scene. They fly right to left, one crossing
// every `period` seconds. Returns update(t, dt, live) for the frame loop, and dispose().
export function makeCranes({ scene, tex, toWorld, frameW, flock, period = 46, order = 1.9 }) {
  const geo = new THREE.PlaneGeometry(1, 1), mats = [];
  const cranes = flock.map(([delay, v, w, d], k) => {
    const u = { map: { value: tex }, frame: { value: 0 } };
    const group = new THREE.Group(), s = w * frameW(d); group.scale.set(s, s, 1); scene.add(group);
    const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: craneVertex, fragmentShader: craneFragment, transparent: true, depthWrite: false });
    mats.push(mat);
    const m = new THREE.Mesh(geo, mat); m.renderOrder = order; m.frustumCulled = false; group.add(m);
    return { group, u, delay, v, d, k, beat: k * 2.2 };
  });
  const update = (t, dt, live) => cranes.forEach((C) => {
    // the pair fly together, the second a wingspan behind; beats around 1.1 a second, with glides between
    const k = ((t + C.delay) % period) / period;
    const flap = 0.5 + 0.5 * Math.sin(t * 0.33 + C.k * 0.9) + 0.25 * Math.sin(t * 0.81 + C.k);
    const g = Math.min(1, Math.max(0, (flap - 0.2) / 0.45)), amp = 0.025 + 0.975 * g * g * (3 - 2 * g);   // a glide is nearly still
    if (live) C.beat += dt * (6.6 + C.k * 0.5) * (0.55 + 0.45 * amp);
    // gliding: hold the outspread wings; otherwise step through the painted beat
    C.u.frame.value = amp < 0.35 ? GLIDE_FRAME : frameAt(C.beat);
    const u = 1.25 - k * 1.5;
    let v = C.v + Math.sin(k * Math.PI * 2) * 0.025 + Math.sin(k * Math.PI * 7 + C.k) * 0.006;
    v -= Math.sin(C.beat + 0.4) * 0.0035 * amp;                  // the body lifts on each downstroke
    v += (1 - amp) * 0.004;                                       // and sinks a little while gliding
    C.group.position.copy(toWorld(u, v, C.d));
    // nose up as it climbs: from the path it flies, not the wingbeat bob, so the body doesn't nod every beat
    const q = Math.PI * k, vel = Math.PI / period * (0.05 * Math.cos(2 * q) + 0.042 * Math.cos(7 * q + C.k));
    C.group.rotation.z += (Math.max(-0.14, Math.min(0.14, vel * 6)) - C.group.rotation.z) * (1 - Math.exp(-3 * dt));
  });
  const dispose = () => { cranes.forEach((C) => scene.remove(C.group)); geo.dispose(); mats.forEach((m) => m.dispose()); };
  return { update, dispose };
}
