// Jedes Monster hat seinen eigenen Angriff. Reihenfolge wie SKINS: Bleich, Geschenk, Laterne, Spinne, Golem
import * as THREE from 'three';
import { sound } from './audio.js';

const UP = new THREE.Vector3(0, 1, 0), V = () => new THREE.Vector3();
const std = (color, roughness = 0.2, emissive = 0) => new THREE.MeshStandardMaterial({ color, roughness, emissive });
const M = { heart: std(0x8c0f1c), lung: std(0xc0616c, 0.35), liver: std(0x52150f), gut: std(0xc9767c), kidney: std(0x6d1a1a),
  tin: new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 0.85, roughness: 0.35 }), wood: std(0x5a3a20, 0.8),
  stone: std(0x6a6660, 1), leg: std(0x1a0c10, 0.4), gift: std(0x1f8a3a, 0.5), ribbon: std(0xd8b020, 0.3), fire: new THREE.MeshBasicMaterial({ color: 0xff8a20, transparent: true, opacity: 0.75 }) };
const box = new THREE.BoxGeometry(1, 1, 1), ball = new THREE.SphereGeometry(1, 16, 12), rod = new THREE.CylinderGeometry(1, 1, 1, 8), rock = new THREE.DodecahedronGeometry(1);
const coil = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 26 }, (_, i) => new THREE.Vector3(Math.sin(i * 1.9) * 0.12, Math.sin(i * 0.7) * 0.04, (i - 13) * 0.011 + Math.cos(i * 1.9) * 0.05))), 150, 0.025, 8);
const mesh = (parent, geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); parent.add(m); return m; };
// Stab von a nach b
const D = V(), bar = (m, a, b, r) => { D.subVectors(b, a); m.position.copy(a).addScaledVector(D, 0.5); m.scale.set(r, D.length() || 0.01, r); m.quaternion.setFromUnitVectors(UP, D.normalize()); };

// Organe: fein aufgelöst, mit eingefärbten Adern und Furchen, ohne Leuchten (sonst überstrahlt Bloom die Details)
const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38 });
const cache = new Map(), C = new THREE.Color(), dark = new THREE.Color(), N = V();
// Grundform verbeulen (bump) und Adern/Furchen (vein, 0..1) dunkel oder hell einfärben
function shaped(name, base, color, line, bump, vein) {
  if (cache.has(name)) return cache.get(name);
  const g = base(), p = g.attributes.position, col = new Float32Array(p.count * 3);
  g.computeVertexNormals();
  const n = g.attributes.normal.clone();
  C.set(color); dark.set(line);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), v = vein(x, y, z), d = bump(x, y, z, v);
    N.fromBufferAttribute(n, i).multiplyScalar(d);
    p.setXYZ(i, x + N.x, y + N.y, z + N.z);
    const c = C.clone().lerp(dark, v);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  cache.set(name, g); return g;
}
const blob = (sx, sy, sz) => () => new THREE.SphereGeometry(1, 48, 36).scale(sx, sy, sz);
const tube = (pts, r) => () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => V().set(...q))), 140, r, 10);
const veins = f => (x, y, z) => Math.max(0, 1 - Math.abs(Math.sin(x * f + Math.sin(y * f * 0.7) * 2) + Math.sin(z * f * 0.8 + y * f * 0.5)) * 3);
const lumpy = (a, f) => (x, y, z, v) => a * Math.sin(x * f) * Math.sin(y * f) * Math.sin(z * f) + v * 0.004;

