// Regular: Startwelt. Eine große Blockhütte im Winter, hinten durch das Tor geht es in die Erzmine (z < 19, mining.js)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { addCollider, secrets } from './world.js';
import { makeTextures, glowTexture } from './textures.js';
import { triplanar, facetRock } from './scenery.js';
import { Gorilla } from './gorilla.js';
import { makeMonster } from './monster.js';

export const SPAWN = { x: 0, z: 46 }, PC = { x: -11.6, z: 44 }, PORTAL = { x: 8.8, z: 44, r: 0.95 };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const W = 13, Z0 = 20, Z1 = 52, H = 7;                    // halbe Breite, hinten, vorne, Höhe
let T = null, size = 0;

// shop: { list: [{ id, head() }], label(id), buy(id) }
export function buildRegular(group, Q, shop) {
  if (size !== Q.tex) T = makeTextures(size = Q.tex);
  let seed = 41;
  const rnd = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; group.add(m); return m; };
  const box = (mat, x, y, z, sx, sy, sz) => add(new THREE.BoxGeometry(sx, sy, sz), mat, x, y, z);
  const dummy = new THREE.Object3D();
  const many = (geo, mat, list) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((o, i) => { dummy.position.copy(o.p); dummy.rotation.set(...(o.r || [0, 0, 0])); dummy.scale.set(...(o.s || [1, 1, 1])); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); if (o.c) m.setColorAt(i, o.c); });
    m.receiveShadow = true; m.computeBoundingSphere(); group.add(m); return m;
  };
  const basic = o => new THREE.MeshBasicMaterial({ toneMapped: false, ...o });
  const paint = (w, h, draw) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const sign = (title, sub, color, w, x, y, z, ry = 0) => add(new THREE.PlaneGeometry(w, w / 3), basic({ map: paint(768, 256, g => {
    g.fillStyle = '#2a1a10'; g.fillRect(0, 0, 768, 256); g.strokeStyle = color; g.lineWidth = 12; g.strokeRect(12, 12, 744, 232);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.font = 'bold 82px Georgia, serif'; g.fillText(title, 384, sub ? 100 : 128, 700);
    g.fillStyle = '#fff'; g.font = '40px Arial, sans-serif'; if (sub) g.fillText(sub, 384, 190, 700);
  }) }), x, y, z, ry);

  const wood = triplanar(T.wood, 0.7), bark = triplanar(T.bark, 0.6, 0.25), stone = triplanar(T.rock, 0.3, 0.55, { color: 0xb8b0a4 });
  const logs = triplanar(T.wood, 0.5, 0, { color: 0xd0a070 }), planks = triplanar(T.wood, 0.25, 0, { color: 0xffdcb0 }), dark = triplanar(T.wood, 0.4, 0, { color: 0x6a4a34 });

  // ---------- Hütte: Dielen, Blockbohlen, Balkendecke ----------
  box(planks, 0, -0.06, (Z0 + Z1) / 2, W * 2, 0.1, Z1 - Z0);
  const round = [];
  const log = (x, y, z, len, alongZ) => round.push({ p: V(x, y, z), s: [0.27, len, 0.27], r: alongZ ? [Math.PI / 2, 0, 0] : [0, 0, Math.PI / 2] });
  for (let y = 0.25; y < H; y += 0.48) {
    for (const s of [-1, 1]) log(s * (W + 0.15), y, (Z0 + Z1) / 2, Z1 - Z0 + 0.8, true);
    log(0, y, Z1 + 0.15, W * 2 + 0.8, false);
    if (y > 5) log(0, y, Z0 - 0.1, W * 2, false); else for (const s of [-1, 1]) log(s * (W + 3.7) / 2, y, Z0 - 0.1, W - 3.7, false);
  }
  // Zwischenwände: Halle in der Mitte (|x| < 5), links und rechts je zwei Räume mit eigener Tür
  const HX = 5, DOORS = [28, 44], DW = 4, DH = 3.6;
  const wall = (a, b, y) => {                                 // ein Stück Bohle samt Kollision
    const len = a.distanceTo(b), m = a.clone().add(b).multiplyScalar(0.5);
    log(m.x, y, m.z, len, a.x === b.x); addCollider(a.clone().setY(y), b.clone().setY(y), 0.27);
  };
  for (let y = 0.25; y < H; y += 0.48) for (const s of [-1, 1]) {
    const spans = y > DH ? [[Z0, Z1]] : [[Z0, DOORS[0] - DW / 2], [DOORS[0] + DW / 2, DOORS[1] - DW / 2], [DOORS[1] + DW / 2, Z1]];
    for (const [a, b] of spans) wall(V(s * HX, 0, a), V(s * HX, 0, b), y);
    wall(V(s * HX, 0, 36), V(s * W, 0, 36), y);
  }
  many(new THREE.CylinderGeometry(1, 1, 1, 10), logs, round);
  for (const s of [-1, 1]) for (const z of DOORS) {          // Türrahmen
    for (const e of [-1, 1]) box(dark, s * HX, DH / 2, z + e * (DW / 2 + 0.05), 0.75, DH, 0.3);
    box(dark, s * HX, DH + 0.1, z, 0.75, 0.3, DW + 0.4);
  }
  for (const [title, color, s, z] of [['HUTLADEN', '#ffcf4a', -1, 28], ['COMPUTER', '#6dff8f', -1, 44], ['KAMINZIMMER', '#ff9a50', 1, 28], ['BE THE MONSTER', '#d9a0ff', 1, 44]])
    sign(title, '', color, 3, s * (HX - 0.42), 4.5, z, -s * Math.PI / 2);
  box(dark, 0, H + 0.1, (Z0 + Z1) / 2, W * 2 + 1, 0.2, Z1 - Z0 + 1);
  for (let z = Z0 + 3; z < Z1; z += 5) box(wood, 0, H - 0.2, z, W * 2, 0.38, 0.38);
  box(wood, 0, H - 0.5, (Z0 + Z1) / 2, 0.42, 0.42, Z1 - Z0);
  // Kollision: Wände, Decke (mit Tor nach hinten) - hinter der Hütte läuft die Wand quer durch die ganze Mine
  for (let y = 0.3; y < H + 0.3; y += 0.45) {
    for (const s of [-1, 1]) addCollider(V(s * (W + 0.2), y, Z0), V(s * (W + 0.2), y, Z1), 0.35);
    addCollider(V(-W, y, Z1 + 0.2), V(W, y, Z1 + 0.2), 0.35);
  }
  for (let y = 0.3; y < 12; y += 0.45) {
    if (y > 5.2) addCollider(V(-38, y, Z0 - 0.35), V(38, y, Z0 - 0.35), 0.35);
    else for (const s of [-1, 1]) addCollider(V(s * 4, y, Z0 - 0.35), V(s * 38, y, Z0 - 0.35), 0.35);
  }
  for (let z = Z0; z <= Z1; z += 0.6) addCollider(V(-W, H + 0.35, z), V(W, H + 0.35, z), 0.4);
  // Felswand von der Mine aus
  for (const s of [-1, 1]) box(stone, s * 20.9, 6, Z0 - 0.55, 34.2, 12, 0.5);
  box(stone, 0, 8.6, Z0 - 0.55, 7.6, 6.8, 0.5);

  // ---------- Tor zur Mine ----------
  for (const s of [-1, 1]) { box(wood, s * 3.75, 2.6, Z0, 0.5, 5.2, 0.8); addCollider(V(s * 3.8, 0, Z0), V(s * 3.8, 5.2, Z0), 0.3); }
  box(wood, 0, 5.25, Z0, 8, 0.5, 0.8);
  sign('⛏ ERZMINE ⛏', 'Hier entlang', '#ffcf4a', 3.6, 0, 6.15, Z0 + 0.45);

  // ---------- Fenster mit Winternacht ----------
  const night = paint(512, 384, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#0c1638'); sky.addColorStop(1, '#3a5a8a'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff4d0'; g.beginPath(); g.arc(400, 80, 34, 0, 7); g.fill();
    g.fillStyle = '#e8f0fa'; g.fillRect(0, 310, w, 80);
    for (let i = 0; i < 14; i++) { const x = i * 40 + rnd(-10, 10), t = rnd(90, 180); g.fillStyle = '#16352c'; g.beginPath(); g.moveTo(x, 320 - t); g.lineTo(x + 34, 325); g.lineTo(x - 34, 325); g.fill(); }
    g.fillStyle = '#fff'; for (let i = 0; i < 90; i++) g.fillRect(rnd(0, w), rnd(0, h), 3, 3);
  });
  for (const [x, z, ry] of [[-9, Z1 - 0.16, Math.PI], [9, Z1 - 0.16, Math.PI], [0, Z1 - 0.16, Math.PI], [W - 0.16, 50, -Math.PI / 2], [-W + 0.16, 50, Math.PI / 2], [-8.4, Z0 + 0.22, 0], [8, Z0 + 0.22, 0]]) {
    const f = new THREE.Group(); f.position.set(x, 3, z); f.rotation.y = ry; group.add(f);
    f.add(new THREE.Mesh(new THREE.PlaneGeometry(3, 2.2), basic({ map: night })));
    for (const [bx, by, sx, sy] of [[0, 1.15, 3.3, 0.16], [0, -1.15, 3.3, 0.22], [-1.55, 0, 0.16, 2.4], [1.55, 0, 0.16, 2.4], [0, 0, 0.08, 2.2], [0, 0, 3, 0.08]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, 0.12), dark); m.position.set(bx, by, 0.03); f.add(m);
    }
  }

  // ---------- Teppich ----------
  add(new THREE.CircleGeometry(3.2, 48).rotateX(-Math.PI / 2), basic({ toneMapped: true, map: paint(512, 512, g => {
    ['#7a1f24', '#e8d8b0', '#24503a', '#e8d8b0', '#7a1f24'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(256, 256, 256 - i * (i < 3 ? 26 : 40), 0, 7); g.fill(); });
  }) }), 0, 0.012, 36);

  // ---------- Kamin ----------
  const rock = facetRock(Q.detail < 1 ? 3 : 5, 1), stones = [];
  for (const z of [26.3, 29.7]) for (let y = 0.3; y < 2.4; y += 0.55) stones.push({ p: V(12.4, y, z), s: [0.55, 0.36, 0.5], r: [0, rnd(0, 6), 0] });
  for (let z = 26.3; z <= 29.8; z += 0.7) stones.push({ p: V(12.4, 2.65, z), s: [0.6, 0.4, 0.55], r: [0, rnd(0, 6), 0] });
  for (let y = 3.3; y < H; y += 0.6) for (const z of [27.4, 28.6]) stones.push({ p: V(12.7, y, z), s: [0.45, 0.4, 0.75], r: [0, rnd(0, 0.5), 0] });
  many(rock, stone, stones);
  box(basic({ color: 0x140804 }), 12.85, 1.2, 28, 0.1, 2.3, 3);
  for (let y = 0.3; y < 3; y += 0.45) addCollider(V(12.4, y, 26.2), V(12.4, y, 29.8), 0.45);
  for (const [dz, a] of [[-0.5, 0.5], [0, -0.3], [0.5, 0.15]]) add(new THREE.CylinderGeometry(0.11, 0.11, 1.3, 8), bark, 12.3, 0.22, 28 + dz).rotation.set(Math.PI / 2 + a, 0, 0);
  const glow = glowTexture();
  const halo = (p, color, s, o = 0.75) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: o })); sp.position.copy(p); sp.scale.setScalar(s); group.add(sp); return sp; };
  const flames = [0, 1, 2, 3].map(i => halo(V(12.15, 0.55 + (i % 2) * 0.25, 27.4 + i * 0.4), i % 2 ? 0xffc030 : 0xff6010, 1));

  // ---------- Weihnachtsbaum und Geschenke ----------
  add(new THREE.CylinderGeometry(0.25, 0.3, 0.8, 10), bark, 10, 0.4, 23);
  const green = new THREE.MeshStandardMaterial({ color: 0x1f6a38, roughness: 0.9, flatShading: true });
  for (let i = 0; i < 4; i++) add(new THREE.ConeGeometry(2 - i * 0.38, 1.6, 14), green, 10, 1.4 + i * 0.95, 23, i);
  add(new THREE.OctahedronGeometry(0.3), basic({ color: 0xffd23a }), 10, 5.2, 23);
  const balls = [];
  for (let i = 0; i < 60; i++) { const k = i / 60, a = i * 2.4, r = 1.75 * (1 - k) + 0.25; balls.push({ p: V(10 + Math.cos(a) * r, 0.95 + k * 3.8, 23 + Math.sin(a) * r), s: [0.09, 0.09, 0.09], c: new THREE.Color([0xff3030, 0xffd020, 0x30a0ff, 0xf060d0][i % 4]) }); }
  many(new THREE.SphereGeometry(1, 8, 6), basic({}), balls);
  for (let y = 0.4; y < 4; y += 0.5) addCollider(V(10, y, 23), V(10, y, 23), 1.6 - y * 0.3);
  for (const [x, z, s, c] of [[7.6, 22.4, 0.7, 0xc8382c], [8.4, 24.6, 0.5, 0x2c6cc8], [11.9, 23.8, 0.8, 0x7a3ab0], [10.6, 25.2, 0.45, 0xe0a020]]) {
    const m = new THREE.MeshStandardMaterial({ color: c }), gold = new THREE.MeshStandardMaterial({ color: 0xffe080, metalness: 0.5, roughness: 0.3 });
    box(m, x, s / 2, z, s, s, s); box(gold, x, s / 2, z, s * 1.04, s * 1.04, s * 0.16); box(gold, x, s / 2, z, s * 0.16, s * 1.04, s * 1.04);
    addCollider(V(x, s / 2, z), V(x, s / 2, z), s * 0.55);
  }

  // ---------- Lichterketten ----------
  const bulbs = [];
  const chain = (a, b, sag) => { for (let i = 1; i < 28; i++) bulbs.push({ p: a.clone().lerp(b, i / 28).add(V(0, -Math.sin(i / 28 * Math.PI) * sag, 0)), s: [0.06, 0.09, 0.06], c: new THREE.Color([0xff4030, 0xffd020, 0x30c0ff, 0x60ff70][i % 4]) }); };
  for (const z of [24, 32, 40, 48]) { chain(V(-4.6, 6.4, z), V(4.6, 6.4, z), 0.7); for (const s of [-1, 1]) chain(V(s * 5.4, 6.4, z), V(s * (W - 0.4), 6.4, z), 0.6); }
  many(new THREE.SphereGeometry(1, 8, 6), basic({}), bulbs);

  // ---------- Deko aus deinen Blender-Modellen ----------
  const loader = new GLTFLoader();
  for (const [name, x, z, y, r] of [['barrel', -4, 51, 0, 0.43], ['crate', 4, 51, 0, 0.48], ['barrel', 4.1, 21.4, 0, 0.43], ['crate', -12, 37.4, 0, 0.48], ['stump', 10.2, 26.4, 0, 0.5], ['stump', 10.2, 29.6, 0, 0.5]]) {
    loader.load(`/models/prop_${name}.glb`, ({ scene: m }) => { m.position.set(x, y, z); m.rotation.y = x; group.add(m); });
    addCollider(V(x, name === 'stump' ? 0.15 : 0.5, z), V(x, name === 'stump' ? 0.15 : 0.5, z), r);
  }

  // ---------- Hutladen: Hut mit der Hand antippen ----------
  sign('HUTLADEN', 'Hut antippen: kaufen / aufsetzen', '#ffcf4a', 4.2, -W + 0.45, 3.6, 28, Math.PI / 2);
  const stands = shop.list.map(({ id, head }, i) => {
    const x = -11.3, z = 22.5 + i * 2.2;
    add(new THREE.CylinderGeometry(0.42, 0.55, 0.5, 8), dark, x, 0.25, z);
    addCollider(V(x, -0.1, z), V(x, 0.1, z), 0.5);
    const h = head(); h.position.set(x, 0.8, z); h.scale.setScalar(1.8); h.rotation.set(0, -Math.PI / 2, 0); group.add(h);   // schaut in den Raum
    const c = document.createElement('canvas'); c.width = 384; c.height = 96;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    add(new THREE.PlaneGeometry(1.5, 0.375), basic({ map: tex }), x + 0.6, 0.3, z, Math.PI / 2);
    return { id, p: V(x, 0.8, z), c, tex, text: '', down: false };
  });
  const label = s => {
    const text = shop.label(s.id); if (text === s.text) return; s.text = text;
    const g = s.c.getContext('2d'); g.fillStyle = '#101824'; g.fillRect(0, 0, 384, 96); g.fillStyle = '#fff'; g.font = 'bold 40px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 192, 50, 370); s.tex.needsUpdate = true;
  };

  // ---------- BE THE MONSTER: Figur und Platte in die Wahl-Lobby ----------
  const { x: px, z: pz, r: pr } = PORTAL, violet = basic({ color: 0xb46bff });
  add(new THREE.CylinderGeometry(pr, pr + 0.08, 0.08, 40), stone, px, 0.04, pz);
  const ring = add(new THREE.TorusGeometry(pr - 0.12, 0.05, 8, 48).rotateX(Math.PI / 2), violet, px, 0.1, pz);
  const fx = px + 2.6;
  add(new THREE.CylinderGeometry(0.95, 1.05, 0.45, 10), stone, fx, 0.22, pz);
  addCollider(V(fx, 0, pz), V(fx, 1.6, pz), 0.8);
  const beast = new Gorilla(group, '', true); beast.floor = 0.45; makeMonster(beast, 0);
  const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI / 2), bh = V(fx, 1.55, pz);
  const paws = [-1, 1].map(s => ({ p: V(fx - 0.35, 0.8, pz + s * 0.55), q }));
  sign('BE THE MONSTER', 'Auf die Platte laufen → zur Lobby', '#d9a0ff', 3.6, W - 0.45, 3.5, pz, -Math.PI / 2);
  halo(V(px, 0.6, pz), 0x9a40ff, 2.6);

  // ---------- Licht ----------
  group.add(new THREE.HemisphereLight(0xffe4c4, 0x4a3020, 1.1));
  const lamp = (x, y, z, i, d, c = 0xffd8a0) => { const l = new THREE.PointLight(c, i, d, 1.4); l.position.set(x, y, z); group.add(l); return l; };
  lamp(0, 5.6, 28, 28, 18); lamp(0, 5.6, 43, 28, 18);
  const fire = lamp(11.4, 1.3, 28, 24, 14, 0xff8a30);
  for (const x of [-9, 9]) for (const z of [28, 44]) { add(new THREE.IcosahedronGeometry(0.24, 1), basic({ color: 0xffe0a0 }), x, 6, z); halo(V(x, 6, z), 0xffb040, 1.6, 0.5); }
  for (const z of [28, 43]) { add(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), dark, 0, 6.1, z); add(new THREE.IcosahedronGeometry(0.28, 1), basic({ color: 0xffe0a0 }), 0, 5.6, z); halo(V(0, 5.6, z), 0xffb040, 2, 0.5); }
  // ---------- Winter & Weihnachten ----------
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });
  const snowMat = std(0xf4f9ff, { emissive: 0x33404e }), red = std(0xc01828, { emissive: 0x300408 }), leaf = std(0x1c5c34, { flatShading: true }),
    goldMat = std(0xffc640, { metalness: 0.6, roughness: 0.3, emissive: 0x4a3000 }), ice = std(0xcdeeff, { transparent: true, opacity: 0.8, roughness: 0.1, emissive: 0x2a5a78 }),
    white = std(0xffffff), coal = std(0x101014), orange = std(0xff7a14);
  const ball = new THREE.SphereGeometry(1, 14, 10), tuft = new THREE.IcosahedronGeometry(1, 0);
  // Girlanden mit roten Beeren und Schleifen an den Hallenwänden und am Minentor
  const needles = [], berries = [];
  const garland = (a, b, sag, n) => { for (let i = 0; i <= n; i++) {
    const p = a.clone().lerp(b, i / n); p.y -= Math.sin((i / n) * Math.PI) * sag;
    needles.push({ p, s: [0.17, 0.15, 0.17], r: [rnd(0, 6), rnd(0, 6), 0] });
    if (i % 5 === 2) berries.push({ p: p.clone().add(V(rnd(-0.08, 0.08), -0.12, rnd(-0.08, 0.08))), s: [0.07, 0.07, 0.07] });
  } };
  const bow = (x, y, z) => { for (const d of [-1, 1]) { add(new THREE.ConeGeometry(0.16, 0.32, 8), red, x, y, z + d * 0.15).rotation.x = -d * Math.PI / 2; add(new THREE.ConeGeometry(0.07, 0.42, 6), red, x, y - 0.24, z + d * 0.09).rotation.x = d * 0.35; } add(ball, goldMat, x, y, z).scale.setScalar(0.09); };
  for (const s of [-1, 1]) for (let z = Z0 + 0.5; z < Z1 - 4; z += 8) { garland(V(s * (HX - 0.4), 5.6, z), V(s * (HX - 0.4), 5.6, z + 7.8), 0.55, 34); bow(s * (HX - 0.45), 5.6, z); }
  garland(V(-3.8, 5.05, Z0 + 0.55), V(3.8, 5.05, Z0 + 0.55), 0.35, 40);
  // Kränze mit Schleife
  for (const s of [-1, 1]) {
    const x = s * (HX - 0.38);
    add(new THREE.TorusGeometry(0.55, 0.16, 8, 26), leaf, x, 2.9, 36, Math.PI / 2);
    for (let i = 0; i < 8; i++) berries.push({ p: V(x - s * 0.16, 2.9 + Math.sin(i * 0.8) * 0.55, 36 + Math.cos(i * 0.8) * 0.55), s: [0.07, 0.07, 0.07] });
    bow(x - s * 0.2, 2.35, 36);
  }
  many(tuft, leaf, needles); many(ball, red, berries);
  // Schneemänner
  for (const [x, z, a] of [[-4, 23, 0.7], [4, 36.5, -1.4], [-3.9, 50, 2.4]]) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = a; group.add(g);
    const put = (geo, m, px, py, pz, sx, sy = sx, sz = sx) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.scale.set(sx, sy, sz); g.add(o); return o; };
    put(ball, snowMat, 0, 0.45, 0, 0.55); put(ball, snowMat, 0, 1.15, 0, 0.4); put(ball, snowMat, 0, 1.7, 0, 0.28);
    for (const s of [-1, 1]) { put(ball, coal, s * 0.1, 1.77, 0.25, 0.04); put(new THREE.CylinderGeometry(0.025, 0.035, 0.7), bark, s * 0.55, 1.25, 0, 1).rotation.z = -s * 1.1; }
    put(new THREE.ConeGeometry(0.06, 0.32, 10), orange, 0, 1.68, 0.41, 1).rotation.x = Math.PI / 2;
    put(new THREE.TorusGeometry(0.28, 0.07, 8, 20), red, 0, 1.46, 0, 1).rotation.x = Math.PI / 2;
    put(new THREE.CylinderGeometry(0.2, 0.2, 0.34), coal, 0, 2.08, 0, 1); put(new THREE.CylinderGeometry(0.33, 0.33, 0.04), coal, 0, 1.92, 0, 1);
    addCollider(V(x, 0.3, z), V(x, 1.5, z), 0.45);
  }
  // Zuckerstangen am Minentor
  for (const s of [-1, 1]) {
    const path = new THREE.CatmullRomCurve3([V(0, 0, 0), V(0, 2, 0), V(0, 2.35, 0), V(-s * 0.25, 2.55, 0), V(-s * 0.55, 2.35, 0)]);
    const stripes = paint(64, 64, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#d0162a'; for (let i = -64; i < 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 16, 0); g.lineTo(i + 80, 64); g.lineTo(i + 64, 64); g.fill(); } });
    stripes.wrapS = stripes.wrapT = THREE.RepeatWrapping; stripes.repeat.set(9, 1);
    add(new THREE.TubeGeometry(path, 48, 0.13, 10), std(0xffffff, { map: stripes, roughness: 0.3 }), s * 3.1, 0, Z0 + 0.75);
  }
  // Socken am Kamin
  for (let i = 0; i < 4; i++) {
    const z = 26.7 + i * 0.85, m = i % 2 ? leaf : red;
    box(m, 11.75, 2.05, z, 0.08, 0.6, 0.3); box(m, 11.75, 1.72, z + 0.12, 0.09, 0.22, 0.5); box(white, 11.74, 2.4, z, 0.11, 0.16, 0.36);
  }
  // Eiszapfen an Torbalken und Fenstern, Schnee auf den Fensterbänken
  const icicles = [];
  const drip = (x, y, z) => { const h = rnd(0.15, 0.55); icicles.push({ p: V(x, y - h / 2, z), s: [0.05, h, 0.05], r: [Math.PI, 0, 0] }); };
  for (let x = -3.8; x <= 3.8; x += 0.28) drip(x, 5, Z0 + 0.3);
  for (const wx of [-9, 0, 9]) { for (let x = -1.4; x <= 1.4; x += 0.22) drip(wx + x, 4.1, Z1 - 0.3); add(ball, snowMat, wx, 1.98, Z1 - 0.3).scale.set(1.6, 0.13, 0.22); }
  many(new THREE.ConeGeometry(1, 1, 7), ice, icicles);
  // Schneehaufen in den Ecken
  for (const [x, z] of [[-12.3, 20.8], [12.3, 51.3], [-12.3, 51.3], [-4.3, 20.9], [4.4, 51.4]]) for (let i = 0; i < 3; i++) add(ball, snowMat, x + rnd(-0.4, 0.4), 0, z + rnd(-0.4, 0.4)).scale.set(rnd(0.5, 0.9), rnd(0.2, 0.4), rnd(0.5, 0.9));
  // Spielzeugeisenbahn um den Weihnachtsbaum
  add(new THREE.TorusGeometry(2.4, 0.04, 6, 64).rotateX(Math.PI / 2), coal, 10, 0.05, 23);
  const cars = [red, std(0x2c6cc8), leaf, goldMat].map((m, i) => {
    const car = new THREE.Group(); group.add(car);
    const part = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); car.add(o); };
    part(new THREE.BoxGeometry(0.28, 0.2, 0.44), m, 0, 0.24, 0);
    if (!i) { part(new THREE.BoxGeometry(0.28, 0.2, 0.18), m, 0, 0.42, -0.12); part(new THREE.CylinderGeometry(0.06, 0.08, 0.2), coal, 0, 0.44, 0.13); }
    for (const x of [-0.15, 0.15]) for (const z of [-0.13, 0.13]) part(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 10).rotateZ(Math.PI / 2), coal, x, 0.11, z);
    return car;
  });
  // feiner Zauberschnee in der Halle
  const flakes = new Float32Array((Q.detail < 1 ? 150 : 500) * 3);
  for (let i = 0; i < flakes.length; i += 3) flakes.set([rnd(-HX, HX), rnd(0, H - 0.6), rnd(Z0, Z1)], i);
  const flakeGeo = new THREE.BufferGeometry(); flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakes, 3));
  group.add(new THREE.Points(flakeGeo, new THREE.PointsMaterial({ map: glow, color: 0xffffff, size: 0.09, transparent: true, opacity: 0.8, depthWrite: false })));
  let before = 0;
  const winter = time => {
    const dt = Math.min(0.05, time - before); before = time;
    cars.forEach((car, i) => { const a = time * 0.7 - i * 0.22; car.position.set(10 + Math.cos(a) * 2.4, 0, 23 + Math.sin(a) * 2.4); car.rotation.y = -a; });
    for (let i = 0; i < flakes.length; i += 3) { flakes[i] += Math.sin(time + i) * dt * 0.1; flakes[i + 1] -= dt * 0.25; if (flakes[i + 1] < 0) flakes[i + 1] = H - 0.6; }
    flakeGeo.attributes.position.needsUpdate = true;
  };

  secrets.push(V(12.2, 3.2, 28), V(10, 5.8, 23), V(-12, 5, 21), V(12, 0.7, 51), V(-12, 5.5, 45), V(0, 6.2, 36));

  const animate = time => {
    winter(time);
    beast.update(bh, q, paws);
    ring.scale.setScalar(1 + Math.sin(time * 3) * 0.06);
    fire.intensity = 22 + Math.sin(time * 11) * 3 + Math.sin(time * 23) * 2;
    flames.forEach((f, i) => f.scale.setScalar(0.85 + Math.sin(time * 9 + i * 2) * 0.2));
    stands.forEach(label);
  };
  // Hand am Hut: einmal pro Berührung
  animate.touch = hands => stands.forEach(s => {
    const near = hands.some(h => h.p.distanceTo(s.p) < 0.45);
    if (near && !s.down) shop.buy(s.id);
    s.down = near;
  });
  return animate;
}
