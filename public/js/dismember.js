// Als Monster: Arme abreißen und Körper halbieren
import * as THREE from 'three';
import { height } from './world.js';

const CUT = -0.34;   // Schnitthöhe im Körper (Bauch)
const flesh = new THREE.MeshStandardMaterial({ color: 0x8a0a12, roughness: 0.2, emissive: 0x250000 });
const gutMat = new THREE.MeshStandardMaterial({ color: 0xc25a66, roughness: 0.2, emissive: 0x240406 });
const boneMat = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.4 });
const ball = new THREE.SphereGeometry(1, 12, 8), rod = new THREE.CylinderGeometry(1, 1, 1, 8), loop = new THREE.TorusGeometry(1, 0.3, 6, 12, 4.5);

function add(parent, geo, mat, x, y, z, sx, sy = sx, sz = sx) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); parent.add(m); return m;
}
// Käsefäden: durchgehende Schläuche, die durchhängen, in der Mitte einschnüren, mit Häuten dazwischen.
// Sie reißen nacheinander, die Enden schnappen zurück und baumeln.
const sinewMat = new THREE.MeshStandardMaterial({ color: 0xd9707a, roughness: 0.12, emissive: 0x30080a });
const stringMat = new THREE.MeshStandardMaterial({ color: 0xc4505c, roughness: 0.08, emissive: 0x2a0508, side: THREE.DoubleSide });
const Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), R = new THREE.Vector3(), D = new THREE.Vector3(), U = new THREE.Vector3(), W = new THREE.Vector3();
const SIDES = 5;
export function strands(scene, count = 9, parts = 6) {
  parts = Math.max(12, parts);
  const rings = parts + 1, per = rings * SIDES, total = count * per * 2;      // je Faden zwei Hälften (nach dem Riss)
  const pos = new Float32Array(total * 3), index = [];
  const quad = (a, b, c, d) => index.push(a, b, c, b, d, c);
  for (let t = 0; t < count * 2; t++) for (let i = 0; i < parts; i++) for (let j = 0; j < SIDES; j++) {
    const a = t * per + i * SIDES + j, b = t * per + i * SIDES + (j + 1) % SIDES;
    quad(a, b, a + SIDES, b + SIDES);
  }
  // Häute zwischen Nachbarfäden
  for (let k = 0; k + 1 < count; k += 2) for (let h = 0; h < 2; h++) for (let i = 0; i < parts; i++) {
    const a = (k * 2 + h) * per + i * SIDES, b = ((k + 1) * 2 + h) * per + i * SIDES;
    if (i < parts * 0.3 || i > parts * 0.7) quad(a, b, a + SIDES, b + SIDES);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(index);
  const group = new THREE.Group(), tubes = new THREE.Mesh(geo, stringMat); tubes.frustumCulled = false; group.add(tubes); scene.add(group);
  const list = Array.from({ length: count }, (_, k) => ({
    off: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.26),
    sag: 0.06 + Math.random() * 0.34, r: 0.006 + Math.random() ** 2 * 0.026, snap: 0.5 + Math.random() * 0.5, seed: k * 2.4, torn: 0,
    drip: add(group, ball, flesh, 0, 0, 0, 0.02)
  }));
  const A = new THREE.Vector3(), B = new THREE.Vector3();
  let last = 0;
  // a, b = Enden, pull = 0 (locker) bis 1 (kurz vor dem Reißen)
  function set(a, b, pull, time = 0) {
    const dt = Math.min(0.05, Math.max(0, time - last)); last = time;
    A.copy(a); B.copy(b);
    list.forEach((s, k) => {
      if (pull > s.snap) s.torn = Math.min(1, s.torn + dt * 3.5 + 0.02); else if (pull < s.snap - 0.2) s.torn = 0;
      const point = (t, out) => {
        const arc = Math.sin(t * Math.PI);
        out.lerpVectors(A, B, t).addScaledVector(s.off, 1 - arc * pull * 0.85);
        out.x += Math.sin(t * 9 + s.seed) * 0.02 * arc * (1 - pull);
        out.y -= arc * s.sag * (1 - pull * 0.8);
        return out;
      };
      for (let h = 0; h < 2; h++) for (let i = 0; i < rings; i++) {
        const u = i / parts;
        let t = h ? 1 - u * 0.5 : u * 0.5, r;
        if (s.torn) {                 // Stummel: zieht sich zurück und hängt nach unten
          t = h ? 1 - u * (0.5 - s.torn * 0.3) : u * (0.5 - s.torn * 0.3);
          point(t, P).y -= u * u * s.torn * (0.1 + s.sag * 0.6);
          P.x += Math.sin(time * 9 + s.seed + u * 4) * 0.025 * u * (1.2 - s.torn);
          r = s.r * (1.9 - u * 1.6) + (u > 0.85 ? s.r * 0.7 * Math.sin((u - 0.85) / 0.15 * Math.PI) : 0);   // Tropfen am Ende
          D.set(0, -s.torn, 0);
          point(h ? t - 0.05 : t + 0.05, R); D.add(R).sub(point(t, W));
        } else {
          point(t, P);
          point(t + 0.02, R); D.subVectors(R, point(t - 0.02, W));
          const lump = 1 + 0.35 * Math.sin(t * 23 + s.seed * 3) * Math.sin(t * Math.PI);        // ungleich dick, wie Käse
          r = s.r * lump * (0.35 + Math.abs(t - 0.5) ** 1.5 * 5) * (1 - pull * 0.55 * Math.sin(t * Math.PI));
        }
        D.normalize(); U.crossVectors(D, Math.abs(D.y) > 0.9 ? W.set(1, 0, 0) : Y).normalize(); W.crossVectors(D, U);
        const base = ((k * 2 + h) * per + i * SIDES) * 3;
        for (let j = 0; j < SIDES; j++) {
          const q = j / SIDES * Math.PI * 2, c = Math.cos(q) * r, n = Math.sin(q) * r;
          pos[base + j * 3] = P.x + U.x * c + W.x * n;
          pos[base + j * 3 + 1] = P.y + U.y * c + W.y * n;
          pos[base + j * 3 + 2] = P.z + U.z * c + W.z * n;
        }
      }
      // Tropfen, der am Faden wächst und abfällt
      const fall = (time * 0.9 + s.seed) % 1;
      point(0.5, s.drip.position).y -= fall > 0.7 ? (fall - 0.7) ** 2 * 6 : 0;
      s.drip.visible = !s.torn && k % 2 === 0; const g = s.r * (0.5 + Math.min(fall, 0.7) * 1.8); s.drip.scale.set(g, g * 1.6, g);
    });
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
  }
  return { set, remove: () => { group.removeFromParent(); geo.dispose(); } };
}
// Arm wie Käse ziehen: Schulter reißt auf, Arm wird lang und dünn, Fäden spannen sich
const A = new THREE.Vector3(), E = new THREE.Vector3(), B = new THREE.Vector3();
function limb(m, a, b, r) {
  B.subVectors(b, a); const l = B.length() || 0.001;
  m.position.addVectors(a, b).multiplyScalar(0.5); m.scale.set(r, l, r); m.quaternion.setFromUnitVectors(Y, B.divideScalar(l));
}
export function stretchArm(g, i, to, k, strandSet, time) {
  const [upper, lower, elbow, shoulder] = g.arms[i], s = shoulder.position, r = upper.scale.x;
  A.lerpVectors(s, to, k * 0.35);                        // Riss an der Schulter wird breiter
  E.lerpVectors(A, to, 0.5).y -= 0.15 * (1 - k);
  limb(upper, A, E, r * (1 - k * 0.45)); limb(lower, E, to, lower.scale.x * (1 - k * 0.4));
  elbow.position.copy(E); elbow.scale.setScalar(0.085 * (1 - k * 0.35)); g.hands[i].position.copy(to);
  strandSet.set(s, A, k * 0.9, time);
}
// offene Wunde: Fleisch, Knochenstumpf, Gedärm
function wound(parent, y, down, r, guts) {
  add(parent, ball, flesh, 0, y, 0.04, r, 0.035, r * 0.8);
  add(parent, rod, boneMat, 0, y + down * 0.06, 0.1, 0.025, 0.14, 0.025);
  for (let i = 0; i < 12; i++) {      // zerfetzter Rand und hängende Fasern
    const a = i * 0.524, len = 0.05 + Math.random() * 0.13;
    add(parent, ball, flesh, Math.cos(a) * r * 0.85, y, 0.04 + Math.sin(a) * r * 0.65, 0.025 + Math.random() * 0.025);
    add(parent, rod, sinewMat, Math.cos(a) * r * 0.6, y + down * len / 2, 0.04 + Math.sin(a) * r * 0.45, 0.007, len, 0.007).rotation.z = (Math.random() - 0.5) * 0.6;
  }
  for (let i = 0; i < guts; i++) add(parent, loop, gutMat, Math.sin(i * 2.3) * 0.07, y + down * (0.04 + i * 0.035), Math.cos(i * 1.7) * 0.05, 0.05).rotation.set(i, i * 2, i * 0.7);
}
// Körper an der Schnitthöhe in zwei Netze trennen
function half(body, top) {
  const group = new THREE.Group(), v = new THREE.Vector3();
  for (const mesh of body.children) {
    if (!mesh.isMesh || mesh.isInstancedMesh) continue;
    mesh.updateMatrix();
    const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    geo.applyMatrix4(mesh.matrix);
    const p = geo.attributes.position, keep = [];
    for (let i = 0; i < p.count; i += 3) {
      const y = (v.fromBufferAttribute(p, i).y + p.getY(i + 1) + p.getY(i + 2)) / 3;
      if ((y >= CUT) === top) keep.push(i, i + 1, i + 2);
    }
    if (!keep.length) continue;
    const part = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(geo.attributes)) {
      const out = new a.array.constructor(keep.length * a.itemSize);
      keep.forEach((k, n) => out.set(a.array.subarray(k * a.itemSize, (k + 1) * a.itemSize), n * a.itemSize));
      part.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize, a.normalized));
    }
    const m = new THREE.Mesh(part, mesh.material); m.userData.own = true; group.add(m);
    geo.dispose();
  }
  return group;
}