export function spillOrgans(cutter, gore, at) {
  const organ = parts => {
    const o = new THREE.Group();
    for (const [geo, x = 0, y = 0, z = 0, rz = 0] of parts) mesh(o, geo, skin, x, y, z).rotation.z = rz;
    o.scale.setScalar(1.35);
    o.position.copy(at); o.rotation.set(Math.random() * 6, Math.random() * 6, 0);
    const p = cutter.piece(o, V().set(Math.random() * 2.4 - 1.2, 1.5 + Math.random() * 2, Math.random() * 2.4 - 1.2), Math.random() * 6 - 3, 0.09);
    if (p) p.life = 40;
  };
  organ([[shaped('heart', blob(0.065, 0.085, 0.055), 0xa3121f, 0x2e0a3a, lumpy(0.005, 60), veins(80))],
    [shaped('aorta', tube([[0, 0, 0], [0, 0.05, 0], [0.03, 0.08, 0], [0.065, 0.055, 0]], 0.017), 0xc24a50, 0x701018, () => 0, veins(90)), 0, 0.06, 0]]);
  for (const s of [-1, 1]) organ([[shaped('lung', blob(0.062, 0.12, 0.048), 0xd98a92, 0x6a2338, lumpy(0.004, 120), veins(70)), 0, 0, 0, s * 0.2]]);
  organ([[shaped('liver', blob(0.14, 0.05, 0.09), 0x6b2015, 0x2a0a08, lumpy(0.006, 30), veins(45))]]);
  organ([[shaped('stomach', tube([[0, 0.09, 0], [0.02, 0.03, 0], [0.07, -0.02, 0], [0.03, -0.075, 0], [-0.05, -0.06, 0]], 0.042), 0xd9958c, 0x8a3040, lumpy(0.004, 80), veins(60))]]);
  organ([[shaped('brain', blob(0.085, 0.07, 0.1), 0xe0a0a4, 0x7a3848, (x, y, z, v) => -0.011 * v - (Math.abs(x) < 0.008 ? 0.012 : 0), veins(95))]]);
  organ([[shaped('spleen', blob(0.035, 0.07, 0.028), 0x5a1430, 0x22061a, lumpy(0.003, 90), veins(70))]]);
  for (const s of [-1, 1]) organ([[shaped('kidney', blob(0.04, 0.064, 0.032), 0x8a2a20, 0x3a0c0a, (x, y) => x < 0 ? 0 : -0.012 * Math.exp(-y * y * 2000), veins(100)), 0, 0, 0, s * 0.3]]);
  // Darmschlingen mit Einschnürungen
  const pts = Array.from({ length: 30 }, (_, i) => [Math.sin(i * 1.9) * 0.13, Math.sin(i * 0.7) * 0.045, (i - 15) * 0.012 + Math.cos(i * 1.9) * 0.055]);
  for (let i = 0; i < 4; i++) organ([[shaped('gut', tube(pts, 0.027), 0xe0968f, 0x9a3a48, (x, y, z) => 0.004 * Math.sin((x + z) * 260), veins(75))]]);
  // Rippenbögen, Wirbelsäule und Dickdarm
  const rib = tube([[0, 0, 0], [0.09, 0.02, 0.02], [0.14, 0.01, 0.09], [0.11, -0.02, 0.16]], 0.012);
  for (const s of [-1, 1]) organ([0, 1, 2].map(k => [shaped('rib', rib, 0xe4d6b8, 0x8a1a18, lumpy(0.001, 90), veins(40)), 0, k * 0.045, 0, s * 0.15]));
  organ(Array.from({ length: 6 }, (_, k) => [shaped('vertebra', blob(0.032, 0.022, 0.032), 0xd8c8a8, 0x6a1410, lumpy(0.004, 140), veins(60)), Math.sin(k) * 0.01, k * 0.042, 0]));
  organ([[shaped('colon', tube([[-0.11, -0.08, 0], [-0.12, 0.08, 0], [0, 0.11, 0.02], [0.12, 0.08, 0], [0.11, -0.08, 0]], 0.038), 0xc98a7a, 0x6a2a30, (x, y) => 0.008 * Math.sin((x + y) * 130), veins(65))]]);
  gore.burst(at, 1);
}

