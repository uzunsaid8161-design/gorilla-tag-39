// Geheime Räume: versteckter Eingang + Tür, die ein Schalter oder ein Code öffnet. Drinnen liegt ein Bolt.
import * as THREE from 'three';
import { addCollider, secrets, height } from './world.js';
import { sound } from './audio.js';

//  x/z: Lage, yaw: Richtung der Tür, hide: Tarnung, code: Zahlen (ohne Code gibt es einen Hebel), clue: Ort des Hinweises
const ROOMS = {
  forest:  { x: -18, z: 12, yaw: 2.1, hide: 'water', color: 0x6b6f66 },
  frost:   { x: 18, z: 14, yaw: -2.2, hide: 'wall', color: 0x9fb4c8, code: '3142', clue: [-6, -8] },
  swamp:   { x: -7, z: 7, yaw: 2.35, hide: 'tree', color: 0x55604a, code: '2413', clue: [6, 9] },
  regular: { x: 10.8, z: 33.4, yaw: -Math.PI / 2, hide: 'wall', color: 0x8a5a38, code: '4231', clue: [-3.5, 21.2] }
};
function paint(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const label = text => paint(256, 128, g => { g.fillStyle = '#20150c'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#ffd35a'; g.font = 'bold 56px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 64, 240); });

export function buildSecretRoom(group, map) {
  const R = ROOMS[map];
  if (!R) return null;
  const base = height(R.x, R.z), W = 3.6, H = 2.9;
  const root = new THREE.Group(); root.position.set(R.x, base, R.z); root.rotation.y = R.yaw; group.add(root);
  root.updateMatrixWorld(true);
  const at = (x, y, z) => root.localToWorld(new THREE.Vector3(x, y, z));
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...o });
  const stone = std(R.color), dark = std(0x2a2420), wood = std(0x6b4226);
  const box = (m, x, y, z, sx, sy, sz, parent = root) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); o.position.set(x, y, z); parent.add(o); return o; };
  const solid = (x1, z1, x2, z2, list) => { for (let y = 0.25; y < H; y += 0.4) list?.push(addCollider(at(x1, y, z1), at(x2, y, z2), 0.22)) ?? addCollider(at(x1, y, z1), at(x2, y, z2), 0.22); };
  const h = W / 2;
  box(stone, -h, H / 2 - 0.5, 0, 0.35, H + 1, W); box(stone, h, H / 2 - 0.5, 0, 0.35, H + 1, W); box(stone, 0, H / 2 - 0.5, -h, W, H + 1, 0.35);
  for (const s of [-1, 1]) box(stone, s * 1.3, H / 2 - 0.5, h, 1, H + 1, 0.35);
  box(stone, 0, H - 0.2, h, 1.7, 0.55, 0.36); box(stone, 0, H + 0.15, 0, W + 0.4, 0.3, W + 0.4); box(dark, 0, 0.02, 0, W, 0.06, W);
  solid(-h, -h, -h, h); solid(h, -h, h, h); solid(-h, -h, h, -h); solid(-h, h, -1.05, h); solid(1.05, h, h, h);
  for (let z = -h; z <= h; z += 0.5) addCollider(at(-h, H + 0.2, z), at(h, H + 0.2, z), 0.3);

  // Tür
  const door = box(wood, 0, 1.2, h, 1.65, 2.4, 0.2), blocks = [];
  solid(-0.65, h, 0.65, h, blocks);
  let open = false;
  const unlock = () => { open = true; for (const c of blocks) if (c) { c.a.y -= 50; if (c.b !== c.a) c.b.y -= 50; } sound('coin'); };

  // Belohnung und Licht im Raum
  secrets.push(at(0, 1.1, -0.7));
  const lamp = new THREE.PointLight(0xffc060, 6, 7); lamp.position.set(0, 2.3, 0); root.add(lamp);
  box(wood, 0, 0.35, -1.1, 1.1, 0.7, 0.6); box(std(0xf2b824, { metalness: 0.7, roughness: 0.3 }), 0, 0.73, -1.1, 1.15, 0.08, 0.65);

  // Schalter oder Zahlenfeld
  const buttons = [];
  if (R.code) {
    box(dark, 1.3, 1.2, h + 0.22, 0.75, 0.75, 0.08);
    [1, 2, 3, 4].forEach((n, i) => {
      const x = 1.13 + (i % 2) * 0.34, y = 1.37 - (i >> 1) * 0.34;
      const b = box(new THREE.MeshBasicMaterial({ map: label(n) }), x, y, h + 0.3, 0.24, 0.24, 0.08);
      buttons.push({ mesh: b, p: at(x, y, h + 0.32), n: String(n), down: false });
    });
    const clue = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.5), new THREE.MeshBasicMaterial({ map: label(R.code), side: THREE.DoubleSide }));
    const [cx, cz] = R.clue; clue.position.set(cx, height(cx, cz) + 0.35, cz); clue.rotation.y = Math.atan2(-cx, -cz); group.add(clue);
  } else {
    const lever = new THREE.Group(); lever.position.set(0, 1.1, -h - 0.25); root.add(lever);
    box(dark, 0, 0, 0.04, 0.3, 0.4, 0.1, lever);
    const arm = new THREE.Group(); lever.add(arm); arm.rotation.x = -0.7;
    box(wood, 0, 0.2, 0, 0.07, 0.4, 0.07, arm); box(std(0xd02030), 0, 0.42, 0, 0.14, 0.14, 0.14, arm);
    buttons.push({ mesh: arm, p: at(0, 1.3, -h - 0.45), lever: true, down: false });
  }

  // Tarnung vor dem Eingang
  let water = null;
  if (R.hide === 'water') {
    water = paint(128, 256, g => { g.fillStyle = '#3a8fc8'; g.fillRect(0, 0, 128, 256); for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(235,250,255,${Math.random() * 0.7})`; g.fillRect(Math.random() * 128, Math.random() * 256, 2, 10 + Math.random() * 40); } });
    water.wrapS = water.wrapT = THREE.RepeatWrapping;
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.2, H + 0.3), new THREE.MeshBasicMaterial({ map: water, transparent: true, opacity: 0.88, side: THREE.DoubleSide }));
    fall.position.set(0, H / 2, h + 1.1); root.add(fall);
    box(stone, 0, H + 0.3, h + 0.6, W + 0.6, 0.35, 1.3); box(std(0x3a8fc8, { transparent: true, opacity: 0.8 }), 0, 0.04, h + 1.4, W, 0.05, 1.2);
  } else if (R.hide === 'wall') {
    box(stone, 0, H / 2 - 0.2, h + 0.62, 2.1, H + 0.2, 0.06);          // Scheinwand: ohne Kollision, einfach durchgehen
  } else {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 7, 12), std(0x4a3320)); trunk.position.set(-0.2, 3, h + 2); root.add(trunk);
    for (const [x, y, r] of [[0, 6.8, 2.6], [-1.6, 6, 1.8], [1.5, 6.3, 1.9]]) { const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), std(0x2f5a30)); leaf.position.set(x, y, h + 2); root.add(leaf); }
    for (let y = 0.3; y < 6; y += 0.6) addCollider(at(-0.2, y, h + 2), at(-0.2, y, h + 2), 1.05);
  }

  let typed = '', t = 0;
  const animate = (time, dt) => {
    if (water) water.offset.y = time * 0.9;
    if (open && door.position.y > -1.4) door.position.y -= dt * 1.6;
  };
  animate.touch = hands => {
    for (const b of buttons) {
      const near = hands.some(x => x.p.distanceTo(b.p) < (b.lever ? 0.45 : 0.15));
      if (near && !b.down && !open) {
        if (b.lever) { b.mesh.rotation.x = 0.7; unlock(); }
        else { typed = (typed + b.n).slice(-4); sound('slap', 0.6); if (typed === R.code) unlock(); }
      }
      b.down = near;
    }
  };
  return animate;
}
