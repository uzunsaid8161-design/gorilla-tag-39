// Weihnachtsdeko für die Spielmaps und die Wahl-Lobby: Kamin, Baum, Geschenke, Schneemänner, Lichter
import * as THREE from 'three';

const std = (color, o) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });
const glowing = color => new THREE.MeshBasicMaterial({ color, toneMapped: false });
const LIGHTS = [0xff3b30, 0xffd60a, 0x32ade6, 0x60ff70, 0xff66c4];

function kit(group) {
  const m = {
    brick: std(0x9c4232, { emissive: 0x1c0804 }), stone: std(0x8d857c), wood: std(0x5a3820), soot: std(0x0c0808), red: std(0xc01828, { emissive: 0x300408 }),
    green: std(0x237040, { flatShading: true, emissive: 0x0e3018 }), white: std(0xf4f9ff, { emissive: 0x2a3440 }), gold: std(0xffc640, { metalness: 0.6, roughness: 0.3, emissive: 0x4a3000 }),
    coal: std(0x101014), orange: std(0xff7a14), flame: [0xff5a10, 0xff9a20, 0xffe060].map(glowing), bulbs: LIGHTS.map(glowing)
  };
  const geo = { box: new THREE.BoxGeometry(1, 1, 1), ball: new THREE.SphereGeometry(1, 12, 9), cone: new THREE.ConeGeometry(1, 1, 10), cyl: new THREE.CylinderGeometry(1, 1, 1, 10) };
  const add = (to, g, mat, x, y, z, sx, sy = sx, sz = sx) => { const o = new THREE.Mesh(geo[g], mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  const at = (x, y, z, rot = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot; group.add(g); return g; };
  const flames = [];

  // Kamin mit Schornstein, Feuer, Sims, Socken und Kranz; Vorderseite zeigt nach +z
  function fireplace(x, y, z, rot, chimney = 1.4) {
    const g = at(x, y, z, rot);
    add(g, 'box', m.stone, 0, 0.08, 0.35, 3, 0.16, 1.3);
    for (const s of [-1, 1]) add(g, 'box', m.brick, s * 0.95, 0.95, 0, 0.6, 1.6, 0.8);
    add(g, 'box', m.soot, 0, 0.9, -0.28, 1.35, 1.5, 0.2);
    add(g, 'box', m.brick, 0, 1.95, 0, 2.5, 0.5, 0.8);
    add(g, 'box', m.wood, 0, 2.28, 0.08, 2.9, 0.16, 1.05);
    add(g, 'box', m.brick, 0, 2.36 + chimney / 2, -0.05, 1.3, chimney, 0.65);
    for (let row = 0; row < 6; row++) for (const s of [-1, 1]) add(g, 'box', m.stone, s * (row % 2 ? 0.82 : 1.05), 0.3 + row * 0.3, 0.41, 0.3, 0.12, 0.03);
    for (const r of [0.5, -0.5]) add(g, 'cyl', m.wood, 0, 0.27, 0.05, 0.1, 0.9, 0.1).rotation.set(0, r, Math.PI / 2);
    for (let i = 0; i < 9; i++) flames.push(add(g, 'cone', m.flame[i % 3], (i % 5 - 2) * 0.17, 0.55, 0.05 + (i % 2) * 0.08, 0.13 - (i % 3) * 0.03, 0.55 - (i % 3) * 0.12, 0.1));
    for (const [i, sx] of [-1.05, -0.62, 0.62, 1.05].entries()) {     // Socken am Sims
      const sock = i % 2 ? m.green : m.red;
      add(g, 'box', sock, sx, 1.93, 0.62, 0.2, 0.42, 0.07); add(g, 'box', sock, sx + 0.08, 1.7, 0.62, 0.34, 0.16, 0.07); add(g, 'box', m.white, sx, 2.17, 0.62, 0.26, 0.11, 0.09);
    }
    for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; add(g, 'ball', i % 4 ? m.green : m.red, Math.cos(a) * 0.36, 2.95 + Math.sin(a) * 0.36, 0.34, i % 4 ? 0.13 : 0.08); }
    for (const [i, sx] of [-1.25, -0.9, 0.9, 1.25].entries()) add(g, 'cyl', i % 2 ? m.red : m.white, sx, 2.5, 0.3, 0.05, 0.3, 0.05);
    const light = new THREE.PointLight(0xff8a30, 22, 11, 1.5); light.position.set(0, 0.8, 1); g.add(light);
    flames.light = [...(flames.light || []), light];
    return g;
  }
  function tree(x, y, z, size = 1) {
    const g = at(x, y, z); g.scale.setScalar(size);
    add(g, 'cyl', m.wood, 0, 0.3, 0, 0.18, 0.6, 0.18);
    for (let i = 0; i < 4; i++) {
      const r = 1.25 - i * 0.25, h = 0.55 + i * 0.6;
      add(g, 'cone', m.green, 0, h + 0.25, 0, r, 1, r);
      for (let k = 0; k < 9 - i; k++) { const a = k / (9 - i) * 6.283 + i; add(g, 'ball', k % 2 ? m.bulbs[(k + i) % 5] : k % 4 ? m.red : m.gold, Math.cos(a) * r * 0.86, h - 0.13, Math.sin(a) * r * 0.86, 0.085); }
    }
    add(g, 'ball', m.bulbs[1], 0, 3.25, 0, 0.19);
    for (let i = 0; i < 6; i++) { const a = i * 1.1, s = 0.28 + (i % 3) * 0.08; present(g, Math.cos(a) * 1.35, 0, Math.sin(a) * 1.35, s, i); }
    return g;
  }
  function present(to, x, y, z, s, i) {
    const paper = [m.red, m.green, m.bulbs[2], m.gold][i % 4], band = i % 4 === 3 ? m.red : m.gold;
    add(to, 'box', paper, x, y + s / 2, z, s); add(to, 'box', band, x, y + s / 2, z, s * 1.03, s * 1.03, s * 0.18); add(to, 'box', band, x, y + s / 2, z, s * 0.18, s * 1.03, s * 1.03);
    for (const d of [-1, 1]) add(to, 'ball', band, x + d * s * 0.14, y + s * 1.07, z, s * 0.16, s * 0.09, s * 0.11);
  }
  function snowman(x, y, z, rot) {
    const g = at(x, y, z, rot);
    add(g, 'ball', m.white, 0, 0.45, 0, 0.55); add(g, 'ball', m.white, 0, 1.15, 0, 0.4); add(g, 'ball', m.white, 0, 1.7, 0, 0.28);
    for (const s of [-1, 1]) { add(g, 'ball', m.coal, s * 0.1, 1.77, 0.25, 0.04); add(g, 'cyl', m.wood, s * 0.55, 1.25, 0, 0.03, 0.7, 0.03).rotation.z = -s * 1.1; }
    for (let i = 0; i < 3; i++) add(g, 'ball', m.coal, 0, 1.3 - i * 0.18, 0.39, 0.045);
    add(g, 'cone', m.orange, 0, 1.68, 0.42, 0.06, 0.32, 0.06).rotation.x = Math.PI / 2;
    add(g, 'cyl', m.red, 0, 1.46, 0, 0.3, 0.1, 0.3); add(g, 'cyl', m.coal, 0, 1.93, 0, 0.33, 0.04, 0.33); add(g, 'cyl', m.coal, 0, 2.11, 0, 0.2, 0.34, 0.2);
    return g;
  }
  function cane(x, y, z, rot) {
    const g = at(x, y, z, rot);
    for (let i = 0; i < 10; i++) add(g, 'cyl', i % 2 ? m.red : m.white, 0, 0.09 + i * 0.18, 0, 0.09, 0.18, 0.09);
    for (let i = 0; i < 7; i++) { const a = Math.PI - i / 6 * Math.PI; add(g, 'ball', i % 2 ? m.red : m.white, 0.27 + Math.cos(a) * 0.27, 1.82 + Math.sin(a) * 0.27, 0, 0.1); }
  }
  // durchhängende Lichterkette von a nach b
  function lights(a, b, sag = 0.5) {
    const n = Math.ceil(a.distanceTo(b) * 3);
    for (let i = 0; i <= n; i++) {
      const p = a.clone().lerp(b, i / n); p.y -= Math.sin(i / n * Math.PI) * sag;
      add(group, 'ball', m.green, p.x, p.y, p.z, 0.07); add(group, 'ball', m.bulbs[i % 5], p.x, p.y - 0.09, p.z, 0.055, 0.075, 0.055);
    }
  }
  const animate = time => {
    flames.forEach((f, i) => { f.scale.y = (0.55 - (i % 3) * 0.12) * (1 + Math.sin(time * 9 + i * 2.1) * 0.25); });
    for (const l of flames.light || []) l.intensity = 20 + Math.sin(time * 11) * 3 + Math.sin(time * 27) * 2;
    m.bulbs.forEach((b, i) => b.color.setHex(LIGHTS[i]).multiplyScalar(0.65 + 0.35 * Math.sin(time * 2.5 + i * 1.3)));
  };
  return { fireplace, tree, snowman, cane, lights, present, at, add, m, animate };
}

// Deko rund um den Startpunkt einer Spielmap. ground(x, z) = Bodenhöhe, solid(a, b, r) = Kollision
export function buildChristmas(group, { ground, solid, tree = false }) {
  const k = kit(group), V = (x, y, z) => new THREE.Vector3(x, y, z);
  const block = (x, z, r, h) => { const y = ground(x, z); solid(V(x, y, z), V(x, y + h, z), r); return y; };
  for (const dx of [-0.9, 0, 0.9]) block(8 + 0, -1 + dx, 0.55, 2.2);
  k.fireplace(8, ground(8, -1), -1, -Math.PI / 2);
  if (tree) k.tree(-8, block(-8, -4, 0.8, 2.5), -4, 1.2);       // Maps ohne eigenen Weihnachtsbaum
  for (const [x, z, a] of [[-6, 5, 2.3], [6.5, -7, -0.7], [3, 9, 3.4]]) k.snowman(x, block(x, z, 0.45, 1.6), z, a);
  for (const x of [-3.5, 3.5]) { k.cane(x, block(x, 6.5, 0.12, 2), 6.5, x < 0 ? 0 : Math.PI); }
  for (let i = 0; i < 6; i++) { const x = 6.3 + (i % 2) * 0.6, z = -3.8 + (i % 3) * 0.45; k.present(group, x, ground(x, z), z, 0.3 + (i % 3) * 0.1, i); }
  const posts = [[-6, -6], [6, -6], [6, 5.5], [-6, 7]].map(([x, z]) => { const y = block(x, z, 0.12, 3.4); k.add(group, 'cyl', k.m.wood, x, y + 1.7, z, 0.1, 3.4, 0.1); return V(x, y + 3.4, z); });
  posts.forEach((p, i) => k.lights(p, posts[(i + 1) % posts.length]));
  return k.animate;
}

// Wahl-Lobby: Raum von -8 bis 8, Boden auf Höhe Y. Die vordere Wand bleibt für die Wahltafeln frei
export function decorateLobby(group, Y, R) {
  const k = kit(group), V = (x, y, z) => new THREE.Vector3(x, y, z);
  k.fireplace(0, Y, R - 0.45, Math.PI);
  k.tree(5.9, Y, 5.9, 1.15);
  k.snowman(-7, Y, -6.6, 0.8); k.snowman(7, Y, -6.6, -0.8);
  for (const x of [-2.2, 2.2]) k.cane(x, Y, R - 0.5, x < 0 ? Math.PI : 0);
  for (const z of [-7.6, 7.6]) k.lights(V(7.8, Y + 4.2, z), V(7.8, Y + 4.2, 0), 0.6);
  for (let i = 0; i < 5; i++) k.present(group, -2.6 - (i % 3) * 0.5, Y, R - 1 - (i % 2) * 0.5, 0.35 + (i % 3) * 0.1, i);
  return k.animate;
}

// Weihnachtsmütze für Monster (sitzt am Kopf und fliegt mit ihm ab)
const felt = std(0xd0101c, { emissive: 0x3a0206 }), fur = std(0xffffff, { roughness: 1, emissive: 0x404448 });
const brim = new THREE.TorusGeometry(0.135, 0.042, 10, 24).rotateX(Math.PI / 2), lower = new THREE.CylinderGeometry(0.085, 0.135, 0.17, 18),
  tip = new THREE.ConeGeometry(0.085, 0.22, 16), pom = new THREE.SphereGeometry(0.052, 12, 10);
export function santaHat() {
  const g = new THREE.Group();
  const add = (geo, mat, x, y, z, tilt = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.z = tilt; o.castShadow = true; g.add(o); };
  add(brim, fur, 0, 0, 0); add(lower, felt, 0, 0.09, 0); add(tip, felt, 0.055, 0.25, 0, -0.6); add(pom, fur, 0.12, 0.34, 0);
  g.position.set(0, 0.19, 0.02); g.rotation.set(0.12, 0, -0.1); g.scale.setScalar(1.15);
  return g;
}