export function createAttacks(scene, gore, cutter, kill) {
  let list = [];
  const busy = n => list.some(a => a.v === n || a.n === n);
  function start(kind, v, from, n = null) {
    if (busy(v) || (n && busy(n))) return false;
    const g = new THREE.Group(), parts = []; scene.add(g);
    if (kind === 0) { mesh(g, rod, M.wood, 0, 0.45, 0, 0.03, 0.9, 0.03); mesh(g, box, M.tin, 0, 0.95, 0, 0.3, 0.3, 0.55); }
    if (kind === 1) { parts.push(mesh(g, box, M.gift, 0, 0, 0, 0.95, 1.1, 0.95)); mesh(g, box, M.ribbon, 0, 0, 0, 0.99, 1.12, 0.14); mesh(g, box, M.ribbon, 0, 0, 0, 0.14, 1.12, 0.99); }
    if (kind === 2) parts.push(mesh(g, ball, M.fire, 0, 0, 0, 0.1));
    if (kind === 3) for (let i = 0; i < 6; i++) parts.push([mesh(g, rod, M.leg), mesh(g, rod, M.leg)]);
    if (kind === 4) for (let i = 0; i < 2; i++) parts.push(mesh(g, rock, M.stone, 0, 0, 0, 0.32));
    v.pulled = true;
    list.push({ kind, v, n, g, parts, t: 0, from: from.clone(), head: v.head.clone(), size: v.g.body.scale.clone(), drip: 0 });
    sound('growl'); return true;
  }
  function end(a) { a.g.removeFromParent(); a.v.pulled = false; a.v.g.body.scale.copy(a.size); }
  function cancel(n) { list = list.filter(a => (a.v !== n && a.n !== n) || (end(a), false)); }
  function update(dt) {
    list = list.filter(a => {
      const { v, n, g, kind } = a, len = kind === 0 ? 1.1 : 1.8, k = Math.min(1, (a.t += dt) / len);
      if (v.dead || n?.dead) { end(a); return false; }
      const dir = a.head.clone().sub(n ? n.head : a.from).setY(0).normalize(), side = V().set(-dir.z, 0, dir.x), chest = a.head.clone().setY(a.head.y - 0.35);
      let squeeze = 0; v.head.copy(a.head);
      if (kind === 0) {                       // Hammer: ausholen, dann mit voller Wucht zuschlagen
        g.position.copy(a.head).addScaledVector(dir, -0.95).y -= 0.55;
        const swing = k < 0.75 ? -0.9 * (k / 0.75) : -0.9 + 2.3 * ((k - 0.75) / 0.25) ** 2;
        g.quaternion.setFromAxisAngle(side, -swing);
      } else if (kind === 1) {                // Geschenkbox fällt drüber, wackelt und platzt
        g.position.copy(chest).y += Math.max(0, 1 - k * 3) * 2.5;
        g.rotation.z = k > 0.4 ? Math.sin(a.t * 45) * 0.12 * k : 0; squeeze = k * 0.4;
      } else if (kind === 2) {                // Laternenfeuer wächst um das Opfer
        g.position.copy(chest); a.parts[0].scale.setScalar(0.1 + k * 0.6 + Math.sin(a.t * 30) * 0.04);
        v.head.x += Math.sin(a.t * 55) * 0.04 * k;
      } else if (kind === 3) {                // Spinnenarme wickeln sich herum und zerpressen
        squeeze = Math.max(0, (k - 0.3) / 0.7);
        const root = (n ? n.head : a.from).clone(); root.y -= 0.3;
        a.parts.forEach(([up, low], i) => {
          const s = i < 3 ? -1 : 1, h = (i % 3) * 0.24 - 0.24, reach = Math.min(1, k * 3), r = 0.55 - squeeze * 0.34;
          const knee = chest.clone().addScaledVector(side, s * r * 1.5); knee.y += h + 0.2;
          const tip = chest.clone().addScaledVector(dir, 0.3 - squeeze * 0.2).addScaledVector(side, s * r * 0.25); tip.y += h;
          knee.lerpVectors(root, knee, reach); tip.lerpVectors(root, tip, reach);
          bar(up, root, knee, 0.045); bar(low, knee, tip, 0.03);
        });
      } else {                                // Golem: zwei Steinfäuste schlagen zusammen
        const gap = k < 0.7 ? 0.9 + k * 0.6 : Math.max(0.2, 1.32 - (k - 0.7) * 5);
        a.parts.forEach((f, i) => f.position.copy(chest).addScaledVector(side, (i ? 1 : -1) * gap));
        squeeze = Math.max(0, (k - 0.85) * 6);
      }
      squeeze = Math.min(1, squeeze);
      v.g.update(v.head, v.q, v.hands);
      v.g.body.scale.set(a.size.x * (1 - squeeze * 0.55), a.size.y * (1 + squeeze * 0.2), a.size.z * (1 - squeeze * 0.55));
      if (squeeze > 0.2 && (a.drip -= dt) <= 0) { a.drip = 0.12; gore.burst(chest, 0.08 + squeeze * 0.15); sound('slap', 0.4); }
      if (n) {                                // das Monster schaut hin und führt die Arme mit
        n.yaw = Math.atan2(-dir.x, -dir.z); n.q.setFromAxisAngle(UP, n.yaw);
        n.hands.forEach((h, i) => h.p.copy(n.head).addScaledVector(dir, 0.45).addScaledVector(side, (i ? 0.2 : -0.2)).setY(n.head.y - 0.2 + (kind === 0 ? (k < 0.75 ? k : 0.2) * 0.8 : Math.sin(a.t * 9) * 0.1)));
        n.g.update(n.head, n.q, n.hands);
      }
      if (k < 1) return true;
      end(a); v.g.update(v.head, v.q, v.hands);
      gore.burst(v.head, 1.5); gore.burst(chest, 3.5);      // der Körper zerplatzt
      kill(v, n); sound('bounce', 1);
      return false;
    });
  }
  return { start, update, cancel, busy, clear: () => { list.forEach(end); list = []; } };
}
