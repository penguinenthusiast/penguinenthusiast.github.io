import * as THREE from 'three';

const NOISE = /* glsl */`
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;
const OUT = `
#include <colorspace_fragment>
`;

// Cranes crossing a night sky, shared by the lake map and any place with open sky (Cohort Atlas's roof).
// The painted crane (a storybook gouache crane, like the spirits) is cut into three pieces that share its picture: the far wing (drawn behind the body),
// the body, and the near wing (drawn in front). Each wing hinges on the line where it meets the body and
// beats through it: raised as painted, then swept down below the body, the tip trailing the shoulder so the
// stroke rolls out along the feathers. A beat is quick down, slow up; now and then the pair glide.
// The colour is graded to the night: a little moonlit, the undersides in shadow.
const craneVertex = /* glsl */`
  uniform float beat, amp, part; varying vec2 vI; varying float vUnder;
  // image coords (x right, y down). Where each wing meets the body:
  float shoulderFar(float x) { return 0.53 - max(x - 0.43, 0.0) * 0.25; }
  float shoulderNear(float x) { return 0.555 + (x - 0.48) * 0.17 - max(x - 0.7, 0.0) * 0.6; }
  // a wing's apparent height through the beat: 1 raised as painted, about -0.55 swept down past the body
  float stroke(float ph) { float p = ph + 0.34 * (1.0 - cos(ph)); return 0.225 + 0.775 * cos(p); }   // about 40% a strong downstroke, 60% a floating recovery
  void main() {
    vec2 im = vec2(uv.x, 1.0 - uv.y); vI = im; vUnder = 0.0;
    if (part != 1.0) {
      float py = part < 1.0 ? shoulderFar(im.x) : shoulderNear(im.x);
      float h = py - im.y;
      if (h > 0.0) {
        float reach = clamp(h / 0.4, 0.0, 1.0);
        float s = mix(0.42, stroke(beat - reach * 1.1 - (part < 1.0 ? 0.25 : 0.0)), amp);   // gliding: held a little raised
        im.y = py - h * s;
        im.x -= (1.0 - s) * 0.035 * reach;                                                  // tips reach forward on the downstroke
        vUnder = 1.0 - smoothstep(-0.3, 0.15, s);
      }
    } else {
      float legs = smoothstep(0.66, 0.78, im.x) * smoothstep(0.66, 0.72, im.y);
      im.y += sin(beat - 1.2) * 0.012 * legs * amp;                                          // the trailing legs sway
      im.y += sin(beat + im.x * 2.0) * 0.004 * amp;                                          // the body flexes with the beat
    }
    gl_Position = projectionMatrix * modelViewMatrix * vec4(im.x - 0.5, 0.5 - im.y, 0.0, 1.0);
  }`;
const craneFragment = /* glsl */`
  uniform sampler2D map; uniform float part; varying vec2 vI; varying float vUnder; ${NOISE}
  float shoulderFar(float x) { return 0.53 - max(x - 0.43, 0.0) * 0.25; }
  float shoulderNear(float x) { return 0.555 + (x - 0.48) * 0.17 - max(x - 0.7, 0.0) * 0.6; }
  void main() {
    vec2 i = vI;
    vec2 A = vec2(0.47, 0.555), B = vec2(0.64, 0.29);
    float nearSide = step(0.0, (B.x - A.x) * (i.y - A.y) - (B.y - A.y) * (i.x - A.x));
    float which = nearSide > 0.5 && i.y < shoulderNear(i.x) ? 2.0 : (i.x > 0.3 && i.y < shoulderFar(i.x) ? 0.0 : 1.0);
    if (abs(which - part) > 0.5) discard;
    vec4 c = texture2D(map, vec2(i.x, 1.0 - i.y), 0.4);                 // a touch soft, like paint, not ink
    // moonlit: cooled a little, warm white kept where the paint is brightest (the painting has its own grain)
    float l = dot(c.rgb, vec3(0.3, 0.59, 0.11));
    c.rgb = mix(c.rgb * vec3(0.78, 0.84, 0.96), c.rgb * vec3(0.97, 0.96, 0.93), smoothstep(0.7, 0.95, l));
    c.rgb *= 0.97 + 0.05 * noise(i * 70.0) - 0.03 * noise(i * 9.0 + 4.0);   // a faint uneven wash
    c.rgb *= 1.0 - vUnder * 0.32;                                           // the underside of a wing, out of the moonlight
    c.rgb = mix(c.rgb, vec3(0.17, 0.21, 0.4), 0.12);                        // night air between us and it
    if (c.a < 0.03) discard;
    gl_FragColor = c; ${OUT}
  }`;

// flock: [start delay s, height v (painting fraction), width w (fraction of the frame), depth d] per bird.
// toWorld(u, v, d) and frameW(d) map painting fractions into the scene. They fly right to left, one crossing
// every `period` seconds. Returns update(t, dt, live) for the frame loop, and dispose().
export function makeCranes({ scene, tex, toWorld, frameW, flock, period = 46, order = 1.9 }) {
  const geo = new THREE.PlaneGeometry(1, 1, 56, 56), mats = [];
  const cranes = flock.map(([delay, v, w, d], k) => {
    const u = { map: { value: tex }, beat: { value: k * 2.2 }, amp: { value: 1 } };
    const group = new THREE.Group(), s = w * frameW(d); group.scale.set(s, s, 1); scene.add(group);
    [0, 1, 2].forEach((part) => {
      // a wing swept below the body is mirrored, so its back faces the camera: draw both sides
      const mat = new THREE.ShaderMaterial({ uniforms: { ...u, part: { value: part } }, vertexShader: craneVertex, fragmentShader: craneFragment, transparent: true, depthWrite: false, side: THREE.DoubleSide });
      mats.push(mat);
      const m = new THREE.Mesh(geo, mat); m.renderOrder = order + part * 0.1; m.frustumCulled = false; group.add(m);
    });
    return { group, u, delay, v, d, k, beat: k * 2.2 };
  });
  const update = (t, dt, live) => cranes.forEach((C) => {
    // the pair fly together, the second a wingspan behind; beats around 1.1 a second, with glides between
    const k = ((t + C.delay) % period) / period;
    const flap = 0.5 + 0.5 * Math.sin(t * 0.33 + C.k * 0.9) + 0.25 * Math.sin(t * 0.81 + C.k);
    const g = Math.min(1, Math.max(0, (flap - 0.2) / 0.45)), amp = 0.025 + 0.975 * g * g * (3 - 2 * g);   // a glide is nearly still
    if (live) C.beat += dt * (6.6 + C.k * 0.5) * (0.55 + 0.45 * amp);
    C.u.beat.value = C.beat; C.u.amp.value = amp;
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
