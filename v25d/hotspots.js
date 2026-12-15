// Clickable scenery: an invisible target over part of a painting, a small spirit-light that bobs above it
// so visitors can find it, and a soft glow when the pointer is over it. Used on the lake map and in every place.
import * as THREE from 'three';
import { glowSprite } from '../shared/sprites.js';

// spots: [{ id, rect: [u0, v0, u1, v1] (image fractions, v from the top), d (depth), label, sub, color, to }]
// world(u, v, d) -> Vector3 and fw(d), fh(d) (the painting's frame size at depth d) come from the scene.
// surface(u, v), where given, is the painting's own depth at that point: the glow and the floating light sit
// on it, so they stay over what they mark however far off-centre the camera is.
export function makeHotspots(scene, spots, { world, fw, fh, surface = null, order = 60 }) {
  const list = spots.map((s, k) => {
    const [u0, v0, u1, v1] = s.rect, d = s.d, uc = (u0 + u1) / 2, vc = (v0 + v1) / 2;
    const w = (u1 - u0) * fw(d), h = (v1 - v0) * fh(d);
    const hit = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.copy(world(uc, vc, d)); hit.userData.spot = s.id; scene.add(hit);
    const color = new THREE.Color(s.color || 0xffe3a3);
    const dh = surface ? surface(uc, vc) : d, halo = glowSprite(color, Math.max((u1 - u0) * fw(dh), (v1 - v0) * fh(dh)) * 1.25, 0);
    halo.position.copy(surface ? world(uc, vc, dh) : hit.position); halo.position.z += 0.1; halo.renderOrder = order;
    const mu = s.markAt?.[0] ?? uc, mv = s.markAt?.[1] ?? Math.max(0.02, v0 - 0.025), dm = surface ? surface(mu, mv) : d - 0.2;
    const mark = glowSprite(color, fw(dm) * 0.05, 0.8); mark.renderOrder = order + 1;
    const core = glowSprite(0xffffff, fw(dm) * 0.014, 0.9); core.renderOrder = order + 2;
    const top = world(mu, mv, dm);
    // the floating light is clickable too: it is what people reach for
    const lightHit = new THREE.Mesh(new THREE.PlaneGeometry(fw(dm) * 0.05, fw(dm) * 0.05), hit.material);
    lightHit.position.copy(top); lightHit.userData.spot = s.id; scene.add(lightHit);
    scene.add(halo, mark, core);
    return { ...s, hit, lightHit, halo, mark, core, top, k, hover: 0, size: fw(dm) };
  });
  const meshes = list.flatMap((s) => [s.hit, s.lightHit]);
  return {
    list, meshes,
    byId: (id) => list.find((s) => s.id === id),
    update(t, hoverId, live) {
      for (const s of list) {
        s.hover += ((s.id === hoverId ? 1 : 0) - s.hover) * 0.15;
        const bob = live ? Math.sin(t * 1.6 + s.k * 2.1) : 0;
        const orbit = live ? t * 0.9 + s.k : 0;
        s.mark.position.set(s.top.x + Math.cos(orbit) * s.size * 0.006, s.top.y + bob * s.size * 0.006, s.top.z);
        s.core.position.copy(s.mark.position);
        const pulse = 0.55 + 0.25 * Math.sin(t * 2.4 + s.k);
        s.mark.material.opacity = pulse + s.hover * 0.4;
        s.core.material.opacity = 0.6 + 0.3 * Math.sin(t * 5 + s.k) + s.hover * 0.3;
        // a faint breathing glow says 'this can be opened'; it brightens under the pointer
        s.halo.material.opacity = (live ? 0.05 + 0.04 * Math.sin(t * 1.1 + s.k * 1.7) : 0.06) + s.hover * 0.3;
      }
    },
    dispose() { for (const s of list) { scene.remove(s.hit, s.lightHit, s.halo, s.mark, s.core); s.hit.geometry.dispose(); s.lightHit.geometry.dispose(); s.hit.material.dispose(); s.halo.material.dispose(); s.mark.material.dispose(); s.core.material.dispose(); } },
  };
}

// One label that follows the pointer over clickable scenery.
let label;
export function hotLabel() {
  if (label) return label;
  const el = document.createElement('div'); el.className = 'hot-label'; el.setAttribute('aria-hidden', 'true');
  document.body.append(el);
  let shown = null;
  label = {
    show(spot, x, y) {
      if (!spot) { if (shown) { el.classList.remove('on'); shown = null; } return; }
      if (shown !== spot.id) { el.innerHTML = `<b>${spot.label}</b>${spot.sub ? `<span>${spot.sub}</span>` : ''}`; shown = spot.id; }
      el.classList.add('on');
      el.style.left = Math.min(innerWidth - 150, Math.max(150, x)) + 'px'; el.style.top = Math.max(70, y - 18) + 'px';
    },
  };
  return label;
}