export function createDismember(scene, gore) {
  let pieces = [];
  // Ansatzpunkt für eine Fontäne: folgt dem Teil, auch wenn es sich dreht
  const spout = (parent, x, y, z, rz) => { const s = new THREE.Object3D(); s.position.set(x, y, z); s.rotation.z = rz; parent.add(s); return s; };
  function piece(obj, v, spin, floor) {
    scene.add(obj);
    const p = { obj, v, spin, floor, life: 20, holder: -1, rest: false };
    pieces.push(p);
    while (pieces.length > 80) remove(pieces.shift());
    return p;
  }
  function remove(p) { p.obj.traverse(o => o.userData.own && o.geometry.dispose()); p.obj.removeFromParent(); }

  function arm(n, i, holder) {
    const meshes = [...n.g.arms[i], n.g.hands[i]], shoulder = n.g.arms[i][3].position, obj = new THREE.Group();
    obj.position.copy(shoulder);
    for (const m of meshes) { const c = m.clone(); c.position.sub(shoulder); obj.add(c); m.visible = false; }
    add(obj, ball, flesh, 0, 0, 0, 0.09 * n.size);
    add(obj, rod, boneMat, 0, 0.07, 0, 0.022, 0.12, 0.022);
    const s = i ? 1 : -1;
    piece(obj, new THREE.Vector3(s, 2, 0), 5 * s, 0.1).holder = holder;
    gore.burst(shoulder, 0.5);
    gore.fountain(spout(n.g.body, s * 0.27, -0.21, 0.04, -s * Math.PI / 2));
    gore.fountain(spout(obj, 0, 0, 0, 0));
  }

  function halve(n) {
    n.g.body.updateMatrixWorld(true);
    const centre = n.g.body.localToWorld(new THREE.Vector3(0, CUT, 0));
    for (const top of [true, false]) {
      const obj = new THREE.Group(), inner = half(n.g.body, top);
      obj.position.copy(centre); obj.quaternion.copy(n.g.body.quaternion);
      inner.scale.copy(n.g.body.scale); inner.position.y = -CUT * n.g.body.scale.y; obj.add(inner);
      wound(inner, CUT, top ? -1 : 1, 0.17, top ? 7 : 4);
      if (top) {                                     // Kopf und Arme bleiben oben dran
        obj.updateMatrixWorld(true);
        for (const m of [n.g.head, ...n.g.arms.flat(), ...n.g.hands]) if (m.visible) obj.attach(m.clone());
      }
      const side = new THREE.Vector3(top ? 1.3 : -1.3, top ? 3.5 : 1.2, 0).applyQuaternion(n.g.body.quaternion);
      piece(obj, side, top ? -3 : 2, top ? 0.25 : 0.2);
      gore.fountain(spout(inner, 0, CUT, 0.04, top ? Math.PI : 0));
    }
    gore.burst(centre, 1.8);
  }

  function update(dt, hands) {
    pieces = pieces.filter(p => {
      const o = p.obj;
      if (p.holder >= 0 && hands[p.holder].grip) { o.position.copy(hands[p.holder].p); return true; }
      p.holder = -1;
      if ((p.life -= dt) <= 0) { remove(p); return false; }
      if (p.rest) return true;
      p.v.y -= 9.81 * dt; o.position.addScaledVector(p.v, dt); o.rotateZ(p.spin * dt);
      const floor = height(o.position.x, o.position.z) + p.floor;
      if (o.position.y < floor) { o.position.y = floor; p.rest = true; gore.burst(o.position, 0.15); }
      return true;
    });
  }
  function clear() { pieces.forEach(remove); pieces = []; }
  // eine Körperhälfte für den Zieh-Effekt: Ursprung = Schnittfläche
  function part(n, top) {
    n.g.body.updateMatrixWorld(true);
    const obj = new THREE.Group(), inner = half(n.g.body, top);
    obj.position.copy(n.g.body.localToWorld(new THREE.Vector3(0, CUT, 0))); obj.quaternion.copy(n.g.body.quaternion);
    inner.scale.copy(n.g.body.scale); inner.position.y = -CUT * n.g.body.scale.y; obj.add(inner);
    wound(inner, CUT, top ? -1 : 1, 0.17, top ? 7 : 4);
    if (top) { obj.updateMatrixWorld(true); for (const m of [n.g.head, ...n.g.arms.flat(), ...n.g.hands]) if (m.visible) obj.attach(m.clone()); }
    scene.add(obj);
    return obj;
  }
  return { arm, halve, update, clear, part, piece, remove };
}
